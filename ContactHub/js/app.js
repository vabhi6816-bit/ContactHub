/* ContactHub - helpers, views (V), event binders (B) and hash router */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = d => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const msg = (ok, t) => `<div class="al ${ok ? 'ok' : 'er'}">${esc(t)}</div>`;
const initials = n => n.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
const opts = (list, sel) => list.map(g => `<option ${g === sel ? 'selected' : ''}>${g}</option>`).join('');
let flash = null;
const V = {}, B = {};

/* ---------- public views ---------- */
V.home = () => `<div class="hero"><h1>All Your Contacts, <span style="color:var(--ac)">Organised</span></h1>
<p>Save, search, group and back up your contacts from any device. No installation needed.</p>
<a class="btn a" href="#register">Get Started</a> <a class="btn o" href="#login">Login</a></div>
<div class="grid"><div class="stat"><small>Contact Groups</small><b>${GROUPS.length}</b></div>
<div class="stat"><small>Backup Formats</small><b>CSV &amp; JSON</b></div>
<div class="stat"><small>Safe Delete</small><b>Trash Bin</b></div></div>`;

V.login = () => `<div class="card auth"><h1>Welcome Back</h1><p class="sub">Login to your account</p><div id="e"></div>
<form id="f" novalidate><label>Email</label><input id="em" type="email"><label>Password</label>
<input id="pw" type="password"><br><br><button class="btn" style="width:100%">Login</button></form>
<p class="sub" style="margin-top:14px">New user? <a href="#register">Register here</a></p>
<p class="sub">Demo: demo@contacthub.com / Demo@1234 · admin@contacthub.com / Admin@123</p></div>`;

V.register = () => `<div class="card auth"><h1>Join ContactHub</h1><p class="sub">Create your free account</p><div id="e"></div>
<form id="f" novalidate><label>Full Name</label><input id="nm"><label>Email</label><input id="em" type="email">
<div class="row"><div><label>Password</label><input id="pw" type="password" placeholder="Min. 8 characters"></div>
<div><label>Confirm</label><input id="cp" type="password"></div></div><br>
<button class="btn" style="width:100%">Create Account</button></form></div>`;

B.login = () => $('#f').onsubmit = async e => {
  e.preventDefault(); const em = $('#em').value.trim(), pw = $('#pw').value;
  if (!MAIL.test(em) || pw.length < 6) { $('#e').innerHTML = msg(0, 'Enter a valid email and a password of at least 6 characters.'); return; }
  if (await DB.login(em, pw)) location.hash = 'dashboard'; else $('#e').innerHTML = msg(0, 'Invalid email or password. Please try again.');
};
B.register = () => $('#f').onsubmit = async e => {
  e.preventDefault(); const n = $('#nm').value, em = $('#em').value, pw = $('#pw').value; let er = '';
  if (n.trim().length < 2) er = 'Please enter your name.';
  else if (!MAIL.test(em.trim())) er = 'Enter a valid email address.';
  else if (pw.length < 8) er = 'Password must be at least 8 characters.';
  else if (pw !== $('#cp').value) er = 'Passwords do not match.';
  if (er) { $('#e').innerHTML = msg(0, er); return; }
  const r = await DB.register({ name: n, email: em, password: pw });
  $('#e').innerHTML = r.ok ? '<div class="al ok">Account created! <a href="#login">Click here to login</a></div>' : msg(0, r.msg);
  if (r.ok) $('#f').reset();
};

