// ── प्रश्नपत्रसंग्रह: किताबको प्रश्नपत्र हेर्ने, साल छान्ने ──
// नयाँ साल थप्न: data/papers/<साल>/<विषय-id>.html राख्ने र data/papers/index.json मा सूचीकृत गर्ने।
let qpIndexCache = null;
let qpYear = null;     // प्रयोगकर्ताले रोजेको साल
let qpSeq = 0;         // ढिलो आएको पुरानो नतिजाले नयाँलाई नढाकोस्
const qpSaved = {};    // यही सत्रमा सम्पादन गरिएका पत्र (साइट deploy नहुन्जेल नयाँ देखाउन)

const qpNp = n => String(n).replace(/\d/g, d => '०१२३४५६७८९'[d]);

async function qpIndex() {
  if (qpIndexCache) return qpIndexCache;
  const r = await fetch('./data/papers/index.json');
  if (!r.ok) throw new Error(r.status);
  return (qpIndexCache = await r.json());
}

function qpClear() {
  qpSeq++;
  const host = document.getElementById('sylQP');
  if (host) host.style.display = 'none';
  const yb = document.getElementById('qpYearBox');
  if (yb) { yb.hidden = true; yb.innerHTML = ''; }
  document.getElementById('sylHero')?.classList.remove('qp-sticky');
}

/* Shadow DOM एकपटक मात्र बनाउने — CSS फेरि लोड नहोस् (साल बदल्दा blink हुँदैनथ्यो) */
function qpRoot(host) {
  if (host.shadowRoot) return host.shadowRoot;
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<link rel="stylesheet" href="./css/question-paper.css"><div class="qp-body"></div>';
  const css = root.querySelector('link'), body = root.querySelector('.qp-body');
  // पहिलो पटक CSS लोड नभएसम्म मात्र लुकाउने
  body.style.visibility = 'hidden';
  css.onload = css.onerror = () => { body.style.visibility = ''; };
  return root;
}

/* papers = [{id, title, codeBadge}] — सबैमा कम्तीमा एउटा सालको प्रश्नपत्र छ */
async function qpRender(papers, paperId) {
  const host = document.getElementById('sylQP');
  if (!host) return;
  const seq = ++qpSeq;
  const body = qpRoot(host).querySelector('.qp-body');
  const paper = papers.find(p => p.id === paperId) || papers[0];
  let years = [], year = '', html = '';
  try {
    const index = await qpIndex();
    years = Object.keys(index).filter(y => index[y].includes(paper.id)).sort((a, b) => b - a);
    year = years.includes(qpYear) ? qpYear : years[0];
    const path = `data/papers/${year}/${paper.id}.html`;
    if (path in qpSaved) html = qpSaved[path];
    else {
      const r = await fetch('./' + path);
      if (r.ok) html = await r.text();
    }
  } catch (e) {}
  if (seq !== qpSeq) return;
  host.dataset.paper = paper.id;
  // नयाँ पत्र तयार भएपछि मात्र पुरानो साट्ने
  body.innerHTML = `${App.isAdmin && html ? `<button type="button" class="qp-pen" aria-label="प्रश्नपत्र सम्पादन">${PEN_SVG}</button>` : ''}
    <div class="paper" lang="ne">${html || '<div class="qp-msg">प्रश्नपत्र खुल्न सकेन। इन्टरनेट जाँच्नुहोस्।</div>'}</div>`;
  const pen = body.querySelector('.qp-pen');
  if (pen) pen.onclick = () => qpEdit(papers, paper.id, year);
  host.style.display = '';
  document.getElementById('sylTitle').innerHTML = sylRich(paper.title);
  qpYearPicker(papers, paper.id, years, year);
}

