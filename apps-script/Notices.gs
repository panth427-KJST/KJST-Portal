/**
 * KJST Portal – ระบบแจ้งเตือนประกาศสำคัญ (กระดิ่งหน้าแรก)
 *
 *  GET  ?action=notices   (สาธารณะ) ส่งเฉพาะประกาศที่เผยแพร่และอยู่ในช่วงเวลาแสดง ณ ตอนนี้
 *                          ประกาศอัตโนมัติ (เวลาเรียนต่ำกว่าเกณฑ์) ส่งเป็นจำนวนรายระดับ/รายห้องเท่านั้น ไม่ส่งรายชื่อนักเรียน
 *  POST {action, idToken}  (ผู้ดูแล) หน้า admin.html บน GitHub Pages ลงชื่อเข้าใช้ด้วย Google @kjst.ac.th
 *                          ตรวจ ID token กับ Google แล้วตรวจสิทธิ์จาก Staff_Master (staff_type / position)
 *
 *  ที่เก็บประกาศ: สเปรดชีต "KJST Portal – ประกาศแจ้งเตือน" (สร้างให้อัตโนมัติครั้งแรก เจ้าของ = ผู้ deploy)
 *                 รหัสไฟล์เก็บใน Script Properties: NOTICES_ID · ห้ามแชร์ไฟล์ให้ผู้อื่น
 *
 *  ครั้งแรกหลัง clasp push: เปิด editor → Run > setupNotices (อนุญาตสิทธิ์ใหม่) → Deploy > New version
 */
const ATT_ID = '1KFVE1AenbfaRiAWxRefoU9xIR8b0fKgMZ4RReMnruhw';     // แบบรายงานการมาเรียน (E-Attendance) 2-2569
const STAFF_ID = '1dfdj6Mnd_Z7QA6Cf7gS1uK5rBSFO__MWMX4ikwjDhXU';   // Staff_Master (อ่านอย่างเดียว ไม่ส่งออกข้อมูลใด ๆ)
const GOOGLE_CLIENT_ID = '387152732131-gfk59erhm4uivcmi026n6qdnnr48uufd.apps.googleusercontent.com';
const SCHOOL_DOMAIN = 'kjst.ac.th';

/** ผู้มีสิทธิ์จัดการประกาศ: ตรงเงื่อนไขข้อใดข้อหนึ่ง (และ is_active) */
const NOTICE_ADMIN = {
  staffTypes: ['ผู้บริหาร'],            // staff_type
  positions: ['หัวหน้ากลุ่ม'],          // position (คั่นด้วย , ได้หลายตำแหน่ง · ต้องตรงทั้งคำ ไม่รวม "หัวหน้ากลุ่มสาระ")
  emails: ['panth427@kjst.ac.th']        // เพิ่มรายบุคคลได้
};

const N_HEAD = ['id', 'title', 'body', 'level', 'kind', 'source', 'threshold', 'showWhen', 'start', 'end',
  'cond', 'repeat', 'linkText', 'link', 'ring', 'status', 'version', 'createdBy', 'updatedBy', 'updatedAt'];
const N_LEVELS = { urgent: 1, imp: 1, info: 1 };
const N_CONDS = { ack: 1, always: 1, repeat: 1 };
const N_REPEATS = { daily: 1, weekly: 1, change: 1 };
const N_STATUS = { draft: 1, published: 1, archived: 1 };
const TZ = 'Asia/Bangkok';

