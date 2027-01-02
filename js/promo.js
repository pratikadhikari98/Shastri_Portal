/* साइट खोल्दा "प्रतीक साहित्य संग्रह" (अर्को वेबसाइट) को पपअप — एक भिजिटमा एक पटक */
(function () {
  var URL_ = 'https://pratikadhikari98.com.np/';
  var KEY = 'promo-sahitya-seen';
  try { if (sessionStorage.getItem(KEY)) return; } catch (e) {}

  function show() {
    var h = location.hash.replace('#', '');
    if ((h && h !== 'home') || navigator.onLine === false) return;
    var img = new Image();
    img.src = 'images/promo/sahitya-' + (1 + Math.floor(Math.random() * 3)) + '.webp';
    img.alt = '';
    img.onload = function () {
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
      }
      function esc(e) { if (e.key === 'Escape') close(); }
      box.addEventListener('click', function (e) {
        if (e.target === box || e.target.closest('.promo-x, .promo-go')) close();
      });
      document.addEventListener('keydown', esc);
      document.body.appendChild(box);
      try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
    };
  }
  window.addEventListener('load', function () { setTimeout(show, 1500); });
})();
