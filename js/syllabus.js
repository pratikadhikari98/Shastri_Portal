/* ================================================
   शास्त्री पोर्टल — पाठ्यक्रम (वर्ष → विषय → पत्र)
   नयाँ वर्ष थप्न: data/syllabus/<वर्ष>.json राखेर SYLLABUS_YEARS मा अङ्क थप्ने।
   ================================================ */
'use strict';

const SYLLABUS_YEARS = [1, 2];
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

/* घण्टा र अङ्कका सङ्ख्या देखाइँदैन — डाटा फाइलमा रहन्छ, पर्दामा मात्र हटाइन्छ */
const sylClean = s => String(s ?? '').replace(/\s*\((?=[^()]*[0-9०-९])(?=[^()]*(?:घण्टा|अङ्काः|अङ्क |अङ्क\)| अङ्क|marks|hrs))[^()]*\)/gi, '').trim();
const sylCleanSub = s => String(s ?? '').split('|').filter(x => !/घण्टा|hrs|hours|marks|पूर्णाङ्क|उत्तीर्णाङ्क/i.test(x)).join('|').trim();
const sylHead = s => /^अङ्काः\s*[0-9०-९]+$/.test(s) ? '' : sylClean(s);

/* Feather आइकन (MIT) */
const SYL_ICONS = {
  list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  square: '<rect x="3" y="3" width="18" height="18" rx="2"/>',
  octagon: '<polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/>',
  triangle: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>',
  circle: '<circle cx="12" cy="12" r="10"/>',
  diamond: '<polygon points="12 2 22 12 12 22 2 12"/>',
  pentagon: '<polygon points="12 2 22 9.3 18.2 21 5.8 21 2 9.3"/>',
  hexagon: '<polygon points="7 3 17 3 22 12 17 21 7 21 2 12"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  drop: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  cross: '<polygon points="9 3 15 3 15 9 21 9 21 15 15 15 15 21 9 21 9 15 3 15 3 9 9 9"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  bolt: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  chevron: '<polyline points="9 18 15 12 9 6"/>',
  check: '<polyline points="20 6 9 17 4 12"/>'
};
const sylIcon = (n, cls = '') => `<svg class="syl-i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYL_ICONS[n]}</svg>`;
const SYL_MARKS = [['square', 'orange'], ['octagon', 'purple'], ['triangle', 'green'], ['circle', 'black'],
  ['diamond', 'red'], ['pentagon', 'blue'], ['hexagon', 'teal'], ['star', 'gold'], ['heart', 'pink'], ['drop', 'sky'], ['moon', 'indigo'], ['cross', 'lime'],
  ['shield', 'brown'], ['bookmark', 'magenta'], ['bolt', 'amber']];
const sylMark = i => { const [n, c] = SYL_MARKS[i % SYL_MARKS.length]; return sylIcon(n, c); };

/* विषयको किताबमाथि देखिने प्रश्नपत्रसंग्रह बटन */
async function renderSyllabusBox(yearId, key) {
  const box = document.getElementById('yearSyllabus');
  if (!box) return;
  box.dataset.for = yearId + ':' + key;
  box.innerHTML = '';
  const papers = (await sylLoad(yearId))[key] || [];
  if (box.dataset.for !== yearId + ':' + key || !papers.length) return;
  // पाठ्यक्रम लुकाइएको छ (डाटा data/syllabus/ मा सुरक्षित) — यही विषयका किताबको नाम, छुँदा प्रश्नपत्र
  const have = await qpHave();
  if (box.dataset.for !== yearId + ':' + key) return;
  box.innerHTML = `<div class="syl-menu"><div class="syl-menu-h">प्रश्नपत्रसंग्रह</div>${papers.map((p, i) => {
    const ok = have.includes(p.id);
    return `<button class="syl-row" ${ok ? `onclick="openQPaper(${yearId},'${key}','${sylEsc(p.id)}')"` : 'disabled style="opacity:.55"'}>${sylMark(i)}
      <span class="syl-row-t">${sylRich(p.title)}<small>${sylEsc(p.codeBadge)}${ok ? '' : ' · प्रश्नपत्र थपिने क्रममा'}</small></span>${ok ? sylIcon('chevron', 'end') : ''}</button>`;
  }).join('')}</div>`;
}

