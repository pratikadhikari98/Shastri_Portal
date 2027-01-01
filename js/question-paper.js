// ── प्रश्नपत्रसंग्रहमा विषयको प्रश्नपत्र ──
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
  if (host) { host.style.display = 'none'; delete host.dataset.paper; }
}

async function qpRender(paperId) {
  const host = document.getElementById('sylQP');
  if (!host) return;
  const seq = ++qpSeq;
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
  if (host.dataset.paper !== paperId) { root.innerHTML = ''; host.style.display = 'none'; }
  host.dataset.paper = paperId;
  let years, year, html = '';
  try {
    const index = await qpIndex();
    years = Object.keys(index).filter(y => index[y].includes(paperId)).sort((a, b) => b - a);
    if (seq !== qpSeq || !years.length) return;   // प्रश्नपत्र नभएको विषयमा केही नदेखाउने
    year = years.includes(qpYear) ? qpYear : years[0];
    const r = await fetch(`./data/papers/${year}/${paperId}.html`);
    if (r.ok) html = await r.text();
  } catch (e) {
    if (!years || !years.length) return;
  }
  if (seq !== qpSeq) return;
  root.innerHTML = `<link rel="stylesheet" href="./css/question-paper.css">
    <div class="qp-bar"><span>प्रश्नपत्र</span>
      <div class="menu-container">
        <button type="button" class="dot-menu-btn" aria-expanded="false">साल: ${qpNp(year)} <span aria-hidden="true">▾</span></button>
        <div class="dropdown-menu"><div class="menu-header">साल छान्नुहोस्</div>${years.map(y =>
          `<button type="button" class="menu-item ${y === year ? 'active' : ''}" data-year="${y}"><span>${qpNp(y)}</span><span>${y === year ? '✓' : ''}</span></button>`).join('')}</div>
      </div>
    </div>
    <div class="paper" lang="ne">${html || '<div class="qp-msg">प्रश्नपत्र खुल्न सकेन। इन्टरनेट जाँच्नुहोस्।</div>'}</div>`;
  host.style.display = '';
  root.querySelector('.qp-bar').onclick = e => {
    const menu = root.querySelector('.dropdown-menu'), btn = root.querySelector('.dot-menu-btn');
    const item = e.target.closest('.menu-item');
    if (item) { qpYear = item.dataset.year; qpRender(paperId); return; }
    btn.setAttribute('aria-expanded', menu.classList.toggle('open', !!e.target.closest('.dot-menu-btn') && !menu.classList.contains('open')));
  };
}
