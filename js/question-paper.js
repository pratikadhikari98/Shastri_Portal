// ── प्रश्नपत्रसंग्रह: किताबको प्रश्नपत्र हेर्ने, साल छान्ने ──
// नयाँ साल थप्न: data/papers/<साल>/<विषय-id>.html राख्ने र data/papers/index.json मा सूचीकृत गर्ने।
let qpIndexCache = null;
let qpYear = null;     // प्रयोगकर्ताले रोजेको साल
let qpSeq = 0;         // ढिलो आएको पुरानो नतिजाले नयाँलाई नढाकोस्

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

/* papers = [{id, title, codeBadge}] — सबैमा कम्तीमा एउटा सालको प्रश्नपत्र छ */
async function qpRender(papers, paperId) {
  const host = document.getElementById('sylQP');
  if (!host) return;
  const seq = ++qpSeq;
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  const paper = papers.find(p => p.id === paperId) || papers[0];
  let years = [], year = '', html = '';
  try {
    const index = await qpIndex();
    years = Object.keys(index).filter(y => index[y].includes(paper.id)).sort((a, b) => b - a);
    year = years.includes(qpYear) ? qpYear : years[0];
    const r = await fetch(`./data/papers/${year}/${paper.id}.html`);
    if (r.ok) html = await r.text();
  } catch (e) {}
  if (seq !== qpSeq) return;
  host.dataset.paper = paper.id;
  root.innerHTML = `<link rel="stylesheet" href="./css/question-paper.css">
    <div class="paper" lang="ne">${html || '<div class="qp-msg">प्रश्नपत्र खुल्न सकेन। इन्टरनेट जाँच्नुहोस्।</div>'}</div>`;
  // CSS लोड नभएसम्म पत्र लुकाउने — नत्र खुल्दा एक झलक बेढंगको अक्षर देखिन्छ
  const css = root.querySelector('link'), sheet = root.querySelector('.paper');
  sheet.style.visibility = 'hidden';
  css.onload = css.onerror = () => { sheet.style.visibility = ''; };
  host.style.display = '';
  document.getElementById('sylTitle').innerHTML = sylRich(paper.title);
  qpYearPicker(papers, paper.id, years, year);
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
