(function () {
  'use strict';

  var API = window.location.origin + '/api/duraklar';
  var RESULTS_URL = 'https://www.obilet.com/seferler/';
  var RECENT_KEY = 'mirror-recent-locations';
  var RECENT_MAX = 3;
  var isMobile = document.documentElement.getAttribute('data-mirror') === 'mobile';

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  // same output as obilet's #location-template
  function itemHtml(value, text, highlighted) {
    var h = '<li class="item' + (highlighted ? ' highlighted' : '') + '" data-value="' + esc(value) + '">';
    String(text).split('-').forEach(function (p, i) {
      h += i === 0 ? ' <span class="location">' + esc(p) + '&nbsp;&nbsp;&nbsp;</span>' : ' <span class="cityAndCountry">' + esc(p) + '</span>';
    });
    return h + ' </li>';
  }

  function readRecent(el) {
    try {
      var all = JSON.parse(localStorage.getItem(RECENT_KEY) || '{}');
      return Array.isArray(all[el]) ? all[el] : [];
    } catch (e) { return []; }
  }

  function pushRecent(el, loc) {
    if (!loc || !loc.id) return;
    var all;
    try { all = JSON.parse(localStorage.getItem(RECENT_KEY) || '{}'); } catch (e) { all = {}; }
    var list = (Array.isArray(all[el]) ? all[el] : []).filter(function (x) { return String(x.id) !== String(loc.id); });
    list.unshift({ id: String(loc.id), name: loc.name });
    all[el] = list.slice(0, RECENT_MAX);
    localStorage.setItem(RECENT_KEY, JSON.stringify(all));
  }

  function selectedLoc(id) {
    var native = document.querySelector('#' + id + ' select');
    var opt = native && (native.querySelector('option[selected]') || native.options[native.selectedIndex]);
    if (!opt) return null;
    return { id: opt.value, name: opt.textContent.replace(/\s+/g, ' ').trim() };
  }

  function initLocationPicker(id) {
    var sel = document.getElementById(id);
    var input = document.getElementById(id + '-input');
    if (!sel || !input) return;
    var group = sel.closest('.group');
    var displayText = sel.querySelector('.display .text');
    var native = sel.querySelector('select');
    var results = sel.querySelector('.results');
    if (!results) {
      results = document.createElement('div');
      results.className = 'results';
      sel.appendChild(results);
    }
    if (!sel.querySelector('button.close')) {
      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'close';
      closeBtn.tabIndex = -1;
      closeBtn.setAttribute('aria-label', 'select-close-button');
      closeBtn.textContent = 'X';
      sel.insertBefore(closeBtn, results);
    }
    input.removeAttribute('disabled');
    input.setAttribute('placeholder', input.getAttribute('data-placeholder') || '');
    if (!input.value) {
      var cur = selectedLoc(id);
      input.value = displayText && displayText.textContent.trim() ? displayText.textContent.trim() : (cur ? cur.name : '');
    }

    var lastItems = {};
    var previous = '';
    var timer = null;
    var reqId = 0;

    function defaults() {
      lastItems = {};
      var h = ' <ul>';
      var seen = {};
      readRecent(id).forEach(function (r) {
        seen[r.id] = 1;
        lastItems[r.id] = { id: r.id, display: r.name, text: r.name };
        h += itemHtml(r.id, r.name, false);
      });
      [].forEach.call(native.options, function (op) {
        if (seen[op.value]) return;
        seen[op.value] = 1;
        var txt = op.textContent.replace(/\s+/g, ' ').trim();
        lastItems[op.value] = { id: op.value, display: txt, text: txt };
        h += itemHtml(op.value, txt, false);
      });
      results.innerHTML = h + ' </ul><div class="state"></div>';
    }

    function search(q) {
      var my = ++reqId;
      fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: q, page: 1, element: id }) })
        .then(function (r) { return r.ok ? r.json() : { items: [] }; })
        .catch(function () { return { items: [] }; })
        .then(function (data) {
          if (my !== reqId) return;
          var items = Array.isArray(data && data.items) ? data.items : [];
          lastItems = {};
          var h = '<div class="state"></div> <ul>';
          items.forEach(function (it, i) {
            lastItems[it.id] = it;
            h += itemHtml(it.id, it.text || it.display || '', i === 0);
          });
          results.innerHTML = h + ' </ul>';
        });
    }

    function open() {
      if (sel.classList.contains('visible')) return;
      closeAll(id);
      previous = input.value;
      input.value = '';
      sel.classList.add('visible', 'mirror-editing');
      group.classList.add('active');
      defaults();
      if (document.activeElement !== input) input.focus();
    }

    function close(restore) {
      if (!sel.classList.contains('visible')) return;
      clearTimeout(timer);
      reqId++;
      sel.classList.remove('visible', 'mirror-editing');
      group.classList.remove('active');
      results.innerHTML = '';
      if (restore) input.value = previous;
      input.blur();
    }

    function choose(value) {
      var it = lastItems[value];
      if (!it) return;
      var name = (it.display || it.text || '').split('-')[0].trim();
      var opt = [].filter.call(native.options, function (o) { return o.value === String(value); })[0];
      if (!opt) {
        opt = document.createElement('option');
        opt.value = String(value);
        opt.className = 'notranslate';
        opt.textContent = name;
        native.appendChild(opt);
      }
      [].forEach.call(native.options, function (o) { o.toggleAttribute('selected', o === opt); });
      native.value = opt.value;
      previous = name;
      if (displayText) displayText.textContent = name;
      close(true);
    }

    sel._mirrorClose = close;
    input.addEventListener('focus', open);
    input.addEventListener('click', open);
    input.addEventListener('input', function () {
      clearTimeout(timer);
      var q = input.value.trim();
      if (!q) { defaults(); return; }
      timer = setTimeout(function () { search(q); }, 250);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close(true);
      if (e.key === 'Enter') {
        e.preventDefault();
        var hi = results.querySelector('li.item.highlighted') || results.querySelector('li.item');
        if (hi) choose(hi.getAttribute('data-value'));
      }
    });
    sel.addEventListener('click', function (e) {
      if (e.target.closest('button.close')) { e.stopPropagation(); close(true); return; }
      var li = e.target.closest('li.item');
      if (li) { e.stopPropagation(); choose(li.getAttribute('data-value')); return; }
      if (e.target.closest('.display')) open();
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('#' + id)) close(true); });
  }

  function closeAll(except) {
    ['origin', 'destination'].forEach(function (k) {
      var el = document.getElementById(k);
      if (k !== except && el && el._mirrorClose) el._mirrorClose(true);
    });
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function istanbulToday() {
    var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date()).split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function departureIso() {
    if (window.__mirrorDate) return window.__mirrorDate;
    var d = istanbulToday();
    var tm = document.getElementById('tomorrow');
    if (tm && tm.checked) d.setDate(d.getDate() + 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  // desktop "Bugün / Yarın" radios keep the date box in sync
  function initDesktopDay() {
    if (isMobile) return;
    var months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
    var days = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
    var today = document.getElementById('today');
    var tomorrow = document.getElementById('tomorrow');
    if (!today || !tomorrow) return;
    if (!tomorrow.checked) today.checked = true;
    function sync() {
      today.classList.toggle('active', today.checked);
      tomorrow.classList.toggle('active', tomorrow.checked);
      var p = departureIso().split('-');
      var d = new Date(+p[0], +p[1] - 1, +p[2]);
      var box = document.querySelector('#departure .display');
      if (!box) return;
      var dd = box.querySelector('.day'), mm = box.querySelector('.month'), wd = box.querySelector('.weekday');
      if (dd) dd.textContent = pad(d.getDate());
      if (mm) mm.textContent = months[d.getMonth()];
      if (wd) wd.textContent = days[d.getDay()];
    }
    today.addEventListener('change', sync);
    tomorrow.addEventListener('change', sync);
  }

  function initSearch() {
    var form = document.getElementById('search');
    var btn = document.getElementById('search-button');
    if (!form || !btn) return;
    btn.removeAttribute('disabled');
    function go(e) {
      e.preventDefault();
      var o = selectedLoc('origin');
      var d = selectedLoc('destination');
      if (!o || !d || o.id === d.id) return;
      pushRecent('origin', o);
      pushRecent('destination', d);
      // mobile uses obilet's own path shape: /seferler/<o>-<d>/<date>
      if (isMobile) {
        window.location.href = '/seferler/' + encodeURIComponent(o.id) + '-' + encodeURIComponent(d.id) +
          '/' + departureIso();
        return;
      }
      var params = 'o=' + encodeURIComponent(o.id) + '&d=' + encodeURIComponent(d.id) +
        '&on=' + encodeURIComponent(o.name) + '&dn=' + encodeURIComponent(d.name) +
        '&date=' + departureIso();
      window.location.href = '/mirror/sefer.html?' + params;
    }
    form.addEventListener('submit', go);
    btn.addEventListener('click', go);
  }

  function boot() {
    initLocationPicker('origin');
    initLocationPicker('destination');
    initDesktopDay();
    initSearch();
    redirectMobileVisitor();
  }

  /**
   * The mobile home normally routes to `/seferler/<o>-<d>/<date>`, which the
   * middleware rewrites to the mobile list. An older bundle sent phones here
   * instead, where they got the 1000px desktop layout, so forward them on.
   * Only for the list page: the home page is shared with the mobile shell.
   */
  function redirectMobileVisitor() {
    if (isMobile || !/\/sefer\.html$/.test(window.location.pathname)) return;
    if (!/Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(navigator.userAgent)) return;
    var q = new URLSearchParams(window.location.search);
    var o = q.get('o');
    var d = q.get('d');
    var date = q.get('date');
    if (!o || !d || !date) return;
    window.location.replace('/seferler/' + encodeURIComponent(o) + '-' + encodeURIComponent(d) + '/' + date);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
