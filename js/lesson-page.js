'use strict';
/* नयाँ डिजाइनको पाठ-पेज: data/pages/<bookId>.html भेटिए त्यही सामग्री देखाउँछ */
(() => {
  const PAGES = { eng1_2: 'History of English Literature' };
  let root = null, lessons = [], at = 0, mode = 'read';

  const close = () => { if (root) root.remove(); root = null; document.body.style.overflow = ''; };

  function draw() {
    const sec = lessons[at].cloneNode(true);
    sec.querySelectorAll('script, style, iframe, object, .lesson-header, .lesson-nav-footer, .exercise-header').forEach(e => e.remove());
    sec.querySelectorAll('*').forEach(e => [...e.attributes].forEach(a => { if (a.name.startsWith('on') || a.name === 'id') e.removeAttribute(a.name); }));
    const ex = [...sec.querySelectorAll('.exercise-box, .project-box')];
    const body = root.querySelector('.lp-body');
    body.textContent = '';
    const h = document.createElement('h1');
    h.textContent = lessons[at].querySelector('.lesson-title')?.textContent || `Lesson ${at + 1}`;
    body.append(h);
    if (mode === 'ex') body.append(...ex);
    else { ex.forEach(e => e.remove()); body.append(...sec.childNodes); }
    root.querySelectorAll('[data-i]').forEach(b => b.classList.toggle('on', +b.dataset.i === at));
    root.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
    root.querySelector('[data-step="-1"]').disabled = at === 0;
    root.querySelector('[data-step="1"]').disabled = at === lessons.length - 1;
    root.scrollTop = 0;
  }

  async function open(id) {
    let doc;
    try {
      const res = await fetch(`data/pages/${id}.html`);
      if (!res.ok) return;
      doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    } catch (e) { return; }
    lessons = [...doc.querySelectorAll('.lesson-section')];
    if (!lessons.length) return;
    close(); at = 0; mode = 'read';
    root = document.createElement('div');
    root.className = 'lp';
    root.setAttribute('role', 'dialog');
    root.innerHTML = `<div class="lp-top">
        <div class="lp-bar"><button type="button" class="lp-back" aria-label="पछाडि"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg></button><strong>${PAGES[id]}</strong></div>
        <div class="lp-chips">${lessons.map((_, i) => `<button type="button" data-i="${i}">पाठ ${'१२३४५६७८९'[i] || i + 1}</button>`).join('')}</div>
        <div class="lp-modes"><button type="button" data-m="read">पढ्ने</button><button type="button" data-m="ex">अभ्यास</button></div>
      </div>
      <article class="lp-body"></article>
      <div class="lp-nav"><button type="button" data-step="-1">← अघिल्लो</button><button type="button" data-step="1">अर्को →</button></div>`;
    root.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('lp-back')) return close();
      if (b.dataset.i) at = +b.dataset.i;
      else if (b.dataset.m) mode = b.dataset.m;
      else if (b.dataset.step) { at += +b.dataset.step; mode = 'read'; }
      else return;
      draw();
    };
    document.body.append(root);
    document.body.style.overflow = 'hidden';
    draw();
  }

  const goPage = window.go;
  window.go = function (page, params) {
    close();
    const out = goPage.apply(this, arguments);
    if (page === 'subject' && params && PAGES[params.subjectId]) open(params.subjectId);
    return out;
  };
  window.addEventListener('popstate', close);
})();
