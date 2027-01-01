// ── प्रश्नपत्रसंग्रह: विषय र साल एउटै मेन्यूबाट छानेर प्रश्नपत्र हेर्ने ──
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
  root.innerHTML = `<link rel="stylesheet" href="./css/question-paper.css">
    <div class="qp-bar">
      <button type="button" class="qp-pick" aria-expanded="false">
        <span class="qp-pick-t"><b>${sylEsc(paper.title)}</b><small>${sylEsc(paper.codeBadge)} · साल ${qpNp(year)}</small></span>
        <span class="qp-pick-go">विषय / साल <i aria-hidden="true">▾</i></span>
      </button>
      <div class="qp-panel">
        <div class="qp-h">साल</div>
        <div class="qp-years">${years.map(y =>
          `<button type="button" class="qp-year ${y === year ? 'active' : ''}" data-year="${y}">${qpNp(y)}</button>`).join('')}</div>
        <div class="qp-h">विषय</div>
        <div class="qp-subs">${papers.map(p =>
          `<button type="button" class="qp-sub ${p.id === paper.id ? 'active' : ''}" data-id="${sylEsc(p.id)}">
             <span>${sylEsc(p.title)}<small>${sylEsc(p.codeBadge)}</small></span><span class="qp-tick">${p.id === paper.id ? '✓' : ''}</span></button>`).join('')}</div>
      </div>
    </div>
    <div class="paper" lang="ne">${html || '<div class="qp-msg">प्रश्नपत्र खुल्न सकेन। इन्टरनेट जाँच्नुहोस्।</div>'}</div>`;
  host.style.display = '';
  const bar = root.querySelector('.qp-bar');
  bar.onclick = e => {
    const sub = e.target.closest('.qp-sub'), yr = e.target.closest('.qp-year');
    if (sub || yr) {
      if (yr) qpYear = yr.dataset.year;
      document.getElementById('sylPage').scrollTop = 0;
      qpRender(papers, sub ? sub.dataset.id : paper.id);
      return;
    }
    if (e.target.closest('.qp-pick')) bar.querySelector('.qp-pick').setAttribute('aria-expanded', bar.classList.toggle('open'));
  };
}
