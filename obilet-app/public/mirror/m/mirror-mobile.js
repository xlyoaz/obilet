(function () {
  'use strict';

  var PREV_PATH = 'M23.58,53,1.43,30.81a4.94,4.94,0,0,1,0-6.94L23.58,1.71c2-2,4.8-2.4,6.7-.41l.91.83c1.57,1.74,1.9,3.89.16,5.37C25.9,13,20.52,18.5,15.07,24a4.7,4.7,0,0,0,0,6.86C20.52,36.27,25.9,41.73,31.36,47.1c1.74,1.66,1.41,3.72-.16,5.54l-.91.74c-1.9,2-4.710,1.57-6.7-.41Z';
  var NEXT_PATH = 'M8.94,53,31.09,30.81a4.94,4.94,0,0,0,0-6.94L8.94,1.71c-2-2-4.8-2.4-6.7-.41l-.91.83C-.24,3.86-.57,6,1.16,7.5,6.62,13,12,18.5,17.450,24a4.7,4.7,0,0,1,0,6.86C12,36.27,6.62,41.73,1.16,47.1c-1.74,1.66-1.41,3.72.17,5.54l.91.74C4.14,55.37,7,55,8.94,53Z';
  var MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  var MAX_MONTHS_AHEAD = 12;

  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function istanbulToday() {
    var s = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date());
    var p = s.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function longText(d) { return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ' ' + WEEKDAYS[d.getDay()]; }

  var state = { date: istanbulToday(), view: null };

  /* ---------- search form (same rendered DOM as live obilet mobile) ---------- */
  function selectedOption(sel) { return sel && (sel.querySelector('option[selected]') || sel.querySelector('option')); }
  function optText(opt) { return opt ? opt.textContent.replace(/\s+/g, ' ').trim() : ''; }

  function primeForm() {
    var form = document.getElementById('search');
    if (!form || form.classList.contains('js')) return;
    form.classList.add('js');
    ['origin', 'destination'].forEach(function (id) {
      var input = document.getElementById(id + '-input');
      if (!input) return;
      input.removeAttribute('disabled');
      input.setAttribute('placeholder', input.getAttribute('data-placeholder') || '');
      input.value = optText(selectedOption(document.querySelector('#' + id + ' select')));
    });
    var originGroup = form.querySelector('.origin.location.group');
    var swap = document.getElementById('swap');
    if (originGroup && !swap) {
      swap = document.createElement('button');
      swap.type = 'button';
      swap.id = 'swap';
      swap.tabIndex = -1;
      swap.setAttribute('aria-label', 'Kalkış ve Varış Şehirlerini Değiştir');
      swap.innerHTML = '<svg><use link:href="#swap-symbol" xlink:href="#swap-symbol"></use></svg>';
      originGroup.appendChild(swap);
    }
    if (swap) swap.addEventListener('click', swapCities);
    var dep = document.getElementById('departure-input');
    if (dep) {
      dep.removeAttribute('disabled');
      dep.setAttribute('readonly', 'readonly');
      dep.tabIndex = -1;
    }
    var booking = form.querySelector('.js-booking-search-parent');
    if (booking) booking.style.display = 'block';
    var bookingInput = form.querySelector('.js-booking-search-input');
    if (bookingInput) bookingInput.removeAttribute('disabled');
    var btn = document.getElementById('search-button');
    if (btn) btn.removeAttribute('disabled');
    setDate(state.date);
  }

  function swapCities() {
    var o = document.getElementById('origin-input');
    var d = document.getElementById('destination-input');
    if (!o || !d) return;
    var t = o.value; o.value = d.value; d.value = t;
    var os = selectedOption(document.querySelector('#origin select'));
    var ds = selectedOption(document.querySelector('#destination select'));
    if (os && ds) {
      var oSel = document.querySelector('#origin select');
      var dSel = document.querySelector('#destination select');
      var ov = os.value, dv = ds.value;
      if (![].some.call(oSel.options, function (op) { return op.value === dv; })) oSel.appendChild(ds.cloneNode(true));
      if (![].some.call(dSel.options, function (op) { return op.value === ov; })) dSel.appendChild(os.cloneNode(true));
      [].forEach.call(oSel.options, function (op) { op.toggleAttribute('selected', op.value === dv); });
      [].forEach.call(dSel.options, function (op) { op.toggleAttribute('selected', op.value === ov); });
      oSel.value = dv;
      dSel.value = ov;
    }
  }

  function setDate(d) {
    state.date = d;
    window.__mirrorDate = iso(d);
    var input = document.getElementById('departure-input');
    if (input) input.value = longText(d);
    var today = istanbulToday();
    var diff = Math.round((d - today) / 86400000);
    var tBtn = document.getElementById('today');
    var tmBtn = document.getElementById('tomorrow');
    if (tBtn) tBtn.className = diff === 0 ? 'active' : '';
    if (tmBtn) tmBtn.className = diff === 1 ? 'active' : '';
  }

  /* ---------- datepicker (obilet markup) ---------- */
  function monthHtml(year, month) {
    var today = istanbulToday();
    var first = new Date(year, month, 1);
    var start = new Date(year, month, 1 - ((first.getDay() + 6) % 7));
    var minMonth = today.getFullYear() * 12 + today.getMonth();
    var cur = year * 12 + month;
    var prevDisabled = cur <= minMonth ? ' disabled' : '';
    var nextDisabled = cur >= minMonth + MAX_MONTHS_AHEAD ? ' disabled' : '';
    var h = '<table class="month"> <thead> <tr> <th class="prev' + prevDisabled + '"><svg xmlns="http://www.w3.org/2000/svg" version="1.1" baseProfile="full" viewBox="0 0 32.52 54.68"><path d="' + PREV_PATH + '"></path></svg></th>' +
      ' <td class="current" colspan="5">' + MONTHS[month] + ' ' + year + '</td>' +
      ' <th class="next' + nextDisabled + '"><svg xmlns="http://www.w3.org/2000/svg" version="1.1" baseProfile="full" viewBox="0 0 32.52 54.68"><path d="' + NEXT_PATH + '"></path></svg></th> </tr>' +
      ' <tr> <th>Pzt</th> <th>Sal</th> <th>Çar</th> <th>Per</th> <th>Cum</th> <th>Cts</th> <th>Paz</th> </tr> </thead> <tbody>';
    var d = new Date(start);
    for (var w = 0; w < 6; w++) {
      if (w > 0 && d.getMonth() !== month) break;
      h += ' <tr>';
      for (var i = 0; i < 7; i++) {
        var cls = (i >= 5 ? 'weekend' : 'week');
        if (d.getMonth() === month) cls += ' in';
        else cls += ' out ' + (d < first ? 'out-prev' : 'out-next');
        if (iso(d) === iso(state.date)) cls += ' selected';
        var dis = d < today ? ' disabled=""' : '';
        h += ' <td> <button type="button" data-date="' + iso(d) + '" class="' + cls + '" tabindex="-1"' + dis + '> <span>' + d.getDate() + '</span> </button> </td>';
        d.setDate(d.getDate() + 1);
      }
      h += ' </tr>';
    }
    return h + ' </tbody> </table> <ul class="special-days-list"> </ul>';
  }

  function picker() { return document.getElementById('departure'); }

  function renderPicker() {
    var dp = picker();
    var res = dp.querySelector('.result');
    if (!res) {
      res = document.createElement('div');
      res.className = 'result';
      res.tabIndex = -1;
      dp.appendChild(res);
    }
    res.setAttribute('data-month', state.view.y + '-' + pad(state.view.m + 1));
    res.innerHTML = monthHtml(state.view.y, state.view.m);
  }

  function openPicker() {
    var dp = picker();
    state.view = { y: state.date.getFullYear(), m: state.date.getMonth() };
    dp.classList.add('visible');
    dp.closest('.group').classList.add('active');
    dp.closest('.input-group').classList.add('active');
    renderPicker();
  }

  function closePicker() {
    var dp = picker();
    var res = dp && dp.querySelector('.result');
    if (!res) return;
    res.remove();
    dp.closest('.group').classList.remove('active');
    dp.closest('.input-group').classList.remove('active');
  }

  function initPicker() {
    var dp = picker();
    if (!dp) return;
    dp.addEventListener('click', function (e) {
      var nav = e.target.closest('th.prev, th.next');
      if (nav) {
        e.stopPropagation();
        if (nav.classList.contains('disabled')) return;
        var step = nav.classList.contains('next') ? 1 : -1;
        var idx = state.view.y * 12 + state.view.m + step;
        state.view = { y: Math.floor(idx / 12), m: idx % 12 };
        renderPicker();
        return;
      }
      var day = e.target.closest('button[data-date]');
      if (day) {
        e.stopPropagation();
        if (day.disabled) return;
        var p = day.getAttribute('data-date').split('-');
        setDate(new Date(+p[0], +p[1] - 1, +p[2]));
        closePicker();
        return;
      }
      if (e.target.closest('.result')) return;
      if (dp.querySelector('.result')) closePicker(); else openPicker();
    });
    var group = dp.closest('.group');
    group.querySelector('svg.calendar') && group.querySelector('svg.calendar').addEventListener('click', function () { openPicker(); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.departure.group')) closePicker(); });
    var today = document.getElementById('today');
    var tomorrow = document.getElementById('tomorrow');
    if (today) today.addEventListener('click', function (e) { e.stopPropagation(); today.blur(); closePicker(); setDate(istanbulToday()); });
    if (tomorrow) tomorrow.addEventListener('click', function (e) {
      e.stopPropagation();
      tomorrow.blur();
      closePicker();
      var t = istanbulToday();
      setDate(new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1));
    });
  }

  /* ---------- campaign banner under the search button (obilet Insider banner) ---------- */
  function initCampaignBanner() {
    var form = document.getElementById('search');
    if (!form || document.getElementById('mirror-campaign-banner')) return;
    if (sessionStorage.getItem('mirror-campaign-closed') === '1') return;
    var box = document.createElement('div');
    box.id = 'mirror-campaign-banner';
    box.innerHTML = '<a href="https://www.obilet.com/kampanyalar/15inci-yila-ozel-cekilis" aria-label="15. yıla özel büyük çekilişi kaçırma">' +
      '<img src="/m/cekilis-banner.png" alt="15. yıla özel büyük çekilişi kaçırma!" width="375" height="94"></a>' +
      '<button type="button" class="mcb-close" aria-label="Kapat">&times;</button>';
    form.parentNode.insertBefore(box, form.nextSibling);
    box.querySelector('.mcb-close').addEventListener('click', function () {
      sessionStorage.setItem('mirror-campaign-closed', '1');
      box.remove();
    });
  }

  /* ---------- sidebar & cookies ---------- */
  function initSidebar() {
    var sidebar = document.getElementById('sidebar');
    if (!sidebar) return;
    var overlay = document.createElement('ob-sidebar-overlay');
    overlay.style.cssText = 'display:none;position:fixed;top:0;left:0;width:100%;height:100%;opacity:1;z-index:699;background:rgba(0,0,0,.6);cursor:pointer;';
    document.body.appendChild(overlay);
    function setOpen(open) {
      if (open) sidebar.setAttribute('open', '');
      else sidebar.removeAttribute('open');
      overlay.style.display = open ? 'block' : 'none';
      document.body.style.overflow = open ? 'hidden' : '';
    }
    document.querySelectorAll('[data-toggle="sidebar"]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        setOpen(!sidebar.hasAttribute('open'));
      });
    });
    overlay.addEventListener('click', function () { setOpen(false); });
  }

  function initCookies() {
    var box = document.querySelector('.cookies-policy');
    if (!box) return;
    if (localStorage.getItem('mirror-cookies-ok') === '1') {
      box.classList.add('hidden');
      return;
    }
    box.querySelectorAll('button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        localStorage.setItem('mirror-cookies-ok', '1');
        box.classList.add('hidden');
      });
    });
  }

  function boot() {
    document.querySelectorAll('#search svg.loading').forEach(function (s) { s.style.display = 'none'; });
    primeForm();
    initCampaignBanner();
    initPicker();
    initSidebar();
    initCookies();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
