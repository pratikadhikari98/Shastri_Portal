/* ================================================
   शास्त्री पोर्टल — Admin सुरक्षित लगइन (PIN + Fingerprint)  ·  Cloudflare Pages Function
   /api/admin/*

   GitHub token यहाँ (Cloudflare को Secret) मा बस्छ — फोन/browser वा कोडमा कहिल्यै जाँदैन।
   Admin ले PIN वा Fingerprint (फोनको आफ्नै स्क्यानर, WebAuthn) ले खोल्छ → १२ घण्टाको सेसन पाउँछ →
   साइटले GitHub सँग सिधै होइन, यही फङ्सन (/api/admin/gh/…) मार्फत बोल्छ।

   एकपटकको सेटअप (Cloudflare Pages → Settings): CLOUDFLARE_ADMIN_SETUP.md हेर्नुस्
     ADMIN_GH_TOKEN (Secret)  = GitHub fine-grained token — यही repo, Contents + Issues: Read and write
     ADMIN_PIN      (Secret)  = तपाईंको PIN (कम्तीमा ४ अङ्क; लामो भए बढी सुरक्षित)
     SESSION_SECRET (Secret)  = लामो अनियमित अक्षर (३२+) — सेसन/चुनौती हस्ताक्षर गर्न
     ADMIN_KV       (KV binding) = गलत PIN को गन्ती/लक र Fingerprint को सार्वजनिक कुञ्जी राख्न
     GH_REPO        (वैकल्पिक)  = "pratikadhikari98/Shastri_Portal"

   Endpoints:
     GET  /api/admin/status            → { configured }                     (साइटले PIN-मोड देखाउने कि पुरानो token-मोड भन्ने जाँच)
     POST /api/admin/login             { pin }             → { token, exp, repo }
     POST /api/admin/challenge                              → { challenge }  (Fingerprint को लागि)
     POST /api/admin/fp-login          { id, clientDataJSON, authenticatorData, signature } → { token, exp, repo }
     POST /api/admin/fp-register       (सेसन चाहिन्छ) { id, publicKey } → { ok }
     POST /api/admin/fp-remove         (सेसन चाहिन्छ) { id | all:true }  → { ok }
     GET  /api/admin/session           (सेसन चाहिन्छ) → { ok, exp, repo }
     सम्पादक: POST login (EDITOR_PIN) · GET editor-session, editor-chapters · POST editor-save · Admin: GET editors, POST editor-set
     ANY  /api/admin/gh/repos/<owner>/<repo>/…  (सेसन चाहिन्छ) → GitHub API (ADMIN_GH_TOKEN सहित)
   ================================================ */
const DEFAULT_REPO = 'pratikadhikari98/Shastri_Portal';
const SESSION_TTL = 12 * 3600;                 // सेकेन्ड — १२ घण्टा
const CHAL_TTL = 120 * 1000;                   // Fingerprint चुनौतीको म्याद — २ मिनेट
const ALLOWED = ['contents', 'git', 'commits', 'branches', 'issues'];   // repo भित्र यीमात्र खुला
const MAX_FP = 5;

const enc = new TextEncoder(), dec = new TextDecoder();
const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── base64url / crypto सहायक ── */
const b64u = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => { s = String(s || '').replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
const hmacKey = secret => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
const sign = async (secret, data) => b64u(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(data)));
const sha256 = data => crypto.subtle.digest('SHA-256', data);
const safeEq = async (a, b) => {                // समय-सुरक्षित तुलना (दुवैको hash बराबर गरेर)
  const [x, y] = (await Promise.all([sha256(enc.encode(String(a))), sha256(enc.encode(String(b)))])).map(h => new Uint8Array(h));
  let d = 0; for (let i = 0; i < 32; i++) d |= x[i] ^ y[i]; return d === 0;
};
const concat = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a, 0); o.set(b, a.length); return o; };

/* ── सेसन token:  spa1.<exp>.<how>.<sig> ── */
async function makeSession(env, how) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL;
  const body = 'spa1.' + exp + '.' + how;
  return { token: body + '.' + await sign(env.SESSION_SECRET, body), exp };
}
async function checkSession(env, request) {
  const m = /^Bearer\s+(spa1\.\d+\.(?:pin|fp)\.[\w-]+)$/.exec(request.headers.get('Authorization') || '');
  if (!m) return null;
  const p = m[1].split('.'), exp = parseInt(p[1], 10);
  if (!exp || exp * 1000 < Date.now()) return null;
  return (await safeEq(p[3], await sign(env.SESSION_SECRET, p.slice(0, 3).join('.')))) ? { exp, how: p[2] } : null;
}

