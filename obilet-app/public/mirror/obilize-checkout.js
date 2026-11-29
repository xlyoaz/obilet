(function () {
  'use strict';

  /**
   * Bridges the ZIP trip flow into the operator-driven funnel.
   *
   * The ZIP's own payment screen ends at a toast ("Ödeme altyapısı yakında
   * eklenecek"), so the money screens of this project — card, bank
   * verification, SMS, 3D Secure, confirmation — live in the Next.js app.
   *
   * This script adds one button to the ZIP payment screen. It seeds a session
   * from the journey + seats the visitor picked and continues in the React
   * funnel, so the ZIP frontend is untouched and the whole checkout works.
   *
   * When no API is reachable (e.g. opening the HTML file directly) the button
   * simply does not appear and the original toast stays in charge.
   */

  var BUTTON_ID = 'obilize-continue';

  function totalOf(text) {
    var m = /([\d.]+(?:,\d{2})?)\s*TL/.exec(text || '');
    return m ? m[1] : '';
  }

  function seatsFromScreen() {
    var chips = document.querySelectorAll('.sec .koltuk-chips .c');
    var seats = [];
    for (var i = 0; i < chips.length; i += 1) {
      var n = parseInt(chips[i].textContent, 10);
      if (n > 0) seats.push(n);
    }
    return seats;
  }

  function param(name) {
    return new URLSearchParams(location.search).get(name) || '';
  }

  function csrf() {
    var hit = document.cookie.split('; ').filter(function (c) {
      return c.indexOf('ob_csrf=') === 0;
    })[0];
    if (hit) return hit.split('=')[1];
    return fetch('/api/csrf', { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (j) { return j.token; });
  }

  function post(path, body) {
    return Promise.resolve(csrf()).then(function (token) {
      return fetch(path, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
        body: JSON.stringify(body || {}),
      }).then(function (res) {
        if (!res.ok) throw new Error('http ' + res.status);
        return res.json();
      });
    });
  }

  function install() {
    var payBtn = document.getElementById('payNow');
    if (!payBtn || document.getElementById(BUTTON_ID)) return;

    var btn = document.createElement('button');
    btn.id = BUTTON_ID;
    btn.type = 'button';
    btn.className = 'btn-pay';
    btn.style.marginTop = '12px';
    btn.innerHTML =
      '<span class="mid"><b>Kart ile Öde</b><small>Güvenli ödeme adımına geç</small></span>' +
      '<span class="arr">›</span>';

    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      btn.disabled = true;

      var seats = seatsFromScreen();
      var summary = document.querySelector('.fiyat');
      var amount = totalOf(summary ? summary.textContent : '');

      post('/api/mirror/checkout', {
        seats: seats,
        amount: amount,
        originName: param('on'),
        destName: param('dn'),
        date: param('date'),
        journeyId: param('journey') || null,
        partnerName: (document.querySelector('.cn') || {}).textContent || '',
      })
        .then(function (payload) {
          window.location.href = payload.next || '/odeme';
        })
        .catch(function () {
          btn.disabled = false;
          if (window.toast) window.toast('Ödeme adımına geçilemedi, lütfen tekrar deneyin.');
        });
    });

    payBtn.parentNode.insertBefore(btn, payBtn.nextSibling);
  }

  // The payment screen is re-rendered on every navigation inside sefer.js.
  var observer = new MutationObserver(function () {
    if (document.getElementById('payNow')) install();
  });

  function boot() {
    observer.observe(document.body, { childList: true, subtree: true });
    install();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
