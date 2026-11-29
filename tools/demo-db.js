#!/usr/bin/env node
// Builds a FICTIONAL demo database for screenshots and demos: "Demo Company", 25 invented people, 5 departments,
// shifts, and 30 days of attendance with a realistic mix of on time, late, absent, overtime and forgotten sign-outs.
//
//   node demo-db.js                      writes %TEMP%\attendance-demo\demo.db (or DB_FILE if set)
//
// Safety: it refuses to write inside the app folder or to any file called attendance.db, and it deletes only its own
// demo file before rebuilding. Names are invented; phone numbers use the 555-01xx range reserved for fiction.
// The schema comes from the app itself (its server.js is loaded from a snapshot), so the data always matches the app.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { snapshot, APP_DIR, OUT } = require('./lib/app-snapshot');
// Demo clock (see lib/demo-clock.js): the data is built for the same fixed demo morning the capture uses.
if (!process.env.DEMO_OFFSET_MS) process.env.DEMO_OFFSET_MS = String(require('./lib/demo-clock').computeOffset());
require('./lib/demo-clock');

const DB_FILE = path.resolve(process.env.DB_FILE || path.join(os.tmpdir(), 'attendance-demo', 'demo.db'));
const TZ = 'Africa/Accra';   // UTC+0 all year, so local clock time = UTC here
const PIN = '2468';          // every demo account: fictional, documented

// ---------- safety ----------
const inside = (child, parent) => { const r = path.relative(parent, child); return r && !r.startsWith('..') && !path.isAbsolute(r); };
if (inside(DB_FILE, APP_DIR) || path.basename(DB_FILE).toLowerCase() === 'attendance.db') {
  console.error(`Refusing to write ${DB_FILE}: demo data never goes into the app folder or a file called attendance.db.`); process.exit(1);
}
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
for (const ext of ['', '-wal', '-shm']) fs.rmSync(DB_FILE + ext, { force: true });

// ---------- load the app's schema from a snapshot of its last commit ----------
const snap = snapshot();
process.env.DB_FILE = DB_FILE; process.env.TZ_NAME = TZ; process.env.ENV_FILE = path.join(OUT, 'no-such.env');
const app = require(path.join(snap.dir, 'server.js'));   // not run directly: no listen, no .env, just schema + migrations
const db = app.locals.db, b32enc = app.locals.totp.b32enc;

// ---------- helpers ----------
let seed = 20261129; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const hashPin = (pin, salt = crypto.randomBytes(16).toString('hex')) => salt + ':' + crypto.scryptSync(pin, salt, 32).toString('hex');
const put = (k, v) => db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, String(v));
const mins = s => { const [a, b] = s.split(':').map(Number); return a * 60 + b; };
const iso = (date, m) => new Date(Date.parse(date + 'T00:00:00Z') + m * 60e3).toISOString();
const dayStr = d => d.toISOString().slice(0, 10);
const now = new Date(), today = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now), nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
const audit = (at, actor, action, detail) => db.prepare('INSERT INTO audit(at,actor,action,detail) VALUES(?,?,?,?)').run(at, actor, action, JSON.stringify(detail));

// ---------- company ----------
put('company_name', 'Demo Company'); put('start', '08:00'); put('end', '17:00'); put('grace', 10);
put('auto_close_enabled', 1); put('auto_close_time', '23:59');

