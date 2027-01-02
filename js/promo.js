/* "प्रतीक साहित्य संग्रह" (अर्को वेबसाइट) को पपअप — निश्चित समय छैन, जुनसुकै पेजमा
   अल्गोरिदम:
   1. पहिलो पटक २० देखि ९० सेकेन्डभित्र कुनै पनि बेला।
   2. त्यसपछि ३-६ मिनेटको अनियमित अन्तर; दिनभरि जति धेरै देखियो, अन्तर उति लामो (बढीमा ४५ मिनेट)।
   3. पेज फेर्दा (अन्तर पुगेको भए) ३०% सम्भावनाले चाँडै।
   4. लेख्दै/एडिट गर्दै, अर्को झ्याल खुला, अफलाइन वा ट्याब लुकेको बेला पर्खन्छ।
   5. "पढ्न जानुहोस्" थिचेको भए २४ घण्टा आउँदैन। */
(function () {
  var URL_ = 'https://pratikadhikari98.com.np/';
  var KEY = 'promo-sahitya';
  var MIN = 60000;
  var busy = false, lastTouch = 0;

  function rand(a, b) { return a + Math.random() * (b - a); }
  var st = {};
  try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function newDay() {
    var d = new Date().toDateString();
    if (st.day !== d) { st.day = d; st.n = 0; }
  }

  function canShow() {
    if (busy || document.hidden || navigator.onLine === false) return false;
    if (Date.now() - lastTouch < 2500) return false;          // छुँदै/स्क्रोल गर्दै
    var el = document.activeElement;
    while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return false;
    // स्क्रिन ढाक्ने अर्को झ्याल (modal, menu, zoom, editor) खुला छ?
    var at = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    for (; at && at !== document.body && at !== document.documentElement; at = at.parentElement) {
      var cs = getComputedStyle(at);
      if (cs.position === 'fixed' && at.offsetHeight > innerHeight * 0.6) return false;
    }
    return !document.querySelector('.nav-fab.open');
  }

  function plan() {
    newDay();
    var gap = rand(3, 6) * MIN * Math.pow(1.7, Math.max(0, st.n - 1));
    st.next = Date.now() + Math.min(gap, 45 * MIN);
    save();
  }

  var RAW = 'https://raw.githubusercontent.com/pratikadhikari98/pratik-sahitya-sangrah-/main/';

  function excerpt(c) {
    var s = String(c || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 4).join('\n');
    return s.length > 240 ? s.slice(0, 240) + '…' : s;
  }
  function getJson(url, opt) {
    return fetch(url, opt).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  /* कविता सूची: पोर्टलमा राखिएको प्रति + साहित्य साइटको एडमिनले पछि थपेका/बदलेका */
  function poems() {
    return Promise.all([getJson('data/sahitya.json'), getJson(RAW + 'data/poems.json', { cache: 'no-cache' })])
      .then(function (r) {
        var list = r[0] || [], db = r[1] || {};
        var hidden = db.hidden || [], ov = db.overrides || {}, have = {};
        list = list.filter(function (p) { return hidden.indexOf(p.id) < 0; }).map(function (p) {
          have[p.id] = 1;
          var o = ov[p.id];
          if (!o) return p;
          return { id: p.id, color: o.coverColor || p.color, img: o.cover === '' ? '' : p.img, title: o.title || p.title, text: o.content ? excerpt(o.content) : p.text };
        });
        (db.poems || []).forEach(function (p) {
          if (have[p.id] || hidden.indexOf(p.id) >= 0 || p.category === 'lekh') return;
          list.push({ id: p.id, title: p.title, text: excerpt(p.content), color: p.coverColor,
            img: /^covers\/[\w.-]+$/.test(p.cover || '') ? RAW + p.cover : '' });
        });
        return list;
      });
  }

  function show() {
    busy = true;
    poems().then(function (list) {
      busy = false;
      if (!list.length || !canShow()) { if (!list.length) plan(); return; }
      busy = true;
      // पालैपालो: अघिल्लो पटक देखाएको पछिको कविता
      var i = list.map(function (p) { return p.id; }).indexOf(st.poem);
      var poem = list[(i + 1) % list.length];
      var box = document.createElement('div');
      box.className = 'promo';
      box.innerHTML =
        '<div class="promo-card" role="dialog" aria-modal="true" aria-labelledby="promoTitle">' +
          '<button type="button" class="nav-fab-item promo-x" aria-label="बन्द गर्नुहोस्"><span class="nav-fab-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></span><span>बन्द</span></button>' +
          '<div class="promo-cover"></div>' +
          '<div class="promo-body">' +
            '<div class="promo-from">प्रतीक साहित्य संग्रह</div>' +
            '<div class="promo-title" id="promoTitle"></div>' +
            '<div class="promo-desc"></div>' +
            '<a class="promo-go" target="_blank" rel="noopener">पूरा पढ्नुहोस्</a>' +
          '</div>' +
        '</div>';
      // फोटो नभए साहित्य साइटकै जस्तो किताब-आवरण
      var cover = box.querySelector('.promo-cover');
      function book() {
        cover.className = 'promo-cover is-book';
        cover.innerHTML = '<div class="promo-book"><div class="promo-book-frame"><span></span></div></div>';
        if (/^#[0-9a-f]{3,8}$/i.test(poem.color || '')) cover.firstChild.style.backgroundColor = poem.color;
        cover.querySelector('span').textContent = poem.title;
      }
      if (poem.img) {
        var img = new Image();
        img.alt = '';
        img.onerror = book;
        img.src = poem.img;
        cover.appendChild(img);
      } else book();
      box.querySelector('.promo-title').textContent = poem.title;
      box.querySelector('.promo-desc').textContent = poem.text;
      box.querySelector('.promo-go').href = URL_ + '?poem=' + encodeURIComponent(poem.id);
      function close() {
        box.remove();
        document.removeEventListener('keydown', esc);
        busy = false;
        plan();
      }
      function esc(e) { if (e.key === 'Escape') close(); }
      box.addEventListener('click', function (e) {
        var go = e.target.closest('.promo-go');
        if (e.target === box || e.target.closest('.promo-x') || go) close();
        if (go) { st.next = Date.now() + 24 * 60 * MIN; save(); }
      });
      document.addEventListener('keydown', esc);
      document.body.appendChild(box);
      newDay(); st.n++; st.last = Date.now(); st.poem = poem.id; save();
    });
  }

  ['pointerdown', 'touchmove', 'keydown', 'wheel', 'scroll'].forEach(function (ev) {
    window.addEventListener(ev, function () { lastTouch = Date.now(); }, { passive: true, capture: true });
  });
  window.addEventListener('hashchange', function () {
    if (Date.now() - (st.last || 0) > 3 * MIN && st.next - Date.now() < 45 * MIN && Math.random() < 0.3)
      { st.next = Date.now() + rand(3000, 8000); save(); }
  });
  window.addEventListener('load', function () {
    newDay();
    if (!st.next) st.next = Date.now() + rand(20000, 90000);
    else if (st.next < Date.now()) st.next = Date.now() + rand(8000, 40000);
    save();
    setInterval(function () { if (Date.now() >= st.next && canShow()) show(); }, 3000);
  });
})();
