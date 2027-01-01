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

  /* पाठहरू एकपटक मात्र तान्ने; असफल भए फेरि प्रयास गर्न मिल्ने */
  const cache = {};
  const load = id => cache[id] || (cache[id] = fetch(`data/pages/${id}.html`)
    .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(t => [...new DOMParser().parseFromString(t, 'text/html').querySelectorAll('.lesson-section')])
    .catch(e => { delete cache[id]; throw e; }));

  function open(id, index) {
    close(); at = index; mode = 'read';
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

  /* अध्याय सूची: प्रश्नपत्रसंग्रहकै कार्ड-डिजाइन; पङ्क्ति छुँदा पाठ खुल्छ */
  async function list(id) {
    const el = document.getElementById('chList');
    if (!el) return;
    el.innerHTML = '<div class="syl-menu"><div class="syl-menu-h">अध्याय खुल्दै…</div></div>';
    let found;
    try { found = await load(id); } catch (e) { found = []; }
    if (!el.isConnected || App.currentChapterBookId !== id) return;
    el.innerHTML = `<div class="syl-menu"><div class="syl-menu-h">अध्याय</div>${found.length ? found.map((l, i) =>
      `<button type="button" class="syl-row" data-lesson="${i}">${sylMark(i)}<span class="syl-row-t">${sylEsc(l.querySelector('.lesson-title')?.textContent || `Lesson ${i + 1}`)}<small>पाठ ${'१२३४५६७८९'[i] || i + 1} · अभ्याससहित</small></span>${sylIcon('chevron', 'end')}</button>`).join('')
      : '<div class="syl-row">अध्याय खुल्न सकेन। इन्टरनेट जाँचेर फेरि खोल्नुहोस्।</div>'}</div>`;
    lessons = found;
    el.querySelectorAll('[data-lesson]').forEach(b => { b.onclick = () => { lessons = found; open(id, +b.dataset.lesson); }; });
  }

  const renderOld = window.renderChapterListHtml;
  window.renderChapterListHtml = function (bookId) {
    if (PAGES[bookId]) return list(bookId);
    return renderOld.apply(this, arguments);
  };
  /* वर्ष पेजको पुस्तक-सूचीमा खुल्ने अध्याय-लिस्ट: पाठहरू नै देखाउने, छुँदा सिधै पाठ खुल्ने */
  const toggleOld = window.toggleBookChapters;
  window.toggleBookChapters = async function (bookId, yearId, btn) {
    if (PAGES[bookId]) {
      try {
        App.chaptersCache = App.chaptersCache || {};
        App.chaptersCache[bookId] = (await load(bookId)).map((l, i) => ({ title: l.querySelector('.lesson-title')?.textContent || `Lesson ${i + 1}`, content: '' }));
      } catch (e) { toast('⚠️ अध्याय खुल्न सकेन। इन्टरनेट जाँच्नुहोस्।'); return; }
    }
    await toggleOld.apply(this, arguments);
    const item = PAGES[bookId] && btn.closest('.book-item');
    if (!item || !item.classList.contains('ch-open')) return;
    const panel = item.querySelector('.book-ch-panel');
    panel.classList.add('lp-panel');
    panel.innerHTML = `<div class="syl-menu"><div class="syl-menu-h">अध्याय</div>${App.chaptersCache[bookId].map((ch, i) =>
      `<button type="button" class="syl-row" onclick="openBookChapter('${bookId}',${yearId},${i})">${sylMark(i)}<span class="syl-row-t">${sylEsc(ch.title)}<small>पाठ ${'१२३४५६७८९'[i] || i + 1} · अभ्याससहित</small></span>${sylIcon('chevron', 'end')}</button>`).join('')}</div>`;
  };
  const chapterOld = window.openBookChapter;
  window.openBookChapter = async function (bookId, yearId, idx) {
    if (!PAGES[bookId]) return chapterOld.apply(this, arguments);
    try { lessons = await load(bookId); open(bookId, idx); }
    catch (e) { toast('⚠️ अध्याय खुल्न सकेन। इन्टरनेट जाँच्नुहोस्।'); }
  };
  const goPage = window.go;
  window.go = function () { close(); return goPage.apply(this, arguments); };
  window.addEventListener('popstate', close);
})();