/* ---------- dashboard ---------- */
V.dashboard = u => {
  if (u.role === 'admin') {
    const s = DB.sysStats();
    return `<h1>Welcome, ${esc(u.name.split(' ')[0])}</h1><p class="sub">System overview</p><div class="grid">
    <div class="stat"><b>${s.users}</b><small>Registered Users</small></div>
    <div class="stat"><b>${s.contacts}</b><small>Total Contacts</small></div>
    <div class="stat"><b>${s.trash}</b><small>Contacts in Trash</small></div></div>`;
  }
  const s = DB.stats(u.id), recent = DB.list(u.id, { sort: 'recent' }).slice(0, 5);
  return `<h1>Welcome, ${esc(u.name.split(' ')[0])}</h1><p class="sub">Here is your contact overview</p>
  <div class="grid"><div class="stat"><b>${s.total}</b><small>Total Contacts</small></div>
  <div class="stat"><b>${s.favs}</b><small>Favourites</small></div>
  <div class="stat"><b>${s.trash}</b><small>In Trash</small></div></div>
  <div class="card"><b>Contacts by Group</b>${GROUPS.map(g => `<div class="gb"><span>${g}</span>
  <div class="meter"><i style="width:${s.total ? s.by[g] / s.total * 100 : 0}%"></i></div><b>${s.by[g]}</b></div>`).join('')}</div>
  <div class="card"><b>Recently Updated</b><div class="tw"><table><tr><th>Name</th><th>Phone</th><th>Group</th><th>Updated</th></tr>
  ${recent.map(c => `<tr><td>${esc(c.name)}</td><td>${esc(c.phone)}</td><td>${esc(c.group)}</td><td>${fmt(c.updated)}</td></tr>`).join('')
    || '<tr><td colspan="4">No contacts yet.</td></tr>'}</table></div></div>`;
};

/* ---------- contacts list ---------- */
V.contacts = () => `<h1>My Contacts</h1><p class="sub">Search, filter and manage your contacts</p><div id="m"></div>
<div class="card"><form id="f" class="fb"><div><label>Search</label><input id="q" placeholder="Name, number, email or city"></div>
<div><label>Group</label><select id="g"><option value="">All</option>${opts(GROUPS)}</select></div>
<div><label>Show</label><select id="v"><option value="">All</option><option value="1">Favourites</option></select></div>
<div><label>Sort</label><select id="s"><option value="name">Name</option><option value="recent">Recent</option></select></div>
<a class="btn" href="#form">+ Add</a></form></div>
<div class="card"><div class="tw"><table><thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Group</th><th>City</th><th>Actions</th></tr></thead>
<tbody id="tb"></tbody></table></div><p class="sub" id="cnt" style="margin:10px 0 0"></p></div>`;

B.contacts = u => {
  const draw = () => {
    const rs = DB.list(u.id, { q: $('#q').value, group: $('#g').value, fav: $('#v').value, sort: $('#s').value });
    $('#tb').innerHTML = rs.map(c => `<tr><td><span class="av">${esc(initials(c.name))}</span><b>${esc(c.name)}</b></td>
    <td>${esc(c.phone)}</td><td>${esc(c.email) || '—'}</td><td><span class="bd">${esc(c.group)}</span></td><td>${esc(c.city) || '—'}</td>
    <td><div class="acts"><button class="star ${c.fav ? 'on' : ''}" data-f="${esc(c.id)}" title="Favourite">${c.fav ? '★' : '☆'}</button>
    <a class="btn s" href="#form:${esc(c.id)}">Edit</a><button class="btn s d" data-d="${esc(c.id)}">Delete</button></div></td></tr>`).join('')
      || '<tr><td colspan="6">No contacts found.</td></tr>';
    $('#cnt').textContent = rs.length + ' contact(s) shown';
    document.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { DB.toggleFav(u.id, b.dataset.f); draw(); });
    document.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
      if (!confirm('Move this contact to trash?')) return;
      DB.remove(u.id, b.dataset.d); $('#m').innerHTML = msg(1, 'Contact moved to trash.'); draw();
    });
  };
  ['#q', '#g', '#v', '#s'].forEach(s => $(s).oninput = draw);
  $('#f').onsubmit = e => { e.preventDefault(); draw(); }; draw();
};

