(function () {
  'use strict';

  function addJsClass() {
    document.body.classList.add('js');
    document.documentElement.classList.add('js');
  }

  function revealPageChrome() {
    var rest = document.getElementById('rest');
    var footer = document.getElementById('footer');
    if (rest) {
      rest.style.visibility = 'visible';
      rest.style.opacity = '1';
    }
    if (footer) {
      footer.style.visibility = 'visible';
      footer.style.opacity = '1';
    }
    var toTop = document.getElementById('to-top');
    if (toTop) {
      toTop.style.opacity = '1';
      toTop.style.visibility = 'visible';
    }
  }

  function lazyLoadImages(root) {
    var scope = root || document;
    scope.querySelectorAll('img.lazy[data-src]').forEach(function (img) {
      img.src = img.getAttribute('data-src') || img.dataset.src;
      img.classList.remove('lazy');
      img.classList.add('loaded-lazy');
    });
    scope.querySelectorAll('img[data-src]:not(.loaded-lazy)').forEach(function (img) {
      if (!img.src || img.src.indexOf('data:') === 0) {
        img.src = img.getAttribute('data-src');
      }
    });
  }

  function cardOrder(card) {
    var o = parseInt(card.style.order, 10);
    if (!isNaN(o)) return o;
    return parseInt(card.getAttribute('data-order-bus'), 10) || 9999;
  }

  function filterPromotionCards(category) {
    var cards = [].slice.call(document.querySelectorAll('.promotion-card'));
    var visible = [];
    cards.forEach(function (card) {
      card.classList.add('hidden');
      if (category === 'featured') {
        if (card.classList.contains('featured')) visible.push(card);
      } else if (card.classList.contains(category)) {
        visible.push(card);
      }
    });
    visible.sort(function (a, b) {
      return cardOrder(a) - cardOrder(b);
    });
    visible.slice(0, 4).forEach(function (card) {
      card.classList.remove('hidden');
    });
  }

  function initPromotions() {
    var tabs = document.querySelectorAll('.promotion-tabs .tab-item');
    if (!tabs.length) return;
    filterPromotionCards('featured');
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function (e) {
        e.preventDefault();
        tabs.forEach(function (t) {
          t.classList.remove('active');
        });
        tab.classList.add('active');
        filterPromotionCards(tab.getAttribute('data-category') || 'featured');
      });
    });
    var left = document.querySelector('.promotion-navigation .left');
    var right = document.querySelector('.promotion-navigation .right');
    var index = 0;
    function step(dir) {
      var cat =
        document.querySelector('.promotion-tabs .tab-item.active') ||
        tabs[0];
      var category = (cat && cat.getAttribute('data-category')) || 'featured';
      var cards = [].slice
        .call(document.querySelectorAll('.promotion-card'))
        .filter(function (c) {
          return (
            !c.classList.contains('hidden') &&
            (category === 'featured'
              ? c.classList.contains('featured')
              : c.classList.contains(category))
          );
        });
      if (cards.length < 2) return;
      index = (index + dir + cards.length) % cards.length;
      cards.forEach(function (c, i) {
        c.style.order = i === index ? '0' : String(i + 1);
      });
    }
    if (left) left.addEventListener('click', function () { step(-1); });
    if (right) right.addEventListener('click', function () { step(1); });
  }

  function initFaq() {
    var container = document.getElementById('faq-container');
    if (!container) return;
    container.querySelectorAll('.question').forEach(function (q) {
      q.addEventListener('click', function () {
        var group = q.closest('.question-group');
        if (!group) return;
        if (group.classList.contains('open')) {
          group.classList.remove('open');
          group.classList.add('collapsed');
        } else {
          group.classList.add('open');
          group.classList.remove('collapsed');
        }
      });
    });
  }

  function initSearchFormMirror() {
    document.querySelectorAll('#search .icon.spin').forEach(function (el) {
      el.style.display = 'none';
    });

    function fillSelect(id) {
      var wrap = document.getElementById(id);
      if (!wrap) return;
      var opt = wrap.querySelector('option[selected]') || wrap.querySelector('option');
      var textEl = wrap.querySelector('.display .text');
      if (opt && textEl && !textEl.textContent.trim()) {
        textEl.textContent = opt.textContent.replace(/\s+/g, ' ').trim();
      }
      var input = document.getElementById(id + '-input');
      if (input) input.removeAttribute('disabled');
    }

    fillSelect('origin');
    fillSelect('destination');

    var dep = document.querySelector('#departure .display');
    if (dep) {
      var now = new Date();
      var weekdays = [
        'Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi',
      ];
      var months = [
        'Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara',
      ];
      var day = dep.querySelector('.day');
      var month = dep.querySelector('.month');
      var weekday = dep.querySelector('.weekday');
      if (day) day.textContent = String(now.getDate()).padStart(2, '0');
      if (month) month.textContent = months[now.getMonth()];
      if (weekday) weekday.textContent = weekdays[now.getDay()];
    }

    var today = document.getElementById('today');
    if (today && !(document.getElementById('tomorrow') || {}).checked) today.classList.add('active');

    var searchBtn = document.getElementById('search-button');
    if (searchBtn) searchBtn.removeAttribute('disabled');

    var booking = document.querySelector('.js-booking-search-parent');
    if (booking) booking.style.display = 'flex';

    var bookingInput = document.querySelector('.js-booking-search-input');
    if (bookingInput) bookingInput.removeAttribute('disabled');
  }

  function initPartnerStrip() {
    var box = document.getElementById('bus-partner-slider-container');
    if (!box) return;
    var slider = box.querySelector('.bus-partner-slider');
    if (!slider || slider.parentNode.classList.contains('mirror-partner-outer')) return;
    var outer = document.createElement('div');
    outer.className = 'mirror-partner-outer';
    slider.parentNode.insertBefore(outer, slider);
    outer.appendChild(slider);
    [].slice.call(slider.children).forEach(function (item) {
      var clone = item.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      slider.appendChild(clone);
    });
    slider.classList.add('mirror-partner-track');
  }

  function fixBlogImages() {
    document.querySelectorAll('.cover-card__image[data-src]').forEach(function (img) {
      var url = img.getAttribute('data-src');
      if (url) {
        img.src = url;
        img.classList.remove('lazy');
      }
    });
  }

  function initSearchFormMirrorIfNeeded() {
    var originText = document.querySelector('#origin .display .text');
    if (originText && !originText.textContent.trim()) {
      initSearchFormMirror();
      return;
    }
    var day = document.querySelector('#departure .display .day');
    if (day && !day.textContent.trim()) {
      initSearchFormMirror();
    }
  }

  function boot() {
    addJsClass();
    revealPageChrome();
    initPromotions();
    initFaq();
    initPartnerStrip();
    fixBlogImages();
    initSearchFormMirrorIfNeeded();
    lazyLoadImages(document.getElementById('main'));
    lazyLoadImages(document.getElementById('footer'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  window.addEventListener('load', function () {
    lazyLoadImages(document);
    revealPageChrome();
    filterPromotionCards(
      (
        document.querySelector('.promotion-tabs .tab-item.active') ||
        {}
      ).getAttribute?.('data-category') || 'featured'
    );
  });
})();