/* ── प्रश्नपत्र सम्पादन: पत्रमै थिचेर लेख्ने, डिजाईन उस्तै रहन्छ ── */
const qpIco = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const qpSylIco = n => qpIco(SYL_TOOLS.find(t => t && t[0] === n)[2]);
// [नाम, लेबल, आइकनको path वा null (पाठ्यक्रमकै आइकन)]
const QP_FORMAT = [
  ['undo', 'पछाडि', null], ['redo', 'अगाडि', '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'],
  ['bold', 'बोल्ड', null], ['italic', 'ढल्के', null], ['under', 'धर्को', null],
  ['strike', 'काट्ने', '<path d="M4 12h16M16 6a4 3 0 0 0-4-2c-2.5 0-4 1.3-4 3M8 17c.5 1.8 2 3 4.5 3s4-1.3 4-3.5"/>'], ['mark', 'हाइलाइट', null],
  ['bigger', 'ठूलो', '<path d="M3 19 9 5l6 14M5 14h8M18 6v6M15 9h6"/>'], ['smaller', 'सानो', '<path d="M3 19 9 5l6 14M5 14h8M15 9h6"/>'],
  ['left', 'बायाँ', '<path d="M3 6h18M3 10h12M3 14h18M3 18h12"/>'], ['center', 'बीचमा', null],
  ['right', 'दायाँ', '<path d="M3 6h18M9 10h12M3 14h18M9 18h12"/>'], ['justify', 'बराबर', '<path d="M3 6h18M3 10h18M3 14h18M3 18h18"/>'],
  ['clear', 'सफा', null]
];
const QP_INSERT = [
  ['heading', 'शीर्षक', '<path d="M4 5v14M12 5v14M4 12h8M17 10l3-2v11"/>'],
  ['subheading', 'उपशीर्षक', '<path d="M4 5v14M12 5v14M4 12h8M16 12c0-2.5 5-2.5 5 0 0 2-5 5-5 7h5"/>'],
  ['question', 'प्रश्न', '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'],
  ['or', 'अथवा', '<path d="M4 7h6l4 10h6M14 7h6"/>'],
  ['group', 'समूह', '<path d="M6 4v16M18 4v16M6 12h12"/>'],
  ['para', 'अनुच्छेद', '<path d="M4 6h16M8 10h12M8 14h12M4 18h16"/>'],
  ['verse', 'श्लोक', '<path d="M7 7H4v5h3v1c0 2-1 3-3 4M17 7h-3v5h3v1c0 2-1 3-3 4"/>'],
  ['marks', 'अंक', '<path d="M8 4H5v16h3M16 4h3v16h-3M12 9v6"/>'],
  ['table', 'तालिका', null], ['line', 'रेखा', null],
  ['copy', 'प्रतिलिपि', '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>'],
  ['up', 'माथि', '<path d="M12 19V5M6 11l6-6 6 6"/>'], ['down', 'तल', '<path d="M12 5v14M6 13l6 6 6-6"/>'],
  ['del', 'हटाउने', '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'],
  ['number', 'क्रम मिलाउ', null],
  ['chars', 'चिन्ह', '<path d="M5 20h5v-3a7 7 0 1 1 4 0v3h5"/>']
];
const QP_CHARS = ['।', '॥', 'ऽ', 'ॐ', '‘’', '“”', '( )', '[ ]', '—', '–', '×', '=', '+', '…', ':-', '॰', '→', '√'];
const QP_ROW = '.exam-title > *, .qp-subhead, .en-section-heading, .en-group-heading, .question-row, .short-q-row, .en-sub-row, .group-header-row, .or-label, .indent-text, .section-heading, .verse, .inst-row, .sub-items > *, hr, tr, p';
const QP_NEW_Q = '<div class="short-q-row"><div class="short-q-num">०.</div><div>नयाँ प्रश्न ।</div></div>';
const QP_BLOCKS = {
  question: QP_NEW_Q,
  or: '<div class="or-label">अथवा</div>',
  group: '<div class="section-heading">समूहः</div><div class="group-header-row"><span>प्रश्नानामुत्तरं दीयताम् –</span><span class="q-mark-wide">२×५ = १०</span></div><div class="short-q-list">' + QP_NEW_Q + '</div>',
  para: '<div class="indent-text">नयाँ अनुच्छेद</div>',
  verse: '<div class="verse">“पहिलो पङ्क्ति ।<br>दोस्रो पङ्क्ति ॥”</div>',
  table: '<table class="qp-table"><tr><td>१</td><td>२</td></tr><tr><td>३</td><td>४</td></tr></table>',
  line: '<hr>'
};

function qpClean(el) {
  const c = el.cloneNode(true);
  c.querySelectorAll('script, style, iframe, object, embed, link, meta, form').forEach(n => n.remove());
  c.querySelectorAll('*').forEach(n => [...n.attributes].forEach(at => {
    if (/^on/i.test(at.name) || at.name === 'contenteditable' || /^\s*javascript:/i.test(at.value)) n.removeAttribute(at.name);
  }));
  return c.innerHTML.trim() + '\n';
}