/* ---------- ที่เก็บ ---------- */
function noticesBook_() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('NOTICES_ID');
  if (id) return SpreadsheetApp.openById(id);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    id = props.getProperty('NOTICES_ID');
    if (id) return SpreadsheetApp.openById(id);
    const ss = SpreadsheetApp.create('KJST Portal – ประกาศแจ้งเตือน');
    const sh = ss.getSheets()[0].setName('Notices');
    sh.getRange(1, 1, 1000, N_HEAD.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, N_HEAD.length).setValues([N_HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
    const now = nowText_();
    sh.appendRow(N_HEAD.map(k => ({
      id: 'ATT80', title: 'นักเรียนมีเวลาเรียนต่ำกว่าร้อยละ 80',
      body: 'ขอให้ครูที่ปรึกษาติดตามนักเรียนและแจ้งผู้ปกครอง เพื่อป้องกันนักเรียนไม่มีสิทธิ์สอบ (มส.)',
      level: 'urgent', kind: 'auto', source: 'ATT_LOW', threshold: '80', showWhen: 'any',
      start: '2026-12-21 07:00', end: '2027-02-26 17:00', cond: 'repeat', repeat: 'change',
      linkText: 'ดูรายชื่อในระบบเช็กชื่อ', link: 'https://docs.google.com/spreadsheets/d/' + ATT_ID + '/edit#gid=1792444352',
      ring: 'Y', status: 'published', version: '1', createdBy: 'setup', updatedBy: 'setup', updatedAt: now
    })[k]));
    const lg = ss.insertSheet('Log');
    lg.getRange(1, 1, 1, 5).setValues([['เวลา', 'ผู้ดำเนินการ', 'คำสั่ง', 'id', 'หัวข้อ']]).setFontWeight('bold');
    lg.setFrozenRows(1);
    props.setProperty('NOTICES_ID', ss.getId());
    return ss;
  } finally { lock.releaseLock(); }
}
function nowText_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function readNotices_() {
  const sh = noticesBook_().getSheetByName('Notices');
  const v = sh.getDataRange().getDisplayValues(); const h = v.shift();
  return v.map((r, i) => { const o = { _row: i + 2 }; h.forEach((k, j) => o[k] = String(r[j] || '').trim()); return o; }).filter(o => o.id);
}

/** Run ครั้งแรกใน editor เพื่ออนุญาตสิทธิ์และสร้างไฟล์ประกาศ */
function setupNotices() {
  const ss = noticesBook_();
  Logger.log('ไฟล์ประกาศ: ' + ss.getUrl());
  Logger.log(JSON.stringify(attLow_(80, true)).slice(0, 400));
}

/** นับเวลาเรียนวันละครั้ง (ใช้เวลาราว 40 วินาที) เก็บผลไว้ให้หน้าแรกอ่านทันที · ทำงานจาก trigger ทุกวันหลัง 08:30 น. */
function warmNotices() {
  const ths = {};
  readNotices_().forEach(n => { if (n.kind === 'auto' && n.source === 'ATT_LOW' && n.status === 'published') ths[Number(n.threshold) || 80] = 1; });
  Object.keys(ths).forEach(t => attLow_(Number(t), true));
  CacheService.getScriptCache().remove('notices_pub');
}
/** Run ครั้งเดียวใน editor: ตั้งให้ warmNotices ทำงานทุกวันหลัง 08:30 น. (หลังครูเช็กชื่อเช้าเสร็จ · Google เลือกเวลาให้ราว 08:30–09:00 น.) */
function installNoticeTrigger() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'warmNotices').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('warmNotices').timeBased().everyDays(1).atHour(8).nearMinute(45).inTimezone(TZ).create();
  warmNotices();
  Logger.log('ตั้งให้นับเวลาเรียนทุกวันหลัง 08:30 น. แล้ว');
}

/* ---------- สาธารณะ ---------- */
function noticesBody_() {
  const c = CacheService.getScriptCache();
  let body = c.get('notices_pub');
  if (!body) { body = JSON.stringify(publicNotices_()); try { c.put('notices_pub', body, 300); } catch (x) {} }
  return body;
}

function publicNotices_() {
  const now = nowText_(), today = now.slice(0, 10);
  const list = [];
  readNotices_().forEach(n => {
    if (n.status !== 'published') return;
    if (n.start && n.start > now) return;
    if (n.end && n.end < now) return;
    const o = shapeNotice_(n, today);
    if (o) list.push(o);
  });
  const rank = { urgent: 0, imp: 1, info: 2 };
  list.sort((a, b) => (rank[a.lv] - rank[b.lv]) || (a.start < b.start ? 1 : -1));
  return { updated: new Date().toISOString(), source: 'live', notices: list };
}

