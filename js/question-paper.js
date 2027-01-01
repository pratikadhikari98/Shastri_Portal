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
  body.innerHTML = `${App.isAdmin && html ? `<div class="qp-pen-row"><button type="button" class="qp-pen" aria-label="प्रश्नपत्र सम्पादन">${PEN_SVG}</button></div>` : ''}
    <div class="paper" lang="ne">${html || '<div class="qp-msg">प्रश्नपत्र खुल्न सकेन। इन्टरनेट जाँच्नुहोस्।</div>'}</div>`;
  const pen = body.querySelector('.qp-pen');
  if (pen) pen.onclick = () => qpEdit(papers, paper.id, year);
  host.style.display = '';
  document.getElementById('sylTitle').innerHTML = sylRich(paper.title);
  qpYearPicker(papers, paper.id, years, year);
}

/* ── प्रश्नपत्र सम्पादन: पत्रमै थिचेर लेख्ने, डिजाईन उस्तै रहन्छ ── */
const QP_TOOLS = [['undo', '↶', 'पछाडि'], ['bold', '<b>B</b>', 'बोल्ड'], ['italic', '<i>I</i>', 'ढल्के'], ['underline', '<u>U</u>', 'धर्को'],
  ['add', '+', 'पङ्क्ति'], ['del', '−', 'पङ्क्ति']];
const QP_ROW = '.question-row, .short-q-row, .en-sub-row, .group-header-row, .sub-items > *, .inst-row, tr, p';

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
  body.innerHTML = `<div class="qp-tools">${QP_TOOLS.map(t =>
      `<button type="button" data-tool="${t[0]}"><span>${t[1]}</span><small>${t[2]}</small></button>`).join('')}
      <button type="button" class="qp-cancel" data-tool="cancel">रद्द</button><button type="button" class="qp-save" data-tool="save">सुरक्षित</button></div>
    <div class="paper qp-editing" lang="ne" contenteditable="true" spellcheck="false">${file.text}</div>`;
  const sheet = body.querySelector('.paper'), bar = body.querySelector('.qp-tools');
  const first = qpClean(sheet), undo = [];
  let row = null, last = 0;
  const snap = () => { undo.push(sheet.innerHTML); if (undo.length > 60) undo.shift(); };
  const leave = () => { headPen.innerHTML = headPenHtml; qpRender(papers, id); };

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
  bar.onclick = async e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const tool = btn.dataset.tool;
    if (tool === 'undo') {
      if (undo.length) { sheet.innerHTML = undo.pop(); row = null; last = 0; }
    } else if (tool === 'add' || tool === 'del') {
      if (!row || !sheet.contains(row)) { toast('पहिले कुनै पङ्क्तिमा थिच्नुहोस्'); return; }
      snap(); last = 0;
      if (tool === 'add') { const copy = row.cloneNode(true); row.after(copy); row = copy; }
      else { row.remove(); row = null; }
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
      document.execCommand(tool);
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