async function qpHave() {
  try { return Object.values(await qpIndex()).flat(); } catch (e) { return []; }
}

/* किताबको नाम छुँदा सिधै प्रश्नपत्र; मेन्यूमा त्यही विषयका पत्र मात्र */
async function openQPaper(yearId, key, id) {
  const have = await qpHave();
  const papers = ((await sylLoad(yearId))[key] || []).filter(p => have.includes(p.id));
  if (!papers.length) return;
  sylView = { paper: null, tab: 'qp', yearId, key };
  document.getElementById('sylKicker').textContent = '';
  document.getElementById('sylTitle').textContent = 'प्रश्नपत्रसंग्रह';
  document.getElementById('sylSub').textContent = '';
  document.getElementById('sylTabs').style.display = 'none';
  const pen = document.getElementById('sylHeadPen');
  if (pen) pen.innerHTML = sylPen('qpEditName()', 'विषयको नाम सम्पादन');
  const body = document.getElementById('sylBody');
  body.onchange = null;
  body.innerHTML = '';
  qpClear();
  document.getElementById('sylPage').scrollTop = 0;
  sylShow();
  qpRender(papers, id);
}

/* साइटको हेडर (लोगो सहित) माथि नै देखिने — पेज त्यसको तलबाट खुल्छ */
function sylShow() {
  const head = document.querySelector('.site-header');
  document.getElementById('syllabusModal').style.top = (head ? head.getBoundingClientRect().bottom : 0) + 'px';
  openOv('syllabusModal');
}

async function openSyllabus(yearId, key, i) {
  const p = ((await sylLoad(yearId))[key] || [])[i];
  if (!p) return;
  sylView = { paper: p, tab: p.units ? 'units' : 'full', yearId, key };
  document.getElementById('sylTitle').textContent = p.title;
  document.getElementById('sylSub').textContent = sylCleanSub(p.subtitle);
  document.getElementById('sylKicker').textContent = p.codeBadge || '';
  sylRender();
  sylShow();
}

const sylSec = (h, body) => body ? `<div class="syl-sec"><h4>${h}</h4>${body}</div>` : '';
const sylList = a => a && a.length ? `<ul>${a.map(x => `<li>${sylEsc(x)}</li>`).join('')}</ul>` : '';
const sylPara = s => s ? `<p>${sylEsc(s)}</p>` : '';
/* एक पङ्क्ति: § = उपशीर्षक, • = बुँदा; {rows} = तालिका (मोबाइलमा पढ्न सजिलो हुने गरी कार्ड) */
const sylRich = s => sylEsc(s).replace(/\*\*(?!\*)([^*]+)\*\*/g, '<b>$1</b>')
  .replace(/__(?!_)([^_]+)__/g, '<u>$1</u>').replace(/~~(?!~)([^~]+)~~/g, '<i>$1</i>').replace(/==(?!=)([^=]+)==/g, '<mark>$1</mark>');
