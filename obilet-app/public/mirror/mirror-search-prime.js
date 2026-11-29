(function () {
  'use strict';

  var BADGE_SRC =
    'https://s3.eu-central-1.amazonaws.com/static.obilet.com/images/home-page-information/Bus/Browser/tr-TR/1.png';

  var SLOGAN_HTML =
    '<div class="search-header">' +
    "      <span>Türkiye'nin</span>" +
    '    <div class="content">' +
    '      <span>Popüler Seyahat Uygulaması <svg class="animation-approve"><use link:href="#animation-approve-symbol" xlink:href="#animation-approve-symbol"></use></svg></span>' +
    '         <span>Güvenilir Seyahat Uygulaması <svg class="animation-trust"><use link:href="#animation-trust-symbol" xlink:href="#animation-trust-symbol"></use></svg></span>' +
    '         <span>Bütçe Dostu Seyahat Uygulaması <svg class="animation-wallet"><use link:href="#animation-wallet-symbol" xlink:href="#animation-wallet-symbol"></use></svg></span>' +
    '     </div> </div>';

  function istanbulToday() {
    var parts = new Intl.DateTimeFormat('tr-TR', {
      timeZone: 'Europe/Istanbul',
      day: '2-digit',
      month: 'short',
      weekday: 'long',
    }).formatToParts(new Date());
    var monthsFix = {
      Oca: 'Oca',
      'Şub': 'Şub',
      Mar: 'Mar',
      Nis: 'Nis',
      May: 'May',
      Haz: 'Haz',
      Tem: 'Tem',
      'Ağu': 'Ağu',
      Eyl: 'Eyl',
      Eki: 'Eki',
      Kas: 'Kas',
      Ara: 'Ara',
    };
    var day = '';
    var month = '';
    var weekday = '';
    parts.forEach(function (p) {
      if (p.type === 'day') day = p.value;
      if (p.type === 'month') {
        var raw = p.value.replace('.', '').replace('.', '');
        month = monthsFix[raw] || raw;
      }
      if (p.type === 'weekday') weekday = p.value;
    });
    return { day: day, month: month, weekday: weekday };
  }

  function ensureHero() {
    var root = document.getElementById('search-containers');
    if (!root) return;

    if (!root.querySelector('.search-header')) {
      var holder = document.createElement('div');
      holder.innerHTML = SLOGAN_HTML;
      var header = holder.firstElementChild;
      var containers = root.querySelector('.containers');
      if (containers) {
        root.insertBefore(header, containers);
      } else {
        root.insertBefore(header, root.firstChild);
      }
    }

    var header = root.querySelector('.search-header');
    if (header) {
      header.style.display = 'flex';
      header.style.opacity = '1';
    }

    var banner = root.querySelector('.containers .banner');
    if (banner && !banner.querySelector('.desktop-badge')) {
      var img = document.createElement('img');
      img.src = BADGE_SRC;
      img.alt = 'badge-banner';
      img.className = 'desktop-badge';
      banner.appendChild(img);
    }
  }

  function fillSearchForm() {
    var originText = document.querySelector('#origin .display .text');
    var destText = document.querySelector('#destination .display .text');
    if (originText && !originText.textContent.trim()) {
      originText.textContent = 'Ankara';
    }
    if (destText && !destText.textContent.trim()) {
      destText.textContent = 'İstanbul Avrupa';
    }

    var dep = document.querySelector('#departure .display');
    if (dep) {
      var day = dep.querySelector('.day');
      var month = dep.querySelector('.month');
      var weekday = dep.querySelector('.weekday');
      var t = istanbulToday();
      if (day && !day.textContent.trim()) day.textContent = t.day;
      if (month && !month.textContent.trim()) month.textContent = t.month;
      if (weekday && !weekday.textContent.trim()) weekday.textContent = t.weekday;
    }

    document.querySelectorAll('#search .icon.spin').forEach(function (el) {
      el.style.display = 'none';
    });

    ['origin-input', 'destination-input'].forEach(function (id) {
      var input = document.getElementById(id);
      if (input) input.removeAttribute('disabled');
    });

    var today = document.getElementById('today');
    if (today && !(document.getElementById('tomorrow') || {}).checked) today.classList.add('active');

    var searchBtn = document.getElementById('search-button');
    if (searchBtn) searchBtn.removeAttribute('disabled');

    var booking = document.querySelector('.js-booking-search-parent');
    if (booking) booking.style.display = 'flex';
  }

  function run() {
    ensureHero();
    fillSearchForm();
  }

  run();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  }
  window.addEventListener('load', run);
  window.setInterval(function () {
    fillSearchForm();
  }, 800);
})();