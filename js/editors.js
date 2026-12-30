/* ================================================
   शास्त्री पोर्टल — सम्पादक (Editor)
   सम्पादक PIN → अनुरोध → Admin ले किताब छानेर अनुमति → ती किताबका अध्याय थप्ने/सच्याउने/मेट्ने
   वास्तविक रोक सर्भरमा छ (functions/api/admin) — यहाँ बटन देखाउने काम मात्र।
   ================================================ */
'use strict';

const ED_DEVICE_KEY = 'sp_editor_device';
const ED_SESS_KEY   = 'sp_editor_sess';
App.editorBooks = [];
App._editorEdit = null;

/* Admin वा अनुमति पाएको सम्पादक — अध्याय थप्न/सच्याउन/मेट्न पाउने */
const canEditBook = bookId => !!App.isAdmin || App.editorBooks.includes(bookId);

/* यो फोनको गोप्य पहिचान — अनुमति यसैसँग बाँधिन्छ */
function editorDevice() {
  let d = localStorage.getItem(ED_DEVICE_KEY);
  if (!d) {
    d = [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(ED_DEVICE_KEY, d);
  }
  return d;
}
const editorToken = () => {
  try { const s = JSON.parse(localStorage.getItem(ED_SESS_KEY) || 'null'); if (s && s.exp * 1000 > Date.now()) return s.token; } catch (e) {}
  return '';
};

function editorRefreshUI() {
  const box = document.getElementById('editorBox');
  if (box) box.style.display = App.editorBooks.length ? 'block' : 'none';
  const n = document.getElementById('editorBoxDesc');
  if (n) n.textContent = App.editorBooks.length + ' किताबमा सम्पादन अनुमति';
  App.editorBooks.forEach(id => delete App.chaptersCache[id]);
  if (App.currentChapterBookId && document.getElementById('chList')) loadAndRenderChapters(App.currentChapterBookId);
}
function editorClear() {
  localStorage.removeItem(ED_SESS_KEY);
  App.editorBooks = [];
  App._editorEdit = null;
  editorRefreshUI();
}
function editorLogout() { editorClear(); toast('👋 Logout भयो'); }

/* PIN लगइनको जवाफ सम्पादकको भए */
async function editorHandleLogin(j, pin) {
  adminInlineClose();
  if (j.editor === 'need_name') {
    const name = ((await showTextPrompt('तपाईंको नाम', 'Admin ले चिन्ने नाम')) || '').trim();
    if (!name) return;
    const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin, device: editorDevice(), name }) });
    j = await res.json().catch(() => ({}));
    if (!res.ok) { toast('❌ अनुरोध पठाउन सकिएन'); return; }
  }
  if (j.editor === 'pending') { toast('⏳ अनुरोध पठाइयो — Admin ले अनुमति दिएपछि फेरि PIN हाल्नुस्'); return; }
  if (j.editor !== 'approved') { toast('❌ लगइन हुन सकेन'); return; }
  localStorage.setItem(ED_SESS_KEY, JSON.stringify({ token: j.token, exp: j.exp }));
  App.editorBooks = j.books;
  editorRefreshUI();
  toast('✅ सम्पादक खुल्यो — ' + j.name);
}

