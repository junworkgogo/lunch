/* FOODJUN 專屬密碼登入，Vercel relay/api/pass.js（2026-12-09）
 * 只用 fetch／Web Crypto（crypto.subtle）／btoa，不需要任何套件；同一份程式碼可以在瀏覽器裡用假 fetch 測。
 * Server env：FIREBASE_SERVICE_ACCOUNT＝Firebase「服務帳戶」金鑰 JSON 整段（必須是 lunch-8ebca 專案的）。
 * POST JSON { op, ... }：
 *   roster                         → { people:[{uid,name,department,avatar}] }（有設密碼的人，登入畫面用）
 *   login  { uid, password }       → { token, mustChange }（token＝Firebase custom token，前端 signInWithCustomToken）
 *   status  Bearer 本人 idToken     → { has, setAt, setBy, mustChange }
 *   set     Bearer 本人 idToken { password } → { ok }
 *   reset   Bearer 最高管理者 idToken { uid } → { ok, temp, name }（臨時密碼，對方登入後要改；只限 administration/ownerUid）
 *   remove  Bearer 最高管理者 idToken { uid } → { ok, name }（刪除會員；還有進行中的團會擋下來。只限 administration/ownerUid）
 *   health                         → { ok, configured }
 * 資料（只有服務帳戶讀寫得到；資料庫規則根層不給前端讀寫）：
 *   passwordAuth/<uid>   = { v, iter, salt, hash, setAt, setBy:'self'|'admin', mustChange, fail, lockUntil }
 *   passwordRoster/<uid> = { name, department, avatar(0–6), avatarImage(data URL), at }
 * 會員資料來源：members/<uid>（name、department、avatar、avatarImage）；members 沒有這個人＝不能用密碼登入。
 */
'use strict';
const ORIGIN = 'https://junworkgogo.github.io';
const FIREBASE_KEY = 'AIzaSyCLzpiNkFesQYvTiS9e9Jh4fMVRr6riQ74'; // Firebase client config, not secret
const PROJECT_ID = 'lunch-8ebca';
const DB = 'https://lunch-8ebca-default-rtdb.asia-southeast1.firebasedatabase.app/';
const ITER = 310000;               // PBKDF2-SHA256 次數
const MIN_LEN = 6, MAX_LEN = 64;   // 密碼長度
const MAX_FAIL = 5, LOCK_MS = 10 * 60 * 1000; // 連錯 5 次鎖 10 分鐘
const UID_RE = /^[A-Za-z0-9_-]{1,160}$/;
const TEMP_CHARS = 'abcdefghjkmnpqrstuvwxyz23456789';
const enc = new TextEncoder();

let fetchImpl = (url, opt) => fetch(url, opt);
let nowImpl = () => Date.now();

function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
function b64url(bytes) { return b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function b64urlJson(o) { return b64url(enc.encode(JSON.stringify(o))); }
function unb64(s) { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
function rand(n) { const u = new Uint8Array(n); crypto.getRandomValues(u); return u; }
function sameBytes(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }

// ---- 服務帳戶 ----
let saCache = null;
function serviceAccount() {
  const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) return null;
  if (saCache && saCache.raw === raw) return saCache.sa;
  let sa = null;
  try {
    const j = JSON.parse(raw);
    if (j && j.project_id === PROJECT_ID && typeof j.client_email === 'string' && typeof j.private_key === 'string' &&
        /-----BEGIN PRIVATE KEY-----/.test(j.private_key)) sa = { email: j.client_email, pem: j.private_key, key: null };
  } catch (e) { sa = null; }
  saCache = { raw, sa };
  return sa;
}
async function signingKey(sa) {
  if (sa.key) return sa.key;
  const body = sa.pem.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\\n/g, '').replace(/\s+/g, '');
  sa.key = await crypto.subtle.importKey('pkcs8', unb64(body), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  return sa.key;
}
async function signJwt(sa, payload) {
  const data = b64urlJson({ alg: 'RS256', typ: 'JWT' }) + '.' + b64urlJson(payload);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await signingKey(sa), enc.encode(data));
  return data + '.' + b64url(new Uint8Array(sig));
}
async function customToken(sa, uid) {
  const iat = Math.floor(nowImpl() / 1000);
  return signJwt(sa, {
    iss: sa.email, sub: sa.email,
    aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat, exp: iat + 3600, uid
  });
}
let accessCache = { token: '', exp: 0 };
async function accessToken(sa) {
  if (accessCache.token && accessCache.exp - 60000 > nowImpl()) return accessCache.token;
  const iat = Math.floor(nowImpl() / 1000);
  const assertion = await signJwt(sa, {
    iss: sa.email, aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600,
    scope: 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email'
  });
  const r = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + encodeURIComponent(assertion),
    signal: AbortSignal.timeout(8000)
  });
  if (!r.ok) throw new Error('oauth ' + r.status);
  const j = await r.json();
  if (!j.access_token) throw new Error('oauth no token');
  accessCache = { token: j.access_token, exp: nowImpl() + (Number(j.expires_in) || 3600) * 1000 };
  return accessCache.token;
}