/* ---------- add / edit form ---------- */
V.form = (u, id) => {
  const c = id ? DB.get(u.id, id) : null;
  if (id && (!c || c.trashed)) return `<h1>Contact not found</h1><p class="sub"><a href="#contacts">Back to contacts</a></p>`;
  const x = c || { name: '', phone: '', email: '', group: 'Friends', city: '', notes: '', fav: false };
  return `<h1>${c ? 'Edit Contact' : 'Add Contact'}</h1><p class="sub">Fields marked * are required</p>
  <div class="card" style="max-width:560px"><div id="e"></div><form id="f" novalidate>
  <label>Name *</label><input id="n" value="${esc(x.name)}"><div class="row"><div><label>Phone *</label>
  <input id="p" value="${esc(x.phone)}" placeholder="10-digit mobile"></div><div><label>Group</label>
  <select id="g">${opts(GROUPS, x.group)}</select></div></div><label>Email</label><input id="em" type="email" value="${esc(x.email)}">
  <label>City</label><input id="ci" value="${esc(x.city)}"><label>Notes (max 200)</label><textarea id="no" rows="3">${esc(x.notes)}</textarea>
  <label class="ck"><input type="checkbox" id="fv" ${x.fav ? 'checked' : ''}>Mark as favourite</label><br>
  <button class="btn">${c ? 'Save Changes' : 'Add Contact'}</button> <a class="btn g" href="#contacts">Cancel</a></form></div>`;
};
B.form = (u, id) => { const f = $('#f'); if (!f) return;
  f.onsubmit = e => { e.preventDefault();
    const d = { name: $('#n').value, phone: $('#p').value, email: $('#em').value, group: $('#g').value,
                city: $('#ci').value, notes: $('#no').value, fav: $('#fv').checked };
    const r = id ? DB.update(u.id, id, d) : DB.add(u.id, d);
    if (!r.ok) { $('#e').innerHTML = msg(0, r.msg); return; }
    flash = msg(1, id ? 'Contact updated.' : 'Contact added.'); location.hash = 'contacts';
  };
};

/* ---------- trash ---------- */
V.trash = u => { const t = DB.trash(u.id); return `<h1>Trash</h1><p class="sub">Deleted contacts can be restored</p><div id="m"></div>
<div class="card"><div class="tw"><table><thead><tr><th>Name</th><th>Phone</th><th>Group</th><th>Actions</th></tr></thead><tbody>
${t.map(c => `<tr><td>${esc(c.name)}</td><td>${esc(c.phone)}</td><td>${esc(c.group)}</td><td><div class="acts">
<button class="btn s" data-r="${esc(c.id)}">Restore</button><button class="btn s d" data-p="${esc(c.id)}">Delete forever</button></div></td></tr>`).join('')
  || '<tr><td colspan="4">Trash is empty.</td></tr>'}</tbody></table></div>
${t.length ? '<br><button class="btn d" id="emp">Empty Trash</button>' : ''}</div>`; };
B.trash = u => {
  const done = (ok, t) => { flash = msg(ok, t); route(); };
  document.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const r = DB.restore(u.id, b.dataset.r); done(r.ok, r.ok ? 'Contact restored.' : r.msg); });
  document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { if (confirm('Delete permanently?')) { DB.purge(u.id, b.dataset.p); done(1, 'Contact deleted permanently.'); } });
  if ($('#emp')) $('#emp').onclick = () => { if (confirm('Empty the trash?')) done(1, DB.emptyTrash(u.id) + ' contact(s) deleted permanently.'); };
};

/* ---------- import / export ---------- */
V.tools = () => `<h1>Import &amp; Export</h1><p class="sub">Back up your contacts or bring them from another app</p><div id="m"></div>
<div class="card"><b>Export</b><p class="sub">Download all active contacts</p><button class="btn" id="xj">Export JSON</button> <button class="btn" id="xc">Export CSV</button></div>
<div class="card"><b>Import</b><p class="sub">Choose a CSV or JSON file (columns: name, phone, email, group, city, notes, fav)</p>
<input type="file" id="fl" accept=".csv,.json"><br><br><button class="btn" id="im">Import File</button></div>`;
B.tools = u => {
  const dl = (name, text, type) => { const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); };
  $('#xj').onclick = () => dl('contacts.json', DB.exportJSON(u.id), 'application/json');
  $('#xc').onclick = () => dl('contacts.csv', DB.exportCSV(u.id), 'text/csv');
  $('#im').onclick = async () => { const f = $('#fl').files[0];
    if (!f) { $('#m').innerHTML = msg(0, 'Please choose a file first.'); return; }
    const r = DB.importData(u.id, await f.text());
    $('#m').innerHTML = r.ok ? msg(1, `Imported ${r.added} contact(s); ${r.skipped} skipped (invalid or duplicate).`) : msg(0, r.msg);
  };
};