async function editorApi(route, body) {
  const res = await fetch('/api/admin/' + route, {
    method: body ? 'POST' : 'GET', cache: 'no-store',
    headers: { 'Authorization': 'Bearer ' + editorToken(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const j = await res.json().catch(() => ({}));
  if (res.ok) return j;
  if (res.status === 401) editorClear();
  const msg = { unauthorized: 'सेसन वा अनुमति सकियो — PIN फेरि हाल्नुस्', no_access: 'यो किताबको अनुमति छैन',
    changed: 'यो अध्याय अरू कसैले बदलिसकेछ — आफ्नो पाठ कपी गरेर फेरि खोल्नुस्',
    bad_title: 'शीर्षकमा < > " चिन्ह नराख्नुस्', too_big: 'अध्याय धेरै ठूलो भयो' }[j.error];
  throw new Error(msg || 'सर्भर समस्या (' + res.status + ')');
}

function editorOpenForm(c, heading) {
  _chapterFormToolbar();
  document.getElementById('chapterFormTitle').value = c.title || '';
  document.getElementById('chapterFormContent').value = c.content || '';
  document.getElementById('chapterFormContent').dataset.fontKey = c.font || 'eczar';
  document.getElementById('chapterFormHeading').textContent = heading;
  document.getElementById('chapterPdfBox').style.display = 'none';      // PDF अपलोड Admin को मात्र
  openOv('chapterFormModal');
}
async function editorFetch(bookId) {
  try {
    const chs = (await editorApi('editor-chapters?bookId=' + encodeURIComponent(bookId))).chapters;
    App.chaptersCache[bookId] = chs;
    return chs;
  } catch (e) { toast('❌ ' + e.message); return null; }
}

async function editorChapterAdd(bookId) {
  if (!(await editorFetch(bookId))) return;
  App._editorEdit = { bookId, action: 'add' };
  editorOpenForm({}, '➕ नयाँ अध्याय');
}

async function editorChapterEdit(bookId, idx) {
  const c = ((await editorFetch(bookId)) || [])[idx];
  if (!c) return;
  App._editorEdit = { bookId, action: 'edit', index: idx, oldTitle: c.title || '', oldContent: c.content || '' };
  editorOpenForm(c, '✏️ अध्याय सम्पादन');
}

async function editorChapterDelete(bookId, idx) {
  const c = ((await editorFetch(bookId)) || [])[idx];
  if (!c) return;
  if (!(await showConfirm('साँच्चै “' + (c.title || 'यो अध्याय') + '” मेटाउने?'))) return;
  try {
    const j = await editorApi('editor-save', { bookId, action: 'delete', index: idx, oldTitle: c.title || '', oldContent: c.content || '' });
    App.chaptersCache[bookId] = j.chapters;
    if (App.currentChapterBookId === bookId) renderChapterListHtml(bookId);
    toast('🗑️ अध्याय मेटियो');
  } catch (e) { toast('❌ ' + e.message); }
}

async function editorChapterSave() {
  const ed = App._editorEdit, btn = document.getElementById('chapterCommitBtn');
  const title = document.getElementById('chapterFormTitle').value.trim();
  const el = document.getElementById('chapterFormContent');
  if (!title) { toast('⚠️ शीर्षक आवश्यक छ'); return; }
  if (el.value.includes('pending:')) { toast('⚠️ नयाँ फोटो Admin ले मात्र थप्न सक्छ — फोटो हटाउनुस्'); return; }
  if (btn.disabled) return;
  const old = btn.textContent;
  btn.disabled = true; btn.textContent = '⏳ Commit हुँदैछ…';
  try {
    const j = await editorApi('editor-save', { ...ed,
      title, content: el.value, font: el.dataset.fontKey || 'eczar' });
    App.chaptersCache[ed.bookId] = j.chapters;
    App._editorEdit = null;
    closeOv('chapterFormModal');
    if (App.currentChapterBookId === ed.bookId) renderChapterListHtml(ed.bookId);
    toast('✅ अध्याय commit भयो');
  } catch (e) { toast('❌ ' + e.message); }
  finally { btn.disabled = false; btn.textContent = old; }
}

/* ── Admin: सम्पादकहरूको अनुमति ── */
async function adminEditorsApi(route, body) {
  const res = await fetch('/api/admin/' + route, {
    method: body ? 'POST' : 'GET', cache: 'no-store',
    headers: { 'Authorization': 'Bearer ' + GH.sessionToken(), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  if (!res.ok) throw new Error('सर्भर समस्या (' + res.status + ')');
  return res.json();
}

async function adminEditorsOpen() {
  if (!App.isAdmin) return;
  openOv('adminEditorsModal');
  const el = document.getElementById('adminEditorsList');
  el.innerHTML = '<div class="empty-s">लोड हुँदैछ...</div>';
  let j;
  try { j = await adminEditorsApi('editors'); } catch (e) { el.innerHTML = '<div class="empty-s">❌ ' + escapeHtml(e.message) + '</div>'; return; }
  const years = (App.data.years || []).map(y => ({
    title: y.title,
    subjects: Object.entries(y.subjects || {}).filter(([, l]) => l && l.length)
      .map(([k, list]) => ({ label: (SUBJ[k] && SUBJ[k].label) || k, books: list }))
  })).filter(y => y.subjects.length);

  const card = ed => `
    <details class="ed-card" data-ed="${ed.id}" ${ed.books.length && j.editors.length > 1 ? '' : 'open'}>
      <summary><span class="ed-name">${escapeHtml(ed.name)}</span><span class="ed-state">${ed.books.length ? '' : '⏳ नयाँ अनुरोध'}</span><span class="ed-count"></span></summary>
      ${years.map(y => `
        <details class="ed-year" ${y.subjects.some(s => s.books.some(b => ed.books.includes(b.id))) ? 'open' : ''}>
          <summary><span>${escapeHtml(y.title)}</span><span class="ed-count"></span></summary>
          ${y.subjects.map(s => `
            <div class="ed-subj">
              <label class="ed-subj-h"><span>${escapeHtml(s.label)}</span><span>सबै <input type="checkbox" class="ed-all"></span></label>
              ${s.books.map(b => `<label class="ed-book"><input type="checkbox" data-book value="${escapeHtml(b.id)}" ${ed.books.includes(b.id) ? 'checked' : ''}><span>${escapeHtml(b.title)}</span></label>`).join('')}
            </div>`).join('')}
        </details>`).join('')}
      <div class="m-btns">
        <button class="btn-s" onclick="adminEditorRemove('${ed.id}')">हटाउनुस्</button>
        <button class="btn-p" onclick="adminEditorSave('${ed.id}')">✅ अनुमति सुरक्षित</button>
      </div>
    </details>`;

  const note = j.hasPin ? '' : '<div class="empty-s">⚠️ Cloudflare मा EDITOR_PIN राखिएको छैन</div>';
  el.innerHTML = note + (j.editors.length ? j.editors.map(card).join('') : '<div class="empty-s">कुनै अनुरोध छैन</div>');
  el.onchange = e => {
    const c = e.target;
    if (c.classList.contains('ed-all')) c.closest('.ed-subj').querySelectorAll('[data-book]').forEach(x => { x.checked = c.checked; });
    adminEditorCounts(el);
  };
  adminEditorCounts(el);
}

/* छानिएका संख्या र "सबै" को अवस्था मिलाउने */
function adminEditorCounts(el) {
  el.querySelectorAll('.ed-subj').forEach(s => {
    const all = [...s.querySelectorAll('[data-book]')], n = all.filter(x => x.checked).length, top = s.querySelector('.ed-all');
    top.checked = n === all.length;
    top.indeterminate = n > 0 && n < all.length;
  });
  el.querySelectorAll('details').forEach(d => {
    const n = d.querySelectorAll('[data-book]:checked').length;
    d.querySelector(':scope > summary .ed-count').textContent = n ? n + ' किताब' : '';
  });
}

async function adminEditorSave(id) {
  const books = [...document.querySelectorAll(`[data-ed="${id}"] [data-book]:checked`)].map(i => i.value);
  try { await adminEditorsApi('editor-set', { id, books }); toast(books.length ? '✅ अनुमति दिइयो' : 'सबै अनुमति हटाइयो'); }
  catch (e) { toast('❌ ' + e.message); }
}
async function adminEditorRemove(id) {
  if (!(await showConfirm('यो सम्पादक हटाउने?', 'हटाउनुस्'))) return;
  try { await adminEditorsApi('editor-set', { id, remove: true }); document.querySelector(`[data-ed="${id}"]`)?.remove(); toast('हटाइयो'); }
  catch (e) { toast('❌ ' + e.message); }
}

Object.assign(window, { canEditBook, editorDevice, editorHandleLogin, editorLogout, editorClear, editorChapterAdd, editorChapterEdit, editorChapterDelete, editorChapterSave,
  adminEditorsOpen, adminEditorSave, adminEditorRemove });

/* पेज खुल्दा सम्पादकको सेसन अझै चल्छ कि जाँच्ने */
window.addEventListener('load', async () => {
  if (!editorToken()) return;
  try { App.editorBooks = (await editorApi('editor-session')).books; editorRefreshUI(); } catch (e) {}
});