// neutral placeholder logo: a 256x256 PNG drawn here (no text, no real brand), stored the way the app stores an upload
function placeholderLogo() {
  const W = 256, raw = Buffer.alloc((W * 4 + 1) * W);
  for (let y = 0; y < W; y++) { raw[y * (W * 4 + 1)] = 0;
    for (let x = 0; x < W; x++) {
      const o = y * (W * 4 + 1) + 1 + x * 4, cx = x - 127.5, cy = y - 127.5, r = 40, inSq = Math.max(Math.abs(cx), Math.abs(cy)) < 110 && Math.hypot(Math.max(Math.abs(cx) - 70, 0), Math.max(Math.abs(cy) - 70, 0)) < r;
      const ring = Math.abs(Math.hypot(cx, cy) - 52) < 14, dot = Math.hypot(cx, cy) < 18;
      const c = !inSq ? [0, 0, 0, 0] : ring || dot ? [234, 242, 236, 255] : [15, 61, 42, 255];
      raw.set(c, o);
    } }
  const crc = buf => { let c, crcT = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; } let x = 0xFFFFFFFF; for (const b of buf) x = crcT[(x ^ b) & 255] ^ (x >>> 8); return (x ^ 0xFFFFFFFF) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(W, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', require('zlib').deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
db.prepare('INSERT INTO logo(id,mime,data,updated) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET mime=excluded.mime,data=excluded.data,updated=excluded.updated').run('image/png', placeholderLogo(), now.toISOString());

// ---------- departments and shifts ----------
const dept = {};
for (const [name, s, e, g] of [['Operations'], ['Front Desk'], ['Finance'], ['Warehouse', '07:00', '16:00', 5], ['Administration']])
  dept[name] = db.prepare('INSERT INTO departments(name,t_start,t_end,grace) VALUES(?,?,?,?)').run(name, s || null, e || null, g ?? null).lastInsertRowid;
const shift = Object.fromEntries(db.prepare('SELECT id,name,t_start,t_end,grace FROM shifts').all().map(r => [r.name, r]));   // the app seeds Morning and Afternoon
const deptHours = { Warehouse: { start: '07:00', end: '16:00', grace: 5 } };

// ---------- people (invented names; phones in the fictional 555-01xx range) ----------
const people = [
  ['Abena Asare', 'admin', 'Administration'], ['Kwame Ofori', 'hr', 'Administration'], ['Esi Quaye', 'manager', 'Operations'], ['Yaw Darko', 'manager', 'Front Desk'],
  ['Adjoa Nyarko', 'staff', 'Operations'], ['Kojo Appiah', 'staff', 'Operations'], ['Akua Frimpong', 'staff', 'Operations'], ['Kwesi Bediako', 'staff', 'Operations'],
  ['Afua Ampofo', 'staff', 'Front Desk', 'Morning'], ['Kofi Tetteh', 'staff', 'Front Desk', 'Afternoon'], ['Ama Sarpong', 'staff', 'Front Desk', 'Morning'], ['Yaa Opoku', 'staff', 'Front Desk', 'Afternoon'],
  ['Fiifi Acquah', 'staff', 'Finance'], ['Selorm Agbeko', 'staff', 'Finance'], ['Dzifa Kpodo', 'manager', 'Finance'], ['Naa Lamptey', 'staff', 'Finance'],
  ['Nii Okine', 'manager', 'Warehouse'], ['Elikem Dogbe', 'staff', 'Warehouse'], ['Sena Ahiable', 'staff', 'Warehouse'], ['Mawuli Fiagbe', 'staff', 'Warehouse'],
  ['Daniel Ankrah', 'staff', 'Warehouse'], ['Grace Adomako', 'staff', 'Administration'], ['Samuel Boadu', 'staff', 'Operations'], ['Priscilla Amoah', 'staff', 'Front Desk', 'Morning'],
  ['Linda Addai', 'staff', 'Administration'],
];
const TOTP_SECRET = b32enc(crypto.createHash('sha256').update('demo-company-totp').digest().subarray(0, 20));
const staff = people.map(([name, role, dname, shiftName], i) => {
  const n = String(i + 1).padStart(3, '0'), phone = '20255501' + String(i + 1).padStart(2, '0');
  const id = db.prepare('INSERT INTO staff(name,phone,pin_hash,role,dept_id,staff_code,shift_id,email,email_verified) VALUES(?,?,?,?,?,?,?,?,0)')
    .run(name, phone, hashPin(PIN), role, dept[dname], 'DEM-' + n, shiftName ? shift[shiftName].id : null, null).lastInsertRowid;
  if (role === 'admin' || role === 'hr') db.prepare('UPDATE staff SET totp_secret=?,totp_enabled=1 WHERE id=?').run(TOTP_SECRET, id);
  if (i % 4 === 1) db.prepare('UPDATE staff SET birth_month=?,birth_day=? WHERE id=?').run(between(1, 12), between(1, 28), id);
  return { id, name, role, dname, shiftName, code: 'DEM-' + n };
});
const admin = staff[0], hr = staff[1];

// ---------- 30 days of attendance ----------
const hoursFor = s => s.shiftName ? { start: shift[s.shiftName].t_start, end: shift[s.shiftName].t_end, grace: 10 } : deptHours[s.dname] || { start: '08:00', end: '17:00', grace: 10 };
const ins = db.prepare('INSERT INTO attendance(staff_id,date,time_in,time_out,hours,shift_id,review,edited) VALUES(?,?,?,?,?,?,?,?)');
const flagged = [];
const SCAN_DEMO = staff.find(s => s.name === 'Yaa Opoku');   // Afternoon shift (11:00), so a 10:52 sign-in is on time   // left unsigned today so the capture can show a real sign-in
for (let k = 30; k >= 0; k--) {
  const d = new Date(Date.parse(today + 'T00:00:00Z') - k * 864e5), date = dayStr(d), wd = d.getUTCDay();
  if (k > 0 && (wd === 0 || wd === 6)) continue;   // weekdays, plus today whatever day it is (so the live screens have data)
  for (const s of staff) {
    if (k === 0 && s === SCAN_DEMO) continue;
    const H = hoursFor(s), st = mins(H.start), en = mins(H.end), r = rnd();
    if (r < 0.07) continue;                                                   // absent
    const tin = r < 0.17 ? st + H.grace + between(2, 40) : st + between(-20, H.grace - 2);   // ~10% late
    let tout = rnd() < 0.15 ? en + between(45, 150) : en + between(-10, 20);  // ~15% overtime
    let review = 0;
    if (k > 0 && rnd() < 0.02) { tout = null; review = 1; }                   // forgotten sign-out, flagged "needs review"
    if (k === 0) { if (tin > nowMin) continue; if (tout != null && tout > nowMin) tout = null; }
    const hours = tout == null ? null : Math.round((tout - tin) / 60 * 100) / 100;
    ins.run(s.id, date, iso(date, tin), tout == null ? null : iso(date, tout), hours, s.shiftName ? shift[s.shiftName].id : null, review, 0);
    if (review) flagged.push({ s, date, tin });
  }
}

// ---------- corrections ----------
const corr = db.prepare('INSERT INTO corrections(staff_id,date,time_in,time_out,reason,status,created,decided_by,decided_at,note) VALUES(?,?,?,?,?,?,?,?,?,?)');
const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
flagged.filter(f => f.s.role === 'staff').slice(0, 3).forEach(({ s, date, tin }, i) => corr.run(s.id, date, hm(tin), hm(mins(hoursFor(s).end) + 5 * i), ['Phone battery died before I could scan out.', 'Left with a delivery and forgot to scan.', 'The entrance screen was off when I left.'][i], 'pending', iso(date, 23 * 60), null, null, null));
const past = dayStr(new Date(Date.parse(today) - 9 * 864e5));
corr.run(staff[6].id, past, '08:05', '17:02', 'Signed in at the side entrance; the code did not load.', 'approved', iso(past, 18 * 60), staff[2].id, iso(past, 19 * 60), 'Confirmed with the team.');

// ---------- audit trail (actions and shapes as the app writes them; no PINs, codes or addresses) ----------
const at = (daysAgo, m) => new Date(Date.parse(today) - daysAgo * 864e5 + m * 60e3).toISOString();
audit(at(29, 9 * 60), admin.id, 'enable_2fa', {});
audit(at(29, 9 * 60 + 20), admin.id, 'settings', { start: '08:00', end: '17:00', grace: 10 });
audit(at(29, 9 * 60 + 25), admin.id, 'set_logo', {});
for (const n of ['Operations', 'Front Desk', 'Finance', 'Warehouse', 'Administration']) audit(at(29, 9 * 60 + 30), hr.id, 'create_department', { name: n });
staff.slice(2).forEach((s, i) => audit(at(28, 10 * 60 + i), hr.id, 'upsert_staff', { phone: '20255501' + String(i + 3).padStart(2, '0'), role: s.role, dept_id: dept[s.dname], staff_code: s.code }));
audit(at(14, 11 * 60), staff[3].id, 'set_roster', { id: staff[9].id, week: dayStr(new Date(Date.parse(today) - 14 * 864e5)), shift: shift.Afternoon.id });
audit(at(9, 19 * 60), staff[2].id, 'approve_correction', { id: 4, staff_id: staff[6].id, date: past, requested: { time_in: '08:05', time_out: '17:02' }, note: 'Confirmed with the team.' });
audit(at(7, 16 * 60), hr.id, 'export_report', { format: 'xlsx', from: today.slice(0, 7) + '-01', to: today, dept: 'All departments' });
audit(at(5, 8 * 60 + 40), staff[16].id, 'edit_attendance', { staff_id: staff[19].id, date: dayStr(new Date(Date.parse(today) - 5 * 864e5)), time_in: '07:02', time_out: '16:05' });
audit(at(3, 17 * 60), staff[14].id, 'export_report', { format: 'pdf', from: today.slice(0, 7) + '-01', to: today, dept: 'Finance' });
audit(at(1, 0), null, 'auto_flag_review', { date: dayStr(new Date(Date.parse(today) - 864e5)), count: 1 });

// ---------- today's daily-message cards count as already seen, so screens open on the work itself ----------
const monthKey = require(path.join(snap.dir, 'engagement.js')).monthKey(today);
const seen = db.prepare('INSERT OR IGNORE INTO engage_seen(staff_id,kind,key) VALUES(?,?,?)');
for (const s of staff) { for (const k of ['daily', 'monday', 'friday', 'birthday']) seen.run(s.id, k, today); seen.run(s.id, 'monthly', monthKey); }

// ---------- output ----------
const kiosk = db.prepare("SELECT value FROM settings WHERE key='kiosk_key'").get().value;
const counts = db.prepare('SELECT COUNT(*) n, SUM(time_out IS NULL) open, SUM(review) review FROM attendance').get();
db.close();
const creds = { db_file: DB_FILE, demo_offset_ms: +process.env.DEMO_OFFSET_MS, demo_now: new Date().toISOString(), app_commit: snap.sha, pin: PIN, totp_secret: TOTP_SECRET, kiosk_key: kiosk, admin: admin.code, hr: hr.code, manager: staff[2].code, scan_demo: SCAN_DEMO.code, note: 'Fictional demo accounts only.' };
fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, 'demo-credentials.json'), JSON.stringify(creds, null, 2));
console.log(`Demo database: ${DB_FILE}\n  app commit ${snap.sha}, ${staff.length} people, ${Object.keys(dept).length} departments, ${counts.n} attendance records (${counts.review} flagged for review)\n  sign in as ${admin.code} (admin, two-step code from totp_secret) or ${SCAN_DEMO.code} (staff), PIN ${PIN}\n  details: tools/.out/demo-credentials.json`);
