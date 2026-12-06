/* ContactHub - data store and application controller (DB object) */
const K = 'contacthub_v1', S = 'contacthub_session';
const GROUPS = ['Family', 'Friends', 'Work', 'Other'];
const PHONE = /^[6-9]\d{9}$/, MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256',
  new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

const DB = {
  mem: null, sess: null,

  seed() {
    const t = this.iso(new Date());
    const c = (name, phone, email, group, city, fav) => ({ name, phone, email, group, city, fav, notes: '' });
    const demo = [
      c('Aarav Sharma', '9810012345', 'aarav@example.com', 'Friends', 'Noida', true),
      c('Priya Verma', '9899123456', 'priya.verma@example.com', 'Family', 'Delhi', true),
      c('Rohit Gupta', '9711098765', 'rohit@example.com', 'Work', 'Gurugram', false),
      c('Neha Singh', '9650011223', '', 'Friends', 'Meerut', false),
      c('Dr. Akanksha Verma', '9958887766', 'akanksha@example.com', 'Work', 'Noida', false)
    ];
    return {
      seq: demo.length,
      users: [
        { id: 'USR-1001', name: 'Demo User', email: 'demo@contacthub.com', salt: 'ch-demo',
          hash: 'e245724db3457c268a64d424f712b2d8f319f4e33740adf7982f81eb5b430b46', role: 'user', joined: t },
        { id: 'ADM-0001', name: 'Administrator', email: 'admin@contacthub.com', salt: 'ch-admin',
          hash: '5bfabc0e124337aa6640bf6e118f839b4982bc2bd3d0fe5bedc7343795f86db9', role: 'admin', joined: t }
      ],
      contacts: demo.map((x, i) => ({ id: 'C-' + (i + 1), uid: 'USR-1001', ...x,
        trashed: false, created: t, updated: t }))
    };
  },
  load() {
    if (this.mem) return this.mem;
    try { const r = localStorage.getItem(K); if (r) this.mem = JSON.parse(r); } catch (e) {}
    if (!this.mem) { this.mem = this.seed(); this.save(); }
    return this.mem;
  },
  save() { try { localStorage.setItem(K, JSON.stringify(this.mem)); } catch (e) {} },
  reset() { this.mem = null; try { localStorage.removeItem(K); } catch (e) {} },
  iso(d) { return d.toISOString().slice(0, 10); },

  /* ---------- authentication ---------- */
  async register(d) {
    const db = this.load(), email = (d.email || '').trim();
    if (db.users.some(u => u.email.toLowerCase() === email.toLowerCase()))
      return { ok: false, msg: 'An account with this email already exists.' };
    const salt = Math.random().toString(36).slice(2, 10);
    db.users.push({ id: 'USR-' + (1000 + db.users.length + 1), name: d.name.trim(), email,
      salt, hash: await sha(salt + d.password), role: 'user', joined: this.iso(new Date()) });
    this.save(); return { ok: true };
  },
  async login(e, p) {
    const u = this.load().users.find(x => x.email.toLowerCase() === (e || '').trim().toLowerCase());
    if (!u || u.hash !== await sha(u.salt + p)) return false;
    this.sess = u.id; try { sessionStorage.setItem(S, u.id); } catch (x) {} return true;
  },
  user() {
    let id = this.sess; try { id = sessionStorage.getItem(S) || id; } catch (x) {}
    return id ? this.load().users.find(u => u.id === id) || null : null;
  },
  logout() { this.sess = null; try { sessionStorage.clear(); } catch (x) {} },
  async changePw(id, cur, nw) {
    const u = this.load().users.find(x => x.id === id);
    if (!u || u.hash !== await sha(u.salt + cur)) return false;
    u.hash = await sha(u.salt + nw); this.save(); return true;
  },

  /* ---------- validation helpers ---------- */
  clean(d) {
    return {
      name: (d.name || '').trim().replace(/\s+/g, ' '),
      phone: (d.phone || '').replace(/[\s-]/g, '').replace(/^(\+91|0)/, ''),
      email: (d.email || '').trim(), group: d.group || 'Other',
      city: (d.city || '').trim(), notes: (d.notes || '').trim(), fav: !!d.fav
    };
  },
  check(uid, d, skip) {
    if (d.name.length < 2) return 'Name must have at least 2 characters.';
    if (!PHONE.test(d.phone)) return 'Enter a valid 10-digit mobile number.';
    if (d.email && !MAIL.test(d.email)) return 'Enter a valid email address.';
    if (!GROUPS.includes(d.group)) return 'Choose a valid group.';
    if (d.notes.length > 200) return 'Notes can have at most 200 characters.';
    if (this.load().contacts.some(c => c.uid === uid && !c.trashed && c.id !== skip && c.phone === d.phone))
      return 'A contact with this number already exists.';
    return '';
  },

  /* ---------- contact CRUD ---------- */
  get(uid, id) { return this.load().contacts.find(c => c.id === id && c.uid === uid) || null; },
  add(uid, raw) {
    const d = this.clean(raw), er = this.check(uid, d); if (er) return { ok: false, msg: er };
    const db = this.load(), t = this.iso(new Date());
    const c = { id: 'C-' + (++db.seq), uid, ...d, trashed: false, created: t, updated: t };
    db.contacts.push(c); this.save(); return { ok: true, c };
  },
  update(uid, id, raw) {
    const c = this.get(uid, id); if (!c || c.trashed) return { ok: false, msg: 'Contact not found.' };
    const d = this.clean(raw), er = this.check(uid, d, id); if (er) return { ok: false, msg: er };
    Object.assign(c, d, { updated: this.iso(new Date()) }); this.save(); return { ok: true, c };
  },
  toggleFav(uid, id) {
    const c = this.get(uid, id); if (!c) return false;
    c.fav = !c.fav; this.save(); return true;
  },
  list(uid, o = {}) {
    const q = (o.q || '').trim().toLowerCase();
    let r = this.load().contacts.filter(c => c.uid === uid && !c.trashed
      && (!o.group || c.group === o.group) && (!o.fav || c.fav)
      && (!q || [c.name, c.phone, c.email, c.city].some(f => f.toLowerCase().includes(q))));
    r.sort(o.sort === 'recent' ? (a, b) => b.updated.localeCompare(a.updated) || b.id.localeCompare(a.id)
                               : (a, b) => a.name.localeCompare(b.name));
    return r;
  },

  /* ---------- trash (soft delete) ---------- */
  remove(uid, id) {
    const c = this.get(uid, id); if (!c || c.trashed) return { ok: false, msg: 'Contact not found.' };
    c.trashed = true; this.save(); return { ok: true };
  },
  trash(uid) { return this.load().contacts.filter(c => c.uid === uid && c.trashed); },
  restore(uid, id) {
    const c = this.get(uid, id); if (!c || !c.trashed) return { ok: false, msg: 'Contact not found in trash.' };
    c.trashed = false;
    const er = this.check(uid, c, id);
    if (er) { c.trashed = true; return { ok: false, msg: 'Cannot restore: ' + er }; }
    this.save(); return { ok: true };
  },
  purge(uid, id) {
    const db = this.load(), i = db.contacts.findIndex(c => c.id === id && c.uid === uid && c.trashed);
    if (i < 0) return { ok: false, msg: 'Contact not found in trash.' };
    db.contacts.splice(i, 1); this.save(); return { ok: true };
  },
  emptyTrash(uid) {
    const db = this.load(), n = this.trash(uid).length;
    db.contacts = db.contacts.filter(c => !(c.uid === uid && c.trashed)); this.save(); return n;
  },

  /* ---------- statistics ---------- */
  stats(uid) {
    const all = this.list(uid), by = {}; GROUPS.forEach(g => by[g] = all.filter(c => c.group === g).length);
    return { total: all.length, favs: all.filter(c => c.fav).length, by, trash: this.trash(uid).length };
  },
  sysStats() {
    const db = this.load();
    return { users: db.users.filter(u => u.role === 'user').length,
             contacts: db.contacts.filter(c => !c.trashed).length, trash: db.contacts.filter(c => c.trashed).length };
  },
  users() {
    const db = this.load();
    return db.users.map(u => ({ ...u, count: db.contacts.filter(c => c.uid === u.id && !c.trashed).length }));
  },
  removeUser(adminId, id) {
    const db = this.load(), u = db.users.find(x => x.id === id);
    if (!u || u.role === 'admin' || id === adminId) return { ok: false, msg: 'This account cannot be removed.' };
    db.users = db.users.filter(x => x.id !== id); db.contacts = db.contacts.filter(c => c.uid !== id);
    this.save(); return { ok: true };
  },

  /* ---------- import / export ---------- */
  exportJSON(uid) {
    return JSON.stringify(this.list(uid).map(({ name, phone, email, group, city, notes, fav }) =>
      ({ name, phone, email, group, city, notes, fav })), null, 2);
  },
  exportCSV(uid) {
    const q = v => '"' + String(v).replace(/"/g, '""') + '"', h = ['name', 'phone', 'email', 'group', 'city', 'notes', 'fav'];
    return [h.join(',')].concat(this.list(uid).map(c => h.map(k => q(c[k])).join(','))).join('\n');
  },
  parseCSV(t) {
    const rows = []; let r = [], f = '', inq = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (inq) { if (ch === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else inq = false; } else f += ch; }
      else if (ch === '"') inq = true;
      else if (ch === ',') { r.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; r.push(f); rows.push(r); r = []; f = ''; }
      else f += ch;
    }
    if (f || r.length) { r.push(f); rows.push(r); }
    const h = (rows.shift() || []).map(x => x.trim().toLowerCase());
    return rows.filter(x => x.some(v => v.trim())).map(x => Object.fromEntries(h.map((k, i) => [k, x[i] || ''])));
  },
  importData(uid, text) {
    let rows;
    try { rows = text.trim().startsWith('[') ? JSON.parse(text) : this.parseCSV(text); }
    catch (e) { return { ok: false, msg: 'File format not recognised.' }; }
    if (!Array.isArray(rows) || !rows.length) return { ok: false, msg: 'No contacts found to import.' };
    let added = 0, skipped = 0;
    rows.forEach(x => { x.fav = x.fav === true || String(x.fav).toLowerCase() === 'true';
      this.add(uid, x).ok ? added++ : skipped++; });
    return { ok: true, added, skipped };
  }
};