// ---- 資料庫（REST，服務帳戶權限） ----
async function db(sa, path, method, value) {
  const tok = await accessToken(sa);
  const opt = { method: method || 'GET', cache: 'no-store', signal: AbortSignal.timeout(8000) };
  if (value !== undefined) { opt.headers = { 'Content-Type': 'application/json' }; opt.body = JSON.stringify(value); }
  const r = await fetchImpl(DB + path + '.json?access_token=' + encodeURIComponent(tok), opt);
  if (!r.ok) throw new Error('db ' + (method || 'GET') + ' ' + r.status);
  return r.json();
}

// ---- 身分 ----
async function lookupUser(idToken) {
  if (!idToken || idToken.length > 5000) return null;
  const r = await fetchImpl('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(FIREBASE_KEY), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }), signal: AbortSignal.timeout(8000)
  });
  if (!r.ok) return null;
  const j = await r.json(), u = j.users && j.users[0];
  if (!u || typeof u.localId !== 'string' || !UID_RE.test(u.localId)) return null;
  return u.localId;
}
async function isOwner(sa, uid) {
  return (await db(sa, 'administration/ownerUid')) === uid;
}

// ---- 密碼 ----
async function pbkdf2(password, salt, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, 256);
  return new Uint8Array(bits);
}
async function makeRecord(password, setBy) {
  const salt = rand(16);
  const hash = await pbkdf2(password, salt, ITER);
  return { v: 1, iter: ITER, salt: b64(salt), hash: b64(hash), setAt: nowImpl(), setBy, mustChange: setBy === 'admin', fail: 0, lockUntil: 0 };
}
async function checkPassword(rec, password) {
  if (!rec || typeof rec.salt !== 'string' || typeof rec.hash !== 'string') return false;
  const got = await pbkdf2(password, unb64(rec.salt), Number(rec.iter) || ITER);
  return sameBytes(got, unb64(rec.hash));
}
function validPassword(p) { return typeof p === 'string' && p.length >= MIN_LEN && p.length <= MAX_LEN && !/[\u0000-\u001f]/.test(p); }
function tempPassword() { const u = rand(8); let s = ''; for (let i = 0; i < 8; i++) s += TEMP_CHARS[u[i] % TEMP_CHARS.length]; return s; }

// ---- 登入名單（只放有設密碼的會員） ----
function isMember(m) { return !!(m && typeof m === 'object' && typeof m.name === 'string' && m.name.trim()); }
function rosterEntry(member) {
  const m = member || {};
  const out = { name: String(m.name || '').slice(0, 30), department: String(m.department || '').slice(0, 40), at: nowImpl() };
  const av = Number(m.avatar);
  if (Number.isInteger(av) && av >= 0 && av <= 6) out.avatar = av;
  if (typeof m.avatarImage === 'string' && m.avatarImage.length <= 40000 && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(m.avatarImage)) out.avatarImage = m.avatarImage;
  return out;
}
async function refreshRoster(sa, uid) {
  const member = await db(sa, 'members/' + uid);
  if (!isMember(member)) { await db(sa, 'passwordRoster/' + uid, 'DELETE'); return null; }
  await db(sa, 'passwordRoster/' + uid, 'PUT', rosterEntry(member));
  return member;
}

