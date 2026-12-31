/* ================================================
   शास्त्री पोर्टल — पाठ्यक्रम (वर्ष → विषय → पत्र)
   नयाँ वर्ष थप्न: data/syllabus/<वर्ष>.json राखेर SYLLABUS_YEARS मा अङ्क थप्ने।
   ================================================ */
'use strict';

const SYLLABUS_YEARS = [3];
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

const sylHex = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#1d4ed8';
const sylTheme = p => `--sd:${sylHex(p.theme && p.theme.dark)};--sp:${sylHex(p.theme && p.theme.primary)};--sm:${sylHex(p.theme && p.theme.mid)}`;

/* विषयको किताबमाथि देखिने कार्ड */
async function renderSyllabusBox(yearId, key) {
  const box = document.getElementById('yearSyllabus');
  if (!box) return;
  box.dataset.for = yearId + ':' + key;
  box.innerHTML = '';
  const papers = (await sylLoad(yearId))[key] || [];
  if (box.dataset.for !== yearId + ':' + key || !papers.length) return;
  box.innerHTML = `<div class="syl-box">${papers.map((p, i) => {
    const pct = sylPct(p, sylDone(p.id));
    return `<button class="syl-paper" style="${sylTheme(p)}" onclick="openSyllabus(${yearId},'${key}',${i})">
      <span class="syl-kicker">📖 पाठ्यक्रम</span>
      <span class="syl-paper-t">${sylEsc(p.title)}</span>
      <span class="syl-meta">${sylEsc(p.codeBadge)}</span>
      <span class="syl-foot"><span class="syl-bar"><span style="width:${pct}%"></span></span><span class="syl-pct">${pct}%</span></span></button>`;
  }).join('')}</div>`;
}

async function openSyllabus(yearId, key, i) {
  const p = ((await sylLoad(yearId))[key] || [])[i];
  if (!p) return;
  sylView = { paper: p, tab: 'units', yearId, key };
  document.getElementById('sylTitle').textContent = p.title;
  document.getElementById('sylSub').textContent = p.subtitle || '';
  document.getElementById('sylKicker').textContent = p.codeBadge || '';
  document.getElementById('syllabusModal').style.cssText = sylTheme(p);
  const hours = p.units.reduce((n, u) => n + (+u.hours || 0), 0);
  document.getElementById('sylStats').innerHTML = [[p.fullMarks, 'पूर्णाङ्क'], [hours || '—', 'घण्टा'], [p.units.length, 'एकाइ']]
    .map(([v, l]) => `<div><b>${sylEsc(v)}</b><span>${l}</span></div>`).join('');
  sylProgress();
  sylRender();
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
  units: ['पाठ्यांश', p => {
    const done = sylDone(p.id);
    return p.units.map(u => {
      const ids = sylIds(u);
      let n = 0;
      return `<details class="syl-unit" data-unit="${sylEsc(u.id)}"><summary><span class="syl-num">${sylEsc(u.numeral)}</span>
        <span class="syl-unit-t">${sylEsc(u.title)}<small>${sylEsc(u.hours)} घण्टा · <span class="syl-count">${ids.filter(x => done.has(x)).length}/${ids.length}</span></small></span></summary>
        ${u.groups.map(g => `<div class="syl-group">${sylEsc(g.heading)}</div>${g.items.map(t => { const id = ids[n++];
          return `<label class="syl-item"><input type="checkbox" value="${sylEsc(id)}" ${done.has(id) ? 'checked' : ''}><span>${sylEsc(t)}</span></label>`; }).join('')}`).join('')}
      </details>`;
    }).join('');
  }],
  about: ['परिचय', p => sylSec('परिचय', sylPara(p.description)) + sylSec('उद्देश्य', sylList(p.objectives)) + sylSec('शिक्षण विधि', sylPara(p.teachingMethod))],
  exam: ['परीक्षा', p =>
    sylSec('पूर्णाङ्क / उत्तीर्णाङ्क', sylPara(`${p.fullMarks} / ${p.passMarks || '—'}`) + sylPara(p.note)) +
    sylSec('अंक विभाजन', p.evaluation && sylTable(['खण्ड', 'प्रतिशत'], p.evaluation.map(r => [r.label, r.percent + '%']))) +
    sylSec('आन्तरिक मूल्याङ्कन', p.internalEval && sylTable(['शीर्षक', 'अङ्क'], p.internalEval.map(r => [r.item, r.marks]))) +
    sylSec('बाह्य परीक्षा', p.externalEval && sylTable(['समूह', 'प्रकार', 'सोधिने/गर्ने', 'अङ्क'], p.externalEval.map(r => [r.group, r.type, `${r.asked ?? ''}/${r.attempt ?? ''}`, (r.formula ? r.formula + ' = ' : '') + r.marks]))) +
    sylSec('विशिष्टीकरण तालिका', p.specGrid && sylTable(['प्रकरण', 'विवेचनात्मक', 'व्याख्यानात्मक', 'सङ्क्षिप्त', 'वस्तुगत', 'योग'], p.specGrid.map(r => [r.prakarana, r.viv, r.vya, r.sam, r.vas, r.total])))],
  model: ['नमुना प्रश्न', p => p.modelPaper && sylPara(p.modelPaper.meta) + p.modelPaper.groups.map(g => sylSec(`${sylEsc(g.title)} <small>${sylEsc(g.marks)}</small>`, g.items.map(sylPara).join(''))).join('')],
  books: ['पुस्तक', p => p.prescribedTexts && p.prescribedTexts.map(b => `<div class="syl-sec"><h4>${sylEsc(b.title)}</h4><p>${sylEsc(b.author)}<br>${sylEsc(b.details)}</p></div>`).join('')]
};

function sylRender() {
  const p = sylView.paper;
  const tabs = Object.entries(SYL_TABS).filter(([, [, fn]]) => fn(p));
  document.getElementById('sylTabs').innerHTML = tabs.map(([k, [label]]) => `<button class="${k === sylView.tab ? 'active' : ''}" onclick="sylTab('${k}')">${label}</button>`).join('');
  const body = document.getElementById('sylBody');
  body.innerHTML = SYL_TABS[sylView.tab][1](p);
  const page = document.getElementById('sylPage'), top = document.getElementById('sylHero').offsetHeight;
  if (page.scrollTop > top) page.scrollTop = top;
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

Object.assign(window, { renderSyllabusBox, openSyllabus, sylTab });
