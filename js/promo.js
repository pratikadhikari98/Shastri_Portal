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

  function show() {
    busy = true;
    var img = new Image();
    img.src = 'images/promo/sahitya-' + (1 + Math.floor(Math.random() * 3)) + '.webp';
    img.alt = '';
    img.onerror = function () { busy = false; plan(); };
    img.onload = function () {
      busy = false;
      if (!canShow()) return;          // अर्को पटकको जाँचमा फेरि प्रयास
      busy = true;
      var box = document.createElement('div');
      box.className = 'promo';
      box.innerHTML =
        '<div class="promo-card" role="dialog" aria-modal="true" aria-labelledby="promoTitle">' +
          '<button type="button" class="nav-fab-item promo-x" aria-label="बन्द गर्नुहोस्"><span class="nav-fab-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></span><span>बन्द</span></button>' +
          '<div class="promo-body">' +
            '<div class="promo-title" id="promoTitle">प्रतीक साहित्य संग्रह</div>' +
            '<div class="promo-desc">नेपाली कविता, निबन्ध र गजलको डिजिटल संग्रह</div>' +
            '<a class="promo-go" href="' + URL_ + '" target="_blank" rel="noopener">पढ्न जानुहोस्</a>' +
          '</div>' +
        '</div>';
      box.firstChild.insertBefore(img, box.firstChild.lastChild);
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
      newDay(); st.n++; st.last = Date.now(); save();
    };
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
