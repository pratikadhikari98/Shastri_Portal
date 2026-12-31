/* ================================================
   शास्त्री पोर्टल — पाठ्यक्रम (वर्ष → विषय → पत्र)
   नयाँ वर्ष थप्न: data/syllabus/<वर्ष>.json राखेर SYLLABUS_YEARS मा अङ्क थप्ने।
   ================================================ */
'use strict';

const SYLLABUS_YEARS = [1, 3];
const sylCache = {};
let sylView = { paper: null, tab: 'units' };
const sylEsc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function sylLoad(yearId) {
  if (!SYLLABUS_YEARS.includes(yearId)) return Promise.resolve({});
  return (sylCache[yearId] = sylCache[yearId] || fetch(`data/syllabus/${yearId}.json`)
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .catch(() => { delete sylCache[yearId]; return {}; }));
}

/* प्रगति — यही फोनमा */
const sylKey = id => 'sp_syl_' + id;
function sylDone(id) { try { return new Set(JSON.parse(localStorage.getItem(sylKey(id)) || '[]')); } catch (e) { return new Set(); } }
const sylIds = u => u.groups.flatMap((g, gi) => g.items.map((_, i) => `${u.id}-${gi}-${i}`));
function sylPct(p, done) { const all = p.units.flatMap(sylIds); return all.length ? Math.round(all.filter(i => done.has(i)).length / all.length * 100) : 0; }

/* Feather आइकन (MIT) */
const SYL_ICONS = {
  list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  award: '<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  square: '<rect x="3" y="3" width="18" height="18" rx="2"/>',
  octagon: '<polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/>',
  triangle: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>',
  circle: '<circle cx="12" cy="12" r="10"/>',
  chevron: '<polyline points="9 18 15 12 9 6"/>',
  check: '<polyline points="20 6 9 17 4 12"/>'
};
const sylIcon = (n, cls = '') => `<svg class="syl-i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYL_ICONS[n]}</svg>`;
const SYL_MARKS = [['square', 'orange'], ['octagon', 'purple'], ['triangle', 'green'], ['circle', 'black']];
const sylMark = i => { const [n, c] = SYL_MARKS[i % SYL_MARKS.length]; return sylIcon(n, c); };

/* विषयको किताबमाथि देखिने कार्ड */
async function renderSyllabusBox(yearId, key) {
  const box = document.getElementById('yearSyllabus');
  if (!box) return;
  box.dataset.for = yearId + ':' + key;
  box.innerHTML = '';
  const papers = (await sylLoad(yearId))[key] || [];
  if (box.dataset.for !== yearId + ':' + key || !papers.length) return;
  box.innerHTML = `<div class="syl-menu"><div class="syl-menu-h">पाठ्यक्रम</div>${papers.map((p, i) => {
    const pct = sylPct(p, sylDone(p.id));
    return `<button class="syl-row" onclick="openSyllabus(${yearId},'${key}',${i})">${sylMark(i)}
      <span class="syl-row-t">${sylEsc(p.title)}<small>${sylEsc(p.codeBadge)} · ${pct}% पढियो</small></span>${sylIcon('chevron', 'end')}</button>`;
  }).join('')}</div>`;
}

async function openSyllabus(yearId, key, i) {
  const p = ((await sylLoad(yearId))[key] || [])[i];
  if (!p) return;
  sylView = { paper: p, tab: 'units', yearId, key };
  document.getElementById('sylTitle').textContent = p.title;
  document.getElementById('sylSub').textContent = p.subtitle || '';
  document.getElementById('sylKicker').textContent = p.codeBadge || '';
  const hours = p.units.reduce((n, u) => n + (+u.hours || 0), 0);
  document.getElementById('sylStats').textContent = `पूर्णाङ्क ${p.fullMarks} · ${hours ? hours + ' घण्टा · ' : ''}${p.units.length} एकाइ`;
  sylProgress();
  sylRender();
  // साइटको हेडर (लोगो सहित) माथि नै देखिने — पेज त्यसको तलबाट खुल्छ
  const head = document.querySelector('.site-header');
  document.getElementById('syllabusModal').style.top = (head ? head.getBoundingClientRect().bottom : 0) + 'px';
  openOv('syllabusModal');
}

const sylTable = (head, rows) => `<div class="syl-scroll"><table class="syl-table"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${sylEsc(c)}</td>`).join('')}</tr>`).join('')}</table></div>`;
const sylSec = (h, body) => body ? `<div class="syl-sec"><h4>${h}</h4>${body}</div>` : '';
const sylList = a => a && a.length ? `<ul>${a.map(x => `<li>${sylEsc(x)}</li>`).join('')}</ul>` : '';
const sylPara = s => s ? `<p>${sylEsc(s)}</p>` : '';

function sylProgress() {
  const pct = sylPct(sylView.paper, sylDone(sylView.paper.id));
  document.getElementById('sylBar').style.width = pct + '%';
  document.getElementById('sylPctText').textContent = pct + '% पढियो';
}