/* ── गलत PIN: ५ पटकपछि लक (१५ मि → ३० मि → १ घण्टा … अधिकतम २४ घण्टा) ── */
async function tryPin(env, pin) {
  const now = Date.now();
  const raw = await env.ADMIN_KV.get('lock');
  const st = raw ? JSON.parse(raw) : { fails: 0, until: 0 };
  if (st.until > now) return { locked: true, retry: Math.ceil((st.until - now) / 1000) };
  const fails = st.fails + 1;                                   // प्रयास पहिले नै गन्ने (एकैचोटि धेरै पठाएर छल्न नपाओस्)
  let until = 0;
  if (fails % 5 === 0) until = now + Math.min(15 * 60 * 1000 * Math.pow(2, Math.min(Math.floor(fails / 5) - 1, 7)), 24 * 3600 * 1000);
  await env.ADMIN_KV.put('lock', JSON.stringify({ fails, until }), { expirationTtl: 7 * 24 * 3600 });
  if (await safeEq(String(pin || ''), String(env.ADMIN_PIN))) { await env.ADMIN_KV.delete('lock'); return { ok: true }; }
  if (env.EDITOR_PIN && await safeEq(String(pin || ''), String(env.EDITOR_PIN))) {
    // सम्पादक PIN ले गलत-प्रयासको गन्ती मेटाउँदैन (नत्र Admin PIN अनुमान गरिरहन मिल्थ्यो) — अघिकै अवस्थामा फर्काउने
    if (st.fails) await env.ADMIN_KV.put('lock', JSON.stringify(st), { expirationTtl: 7 * 24 * 3600 });
    else await env.ADMIN_KV.delete('lock');
    return { ok: true, editor: true };
  }
  await sleep(800);
  return until ? { ok: false, locked: true, retry: Math.ceil((until - now) / 1000) } : { ok: false, left: 5 - (fails % 5) };
}

/* ── Fingerprint (WebAuthn, ES256) ── */
async function makeChallenge(env) {
  const ts = Date.now(), rand = b64u(crypto.getRandomValues(new Uint8Array(12)));
  return ts + '.' + rand + '.' + await sign(env.SESSION_SECRET, 'chal.' + ts + '.' + rand);
}
async function checkChallenge(env, chal) {
  const p = String(chal || '').split('.');
  if (p.length !== 3) return false;
  const ts = parseInt(p[0], 10);
  if (!ts || Date.now() - ts > CHAL_TTL || ts > Date.now() + 5000) return false;
  if (!(await safeEq(p[2], await sign(env.SESSION_SECRET, 'chal.' + p[0] + '.' + p[1])))) return false;
  if (await env.ADMIN_KV.get('used:' + p[2])) return false;     // एकपटक मात्र चल्ने
  await env.ADMIN_KV.put('used:' + p[2], '1', { expirationTtl: 300 });
  return true;
}
function derToRaw(der) {                                         // ECDSA DER → r||s (६४ बाइट)
  let o = 2; if (der[1] & 0x80) o += der[1] & 0x7f;
  const rl = der[o + 1]; let r = der.slice(o + 2, o + 2 + rl); o += 2 + rl;
  const sl = der[o + 1]; let s = der.slice(o + 2, o + 2 + sl);
  const fix = x => { while (x.length > 32 && x[0] === 0) x = x.slice(1); const out = new Uint8Array(32); out.set(x, 32 - x.length); return out; };
  return concat(fix(r), fix(s));
}
async function verifyAssertion(env, url, b) {
  const cdBytes = unb64u(b.clientDataJSON), cd = JSON.parse(dec.decode(cdBytes));
  if (cd.type !== 'webauthn.get' || cd.origin !== url.origin) return false;
  if (!(await checkChallenge(env, dec.decode(unb64u(cd.challenge))))) return false;
  const ad = unb64u(b.authenticatorData);
  if (ad.length < 37) return false;
  const rp = new Uint8Array(await sha256(enc.encode(url.hostname)));
  for (let i = 0; i < 32; i++) if (ad[i] !== rp[i]) return false;
  if (!(ad[32] & 0x01) || !(ad[32] & 0x04)) return false;       // उपस्थिति (UP) + आफ्नो पहिचान (UV: fingerprint/PIN) दुवै चाहिन्छ
  const raw = await env.ADMIN_KV.get('creds');
  const creds = raw ? JSON.parse(raw) : {};
  const pk = creds[String(b.id || '')];
  if (!pk) return false;
  const key = await crypto.subtle.importKey('spki', unb64u(pk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const signed = concat(ad, new Uint8Array(await sha256(cdBytes)));
  return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, derToRaw(unb64u(b.signature)), signed);
}

/* ═══ सम्पादक (Editor) — Admin ले अनुमति दिएका किताबका अध्याय थप्न, सच्याउन, मेट्न ═══
   सेसन token:  spe1.<exp>.<editorId>.<sig> — Admin को सेसन (spa1) भन्दा फरक, त्यसैले GitHub proxy चल्दैन।
   KV:  ed:<editorId> = { name, books: [], at } — हरेक अनुरोधमा फेरि पढिन्छ, ताकि अनुमति हटाउन मिलोस् */
const MAX_EDITORS = 30;
const hex = buf => [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, '0')).join('');
const getEditor = async (env, id) => { const raw = await env.ADMIN_KV.get('ed:' + id); return raw ? JSON.parse(raw) : null; };