const SYL_WRAP = { bold: '**', italic: '~~', under: '__', mark: '==' };
let sylUndo = [];
/* {बक्स} … {/बक्स} = बक्स; बन्द नगरिए आफैं बन्द हुन्छ */
function sylLines(list) {
  let open = 0;
  const html = list.map(s => {
    if (s === '{बक्स}') { open++; return '<div class="syl-box">'; }
    if (s === '{/बक्स}') return open ? (open--, '</div>') : '';
    return sylLine(s);
  }).join('');
  return html + '</div>'.repeat(open);
}
function sylLine(s) {
  if (s.rows) return s.rows.map(r => `<div class="syl-card">${r.h ? `<div class="syl-card-h">${sylEsc(r.label)} <b>${sylEsc(r.h)}</b></div>` : ''}${r.parts.map(([label, lines]) => `<div class="syl-card-l">${sylEsc(label)}</div>${sylLines(lines)}`).join('')}</div>`).join('');
  if (s.startsWith('>>')) return `<p class="syl-center">${sylRich(s.slice(2).trim())}</p>`;
  if (s === '---') return '<hr class="syl-hr">';
  if (s[0] === '§') return `<div class="syl-group${s.startsWith('§एकाइ ') ? ' syl-unit-h' : ''}">${sylRich(s.slice(1))}</div>`;
  if (/^(?:[•➢✓]|\*(?!\*))/.test(s)) return `<p class="syl-li">${sylRich(s.replace(/^(?:[•➢✓]|\*(?!\*))\s*/, ''))}</p>`;
  return s ? `<p>${sylRich(s)}</p>` : '';
}

const SYL_TABS = {
  units: ['पाठ्यांश', 'list', p => {
    const done = sylDone(p.id);
    return p.units && p.units.map((u, ui) => {
      const ids = sylIds(u);
      let n = 0;
      return `<details class="syl-unit" data-unit="${sylEsc(u.id)}"><summary>${sylMark(ui)}
        <span class="syl-row-t">${sylEsc(u.numeral)}. ${sylEsc(sylClean(u.title))}</span>${sylIcon('chevron', 'end')}</summary>
        ${u.groups.map(g => `${sylHead(g.heading) ? `<div class="syl-group">${sylEsc(sylHead(g.heading))}</div>` : ''}${g.items.map(t => { const id = ids[n++];
          return `<label class="syl-item"><input type="checkbox" value="${sylEsc(id)}" ${done.has(id) ? 'checked' : ''}><span>${sylEsc(t)}</span>${sylIcon('check', 'tick')}</label>`; }).join('')}`).join('')}
      </details>`;
    }).join('');
  }],
  full: ['पाठ्यांश', 'list', p => p.full && p.full.map((s, i) => `<details class="syl-unit"><summary>${sylMark(i)}<span class="syl-row-t">${sylEsc(s.title)}</span>${sylPen(`sylEdit(${i})`, 'सम्पादन')}${sylTrash(i)}${sylIcon('chevron', 'end')}</summary><div class="syl-full">${sylLines(s.paras)}</div></details>`).join('')],
  about: ['परिचय', 'info', p => sylSec('परिचय', sylPara(p.description)) + sylSec('उद्देश्य', sylList(p.objectives)) + sylSec('शिक्षण विधि', sylPara(p.teachingMethod))],
  model: ['नमुना प्रश्न', 'file', p => p.modelText ? `<div class="syl-sec syl-full">${sylLines(p.modelText)}</div>` : p.modelPaper && sylPara(sylCleanSub(p.modelPaper.meta)) + p.modelPaper.groups.map(g => sylSec(sylEsc(sylClean(g.title)), g.items.map(sylPara).join(''))).join('')],
  books: ['पुस्तक', 'book', p => p.prescribedTexts && p.prescribedTexts.map(b => `<div class="syl-sec"><h4>${sylEsc(b.title)}</h4><p>${sylEsc(b.author)}<br>${sylEsc(b.details)}</p></div>`).join('')]
};