/** แปลงแถวเป็นข้อมูลที่ส่งให้หน้าเว็บ (ไม่มีอีเมลผู้สร้าง/ผู้แก้) · คืน null ถ้าไม่ต้องแสดง */
function shapeNotice_(n, today) {
  const o = { id: n.id, v: n.version || '1', lv: N_LEVELS[n.level] ? n.level : 'info', t: n.title, b: n.body,
    lt: n.linkText, link: /^https:\/\//.test(n.link) ? n.link : '', ring: n.ring !== 'N', cond: N_CONDS[n.cond] ? n.cond : 'ack',
    start: n.start, end: n.end };
  if (n.kind === 'auto') {
    if (n.source === 'ATT_LOW') {
      const d = attLow_(Number(n.threshold) || 80);
      if (n.showWhen !== 'always' && !d.low) return null;
      o.data = Object.assign({ type: 'ATT_LOW', th: Number(n.threshold) || 80 }, d);
    } else return null;
  }
  let key = o.id + '@' + o.v;
  if (o.cond === 'repeat') {
    const r = n.repeat || 'daily';
    if (r === 'daily') key += '#' + today;
    else if (r === 'weekly') key += '#' + mondayOf_(today);
    else if (r === 'change' && o.data && o.data.ids) o.ids = o.data.ids;   // เตือนใหม่เฉพาะเมื่อมีนักเรียนเพิ่มเข้ามาในรายการ (หน้าเว็บเทียบกับที่เคยรับทราบ)
    o.repeat = r;
  }
  if (o.data) delete o.data.ids;
  o.key = o.cond === 'always' ? '' : key;
  return o;
}
function mondayOf_(iso) {
  const p = iso.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2]);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
}

/** นับนักเรียนที่การมาเรียน (คอลัมน์ D ของชีตแต่ละห้อง) ต่ำกว่าเกณฑ์ · ส่งเฉพาะจำนวน
 *  ids = รหัสแฮชของนักเรียนแต่ละคน (เกลือลับ + ห้อง + เลขประจำตัว) ใช้เทียบว่ามีคนเพิ่มใหม่หรือไม่ ย้อนกลับเป็นตัวตนไม่ได้
 *  ผลเก็บใน Script Properties (นับใหม่วันละครั้งจาก warmNotices) */
function attLow_(th, fresh) {
  const props = PropertiesService.getScriptProperties(), k = 'ATT_LOW_' + th;
  if (!fresh) { const v = props.getProperty(k); if (v) return JSON.parse(v); }
  let salt = props.getProperty('ATT_SALT');
  if (!salt) { salt = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('ATT_SALT', salt); }
  const ss = SpreadsheetApp.openById(ATT_ID);
  let total = 0, low = 0; const by = {}, cls = [], ids = [];
  ss.getSheets().forEach(sh => {
    const name = sh.getName(); if (!/^ม\.\d\/\d+$/.test(name)) return;
    const last = sh.getLastRow(); if (last < 2) return;
    let n = 0;
    sh.getRange(2, 2, last - 1, 3).getDisplayValues().forEach(r => {
      const m = String(r[2]).trim().match(/^([\d.]+)\s*%$/); if (!m) return;
      total++;
      if (Number(m[1]) < th) {
        n++;
        const h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + name + '|' + String(r[0]).trim() + '|' + String(r[1]).trim(), Utilities.Charset.UTF_8);
        ids.push(h.slice(0, 6).map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join(''));
      }
    });
    const g = name.split('/')[0]; by[g] = (by[g] || 0) + n; low += n;
    if (n) cls.push([name, n]);
  });
  const key = s => s.replace(/\D+/g, ' ').trim().split(' ').map(x => ('00' + x).slice(-2)).join('');
  cls.sort((a, b) => key(a[0]) < key(b[0]) ? -1 : 1);
  const out = { total: total, low: low, by: Object.keys(by).sort().map(g => [g, by[g]]), cls: cls, ids: ids.sort(), at: nowText_() };
  try { props.setProperty(k, JSON.stringify(out)); } catch (x) {}
  return out;
}