async function editorLogin(env, b) {
  const device = String(b.device || '');
  if (!/^[a-f0-9]{64}$/.test(device)) return json({ error: 'invalid' }, 400);
  const id = hex(await sha256(enc.encode(device))).slice(0, 32);
  const rec = await getEditor(env, id);
  if (!rec) {
    const name = String(b.name || '').replace(/[<>&"'`]/g, '').trim().slice(0, 40);
    if (!name) return json({ ok: true, editor: 'need_name' });
    if ((await env.ADMIN_KV.list({ prefix: 'ed:' })).keys.length >= MAX_EDITORS) return json({ error: 'too_many' }, 429);
    await env.ADMIN_KV.put('ed:' + id, JSON.stringify({ name, books: [], at: Date.now() }));
    return json({ ok: true, editor: 'pending' });
  }
  if (!rec.books.length) return json({ ok: true, editor: 'pending' });
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL;
  const body = 'spe1.' + exp + '.' + id;
  return json({ ok: true, editor: 'approved', token: body + '.' + await sign(env.SESSION_SECRET, body), exp, name: rec.name, books: rec.books });
}

async function checkEditor(env, request) {
  const m = /^Bearer\s+(spe1\.\d+\.[a-f0-9]{32}\.[\w-]+)$/.exec(request.headers.get('Authorization') || '');
  if (!m || !env.EDITOR_PIN) return null;
  const p = m[1].split('.'), exp = parseInt(p[1], 10);
  if (!exp || exp * 1000 < Date.now()) return null;
  if (!(await safeEq(p[3], await sign(env.SESSION_SECRET, p.slice(0, 3).join('.'))))) return null;
  const rec = await getEditor(env, p[2]);
  return rec && rec.books.length ? { id: p[2], exp, name: rec.name, books: rec.books } : null;
}

async function ghApi(env, path, init = {}) {
  return fetch('https://api.github.com/' + path, {
    ...init,
    headers: {
      'Authorization': 'Bearer ' + env.ADMIN_GH_TOKEN, 'Accept': 'application/vnd.github+json',
      'User-Agent': 'shastri-portal-admin', 'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {})
    }
  });
}
const toB64 = text => { const u = enc.encode(text); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = b64 => dec.decode(unb64u(String(b64).replace(/\s/g, '')));

async function readChapters(env, repo, bookId) {
  const res = await ghApi(env, `repos/${repo}/contents/data/chapters/${bookId}.json?ref=main`);
  if (!res.ok) return { status: res.status };
  const j = await res.json();
  let b64 = j.content;
  if (!b64) {                                                      // १MB भन्दा ठूलो फाइल
    const blob = await ghApi(env, `repos/${repo}/git/blobs/${j.sha}`);
    if (!blob.ok) return { status: blob.status };
    b64 = (await blob.json()).content;
  }
  const list = JSON.parse(fromB64(b64));
  return Array.isArray(list) ? { status: 200, list, sha: j.sha } : { status: 500 };
}

async function editorRoute(env, request, url, route, repo, ed) {
  if (route === 'editor-session') return json({ ok: true, exp: ed.exp, name: ed.name, books: ed.books });
  const post = request.method === 'POST';
  let b = {};
  if (post) { try { b = await request.json(); } catch (e) {} }
  const bookId = String((post ? b.bookId : url.searchParams.get('bookId')) || '');
  if (!/^[\w-]{1,80}$/.test(bookId) || !ed.books.includes(bookId)) return json({ error: 'no_access' }, 403);
  const cur = await readChapters(env, repo, bookId);
  // फाइल अझै नभए (अध्याय नभएको किताब) खाली सूचीबाट सुरु — पहिलो अध्याय थप्दा फाइल बन्छ
  if (cur.status === 404) { cur.status = 200; cur.list = []; }
  if (cur.status !== 200) return json({ error: 'github' }, 502);
  if (route === 'editor-chapters') return json({ ok: true, chapters: cur.list });

  const action = String(b.action || '');
  if (route === 'editor-save' && post && ['add', 'edit', 'delete'].includes(action)) {
    const i = b.index, old = action === 'add' ? {} : (Number.isInteger(i) ? cur.list[i] : null);
    if (!old) return json({ error: 'changed' }, 409);
    // सच्याउने/मेट्ने बेला अध्याय बीचमा बदलिएको छैन भन्ने पक्का गर्ने
    if (action !== 'add' && ((old.title || '') !== String(b.oldTitle || '') || (old.content || '') !== String(b.oldContent || ''))) return json({ error: 'changed' }, 409);
    let title = old.title || '';
    if (action === 'delete') cur.list.splice(i, 1);
    else {
      title = String(b.title || '').trim();
      const content = String(b.content || '');
      if (!title || title.length > 300 || (title !== (old.title || '') && /[<>"]/.test(title))) return json({ error: 'bad_title' }, 400);
      if (content.length > 500000) return json({ error: 'too_big' }, 413);
      const font = /^[\w-]{1,60}$/.test(b.font || '') ? b.font : (old.font || 'eczar');
      const item = { ...old, title, content, font };
      if (action === 'add') cur.list.push(item); else cur.list[i] = item;
    }
    const verb = { add: 'add', edit: 'update', delete: 'delete' }[action];
    const res = await ghApi(env, `repos/${repo}/contents/data/chapters/${bookId}.json`, {
      method: 'PUT',
      body: JSON.stringify({ message: `Editor (${ed.name}) ${verb}: ${title}`, content: toB64(JSON.stringify(cur.list, null, 2) + '\n'), ...(cur.sha ? { sha: cur.sha } : {}), branch: 'main' })
    });
    if (res.status === 409 || res.status === 422) return json({ error: 'changed' }, 409);
    if (!res.ok) return json({ error: 'github' }, 502);
    return json({ ok: true, chapters: cur.list });
  }
  return json({ error: 'not_found' }, 404);
}

/* ── GitHub proxy ── */
async function proxyGitHub(env, request, url, repo) {
  const rest = url.pathname.replace(/^\/api\/admin\/gh\//, '');
  if (!rest || /(^|\/)\.\.?(\/|$)|%2e|%2f|\/\/|\\/i.test(rest)) return json({ error: 'bad_path' }, 400);
  const base = 'repos/' + repo, low = rest.toLowerCase(), lb = base.toLowerCase();
  const inside = low === lb || low.startsWith(lb + '/');
  const seg = inside ? rest.slice(base.length + 1).split('/')[0] : '';
  if (!inside || (seg && !ALLOWED.includes(seg))) return json({ error: 'forbidden_path' }, 403);
  if (!['GET', 'PUT', 'POST', 'PATCH', 'DELETE'].includes(request.method)) return json({ error: 'method_not_allowed' }, 405);
  const init = {
    method: request.method,
    headers: {
      'Authorization': 'Bearer ' + env.ADMIN_GH_TOKEN,
      'Accept': request.headers.get('Accept') || 'application/vnd.github+json',
      'User-Agent': 'shastri-portal-admin', 'X-GitHub-Api-Version': '2022-11-28'
    }
  };
  if (request.method !== 'GET') { init.body = await request.arrayBuffer(); init.headers['Content-Type'] = request.headers.get('Content-Type') || 'application/json'; }
  const res = await fetch('https://api.github.com/' + rest + url.search, init);
  return new Response(res.body, { status: res.status, headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/json', 'Cache-Control': 'no-store' } });
}

export async function onRequest({ request, env }) {
  try {
    const url = new URL(request.url);
    const route = url.pathname.replace(/^\/api\/admin\/?/, '').replace(/\/+$/, '');
    const configured = !!(env.ADMIN_GH_TOKEN && env.ADMIN_PIN && env.SESSION_SECRET && env.ADMIN_KV);
    if (route === 'status') return json({ configured });
    if (!configured) return json({ error: 'not_configured' }, 503);

    const origin = request.headers.get('Origin');
    if (origin && new URL(origin).host !== url.host) return json({ error: 'forbidden' }, 403);   // अर्को साइटबाट होइन
    const repo = env.GH_REPO || DEFAULT_REPO, owner = repo.split('/')[0];
    const post = request.method === 'POST';
    const body = async () => { try { return await request.json(); } catch (e) { return {}; } };

    if (route === 'login' && post) {
      const loginBody = await body();
      const r = await tryPin(env, loginBody.pin);
      if (r.locked && !r.ok) return json({ error: 'locked', retry: r.retry }, 429);
      if (!r.ok) return json({ error: 'wrong_pin', left: r.left }, 401);
      if (r.editor) return editorLogin(env, loginBody);
      return json({ ok: true, ...(await makeSession(env, 'pin')), repo, owner });
    }
    if (route === 'challenge' && post) return json({ challenge: await makeChallenge(env) });
    if (route === 'fp-login' && post) {
      const b = await body();
      let ok = false; try { ok = await verifyAssertion(env, url, b); } catch (e) { ok = false; }
      if (!ok) return json({ error: 'fp_failed' }, 401);
      return json({ ok: true, ...(await makeSession(env, 'fp')), repo, owner });
    }

    if (route.startsWith('editor-') && route !== 'editor-set') {
      const ed = await checkEditor(env, request);
      if (!ed) return json({ error: 'unauthorized' }, 401);
      return editorRoute(env, request, url, route, repo, ed);
    }

    const sess = await checkSession(env, request);
    if (!sess) return json({ error: 'unauthorized' }, 401);

    if (route === 'session') return json({ ok: true, exp: sess.exp, repo, owner });
    if (route === 'fp-register' && post) {
      const b = await body(), id = String(b.id || '');
      if (!id || id.length > 400 || !b.publicKey) return json({ error: 'invalid' }, 400);
      const spki = unb64u(b.publicKey);
      await crypto.subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);   // ठीक कुञ्जी हो? नभए त्रुटि
      const raw = await env.ADMIN_KV.get('creds'), creds = raw ? JSON.parse(raw) : {};
      if (!creds[id] && Object.keys(creds).length >= MAX_FP) return json({ error: 'too_many' }, 400);
      creds[id] = b64u(spki);
      await env.ADMIN_KV.put('creds', JSON.stringify(creds));
      return json({ ok: true });
    }
    if (route === 'fp-remove' && post) {
      const b = await body(), raw = await env.ADMIN_KV.get('creds'), creds = raw ? JSON.parse(raw) : {};
      if (b.all) await env.ADMIN_KV.delete('creds');
      else { delete creds[String(b.id || '')]; await env.ADMIN_KV.put('creds', JSON.stringify(creds)); }
      return json({ ok: true });
    }
    if (route === 'editors') {
      const { keys } = await env.ADMIN_KV.list({ prefix: 'ed:' });
      const editors = (await Promise.all(keys.map(async k => { const r = await getEditor(env, k.name.slice(3)); return r && { id: k.name.slice(3), ...r }; }))).filter(Boolean);
      return json({ ok: true, editors, hasPin: !!env.EDITOR_PIN });
    }
    if (route === 'editor-set' && post) {
      const b = await body(), id = String(b.id || '');
      const rec = /^[a-f0-9]{32}$/.test(id) ? await getEditor(env, id) : null;
      if (!rec) return json({ error: 'not_found' }, 404);
      if (b.remove) await env.ADMIN_KV.delete('ed:' + id);
      else {
        const books = (Array.isArray(b.books) ? b.books : []).filter(x => /^[\w-]{1,80}$/.test(x)).slice(0, 300);
        await env.ADMIN_KV.put('ed:' + id, JSON.stringify({ ...rec, books }));
      }
      return json({ ok: true });
    }
    if (route.startsWith('gh/')) return proxyGitHub(env, request, url, repo);
    return json({ error: 'not_found' }, 404);
  } catch (e) {
    return json({ error: 'server' }, 500);
  }
}