function sylRender() {
  const p = sylView.paper;
  const tabs = Object.entries(SYL_TABS).filter(([, [, , fn]]) => fn(p));
  document.getElementById('sylTabs').innerHTML = tabs.map(([k, [label, icon]]) => `<button class="syl-row ${k === sylView.tab ? 'active' : ''}" onclick="sylTab('${k}')">${sylIcon(icon)}<span class="syl-row-t">${label}</span>${k === sylView.tab ? sylIcon('check', 'end purple') : ''}</button>`).join('');
  document.getElementById('sylTabs').style.display = tabs.length > 1 ? '' : 'none';   // एउटै मात्र भए ट्याब चाहिँदैन
  const body = document.getElementById('sylBody');
  body.innerHTML = SYL_TABS[sylView.tab][2](p);
  qpClear();
  const pen = document.getElementById('sylHeadPen');
  if (pen) pen.innerHTML = p.full ? sylPen('sylEdit(-1)', 'शीर्षक सम्पादन') + sylPlus() : '';
  document.getElementById('sylPage').scrollTop = 0;
  body.onchange = e => {
    const done = sylDone(p.id);
    e.target.checked ? done.add(e.target.value) : done.delete(e.target.value);
    try { localStorage.setItem(sylKey(p.id), JSON.stringify([...done])); } catch (err) {}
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

/* ════ Admin: पाठ्यक्रम सम्पादन (✏️) ════
   सम्पादकमा एक पङ्क्ति = एक अनुच्छेद। तालिका: {तालिका} … {/तालिका}, पङ्क्ति ## क्रम | नाम, महल === शीर्षक */
function sylToText(paras) {
  return paras.map(p => !p.rows ? p : ['{तालिका}', ...p.rows.flatMap(r =>
    [`## ${r.h} | ${r.label}`, ...r.parts.flatMap(([label, lines]) => [`=== ${label}`, ...lines])]), '{/तालिका}'].join('\n')).join('\n');
}
function sylFromText(text) {
  const out = []; let table = null, row = null, part = null;
  for (const line of text.split('\n').map(x => x.trim()).filter(Boolean)) {
    if (line === '{तालिका}' && !table) { table = { rows: [] }; row = part = null; }
    else if (line === '{/तालिका}' && table) { out.push(table); table = null; }
    else if (!table) out.push(line);
    else if (line.startsWith('## ')) {
      const [h, ...label] = line.slice(3).split('|');
      table.rows.push(row = { h: h.trim(), label: label.join('|').trim(), parts: [] }); part = null;
    } else if (row && /^===( |$)/.test(line)) row.parts.push(part = [line.slice(4), []]);
    else if (part) part[1].push(line);
    else throw new Error('तालिकाभित्र "## " र "=== " पङ्क्ति चाहिन्छ');
  }
  if (table) throw new Error('{/तालिका} छुट्यो');
  return out;
}

const sylPen = (call, label) => App.isAdmin ? `<button type="button" class="syl-pen" title="${label}" aria-label="${label}" onclick="event.preventDefault();event.stopPropagation();${call}">${PEN_SVG}</button>` : '';

/* टुलबार: [काम, नाम, आइकन]; null = समूह छुट्याउने धर्को */
const SYL_TOOLS = [
  ['undo', 'पछाडि', '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'], null,
  ['bold', 'बोल्ड', '<path d="M6 4h8a4 4 0 0 1 0 8H6zM6 12h9a4 4 0 0 1 0 8H6z"/>'],
  ['italic', 'ढल्के', '<path d="M19 4h-9M14 20H5M15 4 9 20"/>'],
  ['under', 'धर्को', '<path d="M6 3v7a6 6 0 0 0 12 0V3M4 21h16"/>'],
  ['mark', 'हाइलाइट', '<path d="m9 11-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>'], null,
  ['head', 'उपशीर्षक', '<path d="M6 4v16M18 4v16M6 12h12"/>'],
  ['bullet', 'बुँदा', '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'],
  ['number', 'क्रमाङ्क', '<path d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>'],
  ['center', 'बीचमा', '<path d="M18 10H6M21 6H3M21 14H3M18 18H6"/>'], null,
  ['line', 'रेखा', '<path d="M3 12h18"/>'],
  ['box', 'बक्स', '<rect x="3" y="5" width="18" height="14" rx="2"/>'],
  ['table', 'तालिका', '<path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 9h18M3 15h18M12 3v18"/>'], null,
  ['clear', 'सफा', '<path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l6 6a1 1 0 0 1 0 1.4L12 21M22 21H7M5 11l9 9"/>'],
  ['view', 'हेर्ने', '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>']
];
const sylToolbar = (tools = SYL_TOOLS) => `<div class="syl-tools" role="toolbar" aria-label="सम्पादन औजार">${tools.map(t => !t ? '<span class="syl-sep"></span>'
  : `<button type="button" data-tool="${t[0]}" onmousedown="event.preventDefault()" onclick="sylTool('${t[0]}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${t[2]}</svg><small>${t[1]}</small></button>`).join('')}</div>`;
function sylTool(kind) {
  const t = document.querySelector('#sylBody textarea');
  if (kind === 'view') {
    const v = document.getElementById('sylView');
    const btn = document.querySelector('.syl-tools [data-tool="view"]');
    if (!v.hidden) { v.hidden = true; btn.classList.remove('active'); return; }
    try { v.innerHTML = sylLines(sylFromText(t.value)); v.hidden = false; btn.classList.add('active'); } catch (e) { toast('⚠️ ' + e.message); }
    return;
  }
  if (kind === 'undo') { if (sylUndo.length) t.value = sylUndo.pop(); t.focus(); return; }
  sylUndo.push(t.value);
  let a = t.selectionStart, b = t.selectionEnd, text;
  const v = t.value;
  const m = SYL_WRAP[kind];
  if (m) {
    const sel = v.slice(a, b) || 'पाठ';
    text = sel.split('\n').map(l => l.trim() ? m + l + m : l).join('\n');
  } else if (kind === 'table') {
    // तालिका भित्र अर्को तालिका राख्न मिल्दैन
    a = v.indexOf('\n', b); a = b = a < 0 ? v.length : a;
    text = '\n{तालिका}\n## १ | एकाइ\n=== पाठ्यवस्तु\nयहाँ लेख्नुहोस्\n=== विवरण\nयहाँ लेख्नुहोस्\n{/तालिका}';
  } else {
    // पूरा पङ्क्तिमा लागू हुन्छ
    a = v.lastIndexOf('\n', a - 1) + 1;
    const end = v.indexOf('\n', b > a && v[b - 1] === '\n' ? b - 1 : b);
    b = end < 0 ? v.length : end;
    const sel = v.slice(a, b);
    if (kind === 'head') text = '§' + sel.replace(/^[§•]\s*/, '');
    else if (kind === 'bullet') text = sel.split('\n').map(l => '• ' + l.replace(/^[§•]\s*/, '')).join('\n');
    else if (kind === 'number') {
      let n = 0;
      text = sel.split('\n').map(l => l.trim() ? `${String(++n).replace(/\d/g, d => '०१२३४५६७८९'[d])}. ${l.replace(/^(?:[§•]|[०-९0-9]+\.)\s*/, '')}` : l).join('\n');
    }
    else if (kind === 'center') text = sel.split('\n').map(l => '>> ' + l.replace(/^>>\s*/, '')).join('\n');
    else if (kind === 'clear') text = sel.replace(/\*\*|__|~~|==/g, '').split('\n').filter(l => !['---', '{बक्स}', '{/बक्स}'].includes(l.trim())).map(l => l.replace(/^(?:§|•|>>)\s*/, '')).join('\n');
    else if (kind === 'line') text = sel ? sel + '\n---' : '---';
    else text = `{बक्स}\n${sel || 'बक्सभित्रको पाठ'}\n{/बक्स}`;
  }
  t.setRangeText(text, a, b, 'select');
  t.focus();
}

const sylBtn = (call, label, path) => App.isAdmin ? `<button type="button" class="syl-pen" title="${label}" aria-label="${label}" onclick="event.preventDefault();event.stopPropagation();${call}"><svg class="ico-pen" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg></button>` : '';
const sylPlus = () => sylBtn('sylEdit(sylView.paper.full.length)', 'नयाँ बाकस थप्ने', '<path d="M12 5v14M5 12h14"/>');
const sylTrash = i => sylBtn(`sylDelete(${i})`, 'बाकस हटाउने', '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/>');

async function sylDelete(i) {
  if (!App.isAdmin) return;
  const p = sylView.paper, sec = p.full[i], { yearId, key } = sylView;
  if (!confirm(`“${sec.title}” बाकस हटाउने?`)) return;
  const path = `data/syllabus/${yearId}.json`, title = sec.title, text = sylToText(sec.paras);
  const ok = await ghSave(async () => {
    const data = await GH.readJson(path);
    const q = data && (data[key] || []).find(x => x.id === p.id);
    const old = q && q.full[i];
    if (!old || old.title !== title || sylToText(old.paras) !== text)
      throw new Error('GitHub मा फाइल बदलिएको छ — पेज reload गरेर फेरि प्रयास गर्नुस्');
    q.full.splice(i, 1);
    await GH.writeText(path, JSON.stringify(data, null, 1), `Syllabus delete section: ${p.id}`);
    p.full.splice(i, 1);
    sylCache[yearId] = Promise.resolve(data);
  }, 'बाकस हटेन');
  if (!ok) return;
  toast('🗑️ बाकस हटाइयो');
  if (sylView.paper === p) sylRender();
}

/* i = खण्डको क्रम; i = full.length भए नयाँ खण्ड; i = -1 भए पत्रको शीर्षक */
function sylEdit(i) {
  if (!App.isAdmin) return;
  const p = sylView.paper, head = i < 0, isNew = !head && i === p.full.length;
  sylUndo = [];
  const before = head ? { title: p.title, codeBadge: p.codeBadge, subtitle: p.subtitle }
                      : isNew ? { title: '', text: '' } : { title: p.full[i].title, text: sylToText(p.full[i].paras) };
  const field = (k, v) => `<input class="syl-in" data-k="${k}" value="${sylEsc(v)}">`;
  const body = document.getElementById('sylBody');
  body.onchange = null;
  body.innerHTML = `<div class="syl-sec">${field('title', before.title)}${head
      ? field('codeBadge', before.codeBadge) + field('subtitle', before.subtitle)
      : `${sylToolbar()}
        <textarea class="syl-in" data-k="text" rows="18">${sylEsc(before.text)}</textarea><div class="syl-full syl-preview" id="sylView" hidden></div>`}
    <div class="syl-edit-btns"><button type="button" class="neu-btn" id="sylCancel">रद्द</button><button type="button" class="neu-btn" id="sylSave">सुरक्षित</button></div></div>`;
  document.getElementById('sylCancel').onclick = sylRender;
  document.getElementById('sylSave').onclick = async e => {
    const btn = e.currentTarget, now = {};
    body.querySelectorAll('.syl-in').forEach(el => now[el.dataset.k] = el.value.trim());
    if (!now.title) { toast('⚠️ शीर्षक खाली भयो'); return; }
    let paras;
    if (!head) { try { paras = sylFromText(now.text); } catch (err) { toast('⚠️ ' + err.message); return; } }
    btn.disabled = true;
    const path = `data/syllabus/${sylView.yearId}.json`, { yearId, key } = sylView;
    const ok = await ghSave(async () => {
      const data = await GH.readJson(path);
      const q = data && (data[key] || []).find(x => x.id === p.id);
      const sec = q && (head ? q : isNew ? { title: before.title, paras: [] } : q.full[i]);
      if (!sec || sec.title !== before.title || (!head && sylToText(sec.paras) !== before.text))
        throw new Error('GitHub मा फाइल बदलिएको छ — पेज reload गरेर फेरि प्रयास गर्नुस्');
      if (head) Object.assign(q, now); else { sec.title = now.title; sec.paras = paras; if (isNew) q.full.push(sec); }
      await GH.writeText(path, JSON.stringify(data, null, 1), `Syllabus edit: ${p.id}`);
      if (head) Object.assign(p, now); else if (isNew) p.full.push({ title: now.title, paras }); else Object.assign(p.full[i], { title: now.title, paras });
      sylCache[yearId] = Promise.resolve(data);
    }, 'पाठ्यक्रम सुरक्षित भएन');
    if (!ok) { btn.disabled = false; return; }
    toast('✅ सुरक्षित भयो');
    if (sylView.paper !== p) return;
    document.getElementById('sylTitle').textContent = p.title;
    document.getElementById('sylSub').textContent = sylCleanSub(p.subtitle);
    document.getElementById('sylKicker').textContent = p.codeBadge || '';
    sylRender();
  };
}

/* प्रश्नपत्र पेजको ✏️ — विषयको नाम/कोड (पाठ्यक्रमकै टुलबार; नाममा लाग्ने औजार मात्र) */
const SYL_NAME_TOOLS = ['undo', null, 'bold', 'italic', 'under', 'mark', null, 'clear', 'view'];
async function qpEditName() {
  if (!App.isAdmin) return;
  const id = document.getElementById('sylQP').dataset.paper, { yearId, key } = sylView;
  const p = ((await sylLoad(yearId))[key] || []).find(x => x.id === id);
  if (!p) return;
  sylUndo = [];
  const before = { title: p.title, codeBadge: p.codeBadge || '' };
  qpClear();
  document.getElementById('sylHeadPen').innerHTML = '';
  const body = document.getElementById('sylBody');
  body.innerHTML = `<div class="syl-sec"><h4>विषयको नाम</h4>
    ${sylToolbar(SYL_NAME_TOOLS.map(n => n && SYL_TOOLS.find(t => t && t[0] === n)))}
    <textarea class="syl-in" data-k="title" rows="3">${sylEsc(before.title)}</textarea><div class="syl-full syl-preview" id="sylView" hidden></div>
    <h4>विषय कोड</h4><input class="syl-in" data-k="codeBadge" value="${sylEsc(before.codeBadge)}">
    <div class="syl-edit-btns"><button type="button" class="neu-btn" id="sylCancel">रद्द</button><button type="button" class="neu-btn" id="sylSave">सुरक्षित</button></div></div>`;
  document.getElementById('sylCancel').onclick = () => openQPaper(yearId, key, id);
  document.getElementById('sylSave').onclick = async e => {
    const btn = e.currentTarget, now = {};
    body.querySelectorAll('.syl-in').forEach(el => now[el.dataset.k] = el.value.replace(/\s+/g, ' ').trim());
    if (!now.title) { toast('⚠️ नाम खाली भयो'); return; }
    btn.disabled = true;
    const path = `data/syllabus/${yearId}.json`;
    const ok = await ghSave(async () => {
      const data = await GH.readJson(path);
      const q = data && (data[key] || []).find(x => x.id === id);
      if (!q || q.title !== before.title || (q.codeBadge || '') !== before.codeBadge)
        throw new Error('GitHub मा फाइल बदलिएको छ — पेज reload गरेर फेरि प्रयास गर्नुस्');
      Object.assign(q, now);
      await GH.writeText(path, JSON.stringify(data, null, 1), `Syllabus edit: ${id}`);
      Object.assign(p, now);
      sylCache[yearId] = Promise.resolve(data);
    }, 'नाम सुरक्षित भएन');
    if (!ok) { btn.disabled = false; return; }
    toast('✅ सुरक्षित भयो');
    renderSyllabusBox(yearId, key);
    if (body.contains(btn)) openQPaper(yearId, key, id);
  };
}

Object.assign(window, { qpEditName,  renderSyllabusBox, openSyllabus, openQPaper, sylTab, sylEdit, sylTool, sylDelete });
