(function () {
  /** Orijinal: 10 sn × satır (3 → 30 sn). Yerelde biraz hızlı. */
  var SECONDS_PER_LINE = 4;

  function applyDuration(content, spans) {
    content.style.setProperty(
      'animation-duration',
      SECONDS_PER_LINE * spans.length + 's',
      'important'
    );
  }

  function initSloganCarousel() {
    var header = document.querySelector('.search-header');
    var content = header && header.querySelector('.content');
    if (!content) return;
    var spans = content.querySelectorAll('span');
    header.style.display = 'flex';
    header.style.opacity = '1';
    if (spans.length <= 1) return;

    var i;
    for (i = 0; i < spans.length; i++) {
      spans[i].style.transform =
        'rotateX(' + (360 / spans.length) * i + 'deg) translateZ(25px)';
    }

    if (!document.getElementById('mirror-slogan-keyframes')) {
      var keyframes =
        '33.333% { transform: rotateX(120deg); }' +
        '66.666% { transform: rotateX(240deg); }';
      if (spans.length === 3) {
        keyframes =
          '15% { transform: rotateX(0deg); }' +
          '50% { transform: rotateX(120deg); }' +
          '85% { transform: rotateX(240deg); }';
      }
      var style = document.createElement('style');
      style.id = 'mirror-slogan-keyframes';
      style.textContent = '@keyframes animation {' + keyframes + '}';
      document.head.appendChild(style);
    }

    applyDuration(content, spans);
  }

  /** site.css complete() sonrası mirror-page kurallarının kalması için */
  function ensureMirrorLayoutCss() {
    var id = 'mirror-page-layout';
    var existing = document.getElementById(id);
    if (existing) {
      existing.remove();
    }
    var link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'mirror-page.css?v=10';
    document.head.appendChild(link);
  }

  function boot() {
    initSloganCarousel();
    window.setInterval(initSloganCarousel, 2000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  window.addEventListener('load', function () {
    initSloganCarousel();
  });
  window.addEventListener('load', function () {
    setTimeout(ensureMirrorLayoutCss, 80);
  });
})();