// ---- 刪除會員（2026-12-14 使用者：會員管理加刪除鈕） ----
// 一次清掉這個人的資料；舊訂單、開過的團與索引保留。memberBlocks 留 true：他之後再登入也不會自動恢復開團、訂餐資格。
const REMOVE_NODES = ['members', 'memberDirectory', 'memberAvatars', 'memberOwnAvatars', 'roles', 'payInfo', 'passwordAuth', 'passwordRoster'];
const KEY_RE = /^[^.#$\[\]\/\x00-\x1f\x7f]{1,700}$/;
async function nameClaim(sa, uid, member) {
  const d = member && member.departmentKey, n = member && member.nameKey;
  if (typeof d !== 'string' || typeof n !== 'string' || !KEY_RE.test(d) || !KEY_RE.test(n)) return '';
  const holder = await db(sa, 'memberNameClaims/' + encodeURIComponent(d) + '/' + encodeURIComponent(n));
  return holder === uid ? 'memberNameClaims/' + d + '/' + n : '';
}
async function runningGroups(sa, uid) {
  const rows = await db(sa, 'ownerGroupIds/' + uid) || {}, now = nowImpl();
  const ids = Object.keys(rows).filter(gid => KEY_RE.test(gid) && rows[gid] && Number(rows[gid].deadline) > now);
  const groups = await Promise.all(ids.map(gid => db(sa, 'groups/' + encodeURIComponent(gid))));
  return groups.filter(g => g && g.deleted !== true && g.closed !== true && g.ownerUserId === uid && Number(g.deadline) > now);
}

// ---- HTTP ----
function allowedOrigin(origin) { return origin === ORIGIN || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin); }
function cors(req, res) {
  const origin = String(req.headers.origin || '');
  res.setHeader('Vary', 'Origin');
  if (allowedOrigin(origin)) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  return !origin || allowedOrigin(origin);
}
function send(res, status, json) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(json));
}