/* ---------- ผู้ดูแล (POST) ---------- */
function doPost(e) {
  let p = {};
  try { p = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (x) { return jsonOut_({ ok: false, error: 'คำขอไม่ถูกต้อง' }); }
  try {
    const u = adminUser_(p.idToken);
    let data;
    if (p.action === 'me') data = { user: u };
    else if (p.action === 'list') data = { user: u, rows: readNotices_().map(adminShape_), now: nowText_() };
    else if (p.action === 'save') data = { row: adminShape_(saveNotice_(u, p.notice || {})) };
    else if (p.action === 'preview') data = { notice: previewNotice_(p.notice || {}) };
    else throw new Error('ไม่รู้จักคำสั่ง');
    return jsonOut_({ ok: true, data: data });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message || err), code: err && err.code || 'SERVER' });
  }
}
function jsonOut_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function nErr_(code, msg) { const e = new Error(msg); e.code = code; return e; }

function adminUser_(tok) {
  tok = String(tok || '');
  if (!tok) throw nErr_('AUTH', 'กรุณาลงชื่อเข้าใช้ด้วยบัญชี @' + SCHOOL_DOMAIN);
  const c = CacheService.getScriptCache();
  const ck = 'adm_' + Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, tok).map(b => ((b + 256) % 256).toString(16)).join('').slice(0, 40);
  const hit = c.get(ck); if (hit) return JSON.parse(hit);
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(tok), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw nErr_('AUTH', 'การลงชื่อเข้าใช้หมดอายุ กรุณาลงชื่อเข้าใช้ใหม่');
  const t = JSON.parse(res.getContentText());
  const email = String(t.email || '').toLowerCase();
  if (t.aud !== GOOGLE_CLIENT_ID) throw nErr_('AUTH', 'Client ID ไม่ตรงกับที่ตั้งค่าไว้');
  if (['accounts.google.com', 'https://accounts.google.com'].indexOf(t.iss) < 0) throw nErr_('AUTH', 'ผู้ออก token ไม่ถูกต้อง');
  if (String(t.email_verified) !== 'true' || t.hd !== SCHOOL_DOMAIN || !email.endsWith('@' + SCHOOL_DOMAIN)) throw nErr_('AUTH', 'ใช้ได้เฉพาะบัญชี @' + SCHOOL_DOMAIN);
  if (Number(t.exp) * 1000 < Date.now()) throw nErr_('AUTH', 'การลงชื่อเข้าใช้หมดอายุ กรุณาลงชื่อเข้าใช้ใหม่');
  const u = staffAdmin_(email);
  if (!u) throw nErr_('PERM', email + ' ไม่มีสิทธิ์จัดการประกาศ (เฉพาะผู้บริหารและหัวหน้ากลุ่มบริหาร)');
  const left = Math.max(60, Math.min(600, Math.floor(Number(t.exp) - Date.now() / 1000)));
  c.put(ck, JSON.stringify(u), left);
  return u;
}
/** อ่าน Staff_Master เฉพาะคอลัมน์ที่ใช้ตัดสินสิทธิ์ (ไม่อ่าน/ไม่ส่งรหัสผ่าน) */
function staffAdmin_(email) {
  const sh = SpreadsheetApp.openById(STAFF_ID).getSheetByName('Staff_Master');
  const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const col = k => h.indexOf(k);
  const need = ['email', 'prefix', 'first_name', 'last_name', 'display_name', 'staff_type', 'position', 'is_active'];
  const idx = need.map(col);
  const rows = sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), sh.getLastColumn()).getDisplayValues();
  const r = rows.map(x => { const o = {}; need.forEach((k, i) => o[k] = idx[i] >= 0 ? String(x[idx[i]]).trim() : ''); return o; })
    .find(o => o.email.toLowerCase() === email && !/^(false|n|no|0|ไม่)$/i.test(o.is_active));
  const listed = NOTICE_ADMIN.emails.map(x => x.toLowerCase()).indexOf(email) >= 0;
  if (!r && !listed) return null;
  const pos = r ? r.position.split(',').map(s => s.trim()) : [];
  const ok = listed || NOTICE_ADMIN.staffTypes.indexOf(r.staff_type) >= 0 || pos.some(p => NOTICE_ADMIN.positions.indexOf(p) >= 0);
  if (!ok) return null;
  const name = r ? (r.display_name || (r.prefix + r.first_name + ' ' + r.last_name).trim()) : email;
  return { email: email, name: name, role: r ? (r.staff_type === 'ผู้บริหาร' ? r.position || 'ผู้บริหาร' : 'หัวหน้ากลุ่มบริหาร') : 'ผู้ดูแลระบบ' };
}