async function qpEdit(papers, id, year) {
  const path = `data/papers/${year}/${id}.html`, seq = qpSeq;
  const host = document.getElementById('sylQP'), body = qpRoot(host).querySelector('.qp-body');
  let file;
  try { file = await GH.getFile(path); } catch (e) { toast('❌ पत्र खोल्न सकिएन: ' + e.message); return; }
  if (!file) { toast('❌ GitHub मा फाइल भेटिएन'); return; }
  if (seq !== qpSeq) return;
  qpClear();
  host.style.display = '';
  const headPen = document.getElementById('sylHeadPen'), headPenHtml = headPen.innerHTML;
  headPen.innerHTML = '';
  const btns = list => list.map(t => `<button type="button" data-tool="${t[0]}">${t[2] ? qpIco(t[2]) : qpSylIco(t[0])}<small>${t[1]}</small></button>`).join('');
  body.innerHTML = `<div class="qp-tools">
      <div class="qp-strip">${btns(QP_FORMAT)}</div>
      <div class="qp-strip">${btns(QP_INSERT)}</div>
      <div class="qp-strip qp-chars" hidden>${QP_CHARS.map(c => `<button type="button" data-char="${c}">${c}</button>`).join('')}</div>
      <div class="qp-actions"><button type="button" class="qp-cancel" data-tool="cancel">रद्द</button><button type="button" class="qp-save" data-tool="save">सुरक्षित</button></div>
    </div>
    <div class="paper qp-editing" lang="ne" contenteditable="true" spellcheck="false">${file.text}</div>`;
  const sheet = body.querySelector('.paper'), bar = body.querySelector('.qp-tools');
  const first = qpClean(sheet), undo = [], redo = [];
  let row = null, last = 0;
  const snap = () => { undo.push(sheet.innerHTML); if (undo.length > 80) undo.shift(); redo.length = 0; };
  const leave = () => { headPen.innerHTML = headPenHtml; qpRender(papers, id); };
  const select = el => {   // नयाँ थपिएको अक्षर छानेर राख्ने — टाइप गर्दा साटिन्छ
    sheet.focus({ preventScroll: true });
    const target = el.querySelector('.short-q-row > div:last-child') || el.querySelector('td, span') || el;
    const rn = body.getRootNode(), range = document.createRange(), sel = rn.getSelection ? rn.getSelection() : document.getSelection();
    range.selectNodeContents(target);
    sel.removeAllRanges(); sel.addRange(range);
    el.scrollIntoView({ block: 'nearest' });
  };
  const insert = kind => {
    const box = document.createElement('div');
    box.innerHTML = QP_BLOCKS[kind];
    const nodes = [...box.children];
    // समूह, तालिका, रेखा मुख्य तहमा; अरू थिचेको पङ्क्तिपछि
    let at = row && sheet.contains(row) ? row : null;
    if (at && (at.tagName === 'TR' || ['group', 'table', 'line'].includes(kind))) while (at.parentElement !== sheet) at = at.parentElement;
    const end = sheet.querySelector('.end-marker');
    if (at) at.after(...nodes); else if (end) end.before(...nodes); else sheet.append(...nodes);
    row = nodes[nodes.length - 1];
    if (kind !== 'line') select(nodes[0]);
  };
  /* शीर्षक / उपशीर्षक: थिचेको लाइनलाई बनाउने; फेरि थिच्दा साधारण लाइन; अन्यत्र भए नयाँ थप्ने */
  const heading = kind => {
    const cls = kind === 'heading' ? 'section-heading' : 'qp-subhead';
    const at = row && sheet.contains(row) ? row : null;
    if (at && at.matches('.section-heading, .qp-subhead, .en-section-heading, .en-group-heading')) {
      const same = at.matches(kind === 'heading' ? '.section-heading, .en-section-heading' : '.qp-subhead, .en-group-heading');
      at.className = same ? 'indent-text' : cls;
    } else if (at && at.matches('.indent-text, .verse, .or-label, p')) {
      at.className = cls;
    } else {
      const el = document.createElement('div');
      el.className = cls;
      el.textContent = kind === 'heading' ? 'नयाँ शीर्षक' : 'नयाँ उपशीर्षक';
      let top = at;
      while (top && top.parentElement !== sheet && !top.parentElement.matches('.short-q-list')) top = top.parentElement;
      const end = sheet.querySelector('.end-marker');
      if (top) top.before(el); else if (end) end.before(el); else sheet.append(el);
      row = el;
      select(el);
    }
  };
  const renumber = () => {
    let n = null;
    sheet.querySelectorAll('.short-q-num, .q-num').forEach(el => {
      const m = el.textContent.trim().match(/^([०-९]+)(\s*[.।)]?)$/);
      if (!m) return;
      if (n === null) n = Number([...m[1]].map(d => '०१२३४५६७८९'.indexOf(d)).join('')) || 1;
      el.textContent = qpNp(n++) + m[2];
    });
  };

  sheet.onclick = e => { row = e.target.closest(QP_ROW); };
  sheet.addEventListener('beforeinput', () => { if (Date.now() - last > 800) snap(); last = Date.now(); });
  sheet.onkeydown = e => {   // Enter ले पङ्क्तिको बनावट नबिगारोस् — लाइन मात्र तोड्ने
    if (e.key === 'Enter') { e.preventDefault(); document.execCommand('insertLineBreak'); }
  };
  sheet.onpaste = e => {     // अन्त कतैको डिजाईन नभित्रियोस्
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  };
  bar.onpointerdown = bar.onmousedown = e => e.preventDefault();   // छानिएको अक्षर नहटोस्
  const exec = (cmd, val) => document.execCommand(cmd, false, val);
  bar.onclick = async e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const tool = btn.dataset.tool;
    const needRow = () => { if (row && sheet.contains(row)) return true; toast('पहिले कुनै पङ्क्तिमा थिच्नुहोस्'); return false; };
    if (btn.dataset.char) {
      snap(); last = Date.now();
      const c = btn.dataset.char;
      exec('insertText', c === '( )' ? '()' : c === '[ ]' ? '[]' : c);
    } else if (tool === 'chars') {
      const panel = bar.querySelector('.qp-chars');
      panel.hidden = !panel.hidden;
    } else if (tool === 'undo' || tool === 'redo') {
      const from = tool === 'undo' ? undo : redo, to = tool === 'undo' ? redo : undo;
      if (from.length) { to.push(sheet.innerHTML); sheet.innerHTML = from.pop(); row = null; last = 0; }
    } else if (tool === 'heading' || tool === 'subheading') {
      snap(); last = 0; heading(tool);
    } else if (QP_BLOCKS[tool]) {
      snap(); last = 0; insert(tool);
    } else if (tool === 'number') {
      snap(); last = 0; renumber();
    } else if (['copy', 'del', 'up', 'down'].includes(tool)) {
      if (!needRow()) return;
      snap(); last = 0;
      if (tool === 'copy') { const copy = row.cloneNode(true); row.after(copy); row = copy; }
      else if (tool === 'del') { row.remove(); row = null; }
      else if (tool === 'up' && row.previousElementSibling) row.previousElementSibling.before(row);
      else if (tool === 'down' && row.nextElementSibling) row.nextElementSibling.after(row);
    } else if (tool === 'cancel') {
      if (qpClean(sheet) === first || confirm('परिवर्तन सुरक्षित नगरी निस्कने?')) leave();
    } else if (tool === 'save') {
      const html = qpClean(sheet);
      if (!sheet.textContent.trim()) { toast('⚠️ पत्र खाली भयो'); return; }
      if (html === first) { leave(); return; }
      btn.disabled = true;
      const ok = await ghSave(async () => {
        const cur = await GH.getFile(path);
        if (!cur || cur.sha !== file.sha) throw new Error('GitHub मा फाइल बदलिएको छ — रद्द गरेर फेरि खोल्नुस्');
        await GH.writeText(path, html, `Question paper edit: ${year}/${id}`);
      }, 'प्रश्नपत्र सुरक्षित भएन');
      if (!ok) { btn.disabled = false; return; }
      qpSaved[path] = html;
      toast('✅ सुरक्षित भयो');
      if (body.contains(btn)) leave();
    } else {
      snap(); last = Date.now();
      if (tool === 'marks') exec('insertText', ' [५]');
      else if (tool === 'mark' || tool === 'bigger' || tool === 'smaller') {
        exec('styleWithCSS', true);
        if (tool === 'mark') exec('hiliteColor', /255,\s*245,\s*157/.test(document.queryCommandValue('backColor')) ? 'transparent' : '#fff59d');
        else {
          const size = Number(document.queryCommandValue('fontSize')) || 3;
          exec('fontSize', Math.min(7, Math.max(1, size + (tool === 'bigger' ? 1 : -1))));
        }
        exec('styleWithCSS', false);
      } else exec({ bold: 'bold', italic: 'italic', under: 'underline', strike: 'strikeThrough', left: 'justifyLeft',
        center: 'justifyCenter', right: 'justifyRight', justify: 'justifyFull', clear: 'removeFormat' }[tool]);
    }
  };
}

const QP_CAL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/></svg>';

/* विषयको नामको छेउमा साल छान्ने बटन */
function qpYearPicker(papers, id, years, year) {
  const box = document.getElementById('qpYearBox');
  if (!box) return;
  box.innerHTML = `<button type="button" class="qp-yr-btn" aria-label="साल छान्नुहोस्" aria-expanded="false">${QP_CAL}<span>${qpNp(year)}</span></button>
    <div class="qp-yr-list" hidden>${years.map(y =>
      `<button type="button" class="${y === year ? 'active' : ''}" data-year="${y}"><span>${qpNp(y)}</span><span>${y === year ? '✓' : ''}</span></button>`).join('')}</div>`;
  box.hidden = false;
  document.getElementById('sylHero').classList.add('qp-sticky');
  const btn = box.querySelector('.qp-yr-btn'), list = box.querySelector('.qp-yr-list');
  box.onclick = e => {
    const yr = e.target.closest('[data-year]');
    if (yr) { qpYear = yr.dataset.year; qpRender(papers, id); return; }
    list.hidden = !list.hidden;
    btn.setAttribute('aria-expanded', !list.hidden);
  };
}