async function handle(req, res) {
  if (!cors(req, res)) return send(res, 403, { message: '網域不允許' });
  if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }
  if (req.method !== 'POST') return send(res, 405, { message: '只支援 POST' });
  let body = req.body;
  try { if (typeof body === 'string') { if (body.length > 4000) return send(res, 413, { message: '資料過大' }); body = JSON.parse(body || '{}'); } }
  catch (e) { return send(res, 400, { message: '資料格式不對' }); }
  body = body && typeof body === 'object' ? body : {};
  const op = String(body.op || '');
  const sa = serviceAccount();
  if (op === 'health') return send(res, 200, { ok: true, configured: !!sa });
  if (!sa) return send(res, 503, { message: 'FOODJUN 密碼登入尚未設定完成，請先用 Google 登入' });
  const bearer = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || ''));

  if (op === 'roster') {
    const all = await db(sa, 'passwordRoster') || {};
    const people = Object.keys(all).filter(uid => UID_RE.test(uid) && all[uid] && all[uid].name).map(uid => {
      const e = all[uid], o = { uid, name: String(e.name), department: String(e.department || '') };
      if (Number.isInteger(e.avatar)) o.avatar = e.avatar;
      if (typeof e.avatarImage === 'string') o.avatarImage = e.avatarImage;
      return o;
    });
    return send(res, 200, { people });
  }

  if (op === 'login') {
    const uid = String(body.uid || ''), password = body.password;
    if (!UID_RE.test(uid) || typeof password !== 'string' || password.length > MAX_LEN) return send(res, 400, { message: '請選擇會員並輸入密碼' });
    const rec = await db(sa, 'passwordAuth/' + uid);
    if (!rec) return send(res, 404, { message: '這位會員還沒有設定 FOODJUN 密碼，請先用 Google 登入' });
    const now = nowImpl();
    if (Number(rec.lockUntil) > now) {
      const min = Math.max(1, Math.ceil((Number(rec.lockUntil) - now) / 60000));
      return send(res, 429, { message: '密碼錯太多次，請 ' + min + ' 分鐘後再試，或改用 Google 登入' });
    }
    if (!await checkPassword(rec, password)) {
      const fail = (Number(rec.fail) || 0) + 1;
      if (fail >= MAX_FAIL) {
        await db(sa, 'passwordAuth/' + uid, 'PATCH', { fail: 0, lockUntil: now + LOCK_MS });
        return send(res, 429, { message: '密碼錯太多次，請 ' + Math.round(LOCK_MS / 60000) + ' 分鐘後再試，或改用 Google 登入' });
      }
      await db(sa, 'passwordAuth/' + uid, 'PATCH', { fail, lockUntil: 0 });
      return send(res, 401, { message: '密碼不對，還可以再試 ' + (MAX_FAIL - fail) + ' 次', left: MAX_FAIL - fail });
    }
    const member = await refreshRoster(sa, uid);
    if (!member) return send(res, 403, { message: '找不到這位會員的資料，請聯絡管理員' });
    if (rec.fail || rec.lockUntil) await db(sa, 'passwordAuth/' + uid, 'PATCH', { fail: 0, lockUntil: 0 });
    return send(res, 200, { token: await customToken(sa, uid), mustChange: !!rec.mustChange });
  }

  if (op === 'status' || op === 'set' || op === 'reset' || op === 'remove') {
    const me = bearer ? await lookupUser(bearer[1]) : null;
    if (!me) return send(res, 401, { message: '請先登入' });

    if (op === 'status') {
      const rec = await db(sa, 'passwordAuth/' + me);
      return send(res, 200, rec ? { has: true, setAt: rec.setAt || 0, setBy: rec.setBy || 'self', mustChange: !!rec.mustChange } : { has: false });
    }
    if (op === 'set') {
      if (!validPassword(body.password)) return send(res, 400, { message: '密碼要 ' + MIN_LEN + '～' + MAX_LEN + ' 個字' });
      const member = await db(sa, 'members/' + me);
      if (!isMember(member)) return send(res, 403, { message: '請先完成會員資料再設定密碼' });
      await db(sa, 'passwordAuth/' + me, 'PUT', await makeRecord(body.password, 'self'));
      await db(sa, 'passwordRoster/' + me, 'PUT', rosterEntry(member));
      return send(res, 200, { ok: true });
    }
    if (op === 'remove') {
      if (!await isOwner(sa, me)) return send(res, 403, { message: '只有最高管理者可以刪除會員' });
      const uid = String(body.uid || '');
      if (!UID_RE.test(uid)) return send(res, 400, { message: '會員不對' });
      if (uid === me) return send(res, 400, { message: '不能刪除自己' });
      const [member, listed] = await Promise.all([db(sa, 'members/' + uid), db(sa, 'memberDirectory/' + uid)]);
      if (!member && !listed) return send(res, 404, { message: '找不到這位會員，可能已經刪除了，請重新整理' });
      const name = String((member && member.name) || (listed && listed.name) || '');
      const running = await runningGroups(sa, uid);
      if (running.length) return send(res, 409, { message: '「' + name + '」還有 ' + running.length + ' 個進行中的團（' + String(running[0].title || '').slice(0, 40) + (running.length > 1 ? '…' : '') + '），請先到團管理「設定」換負責人，或等截止後再刪除' });
      const patch = {}, claim = await nameClaim(sa, uid, member);
      REMOVE_NODES.forEach(node => { patch[node + '/' + uid] = null; });
      if (claim) patch[claim] = null;
      patch['memberBlocks/' + uid] = true;
      await db(sa, '', 'PATCH', patch);
      console.log('member removed', uid.slice(0, 6) + '…', 'by', me.slice(0, 6) + '…');
      return send(res, 200, { ok: true, name });
    }
    // reset
    if (!await isOwner(sa, me)) return send(res, 403, { message: '只有最高管理者可以重設密碼' });
    const uid = String(body.uid || '');
    if (!UID_RE.test(uid)) return send(res, 400, { message: '會員不對' });
    const member = await db(sa, 'members/' + uid);
    if (!isMember(member)) return send(res, 404, { message: '找不到這位會員' });
    const temp = tempPassword();
    await db(sa, 'passwordAuth/' + uid, 'PUT', await makeRecord(temp, 'admin'));
    await db(sa, 'passwordRoster/' + uid, 'PUT', rosterEntry(member));
    console.log('password reset', uid.slice(0, 6) + '…', 'by', me.slice(0, 6) + '…');
    return send(res, 200, { ok: true, temp, name: String(member.name || '') });
  }
  return send(res, 400, { message: '不支援的操作' });
}

module.exports = async function (req, res) {
  try { await handle(req, res); }
  catch (e) { console.log('pass error', String(e && e.message || e)); send(res, 500, { message: '登入服務暫時有問題，請稍後再試或改用 Google 登入' }); }
};
module.exports._test = {
  setFetch(f) { fetchImpl = f; }, setNow(f) { nowImpl = f; }, reset() { saCache = null; accessCache = { token: '', exp: 0 }; },
  checkPassword, makeRecord, tempPassword, rosterEntry, ITER, MAX_FAIL, LOCK_MS
};
