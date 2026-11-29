/*
 * Mobile journey list (`/m/seferler`).
 *
 * The markup is obilet's own mobile list markup (`journey-template`), rendered
 * with a tiny doT-compatible compiler, so the cards come out with the shipped
 * mobile CSS and no bespoke styling. Only the data source differs: it reads the
 * same `/api/journeys` and `/api/seatmap` routes the desktop mirror uses and
 * hands the finished selection to `/api/mirror/checkout`.
 */
(function () {
  'use strict';

  var API = window.location.origin + '/api';
  var q = new URLSearchParams(window.location.search);

  var S = {
    originId: q.get('o') || '349',
    destId: q.get('d') || '356',
    originName: q.get('on') || 'İstanbul Avrupa',
    destName: q.get('dn') || 'Ankara',
    date: q.get('date') || todayISO(),
    journeys: [],
    filters: { partnerName: {}, departure: {}, type: {} },
    sort: 'departure',
    openId: null,
    seatmap: null,
    journey: null,
    selected: [],
  };

  var MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  var MAX_SEATS = 4;
  var SCALE = 0.95;

  function todayISO() {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date());
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function parseISO(s) { var p = (s || '').split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function longDate(s) { var d = parseISO(s); return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ' ' + DAYS[d.getDay()]; }
  function shortDate(s) { var d = parseISO(s); return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + DAYS[d.getDay()]; }
  function money(n) { return Number(n).toLocaleString('tr-TR'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hourOf(t) { return parseInt(String(t).split(':')[0], 10); }

  var $ = function (s) { return document.querySelector(s); };

  /* ---------- toast ---------- */
  var toastTimer;
  function toast(msg) {
    var old = $('.mirror-toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'mirror-toast';
    el.setAttribute('role', 'status');
    el.textContent = msg;
    document.body.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.remove(); }, 3200);
  }

  /* ---------- doT-compatible template compiler ----------
   * obilet's card templates use `{{= }}`, `{{? }}`, `{{?? }}`, `{{?}}` and `{{~ }}
   * with `it` as the scope. This compiles the subset they use; `it` is scoped
   * inside one output so the templates render unchanged.
   */
  function compile(src) {
    var tpl = src.replace(/^\s*<script[^>]*>|<\/script>\s*$/g, '');
    var body = "var out='';";
    // group 1 = sigil (`~`, `?`, `??`, `#`), group 2 = `=`, group 3 = expression
    var re = /\{\{([~?]{0,2})([=]?)([\s\S]*?)\}\}/g;
    var last = 0;
    var stack = [];
    var m;
    function text(until) {
      var chunk = tpl.slice(last, until);
      if (chunk) body += 'out+=' + JSON.stringify(chunk) + ';';
    }
    while ((m = re.exec(tpl))) {
      text(m.index);
      last = re.lastIndex;
      var kind = m[1];
      var expr = m[3].trim();

      if (kind === '=' || (kind === '' && m[2] === '=')) {
        body += 'out+=((' + expr + ')==null?"":(' + expr + '));';
      } else if (kind === '~') {
        // `{{~list :item :index}}` — loop, optionally exposing the index
        // (`:ov:i`, `:feature :i`). Bare `{{~}}` closes it.
        if (expr) {
          var parts = expr.split(':').map(function (p) { return p.trim(); });
          stack.push('loop');
          body += ';(function(){var __l=' + parts[0] + ';for(var __i=0;__i<__l.length;__i++){var ' + parts[1] + '=__l[__i];';
          if (parts[2]) body += 'var ' + parts[2] + '=__i;';
        } else {
          stack.pop();
          body += '}})();';
        }
      } else if (kind === '??') {
        // `{{?? cond}}` is an else-if, bare `{{??}}` the final else.
        // Either way the previous branch body has to be closed first.
        stack.pop();
        body += '}';
        if (expr) {
          stack.push('if');
          body += 'else if(' + expr + '){';
        } else {
          stack.push('else');
          body += 'else{';
        }
      } else if (kind === '?') {
        if (expr) {
          // `{{? cond}}` opens a branch
          stack.push('if');
          body += 'if(' + expr + '){';
        } else {
          // `{{?}}` closes whichever branch is open
          stack.pop();
          body += '}';
        }
      } else if (expr) {
        // bare statement, e.g. `{{ var x = ... }}`
        body += expr + ';';
      }
    }
    text(tpl.length);
    while (stack.length) {
      body += stack.pop() === 'loop' ? '}})();' : '}';
    }
    body += 'return out;';
    /* eslint-disable no-new-func */
    return new Function('it', body);
  }

  var TEMPLATES = {};
  function render(id, it) {
    if (!TEMPLATES[id]) {
      var node = document.getElementById(id);
      if (!node) return '';
      TEMPLATES[id] = compile(node.innerHTML);
    }
    return TEMPLATES[id](it);
  }

  /* ---------- header search fields ---------- */
  function initLocationFields() {
    var o = document.getElementById('origin-input');
    var d = document.getElementById('destination-input');
    if (o) o.value = S.originName;
    if (d) d.value = S.destName;

    function wire(input, side) {
      if (!input) return;
      window.MirrorCity.attach(input, side, function (loc) {
        if (side === 'origin') { S.originId = loc.id; S.originName = loc.name; }
        else { S.destId = loc.id; S.destName = loc.name; }
        if (String(S.originId) === String(S.destId)) return;
        syncUrl();
        load();
      });
      input.addEventListener('change', function () {
        var v = input.value.trim();
        if (!v) return;
        if (side === 'origin' && v !== S.originName) { S.originName = v; syncUrl(); load(); }
        if (side === 'destination' && v !== S.destName) { S.destName = v; syncUrl(); load(); }
      });
    }
    wire(o, 'origin');
    wire(d, 'destination');

    var swap = document.getElementById('swap');
    if (swap) {
      swap.addEventListener('click', function () {
        var t = { id: S.originId, name: S.originName };
        S.originId = S.destId; S.originName = S.destName;
        S.destId = t.id; S.destName = t.name;
        if (o) o.value = S.originName;
        if (d) d.value = S.destName;
        syncUrl();
        load();
      });
    }
  }

  function syncUrl() {
    // On obilet's canonical list URL (`/seferler/<o>-<d>/<date>`) keep the path
    // shape and drop the redundant query; elsewhere fall back to the query.
    if (/^\/seferler\/\d+-\d+\/\d{4}-\d{2}-\d{2}\/?$/.test(location.pathname)) {
      history.replaceState(null, '', '/seferler/' + S.originId + '-' + S.destId + '/' + S.date);
      return;
    }
    q.set('o', S.originId); q.set('d', S.destId);
    q.set('on', S.originName); q.set('dn', S.destName); q.set('date', S.date);
    history.replaceState(null, '', '?' + q.toString());
  }

  /* ---------- date bar ---------- */
  function initDateBar() {
    var input = document.getElementById('departure-input');
    var prev = $('[data-testid=prev-day]');
    var next = $('[data-testid=next-day]');

    function paint() {
      if (input) input.value = longDate(S.date);
      if (prev) prev.disabled = S.date <= todayISO();
    }
    function shift(n) {
      var d = parseISO(S.date);
      d.setDate(d.getDate() + n);
      S.date = iso(d);
      syncUrl();
      window.scrollTo(0, 0);
      load();
    }
    if (prev) prev.addEventListener('click', function () { shift(-1); });
    if (next) next.addEventListener('click', function () { shift(1); });
    if (input) {
      input.addEventListener('click', function () {
        var d = iso(parseISO(S.date));
        var nextDay = iso(new Date(parseISO(d).getTime() + 86400000));
        if (d > todayISO()) shift(-1);
        else shift(1);
        void nextDay;
      });
    }
    paint();
    S.paintDate = paint;
  }

  /* ---------- list ---------- */
  function filtered() {
    var f = S.filters;
    return S.journeys.filter(function (j) {
      var partner = j.partnerName || '';
      if (has(f.partnerName) && !f.partnerName[partner]) return false;
      if (has(f.type) && !f.type[j.busType]) return false;
      var h = hourOf(j.departure);
      var slot = h < 6 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
      if (has(f.departure) && !f.departure[slot]) return false;
      return true;
    });
  }
  function has(o) { return Object.keys(o).length > 0; }

  function sorted(list) {
    var copy = list.slice();
    copy.sort(function (a, b) {
      if (S.sort === 'price') return a.price - b.price;
      if (S.sort === 'duration') return a.durationMin - b.durationMin;
      return a.departure.localeCompare(b.departure);
    });
    return copy;
  }

  function card(j) {
    var d = parseISO(S.date);
    var dep = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hourOf(j.departure), parseInt(String(j.departure).split(':')[1], 10));
    var isFull = (j.availableSeats || 0) <= 0;
    var liveId = String(j.id).match(/^live-(\d+)$/);

    var hhmm = function (date) {
      return {
        format: function (pattern) {
          if (pattern === 'YYYY-MM-DD') return iso(date);
          return pad(date.getHours()) + ':' + pad(date.getMinutes());
        },
        toString: function () { return pad(date.getHours()) + ':' + pad(date.getMinutes()); },
      };
    };

    var it = {
      id: String(j.id),
      partner: { smallImage: j.logo || '', toString: function () { return j.partnerName; } },
      partnerName: j.partnerName,
      departure: hhmm(dep),
      price: j.price,
      internetPrice: j.price,
      originalPrice: j.price,
      internetPriceRate: 0,
      currency: {
        // Same output shape obilet's `formatAndSplitFriction` produces: grouped
        // integer part, decimals pushed into a <sup> and the currency code.
        formatAndSplitFriction: function (n, currency, isRate, withoutCurrency) {
          var html = money(n) + '<sup>,00</sup>';
          return withoutCurrency ? html : html + ' TL';
        },
      },
      duration: { format: function () { return j.durationText; } },
      type: 'Bus',
      typeName: j.busType || 'Otobüs',
      isSegmented: false,
      transferCount: 0,
      isFull: isFull,
      isLimited: !isFull && j.availableSeats <= 9,
      hasAvailableSeatInfo: !isFull && j.availableSeats <= 9,
      availableSeats: j.availableSeats,
      hasDynamicPricing: false,
      isPrintTicketBeforeJourneyBadge: false,
      route: {
        origin: { station: { name: j.originStation || S.originName } },
        destination: { station: { name: j.destStation || S.destName } },
      },
      promotedFeatures: (j.features || []).map(function (f) {
        return { name: f, promoted: true, promotedImage: '' };
      }),
    };

    var li = document.createElement('li');
    li.innerHTML = render('journey-template', it).trim();
    var node = li.firstElementChild;
    node.setAttribute('data-id', String(j.id));
    if (liveId) node.setAttribute('data-uj', liveId[1]);
    node.setAttribute('data-testid', 'journey-card-' + j.id);

    // Mark the "full" / limited states on the card itself so CSS can react.
    if (isFull) node.classList.add('full');

    var details = document.createElement('div');
    details.className = 'details-container';
    node.appendChild(details);
    return node;
  }

  function renderList() {
    var list = document.getElementById('list');
    var items = sorted(filtered());
    list.innerHTML = '';

    if (!items.length) {
      var none = document.createElement('li');
      none.className = 'no-journey item';
      none.setAttribute('data-testid', 'no-journey');
      none.innerHTML = '<p>' + (S.journeys.length
        ? 'Seçtiğiniz filtrelere uygun sefer bulunamadı.'
        : 'Bu tarihte sefer bulunamadı.') + '</p>' +
        '<p>Farklı bir tarih veya güzergah deneyebilirsiniz.</p>';
      list.appendChild(none);
      return;
    }

    var frag = document.createDocumentFragment();
    items.forEach(function (j) { frag.appendChild(card(j)); });
    list.appendChild(frag);

    if (S.openId) {
      var open = list.querySelector('[data-id="' + CSS.escape(String(S.openId)) + '"]');
      if (open) openSeat(open);
    }
    paintFilterCount();
  }

  /* ---------- seat plan ---------- */
  function closeOpen() {
    var card = document.querySelector('.journey.open');
    if (!card) return;
    card.classList.remove('open');
    var d = card.querySelector('.details-container');
    if (d) d.innerHTML = '';
    S.openId = null;
    S.seatmap = null;
    S.journey = null;
    S.selected = [];
  }

  function openSeat(card) {
    if (card.classList.contains('open')) { closeOpen(); return; }
    closeOpen();

    var id = card.getAttribute('data-id');
    var journey = S.journeys.filter(function (j) { return String(j.id) === String(id); })[0];
    if (!journey) return;

    S.openId = id;
    S.journey = journey;
    S.selected = [];
    card.classList.add('open');

    var box = card.querySelector('.details-container');
    box.innerHTML = '<div class="seat-loading"><svg><use link:href="#loading-symbol" xlink:href="#loading-symbol"></use></svg><div>Koltuklar yükleniyor</div></div>';

    var uj = card.getAttribute('data-uj');
    fetch(API + '/seatmap/' + encodeURIComponent(id) +
      '?availableSeats=' + (journey.availableSeats || 0) +
      '&totalSeats=' + (journey.totalSeats || 0) +
      '&layout=' + encodeURIComponent(journey.busType || '2+2') +
      (uj ? '&uj=' + uj : ''))
      .then(function (r) { if (!r.ok) throw new Error('seatmap'); return r.json(); })
      .then(function (map) {
        if (!card.classList.contains('open')) return;
        if (map.origin === 'generated' && map.availableSeats !== journey.availableSeats) throw new Error('drift');
        if (map.source === 'live') {
          journey.availableSeats = Object.keys(map.seats)
            .filter(function (k) { return map.seats[k].status === 'empty'; }).length;
        }
        S.seatmap = map;
        paintSeats(box, journey);
      })
      .catch(function () {
        if (!card.classList.contains('open')) return;
        closeOpen();
        toast('Koltuk bilgisi şu an alınamıyor, lütfen tekrar deneyin.');
      });
  }

  function paintSeats(box, journey) {
    var seats = S.seatmap.seats;
    var values = Object.keys(seats).map(function (k) { return seats[k]; });
    var minX = Math.min.apply(null, values.map(function (v) { return v.x; }));
    var minY = Math.min.apply(null, values.map(function (v) { return v.y; }));
    var w = Math.max.apply(null, values.map(function (v) { return v.x + v.w; })) - minX;
    var h = Math.max.apply(null, values.map(function (v) { return v.y + v.h; })) - minY;

    var deck = document.createElement('div');
    deck.className = 'deck';
    deck.style.width = Math.round(w * SCALE) + 'px';
    deck.style.height = Math.round(h * SCALE) + 'px';

    values.forEach(function (s) {
      var a = document.createElement('a');
      a.className = 'seat' + (s.status === 'full' ? ' ' + s.gender + ' unavailable' : '') + (s.single ? ' single' : '');
      a.setAttribute('data-no', s.no);
      a.style.left = Math.round((s.x - minX) * SCALE) + 'px';
      a.style.top = Math.round((s.y - minY) * SCALE) + 'px';
      a.style.width = Math.max(14, Math.round(s.w * SCALE) - 4) + 'px';
      a.style.height = Math.max(14, Math.round(s.h * SCALE) - 6) + 'px';
      a.textContent = s.label || s.no;
      if (s.status !== 'full') {
        a.addEventListener('click', function (e) { e.preventDefault(); pickSeat(a, s.no); });
      }
      deck.appendChild(a);
    });

    var night = hourOf(journey.departure) < 6;

    box.innerHTML =
      '<div class="seat-head">' +
        '<div class="sh-logo">' + (journey.logo ? '<img src="' + esc(journey.logo) + '" alt="' + esc(journey.partnerName) + '">' : '') + '</div>' +
        '<div class="sh-row">' +
          '<div class="sh-t"><b>' + esc(journey.departure) + '</b><span>' + esc(journey.originStation || S.originName) + '</span></div>' +
          '<div class="sh-mid"><i></i>' + esc(journey.durationText) + '<i></i></div>' +
          '<div class="sh-t r"><b>' + esc(journey.arrival) + '</b><span>' + esc(journey.destStation || S.destName) + '</span></div>' +
        '</div>' +
        '<div class="sh-act"><span class="sh-ok">Otobüs - Aktarmasız</span>' +
          '<button type="button" class="sh-close" data-testid="seat-close-top">Kapat</button></div>' +
      '</div>' +
      '<div class="seat-notes">' +
        '<div class="ln"><svg><use link:href="#sun-symbol" xlink:href="#sun-symbol"></use></svg><span>Bu seferde güneş çoğunlukla sağ taraftan vuracaktır.</span></div>' +
        (night ? '<div class="ln"><svg><use link:href="#clock-symbol" xlink:href="#clock-symbol"></use></svg><span>Bu sefer gece kalkışlıdır.</span></div>' : '') +
      '</div>' +
      '<div class="layout"><div class="wrapper"></div></div>' +
      '<div class="legend">' +
        '<span><i class="male"></i>Dolu - Erkek</span>' +
        '<span><i class="female"></i>Dolu - Kadın</span>' +
        '<span><i></i>Boş Koltuk</span>' +
        '<span><i class="selected"></i>Seçili</span>' +
      '</div>' +
      '<div class="selection"></div>';

    box.querySelector('.sh-close').addEventListener('click', function (e) {
      e.stopPropagation();
      closeOpen();
      window.scrollTo({ top: box.getBoundingClientRect().top + window.scrollY - 60 });
    });
    box.querySelector('.wrapper').appendChild(deck);
    paintSelection(box, journey);
  }

  function pickSeat(anchor, no) {
    var existing = S.selected.filter(function (s) { return s.no === no; })[0];
    if (existing) {
      S.selected = S.selected.filter(function (s) { return s.no !== no; });
      repaint();
      return;
    }
    if (S.selected.length >= MAX_SEATS) { toast('En fazla ' + MAX_SEATS + ' koltuk seçebilirsiniz.'); return; }
    chooseGender(anchor, no);
  }

  var pop;
  function closePop() {
    if (pop) { pop.remove(); pop = null; }
    var ov = document.querySelector('.gender-pop-ov');
    if (ov) ov.remove();
  }
  function chooseGender(anchor, no) {
    closePop();
    pop = document.createElement('div');
    pop.className = 'gender-pop';
    pop.innerHTML =
      '<button type="button" data-g="male"><svg viewBox="0 0 48 48" fill="#3f7fcf"><circle cx="24" cy="16" r="8"/><path d="M14 20c0-2 2-3 4-2 1 3 7 4 12 0 2-1 4 0 4 2M8 44c0-9 7-15 16-15s16 6 16 15z"/></svg>Erkek</button>' +
      '<button type="button" data-g="female"><svg viewBox="0 0 48 48" fill="#c76591"><path d="M24 6c7 0 11 6 11 13 0 2-1 6-2 8 2 1 3 3 3 5H12c0-2 1-4 3-5-1-2-2-6-2-8 0-7 4-13 11-13z"/><path d="M8 44c0-9 7-14 16-14s16 5 16 14z"/></svg>Kadın</button>';
    document.body.appendChild(pop);
    var r = anchor.getBoundingClientRect();
    var top = r.top - pop.offsetHeight - 8;
    if (top < 60) top = r.bottom + 8;
    var left = Math.max(8, Math.min(r.left + r.width / 2 - pop.offsetWidth / 2, window.innerWidth - pop.offsetWidth - 8));
    pop.style.top = top + 'px';
    pop.style.left = left + 'px';

    pop.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var gender = b.getAttribute('data-g');
      var nb = neighbour(no);
      if (nb) {
        var occupied = nb.status === 'full' ? nb.gender : (S.selected.filter(function (s) { return s.no === nb.no; })[0] || {}).gender;
        var nbSelected = S.selected.some(function (s) { return s.no === nb.no; });
        if (occupied && occupied !== gender && !nbSelected) {
          closePop();
          toast('Yan koltukta ' + (occupied === 'male' ? 'erkek' : 'kadın') + ' yolcu var, bu koltuk yalnızca ' + (occupied === 'male' ? 'erkek' : 'kadın') + ' yolcuya satılabilir.');
          return;
        }
      }
      S.selected.push({ no: no, gender: gender });
      closePop();
      repaint();
    });
  }

  function neighbour(no) {
    var me = S.seatmap.seats[no];
    if (!me || me.single) return null;
    return Object.keys(S.seatmap.seats).map(function (k) { return S.seatmap.seats[k]; })
      .filter(function (v) {
        return v.no !== no && !v.single && Math.abs(v.x - me.x) < 5 && Math.abs(Math.abs(v.y - me.y) - me.h) < 12;
      })[0] || null;
  }

  function repaint() {
    document.querySelectorAll('.seat[data-no]').forEach(function (a) {
      var no = +a.getAttribute('data-no');
      var picked = S.selected.some(function (s) { return s.no === no; });
      a.classList.toggle('selected', picked);
    });
    var box = document.querySelector('.journey.open .details-container');
    if (box && S.journey) paintSelection(box, S.journey);
  }

  function paintSelection(box, journey) {
    var area = box.querySelector('.selection');
    if (!area) return;
    var total = S.selected.reduce(function (sum, s) { return sum + journey.price; }, 0);
    var chips = S.selected.slice().sort(function (a, b) { return a.no - b.no; })
      .map(function (s) { return '<span class="chip ' + s.gender + '">' + s.no + '</span>'; }).join('');

    area.innerHTML =
      (S.selected.length
        ? '<div class="selection-info">Seçtiğiniz koltuklar</div><div class="selected-seats">' + chips + '</div>' +
          '<div class="total"><span>Toplam</span><span class="amt">' + money(total) + ' TL</span></div>'
        : '<div class="selection-info">Lütfen yukarıdan koltuk seçin.</div>') +
      '<button type="button" class="confirm" data-testid="confirm-seat"' + (S.selected.length ? '' : ' disabled') + '>Onayla ve Devam Et</button>';

    var confirm = area.querySelector('.confirm');
    if (confirm && S.selected.length) confirm.addEventListener('click', function () { continueToCheckout(total); });
  }

  /* ---------- checkout handoff ---------- */
  function continueToCheckout(total) {
    var journey = S.journey;
    if (!journey || !S.selected.length) return;

    var btn = document.querySelector('.selection .confirm');
    if (btn) btn.disabled = true;

    csrf().then(function (token) {
      return fetch('/api/mirror/checkout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': token },
        body: JSON.stringify({
          seats: S.selected.map(function (s) { return s.no; }),
          amount: total,
          originName: S.originName,
          destName: S.destName,
          date: S.date,
          journeyId: journey.id,
          partnerName: journey.partnerName,
        }),
      });
    }).then(function (r) {
      if (!r.ok) throw new Error('checkout');
      return r.json();
    }).then(function (payload) {
      window.location.href = payload.next || '/odeme';
    }).catch(function () {
      if (btn) btn.disabled = false;
      toast('Ödeme adımına geçilemedi, lütfen tekrar deneyin.');
    });
  }

  function csrf() {
    var hit = document.cookie.split('; ').filter(function (c) { return c.indexOf('ob_csrf=') === 0; })[0];
    if (hit) return Promise.resolve(hit.split('=')[1]);
    return fetch('/api/csrf', { credentials: 'include' })
      .then(function (r) { return r.json(); })
      .then(function (j) { return j.token; });
  }

  /* ---------- filters ---------- */
  function filterSheet() { return document.getElementById('filter-modal'); }

  function openFilters() {
    var sheet = filterSheet();
    if (!sheet) return;
    paintFilterBody();
    sheet.classList.add('show');
    document.body.style.overflow = 'hidden';
  }
  function closeFilters() {
    var sheet = filterSheet();
    if (!sheet) return;
    sheet.classList.remove('show');
    document.body.style.overflow = '';
  }
  function paintFilterBody() {
    var body = document.getElementById('filter-body');
    if (!body) return;

    var partners = {};
    var types = {};
    S.journeys.forEach(function (j) {
      partners[j.partnerName || ''] = true;
      if (j.busType) types[j.busType] = true;
    });

    function group(title, key, values) {
      var rows = Object.keys(values).map(function (v) {
        var checked = S.filters[key][v] ? ' checked' : '';
        return '<label><input type="checkbox" data-f="' + key + '" value="' + esc(v) + '"' + checked + '><span>' + esc(v) + '</span></label>';
      }).join('');
      return '<div class="f-group"><h4>' + title + '</h4>' + rows + '</div>';
    }

    body.innerHTML =
      group('Kalkış Saati', 'departure', {
        night: 'Gece (00:00 - 05:59)',
        morning: 'Sabah (06:00 - 11:59)',
        afternoon: 'Öğlen (12:00 - 17:59)',
        evening: 'Akşam (18:00 - 23:59)',
      }) +
      (Object.keys(types).length > 1 ? group('Koltuk Düzeni', 'type', types) : '') +
      group('Firma', 'partnerName', partners);

    body.querySelectorAll('input[type=checkbox]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var key = cb.getAttribute('data-f');
        var value = cb.value;
        if (cb.checked) S.filters[key][value] = true;
        else delete S.filters[key][value];
        renderList();
      });
    });
  }
  function paintFilterCount() {
    var n = Object.keys(S.filters.partnerName).length + Object.keys(S.filters.departure).length + Object.keys(S.filters.type).length;
    var btn = document.querySelector('#header .action.toggle span');
    if (btn) btn.textContent = n ? 'Filtre (' + n + ')' : 'Filtre';
  }

  /* ---------- sort ---------- */
  function initSort() {
    var pill = document.getElementById('sorting-toggle');
    if (!pill) return;
    pill.addEventListener('click', function () {
      S.sort = S.sort === 'departure' ? 'price' : 'departure';
      pill.setAttribute('data-sorting', S.sort);
      renderList();
    });
  }

  /* ---------- load ---------- */
  function load() {
    if (S.paintDate) S.paintDate();
    var list = document.getElementById('list');
    list.innerHTML = '<li class="no-journey item"><div class="box-group__loading"><svg><use link:href="#loading-symbol" xlink:href="#loading-symbol"></use></svg><span>Seferler yükleniyor</span></div></li>';

    fetch(API + '/journeys', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originId: S.originId, destId: S.destId,
        originName: S.originName, destName: S.destName, date: S.date,
      }),
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        S.journeys = Array.isArray(d.journeys) ? d.journeys : [];
        S.filters = { partnerName: {}, departure: {}, type: {} };
        S.openId = null;
        renderList();
      })
      .catch(function () {
        S.journeys = [];
        renderList();
        toast('Seferler yüklenemedi, lütfen tekrar deneyin.');
      });
  }

  /* ---------- boot ---------- */
  function boot() {
    document.documentElement.classList.add('js');

    if (!/^\d{4}-\d{2}-\d{2}$/.test(S.date) || S.date < todayISO()) {
      S.date = todayISO();
      syncUrl();
      toast('Geçmiş bir tarih seçilemez, bugünün seferleri gösteriliyor.');
    }

    initLocationFields();
    initDateBar();
    initSort();

    var sheet = filterSheet();
    if (sheet) {
      sheet.querySelector('.f-overlay').addEventListener('click', closeFilters);
      sheet.querySelector('#close-filters').addEventListener('click', closeFilters);
      sheet.querySelector('#reset-filters').addEventListener('click', function () {
        S.filters = { partnerName: {}, departure: {}, type: {} };
        paintFilterBody();
        renderList();
      });
    }
    document.querySelectorAll('[data-toggle="filter"]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); openFilters(); });
    });

    // Sidebar toggle: the mobile home ships the real sheet, the list page only
    // needs the overlay behaviour.
    var sidebar = document.getElementById('sidebar');
    if (sidebar) {
      var overlay = document.createElement('ob-sidebar-overlay');
      overlay.style.cssText = 'display:none;position:fixed;top:0;left:0;width:100%;height:100%;z-index:699;background:rgba(0,0,0,.6);';
      document.body.appendChild(overlay);
      document.querySelectorAll('[data-toggle="sidebar"]').forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.preventDefault();
          var open = !sidebar.hasAttribute('open');
          sidebar.toggleAttribute('open', open);
          overlay.style.display = open ? 'block' : 'none';
        });
      });
      overlay.addEventListener('click', function () { sidebar.removeAttribute('open'); overlay.style.display = 'none'; });
    }

    document.addEventListener('click', function (e) {
      if (pop && !e.target.closest('.gender-pop') && !e.target.closest('.seat')) closePop();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closePop(); closeFilters(); } });

    document.getElementById('list').addEventListener('click', function (e) {
      if (e.target.closest('.details-container')) return;
      var card = e.target.closest('.journey');
      if (card && !e.target.closest('.row.featured .button')) openSeat(card);
    });
    document.getElementById('list').addEventListener('click', function (e) {
      var btn = e.target.closest('.row.featured .button');
      if (!btn) return;
      e.stopPropagation();
      var card = btn.closest('.journey');
      if (card) openSeat(card);
    });

    load();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.__mirrorResults = { render: render, card: card, S: S, load: load };
  void shortDate;
})();