const SYL_TABS = {
  units: ['पाठ्यांश', 'list', p => {
    const done = sylDone(p.id);
    return p.units.map((u, ui) => {
      const ids = sylIds(u);
      let n = 0;
      return `<details class="syl-unit" data-unit="${sylEsc(u.id)}"><summary>${sylMark(ui)}
        <span class="syl-row-t">${sylEsc(u.numeral)}. ${sylEsc(u.title)}<small>${sylEsc(u.hours)} घण्टा · <span class="syl-count">${ids.filter(x => done.has(x)).length}/${ids.length}</span></small></span>${sylIcon('chevron', 'end')}</summary>
        ${u.groups.map(g => `<div class="syl-group">${sylEsc(g.heading)}</div>${g.items.map(t => { const id = ids[n++];
          return `<label class="syl-item"><input type="checkbox" value="${sylEsc(id)}" ${done.has(id) ? 'checked' : ''}><span>${sylEsc(t)}</span>${sylIcon('check', 'tick')}</label>`; }).join('')}`).join('')}
      </details>`;
    }).join('');
  }],
  about: ['परिचय', 'info', p => sylSec('परिचय', sylPara(p.description)) + sylSec('उद्देश्य', sylList(p.objectives)) + sylSec('शिक्षण विधि', sylPara(p.teachingMethod))],
  exam: ['परीक्षा', 'award', p =>
    sylSec('पूर्णाङ्क / उत्तीर्णाङ्क', sylPara(`${p.fullMarks} / ${p.passMarks || '—'}`) + sylPara(p.note)) +
    sylSec('अंक विभाजन', p.evaluation && sylTable(['खण्ड', 'प्रतिशत'], p.evaluation.map(r => [r.label, r.percent + '%']))) +
    sylSec('आन्तरिक मूल्याङ्कन', p.internalEval && sylTable(['शीर्षक', 'अङ्क'], p.internalEval.map(r => [r.item, r.marks]))) +
    sylSec('बाह्य परीक्षा', p.externalEval && sylTable(['समूह', 'प्रकार', 'सोधिने/गर्ने', 'अङ्क'], p.externalEval.map(r => [r.group, r.type, r.asked == null && r.attempt == null ? '' : `${r.asked ?? ''}/${r.attempt ?? ''}`, (r.formula ? r.formula + ' = ' : '') + r.marks]))) +
    sylSec('विशिष्टीकरण तालिका', p.specGrid && sylTable(['प्रकरण', 'विवेचनात्मक', 'व्याख्यानात्मक', 'सङ्क्षिप्त', 'वस्तुगत', 'योग'], p.specGrid.map(r => [r.prakarana, r.viv, r.vya, r.sam, r.vas, r.total])))],
  model: ['नमुना प्रश्न', 'file', p => p.modelPaper && sylPara(p.modelPaper.meta) + p.modelPaper.groups.map(g => sylSec(`${sylEsc(g.title)} <small>${sylEsc(g.marks)}</small>`, g.items.map(sylPara).join(''))).join('')],
  books: ['पुस्तक', 'book', p => p.prescribedTexts && p.prescribedTexts.map(b => `<div class="syl-sec"><h4>${sylEsc(b.title)}</h4><p>${sylEsc(b.author)}<br>${sylEsc(b.details)}</p></div>`).join('')]
};

function sylRender() {
  const p = sylView.paper;
  const tabs = Object.entries(SYL_TABS).filter(([, [, , fn]]) => fn(p));
  document.getElementById('sylTabs').innerHTML = tabs.map(([k, [label, icon]]) => `<button class="syl-row ${k === sylView.tab ? 'active' : ''}" onclick="sylTab('${k}')">${sylIcon(icon)}<span class="syl-row-t">${label}</span>${k === sylView.tab ? sylIcon('check', 'end purple') : ''}</button>`).join('');
  const body = document.getElementById('sylBody');
  body.innerHTML = SYL_TABS[sylView.tab][2](p);
  document.getElementById('sylPage').scrollTop = 0;
  body.onchange = e => {
    const done = sylDone(p.id);
    e.target.checked ? done.add(e.target.value) : done.delete(e.target.value);
    try { localStorage.setItem(sylKey(p.id), JSON.stringify([...done])); } catch (err) {}
    const unit = e.target.closest('.syl-unit'), all = [...unit.querySelectorAll('input')];
    unit.querySelector('.syl-count').textContent = all.filter(x => x.checked).length + '/' + all.length;
    sylProgress();
    renderSyllabusBox(sylView.yearId, sylView.key);
  };
}
function sylTab(k) { sylView.tab = k; sylRender(); }

/* पाठ्यक्रम खुला हुँदा हेडर थिचे पहिले पाठ्यक्रम बन्द हुने — पछाडिको पेज लुकेर नबदलियोस् */
document.addEventListener('click', e => {
  const m = document.getElementById('syllabusModal');
  if (!m || !m.classList.contains('open') || !e.target.closest('.site-header')) return;
  e.preventDefault(); e.stopPropagation();
  closeOv('syllabusModal');
}, true);

let sylResume = false;
document.addEventListener('click', e => {
  const m = document.getElementById('syllabusModal'), it = e.target.closest('.nav-fab-item');
  if (sylResume || !it || !m || !m.classList.contains('open')) return;
  e.preventDefault(); e.stopPropagation();
  window.addEventListener('popstate', () => setTimeout(() => { sylResume = true; it.click(); sylResume = false; }, 0), { once: true });
  closeOv('syllabusModal');
}, true);

Object.assign(window, { renderSyllabusBox, openSyllabus, sylTab });
