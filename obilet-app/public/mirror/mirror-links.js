(function () {
  'use strict';

  var APP = /(adjust\.com|apps\.apple\.com|play\.google\.com|appgallery|huawei\.com|onelink)/i;
  var SOCIAL = /(facebook\.com|instagram\.com|twitter\.com|(^|\.)x\.com|youtube\.com|linkedin\.com|tiktok\.com)/i;
  var ASSET = /^\/(Desktop|Mobile|Content|wp-content|images)\b|\.(css|js|png|jpe?g|gif|svg|webp|ico|json)$/i;

  function localUrl(href, text) {
    if (!href || /^(#|javascript:|mailto:|tel:)/i.test(href)) return null;
    var u;
    try { u = new URL(href, location.href); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    var h = u.hostname;
    var p;
    try { p = decodeURIComponent(u.pathname).trim(); } catch (e) { p = u.pathname; }
    p = p.replace(/\/+$/, '') || '/';
    if (h === location.hostname) {
      if (p === '/' || p === '/m' || p.indexOf('/mirror') === 0 || /\.html$/.test(p) || p.indexOf('/api/') === 0 || ASSET.test(p)) return null;
    } else if (/(^|\.)obilet\.com$/.test(h)) {
      if (/^(static|s3|cdn)/.test(h) || ASSET.test(p)) return null;
      if (h.indexOf('blog.') === 0) p = '/blog' + (p === '/' ? '' : p);
      else if (h.indexOf('yardim.') === 0) p = '/yardim';
    } else if (APP.test(h)) p = '/mobil-uygulama-indir';
    else if (SOCIAL.test(h)) p = '/sosyal-medya';
    else if (/ticaret\.gov\.tr$/.test(h)) p = '/etbis';
    else if (/(googleapis|gstatic|amazonaws)\./.test(h)) return null;
    else p = '/dis-baglanti';
    if (p === '/' || /^\/[a-z]{2}$/.test(p)) return '/';
    var qs = '?p=' + encodeURIComponent(p);
    var tab = u.searchParams.get('tab');
    if (tab) qs += '&tab=' + encodeURIComponent(tab);
    if (text) qs += '&t=' + encodeURIComponent(text.slice(0, 120));
    return '/mirror/sayfa.html' + qs;
  }
  window.__mirrorLocal = localUrl;

  function linkText(a) {
    var t = (a.getAttribute('title') || '').trim();
    if (!t || /select$/i.test(t)) t = (a.textContent || '').replace(/\s+/g, ' ').trim();
    return t.length > 2 && t.length < 90 ? t : '';
  }

  var OFF = /^\/(ucak-bileti|otel|arac-kiralama|feribot-bileti)(\/|$)/;
  function isOff(href) {
    if (!href) return false;
    try {
      var u = new URL(href, location.href);
      var p = u.pathname;
      if (u.pathname === '/sayfa.html') p = u.searchParams.get('p') || '';
      return (/(^|\.)obilet\.com$/.test(u.hostname) || u.hostname === location.hostname) && OFF.test(p);
    } catch (e) { return false; }
  }
  function disable(a) {
    a.removeAttribute('href');
    a.removeAttribute('target');
    a.classList.add('mirror-off');
    a.setAttribute('aria-disabled', 'true');
    a.setAttribute('title', 'Bu hizmet şu an kullanılamıyor');
  }
  function note(m) {
    var t = document.createElement('div');
    t.textContent = m;
    t.setAttribute('data-testid', 'mirror-off-toast');
    t.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:rgba(40,44,48,.95);color:#fff;padding:12px 18px;border-radius:8px;font:14px Roboto,Arial,sans-serif;z-index:99999;max-width:90vw;text-align:center';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2400);
  }

  function fixLink(a) {
    if (a.__mirrorDone) return;
    a.__mirrorDone = true;
    if (isOff(a.getAttribute('href'))) { disable(a); return; }
    if (a.id === 'language-modal-btn') { a.setAttribute('href', '/sayfa.html?p=%2Fdil-secimi'); return; }
    if (a.id === 'currency-modal-btn' && !a.textContent.trim()) { a.parentNode && (a.parentNode.style.display = 'none'); return; }
    var l = localUrl(a.getAttribute('href'), linkText(a));
    if (!l) return;
    a.setAttribute('href', l);
    a.removeAttribute('target');
  }

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.tagName === 'A') fixLink(root);
    [].forEach.call(root.querySelectorAll('a'), fixLink);
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a) return;
    if (a.classList.contains('mirror-off')) {
      e.preventDefault(); e.stopPropagation();
      note('Şu an yalnızca otobüs bileti hizmeti aktif.');
      return;
    }
    a.__mirrorDone = false;
    fixLink(a);
  }, true);

  var nativeOpen = window.open;
  window.open = function (url) {
    var l = typeof url === 'string' && localUrl(url);
    if (l) { location.href = l; return null; }
    return nativeOpen.apply(window, arguments);
  };

  /* ---------- hamburger sidebar for clone pages (sefer / sayfa) ---------- */
  var MENU = [
    ['/', 'Ana Sayfa', '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
    ['/sayfa.html?p=%2Fdil-secimi', 'Türkçe', null],
    ['/sayfa.html?p=%2Fuye%2Fgiris', 'Giriş Yap', '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>', 'guest'],
    ['/sayfa.html?p=%2Fuye%2Fhesabim', 'Hesabım', '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>', 'member'],
    ['/sayfa.html?p=%2Fotobus-bileti-sorgulama-ve-iptali', 'Seyahat Sorgula', '<path d="M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z"/><path d="M14 7v12" stroke-dasharray="2 2"/>', 'guest'],
    ['/sayfa.html?p=%2Fuye%2Fbiletler', 'Seyahatlerim', '<path d="M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z"/><path d="M14 7v12" stroke-dasharray="2 2"/>', 'member'],
    ['/sayfa.html?p=%2Fotobus-bileti-kampanyalari', 'Kampanyalar', '<rect x="3" y="8" width="18" height="13" rx="1"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1"/>'],
    ['/sayfa.html?p=%2Fyardim', 'Yardım', '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>'],
  ];

  function loggedIn() {
    try { return !!JSON.parse(localStorage.getItem('mirror-user') || 'null'); } catch (e) { return false; }
  }

  function initSidebar() {
    var btn = document.querySelector('.hdr-menu');
    if (!btn || document.getElementById('mirror-sidebar')) return;
    var css = document.createElement('style');
    css.textContent =
      '#mirror-sidebar-ov{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:900;opacity:0;pointer-events:none;transition:opacity .2s}' +
      '#mirror-sidebar{position:fixed;top:0;right:0;bottom:0;width:260px;max-width:80vw;background:#fff;z-index:901;transform:translateX(100%);transition:transform .25s ease;font-family:Roboto,Arial,sans-serif;overflow-y:auto}' +
      'body.ms-open #mirror-sidebar{transform:none}body.ms-open #mirror-sidebar-ov{opacity:1;pointer-events:auto}' +
      '#mirror-sidebar .ms-x{display:block;margin:10px 10px 4px auto;background:none;border:0;font-size:26px;line-height:1;color:#3c4448;cursor:pointer;padding:4px 8px}' +
      '#mirror-sidebar a{display:flex;align-items:center;gap:18px;padding:0 20px;height:60px;color:#3c4448;text-decoration:none;font-size:16px}' +
      '#mirror-sidebar a span{flex:1;border-bottom:1px solid #ececec;height:100%;display:flex;align-items:center}' +
      '#mirror-sidebar a:last-child span{border-bottom:0}#mirror-sidebar a:hover{background:#f7f7f7}' +
      '#mirror-sidebar svg,#mirror-sidebar img{width:22px;height:22px;flex:0 0 22px}';
    document.head.appendChild(css);
    var ov = document.createElement('div');
    ov.id = 'mirror-sidebar-ov';
    var side = document.createElement('aside');
    side.id = 'mirror-sidebar';
    side.setAttribute('data-testid', 'mirror-sidebar');
    var user = loggedIn();
    side.innerHTML = '<button class="ms-x" aria-label="Kapat" data-testid="sidebar-close">&times;</button>' + MENU.filter(function (m) {
      return !m[3] || (m[3] === 'member') === user;
    }).map(function (m, i) {
      var ic = m[2] ? '<svg viewBox="0 0 24 24" fill="none" stroke="#5d686e" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + m[2] + '</svg>'
        : '<img src="https://s3.eu-central-1.amazonaws.com/static.obilet.com/language/tr-TR.svg" alt="">';
      return '<a href="' + m[0] + '" data-testid="sidebar-link-' + i + '">' + ic + '<span>' + m[1] + '</span></a>';
    }).join('');
    document.body.appendChild(ov);
    document.body.appendChild(side);
    function toggle(open) { document.body.classList.toggle('ms-open', open); }
    btn.setAttribute('data-testid', 'hamburger-button');
    btn.addEventListener('click', function () { toggle(true); });
    ov.addEventListener('click', function () { toggle(false); });
    side.querySelector('.ms-x').addEventListener('click', function () { toggle(false); });
  }

  function initCookies() {
    var c = document.querySelector('.cookies-policy');
    if (!c) return;
    function hide() { c.classList.remove('show'); c.classList.add('hidden'); }
    if (localStorage.getItem('mirror-cookies')) { hide(); return; }
    c.addEventListener('click', function (e) {
      var b = e.target.closest('button, a.close');
      if (!b) return;
      e.preventDefault();
      localStorage.setItem('mirror-cookies', '1');
      hide();
    });
  }

  function boot() {
    var st = document.createElement('style');
    st.textContent = '.mirror-off{opacity:.4!important;filter:grayscale(1);cursor:not-allowed!important}';
    document.head.appendChild(st);
    initCookies();
    scan(document.body);
    new MutationObserver(function (muts) {
      muts.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) scan(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
    initSidebar();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
