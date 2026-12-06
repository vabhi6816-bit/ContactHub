"""ContactHub automated tests (Playwright + Chromium).
Run:  sh tests/serve.sh   (in one terminal)   then   python3 tests/test_contacthub.py
Writes tests/results.json and screenshots/*.png"""
import json, os, sys
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:8000/index.html')
SHOTS = os.path.join(os.path.dirname(__file__), '..', 'screenshots'); os.makedirs(SHOTS, exist_ok=True)
tc, ui = [], []

# (id, module, condition, JS expression that returns the observed value, expected value)
CONTROLLER = [
 ('Login', 'Wrong password', "await DB.login('demo@contacthub.com','wrong')", False, 'Login rejected'),
 ('Login', 'Valid user credentials', "await DB.login('demo@contacthub.com','Demo@1234')", True, 'Session created'),
 ('Login', 'Email in upper case', "await DB.login('DEMO@CONTACTHUB.COM','Demo@1234')", True, 'Login accepted'),
 ('Register', 'New unique email', "(await DB.register({name:'Test One',email:'t1@x.com',password:'Pass@1234'})).ok", True, 'Account created'),
 ('Register', 'Duplicate email', "(await DB.register({name:'Dup',email:'DEMO@contacthub.com',password:'Pass@1234'})).ok", False, 'Duplicate rejected'),
 ('Register', 'Login with new password', "(await DB.register({name:'T',email:'t2@x.com',password:'Pass@1234'}), await DB.login('t2@x.com','Pass@1234'))", True, 'Hash verified'),
 ('Add', 'Valid contact', "DB.add('USR-1001',{name:'Karan Mehta',phone:'9876543210',group:'Work'}).ok", True, 'Contact added'),
 ('Add', 'Name of 1 character', "DB.add('USR-1001',{name:'K',phone:'9876543210'}).msg", 'Name must have at least 2 characters.', 'Rejected'),
 ('Add', 'Phone with 9 digits', "DB.add('USR-1001',{name:'Karan',phone:'987654321'}).msg", 'Enter a valid 10-digit mobile number.', 'Rejected'),
 ('Add', 'Phone "+91 98765-43210"', "DB.add('USR-1001',{name:'Karan',phone:'+91 98765-43210'}).c.phone", '9876543210', 'Normalised to 10 digits'),
 ('Add', 'Duplicate phone, same user', "DB.add('USR-1001',{name:'Other',phone:'9810012345'}).msg", 'A contact with this number already exists.', 'Rejected'),
 ('Add', 'Invalid email', "DB.add('USR-1001',{name:'Karan',phone:'9876543210',email:'abc'}).msg", 'Enter a valid email address.', 'Rejected'),
 ('Update', 'Change city of C-1', "(DB.update('USR-1001','C-1',{name:'Aarav Sharma',phone:'9810012345',city:'Pune',group:'Friends'}), DB.get('USR-1001','C-1').city)", 'Pune', 'City updated'),
 ('Update', 'Phone clashes with C-2', "DB.update('USR-1001','C-1',{name:'Aarav',phone:'9899123456'}).ok", False, 'Rejected'),
 ('Search', "Keyword 'noida'", "DB.list('USR-1001',{q:'noida'}).length", 2, '2 contacts found'),
 ('Search', 'Group = Work', "DB.list('USR-1001',{group:'Work'}).length", 2, '2 contacts found'),
 ('Search', 'Favourites only', "DB.list('USR-1001',{fav:true}).length", 2, '2 contacts found'),
 ('Search', 'Keyword with no match', "DB.list('USR-1001',{q:'zzz'}).length", 0, '0 contacts found'),
 ('Favourite', 'Toggle C-3', "(DB.toggleFav('USR-1001','C-3'), DB.get('USR-1001','C-3').fav)", True, 'Marked favourite'),
 ('Trash', 'Delete C-1', "(DB.remove('USR-1001','C-1'), DB.list('USR-1001').length + '/' + DB.trash('USR-1001').length)", '4/1', 'Moved to trash'),
 ('Trash', 'Restore C-1', "(DB.remove('USR-1001','C-1'), DB.restore('USR-1001','C-1').ok)", True, 'Contact restored'),
 ('Trash', 'Restore with number now in use', "(DB.remove('USR-1001','C-1'), DB.add('USR-1001',{name:'New',phone:'9810012345'}), DB.restore('USR-1001','C-1').ok)", False, 'Restore blocked'),
 ('Trash', 'Empty trash (2 items)', "(DB.remove('USR-1001','C-1'), DB.remove('USR-1001','C-2'), DB.emptyTrash('USR-1001'))", 2, '2 purged'),
 ('Import', 'Export CSV then import for new user', "(await DB.register({name:'U2',email:'u2@x.com',password:'Pass@1234'}), DB.importData('USR-1003', DB.exportCSV('USR-1001')).added)", 5, '5 contacts imported'),
 ('Import', 'JSON with one bad row', "JSON.stringify((r=>[r.added,r.skipped])(DB.importData('USR-1001','[{\"name\":\"Zed\",\"phone\":\"9000000001\"},{\"name\":\"Bad\",\"phone\":\"12\"}]')))", '[1,1]', '1 added, 1 skipped'),
 ('Password', 'Wrong current password', "await DB.changePw('USR-1001','nope','NewPass@1')", False, 'Update blocked'),
 ('Admin', 'Remove admin account', "DB.removeUser('ADM-0001','ADM-0001').ok", False, 'Rejected'),
]