function adminShape_(n) { const o = {}; N_HEAD.forEach(k => o[k] = n[k] || ''); return o; }

function cleanNotice_(x) {
  const s = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
  const dt = v => { v = s(v, 16).replace('T', ' '); if (v && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(v)) throw nErr_('INPUT', 'รูปแบบวันเวลาไม่ถูกต้อง'); return v; };
  const o = {
    title: s(x.title, 120), body: s(x.body, 1200),
    level: N_LEVELS[x.level] ? x.level : 'imp', kind: x.kind === 'auto' ? 'auto' : 'text',
    source: x.kind === 'auto' ? 'ATT_LOW' : '', threshold: x.kind === 'auto' ? String(Math.min(100, Math.max(1, Number(x.threshold) || 80))) : '',
    showWhen: x.showWhen === 'always' ? 'always' : 'any', start: dt(x.start), end: dt(x.end),
    cond: N_CONDS[x.cond] ? x.cond : 'ack', repeat: N_REPEATS[x.repeat] ? x.repeat : '',
    linkText: s(x.linkText, 60), link: s(x.link, 500), ring: x.ring === 'N' ? 'N' : 'Y',
    status: N_STATUS[x.status] ? x.status : 'draft'
  };
  if (!o.title) throw nErr_('INPUT', 'กรุณากรอกหัวข้อ');
  if (o.link && !/^https:\/\/[^\s"<>]+$/.test(o.link)) throw nErr_('INPUT', 'ลิงก์ต้องขึ้นต้นด้วย https://');
  if (o.start && o.end && o.end < o.start) throw nErr_('INPUT', 'วันสิ้นสุดต้องอยู่หลังวันเริ่ม');
  if (o.cond === 'repeat' && !o.repeat) o.repeat = 'daily';
  if (o.cond !== 'repeat') o.repeat = '';
  return o;
}

function saveNotice_(u, x) {
  const o = cleanNotice_(x);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const ss = noticesBook_(), sh = ss.getSheetByName('Notices');
    const rows = readNotices_(), now = nowText_();
    let row = x.id ? rows.find(r => r.id === String(x.id)) : null;
    if (x.id && !row) throw nErr_('NOTFOUND', 'ไม่พบประกาศนี้');
    let act;
    if (row) {
      const changed = ['title', 'body', 'level', 'threshold'].some(k => String(row[k]) !== String(o[k]));
      o.version = String((Number(row.version) || 1) + (changed || x.bump ? 1 : 0));
      Object.assign(row, o, { updatedBy: u.email, updatedAt: now });
      sh.getRange(row._row, 1, 1, N_HEAD.length).setValues([N_HEAD.map(k => row[k] || '')]);
      act = o.status === 'archived' ? 'ARCHIVE' : 'UPDATE';
    } else {
      row = Object.assign({ id: 'N' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') }, o,
        { version: '1', createdBy: u.email, updatedBy: u.email, updatedAt: now });
      sh.appendRow(N_HEAD.map(k => row[k] || ''));
      act = 'CREATE';
    }
    ss.getSheetByName('Log').appendRow([now, u.email, act + ' · ' + row.status, row.id, row.title]);
    CacheService.getScriptCache().remove('notices_pub');
    return row;
  } finally { lock.releaseLock(); }
}

function previewNotice_(x) {
  const o = cleanNotice_(Object.assign({}, x, { status: 'published' }));
  return shapeNotice_(Object.assign({ id: x.id || 'PREVIEW', version: '0' }, o, { showWhen: 'always' }), nowText_().slice(0, 10));
}
