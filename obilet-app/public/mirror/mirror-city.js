(function () {
  'use strict';
  var API = window.location.origin + '/api/duraklar';
  var RECENT_KEY = 'mirror-recent-locations';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function recent(el) {
    try { var all = JSON.parse(localStorage.getItem(RECENT_KEY) || '{}'); return Array.isArray(all[el]) ? all[el] : []; } catch (e) { return []; }
  }

  function pushRecent(el, loc) {
    var all;
    try { all = JSON.parse(localStorage.getItem(RECENT_KEY) || '{}'); } catch (e) { all = {}; }
    var list = (Array.isArray(all[el]) ? all[el] : []).filter(function (x) { return String(x.id) !== String(loc.id); });
    list.unshift({ id: String(loc.id), name: loc.name });
    all[el] = list.slice(0, 3);
    localStorage.setItem(RECENT_KEY, JSON.stringify(all));
  }

  function search(q, el) {
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: q, page: 1, element: el }) })
      .then(function (r) { return r.ok ? r.json() : { items: [] }; })
      .then(function (d) { return Array.isArray(d && d.items) ? d.items : []; })
      .catch(function () { return []; });
  }

  // attach an obilet-like autocomplete list to an <input>; onPick({id,name})
  function attach(input, el, onPick) {
    var box = document.createElement('ul');
    box.className = 'mc-list';
    box.setAttribute('data-testid', 'city-results-' + el);
    input.parentNode.style.position = 'relative';
    input.parentNode.appendChild(box);
    var items = [], timer = null, req = 0, previous = '';

    function render(list) {
      items = list;
      box.innerHTML = list.map(function (it, i) {
        var parts = String(it.text || it.name || '').split(' - ');
        return '<li data-i="' + i + '" class="' + (i === 0 ? 'hl' : '') + '" data-testid="city-option-' + el + '-' + i + '"><b>' + esc(parts[0]) + '</b>' + (parts[1] ? '<span>' + esc(parts[1]) + '</span>' : '') + '</li>';
      }).join('');
      box.style.display = list.length ? 'block' : 'none';
    }
    function defaults() { render(recent(el).map(function (r) { return { id: r.id, text: r.name, display: r.name }; })); }
    function pick(it) {
      var name = String(it.display || it.text || it.name).split(' - ')[0].trim();
      input.value = name;
      previous = name;
      box.style.display = 'none';
      pushRecent(el, { id: it.id, name: name });
      onPick({ id: String(it.id), name: name });
    }
    input.addEventListener('focus', function () { previous = input.value; input.select(); defaults(); });
    input.addEventListener('input', function () {
      clearTimeout(timer);
      var q = input.value.trim();
      if (!q) { defaults(); return; }
      timer = setTimeout(function () {
        var my = ++req;
        search(q, el).then(function (list) { if (my === req) render(list); });
      }, 250);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); if (items[0]) pick(items[0]); }
      if (e.key === 'Escape') { box.style.display = 'none'; input.value = previous; input.blur(); }
    });
    box.addEventListener('mousedown', function (e) {
      var li = e.target.closest('li');
      if (!li) return;
      e.preventDefault();
      pick(items[+li.getAttribute('data-i')]);
    });
    input.addEventListener('blur', function () {
      setTimeout(function () { box.style.display = 'none'; if (!input.value.trim()) input.value = previous; }, 120);
    });
  }

  // resolve a city by seo slug (e.g. "istanbul") to {id,name}
  function resolve(slug) {
    return search(slug.replace(/_/g, ' '), 'origin').then(function (list) {
      var hit = list.filter(function (x) { return x.seoLocationName === slug; })[0] || list[0];
      return hit ? { id: String(hit.id), name: String(hit.display || hit.text).split(' - ')[0] } : null;
    });
  }

  var css = document.createElement('style');
  css.textContent = '.mc-list{display:none;position:absolute;left:0;right:0;top:100%;margin:2px 0 0;padding:0;list-style:none;background:#fff;border:1px solid #dcdcdc;border-radius:6px;box-shadow:0 6px 18px rgba(0,0,0,.12);z-index:1000;max-height:280px;overflow-y:auto}' +
    '.mc-list li{padding:11px 14px;cursor:pointer;font-size:15px;color:#3c4448;border-bottom:1px solid #f1f1f1;display:flex;gap:8px;align-items:baseline}' +
    '.mc-list li span{font-size:13px;color:#8a9298}.mc-list li.hl,.mc-list li:hover{background:#f5f6f7}';
  document.head.appendChild(css);

  window.MirrorCity = { attach: attach, resolve: resolve, pushRecent: pushRecent };
})();