/* ---------- password / admin ---------- */
V.password = () => `<h1>Change Password</h1><p class="sub">Keep your account secure</p><div class="card" style="max-width:520px"><div id="e"></div>
<form id="f"><label>Current Password</label><input id="c" type="password"><label>New Password</label>
<input id="n" type="password" placeholder="Min. 8 characters"><label>Confirm New Password</label><input id="k" type="password">
<br><br><button class="btn">Save Password</button></form></div>`;
B.password = u => $('#f').onsubmit = async e => {
  e.preventDefault(); const n = $('#n').value; let er = '';
  if (n.length < 8) er = 'New password must be at least 8 characters.';
  else if (n !== $('#k').value) er = 'Passwords do not match.';
  else if (!await DB.changePw(u.id, $('#c').value, n)) er = 'Current password is incorrect.';
  $('#e').innerHTML = er ? msg(0, er) : msg(1, 'Password updated successfully.'); if (!er) $('#f').reset();
};
V.users = () => `<h1>All Users</h1><p class="sub">Registered accounts (admin only)</p><div id="m"></div><div class="card"><div class="tw"><table>
<thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th>Contacts</th><th>Action</th></tr></thead><tbody>
${DB.users().map(x => `<tr><td>${esc(x.id)}</td><td>${esc(x.name)}</td><td>${esc(x.email)}</td><td>${esc(x.role)}</td><td>${fmt(x.joined)}</td>
<td>${x.count}</td><td>${x.role === 'admin' ? '—' : `<button class="btn s d" data-u="${esc(x.id)}">Remove</button>`}</td></tr>`).join('')}</tbody></table></div></div>`;
B.users = u => document.querySelectorAll('[data-u]').forEach(b => b.onclick = () => {
  if (!confirm('Remove this user and all their contacts?')) return;
  const r = DB.removeUser(u.id, b.dataset.u); flash = msg(r.ok, r.ok ? 'User removed.' : r.msg); route();
});

/* ---------- router with login and role guards ---------- */
const PUB = ['home', 'login', 'register'], ADMIN = ['users'], USER = ['contacts', 'form', 'trash', 'tools'];
function route() {
  const [h, arg] = (location.hash || '#home').slice(1).split(':'); let v = V[h] ? h : 'home';
  const u = DB.user();
  if (!PUB.includes(v) && !u) { location.hash = 'login'; return; }
  if (ADMIN.includes(v) && u.role !== 'admin') { location.hash = 'dashboard'; return; }
  if (USER.includes(v) && u.role === 'admin') { location.hash = 'dashboard'; return; }
  const L = u ? (u.role === 'admin' ? [['dashboard', 'Dashboard'], ['users', 'Users'], ['password', 'Password']]
    : [['dashboard', 'Dashboard'], ['contacts', 'Contacts'], ['form', 'Add'], ['trash', 'Trash'], ['tools', 'Import/Export'], ['password', 'Password']])
    : [['home', 'Home'], ['login', 'Login'], ['register', 'Join']];
  $('#nav').innerHTML = '<b>Contact<span>Hub</span></b>' + L.map(([k, t]) => `<a href="#${k}" class="${k === v ? 'on' : ''}">${t}</a>`).join('')
    + (u ? '<a href="#" id="lo">Logout</a>' : '');
  if ($('#lo')) $('#lo').onclick = e => { e.preventDefault(); DB.logout(); location.hash = 'home'; };
  $('#app').innerHTML = V[v](u, arg);
  if (flash && $('#m')) $('#m').innerHTML = flash; flash = null;
  if (B[v]) B[v](u, arg); window.scrollTo(0, 0);
}
addEventListener('hashchange', route); route();