def run():
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 1280, 'height': 760}); pg = ctx.new_page()
        errors = []; pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(URL); pg.evaluate('DB.reset()')
        for i, (mod, cond, js, exp, expected_txt) in enumerate(CONTROLLER, 1):
            pg.evaluate('DB.reset()'); pg.reload()
            obs = pg.evaluate('(async()=>{let r;' + 'r=' + js + ';return r})()')
            ok = obs == exp
            tc.append(dict(id='TC-%02d' % i, module=mod, cond=cond, expected=expected_txt, status='PASS' if ok else 'FAIL', observed=str(obs)))
        # ---------- UI tests ----------
        def shot(n): pg.screenshot(path=os.path.join(SHOTS, n))
        def add(id_, view, action, observed, ok): ui.append(dict(id=id_, view=view, action=action, observed=observed, status='PASS' if ok else 'FAIL'))
        pg.evaluate('DB.reset()'); pg.goto(URL + '#home'); pg.reload(); pg.wait_for_selector('.hero'); shot('fig4_1_home.png')
        pg.goto(URL + '#login'); pg.fill('#em', 'demo@contacthub.com'); pg.fill('#pw', 'wrongpass'); pg.click('#f button'); pg.wait_for_selector('.al.er')
        add('UI-01', 'login', 'Valid e-mail, wrong password', 'Red error shown; stays on login', 'login' in pg.url and pg.is_visible('.al.er')); shot('fig4_2_login.png')
        pg.goto(URL + '#register'); pg.fill('#nm', 'Riya Kapoor'); pg.fill('#em', 'riya@example.com'); pg.fill('#pw', 'Riya@1234'); pg.fill('#cp', 'Riya@1234'); pg.click('#f button'); pg.wait_for_selector('.al.ok')
        add('UI-02', 'register', 'Fill valid details and submit', 'Success message shown', pg.is_visible('.al.ok')); shot('fig4_3_register.png')
        pg.goto(URL + '#login'); pg.fill('#em', 'demo@contacthub.com'); pg.fill('#pw', 'Demo@1234'); pg.click('#f button'); pg.wait_for_selector('.stat')
        add('UI-03', 'login', 'Valid user credentials', 'Redirected to dashboard', pg.url.endswith('#dashboard')); shot('fig4_4_dashboard.png')
        pg.click('nav a[href="#contacts"]'); pg.wait_for_selector('#tb tr'); n0 = pg.locator('#tb tr').count(); shot('fig4_5_contacts.png')
        pg.fill('#q', 'noida'); n1 = pg.locator('#tb tr').count()
        add('UI-04', 'contacts', "Type 'noida' in search box", f'Rows reduce from {n0} to {n1}', (n0, n1) == (5, 2)); pg.fill('#q', '')
        pg.click('a[href="#form"]'); pg.wait_for_selector('#n'); pg.fill('#n', 'Meera Joshi'); pg.fill('#p', '12345'); pg.click('#f button'); pg.wait_for_selector('.al.er'); shot('fig4_6_form_error.png')
        add('UI-05', 'form', 'Add contact with a short phone number', 'Error message; contact not saved', 'valid 10-digit' in pg.inner_text('#e'))
        pg.fill('#p', '9123456789'); pg.fill('#ci', 'Delhi'); pg.click('#f button'); pg.wait_for_selector('#tb tr')
        add('UI-06', 'form', 'Add Meera Joshi with valid data', 'Success message; row appears in list', 'Contact added' in pg.inner_text('#m') and pg.locator('#tb tr').count() == 6)
        pg.click('#tb tr:has-text("Meera") a'); pg.wait_for_selector('#n'); shot('fig4_7_edit.png'); pg.fill('#ci', 'Mumbai'); pg.click('#f button'); pg.wait_for_selector('#tb tr')
        add('UI-07', 'form', 'Edit Meera: change city to Mumbai', 'Message "Contact updated."; city shown in list', 'Mumbai' in pg.inner_text('#tb tr:has-text("Meera")'))
        pg.click('#tb tr:has-text("Rohit") .star'); pg.select_option('#v', '1')
        add('UI-08', 'contacts', 'Star Rohit, then filter Favourites', 'Three favourites listed', pg.locator('#tb tr').count() == 3); pg.select_option('#v', '')
        pg.on('dialog', lambda d: d.accept()); pg.click('#tb tr:has-text("Neha") .btn.d')
        add('UI-09', 'contacts', 'Delete Neha and accept confirm box', 'Message "moved to trash"; row removed', 'trash' in pg.inner_text('#m') and pg.locator('#tb tr').count() == 5)
        pg.click('nav a[href="#trash"]'); pg.wait_for_selector('[data-r]'); shot('fig4_8_trash.png'); pg.click('[data-r]'); pg.wait_for_selector('.al')
        add('UI-10', 'trash', 'Restore Neha from trash', 'Message "Contact restored."; trash empty', 'restored' in pg.inner_text('#m') and 'empty' in pg.inner_text('tbody'))
        pg.click('nav a[href="#tools"]'); pg.wait_for_selector('#xj'); shot('fig4_9_tools.png')
        with pg.expect_download() as dl: pg.click('#xc')
        add('UI-11', 'tools', 'Click Export CSV', 'File ' + dl.value.suggested_filename + ' downloaded', dl.value.suggested_filename == 'contacts.csv')
        pg.click('nav a[href="#password"]'); pg.wait_for_selector('#c'); pg.fill('#c', 'Demo@1234'); pg.fill('#n', 'Demo@5678'); pg.fill('#k', 'Demo@5678'); pg.click('#f button'); pg.wait_for_selector('.al.ok'); shot('fig4_10_password.png')
        add('UI-12', 'password', 'Correct current + new password', 'Success message shown', pg.is_visible('.al.ok'))
        pg.goto(URL + '#users'); pg.wait_for_function("location.hash==='#dashboard'")
        add('UI-13', 'users', 'User opens #users', 'Redirected to dashboard', pg.url.endswith('#dashboard'))
        pg.click('#lo'); pg.goto(URL + '#contacts'); pg.wait_for_selector('#em'); pg.wait_for_function("location.hash==='#login'")
        add('UI-14', 'contacts', 'Open while logged out', 'Redirected to login', pg.url.endswith('#login'))
        pg.fill('#em', 'admin@contacthub.com'); pg.fill('#pw', 'Admin@123'); pg.click('#f button'); pg.wait_for_selector('.stat')
        add('UI-15', 'login', 'Admin credentials', 'Admin menu (Users) shown, user pages hidden', pg.is_visible('nav a[href="#users"]') and not pg.is_visible('nav a[href="#contacts"]'))
        pg.click('nav a[href="#users"]'); pg.wait_for_selector('table'); shot('fig4_11_admin_users.png')
        pg.click('#lo'); pg.set_viewport_size({'width': 375, 'height': 760}); pg.goto(URL + '#home'); pg.reload(); pg.wait_for_selector('.hero')
        sw = pg.evaluate('document.documentElement.scrollWidth'); shot('fig4_12_mobile.png')
        add('UI-16', 'home', 'Open at 375 px width', f'No sideways scrolling (scrollWidth={sw})', sw <= 375)
        add('UI-17', 'all', 'JavaScript console during run', 'No page errors logged' if not errors else '; '.join(errors), not errors)
        b.close()
    json.dump(dict(tc=tc, ui=ui), open(os.path.join(os.path.dirname(__file__), 'results.json'), 'w'), indent=1)
    for r in tc + ui: print(r['id'], r['status'], r.get('cond') or r.get('action'), '| obs:', r.get('observed'))
    bad = [r for r in tc + ui if r['status'] != 'PASS']; print('FAILED:', len(bad)); sys.exit(1 if bad else 0)
run()
