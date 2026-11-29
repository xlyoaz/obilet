(function () {
  'use strict';
  var D = window.MIRROR_DATA || { campaigns: [], blog: [], firms: {}, routes: {}, faq: [] };
  var q = new URLSearchParams(location.search);
  var P = (q.get('p') || '/').replace(/\/+$/, '') || '/';
  var T = q.get('t') || '';
  var root = document.getElementById('page');
  var LS_USER = 'mirror-user';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function link(p, extra) { return '/sayfa.html?p=' + encodeURIComponent(p) + (extra || ''); }
  function toast(m) { var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('data-testid', 'toast'); t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }
  function user() { try { return JSON.parse(localStorage.getItem(LS_USER) || 'null'); } catch (e) { return null; } }
  function titleize(slug) {
    return slug.split('-').map(function (w) { return w ? w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1) : w; }).join(' ');
  }
  function crumb(items) {
    return '<div class="crumb"><a href="/">obilet</a>' + items.map(function (it) {
      return ' › ' + (it[1] ? '<a href="' + it[1] + '">' + esc(it[0]) + '</a>' : esc(it[0]));
    }).join('') + '</div>';
  }
  function head(title, sub, trail) {
    document.title = title + ' - obilet';
    return crumb(trail || [[title]]) + '<h1 class="pt" data-testid="page-title">' + esc(title) + '</h1>' + (sub ? '<p class="ps">' + sub + '</p>' : '');
  }
  function render(html, after) { root.innerHTML = html; window.scrollTo(0, 0); if (after) after(); }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function onSubmit(id, fn) { var f = document.getElementById(id); if (f) f.addEventListener('submit', function (e) { e.preventDefault(); fn(f); }); }
  function msg(id, cls, text) { var m = document.getElementById(id); m.className = 'msg ' + cls; m.textContent = text; m.style.display = 'block'; }

  /* ---------- reusable bus search form ---------- */
  function searchForm() {
    return '<form class="card sf" id="sf" data-testid="bus-search-form">' +
      '<div class="fld"><label>Nereden</label><input id="sfO" autocomplete="off" placeholder="Şehir veya otogar yazın" data-testid="search-origin"></div>' +
      '<button type="button" class="swap" id="sfSwap" aria-label="Değiştir" data-testid="search-swap">⇅</button>' +
      '<div class="fld"><label>Nereye</label><input id="sfD" autocomplete="off" placeholder="Şehir veya otogar yazın" data-testid="search-destination"></div>' +
      '<div class="fld"><label>Tarih</label><input type="date" id="sfDate" data-testid="search-date"></div>' +
      '<button class="btn btn-green" data-testid="search-submit">Otobüs Ara</button><div id="sfMsg" class="msg" style="display:none"></div></form>';
  }
  function bindSearch(o, d) {
    var st = { o: o || { id: '349', name: 'İstanbul Avrupa' }, d: d || { id: '356', name: 'Ankara' } };
    var oi = document.getElementById('sfO'), di = document.getElementById('sfD'), dt = document.getElementById('sfDate');
    oi.value = st.o.name; di.value = st.d.name; dt.value = todayIso(); dt.min = todayIso();
    window.MirrorCity.attach(oi, 'origin', function (x) { st.o = x; });
    window.MirrorCity.attach(di, 'destination', function (x) { st.d = x; });
    document.getElementById('sfSwap').addEventListener('click', function () {
      var t = st.o; st.o = st.d; st.d = t; oi.value = st.o.name; di.value = st.d.name;
    });
    onSubmit('sf', function () {
      if (!st.o || !st.d) return msg('sfMsg', 'err', 'Lütfen kalkış ve varış noktası seçin.');
      if (st.o.id === st.d.id) return msg('sfMsg', 'err', 'Kalkış ve varış noktası aynı olamaz.');
      location.href = '/sefer.html?o=' + encodeURIComponent(st.o.id) + '&d=' + encodeURIComponent(st.d.id) +
        '&on=' + encodeURIComponent(st.o.name) + '&dn=' + encodeURIComponent(st.d.name) + '&date=' + (dt.value || todayIso());
    });
    return st;
  }

  function routesList(limit) {
    var keys = Object.keys(D.routes).slice(0, limit || 99);
    if (!keys.length) return '';
    return '<div class="card"><h2>Popüler Otobüs Seferleri</h2><div class="list">' + keys.map(function (k, i) {
      var m = D.routes[k].match(/^(.*?Otobüs Bileti)\s*(.*)$/) || [0, D.routes[k], ''];
      return '<a href="' + link(k) + '" data-testid="route-link-' + i + '"><span>' + esc(m[1]) + '</span><span class="pr">' + esc(m[2]) + '</span></a>';
    }).join('') + '</div></div>';
  }

  /* ---------- membership ---------- */
  function authPage(mode, note) {
    var reg = mode === 'kayit';
    render(head(reg ? 'Üye Ol' : 'Giriş Yap', note || '') +
      '<div class="card" data-testid="auth-card"><div class="tabs"><button type="button" class="' + (reg ? '' : 'on') + '" data-tab="giris" data-testid="tab-login">Giriş Yap</button>' +
      '<button type="button" class="' + (reg ? 'on' : '') + '" data-tab="kayit" data-testid="tab-register">Üye Ol</button></div>' +
      '<form id="auth">' +
      (reg ? '<div class="fld"><label>Ad Soyad</label><input name="name" required data-testid="auth-name"></div>' : '') +
      '<div class="fld"><label>E-Posta</label><input type="email" name="email" required placeholder="E-posta adresiniz" data-testid="auth-email"></div>' +
      '<div class="fld"><label>Şifre</label><input type="password" name="pw" required minlength="6" placeholder="Şifreniz" data-testid="auth-password"></div>' +
      (reg ? '<label style="display:flex;gap:8px;font-size:13px;color:#5d686e;margin-bottom:14px"><input type="checkbox" required data-testid="auth-consent"> Üyelik sözleşmesini ve aydınlatma metnini okudum, kabul ediyorum.</label>'
        : '<div style="text-align:right;margin:-4px 0 14px"><button type="button" class="link" id="forgot" data-testid="auth-forgot">Şifremi Unuttum</button></div>') +
      '<button class="btn btn-green" data-testid="auth-submit">' + (reg ? 'Üye Ol' : 'Giriş Yap') + '</button><div id="authMsg" class="msg" style="display:none"></div></form>' +
      '<div class="sep">veya</div><div class="soc"><button type="button" data-soc data-testid="auth-google">Google ile devam et</button><button type="button" data-soc data-testid="auth-facebook">Facebook ile devam et</button></div></div>',
      function () {
        [].forEach.call(root.querySelectorAll('[data-tab]'), function (b) { b.addEventListener('click', function () { authPage(b.getAttribute('data-tab')); }); });
        [].forEach.call(root.querySelectorAll('[data-soc]'), function (b) { b.addEventListener('click', function () { msg('authMsg', 'info', 'Sosyal hesapla giriş bu sürümde kullanılamıyor, lütfen e-posta ile devam edin.'); }); });
        var fg = document.getElementById('forgot');
        if (fg) fg.addEventListener('click', function () {
          var em = root.querySelector('[name=email]').value.trim();
          if (!em) return msg('authMsg', 'err', 'Lütfen önce e-posta adresinizi yazın.');
          msg('authMsg', 'ok', em + ' adresine şifre sıfırlama bağlantısı gönderildi.');
        });
        onSubmit('auth', function (f) {
          var em = f.email.value.trim();
          localStorage.setItem(LS_USER, JSON.stringify({ email: em, name: f.name ? f.name.value.trim() : em.split('@')[0] }));
          location.href = link('/uye/hesabim');
        });
      });
  }

  var MEMBER = [
    ['/uye/profil', 'Üyelik Bilgilerim'], ['/uye/biletler', 'Seyahatlerim'], ['/uye/alarmlar', 'Alarmlarım'],
    ['/uye/kayitli-yolcularim', 'Kayıtlı Yolcularım'], ['/uye/odeme-bilgilerim', 'Kayıtlı Kartlarım'],
    ['/uye/fatura-bilgilerim', 'Fatura Bilgilerim'], ['/uye/cikis', 'Çıkış Yap'],
  ];
  function memberTrail(t) { return [['Hesabım', link('/uye/hesabim')], [t]]; }
  function emptyState(text, btn) {
    return '<div class="card empty" data-testid="empty-state"><div class="ic"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#aab0b5" stroke-width="1.6"><path d="M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z"/></svg></div><p>' + text + '</p>' +
      (btn ? '<a class="btn btn-red" href="/" data-testid="empty-action">' + btn + '</a>' : '') + '</div>';
  }
  function member(p) {
    var u = user();
    if (p === '/uye/cikis') { localStorage.removeItem(LS_USER); location.replace('/'); return; }
    if (p === '/uye/giris' || p === '/uye/kayit' || p === '/uye/uye-ol') {
      if (u) { location.replace(link('/uye/hesabim')); return; }
      return authPage(p === '/uye/giris' ? 'giris' : 'kayit');
    }
    if (!u && p === '/uye/biletler') return sorgula();
    if (!u) return authPage('giris', 'Bu sayfayı görüntülemek için lütfen giriş yapın.');
    var name = MEMBER.filter(function (m) { return m[0] === p; })[0];
    if (p === '/uye/hesabim' || !name) {
      return render(head('Hesabım', 'Hoş geldiniz, <b>' + esc(u.name || u.email) + '</b>', [['Hesabım']]) +
        '<div class="card"><div class="list" data-testid="account-menu">' + MEMBER.map(function (m, i) {
          return '<a href="' + link(m[0]) + '" data-testid="account-link-' + i + '"><span>' + m[1] + '</span></a>';
        }).join('') + '</div></div>');
    }
    if (p === '/uye/profil') {
      return render(head(name[1], '', memberTrail(name[1])) +
        '<form class="card" id="prof"><div class="fld"><label>Ad Soyad</label><input name="name" value="' + esc(u.name || '') + '" data-testid="profile-name"></div>' +
        '<div class="fld"><label>E-Posta</label><input type="email" name="email" value="' + esc(u.email) + '" required data-testid="profile-email"></div>' +
        '<div class="fld"><label>Cep Telefonu</label><input type="tel" name="phone" value="' + esc(u.phone || '') + '" placeholder="5** *** ** **" data-testid="profile-phone"></div>' +
        '<button class="btn btn-green" data-testid="profile-save">Kaydet</button><div id="profMsg" class="msg" style="display:none"></div></form>',
        function () {
          onSubmit('prof', function (f) {
            localStorage.setItem(LS_USER, JSON.stringify({ email: f.email.value.trim(), name: f.name.value.trim(), phone: f.phone.value.trim() }));
            msg('profMsg', 'ok', 'Bilgileriniz güncellendi.');
          });
        });
    }
    var texts = {
      '/uye/biletler': ['Henüz bir seyahatiniz bulunmamaktadır.', 'Otobüs Bileti Ara'],
      '/uye/alarmlar': ['Kurulu bir alarmınız bulunmamaktadır. Dolu seferlerde "Alarm Kur" ile yer açıldığında haberdar olabilirsiniz.', 'Sefer Ara'],
      '/uye/kayitli-yolcularim': ['Kayıtlı yolcunuz bulunmamaktadır. Bilet alırken yolcu bilgilerini kaydedebilirsiniz.', null],
      '/uye/odeme-bilgilerim': ['Kayıtlı kartınız bulunmamaktadır.', null],
      '/uye/fatura-bilgilerim': ['Kayıtlı fatura bilginiz bulunmamaktadır.', null],
    }[p];
    var tabs = p === '/uye/biletler' ? '<div class="card" style="padding:0 18px"><div class="tabs" style="margin:0 -18px">' +
      ['Otobüs', 'Uçak', 'Otel', 'Araç', 'Feribot'].map(function (t, i) { return '<button type="button" class="' + (i === 0 ? 'on' : '') + '" data-tb data-testid="trips-tab-' + i + '">' + t + '</button>'; }).join('') + '</div></div>' : '';
    render(head(name[1], '', memberTrail(name[1])) + tabs + emptyState(texts[0], texts[1]), function () {
      [].forEach.call(root.querySelectorAll('[data-tb]'), function (b) {
        b.addEventListener('click', function () { [].forEach.call(root.querySelectorAll('[data-tb]'), function (x) { x.classList.toggle('on', x === b); }); });
      });
    });
  }

  /* ---------- pages ---------- */
  function sorgula() {
    render(head('Seyahat Sorgula', 'PNR numaranız ve bilet alırken kullandığınız e-posta veya telefon ile biletinizi sorgulayabilir, iptal veya açığa alma işlemi yapabilirsiniz.') +
      '<form class="card" id="pnr"><div class="fld"><label>PNR No</label><input name="pnr" required placeholder="Örn: ABC1234" data-testid="pnr-input"></div>' +
      '<div class="fld"><label>E-Posta veya Cep Telefonu</label><input name="contact" required placeholder="E-posta veya 5** *** ** **" data-testid="pnr-contact"></div>' +
      '<button class="btn btn-green" data-testid="pnr-submit">Sorgula</button><div id="pnrMsg" class="msg" style="display:none" data-testid="pnr-result"></div></form>' +
      '<div class="card"><h2>Bilet iptali nasıl yapılır?</h2><ul class="dot"><li>PNR numaranızı ve iletişim bilginizi girerek biletinizi bulun.</li><li>İptal veya açığa alma seçeneğini seçin.</li><li>İade tutarı, firma kurallarına göre kartınıza yansıtılır.</li></ul></div>',
      function () {
        onSubmit('pnr', function (f) {
          msg('pnrMsg', 'err', f.pnr.value.trim().toUpperCase() + ' numaralı ve girdiğiniz iletişim bilgisine ait bir bilet bulunamadı. Lütfen bilgilerinizi kontrol edip tekrar deneyin.');
        });
      });
  }

  function campaignCards(list) {
    return '<div class="grid g3" data-testid="campaign-list">' + list.map(function (c, i) {
      return '<a class="ccard" href="' + link(c.p.trim()) + '" data-testid="campaign-card-' + i + '"><img src="' + esc(c.img) + '" alt="" loading="lazy"><div class="cb">' + esc(c.title) +
        (c.end ? '<div class="ce">' + esc(c.end) + '</div>' : '') + '</div></a>';
    }).join('') + '</div>';
  }
  function campaigns() {
    render(head('Kampanyalar', 'Otobüs, uçak, otel ve araç kiralamada size özel fırsatlar.') + campaignCards(D.campaigns));
  }
  function campaign(p) {
    var c = D.campaigns.filter(function (x) { return x.p.trim() === p; })[0] || { title: T || titleize(p.split('/').pop()), img: '' };
    var others = D.campaigns.filter(function (x) { return x.p.trim() !== p; }).slice(0, 3);
    render(head(c.title, '', [['Kampanyalar', link('/kampanyalar')], [c.title]]) +
      (c.img ? '<img class="hero-img" src="' + esc(c.img) + '" alt="">' : '') +
      '<div class="card"><h2>Kampanya Detayları</h2>' + (c.end ? '<p><b>' + esc(c.end) + '</b></p>' : '') +
      '<p>Kampanyadan yararlanmak için obilet üzerinden bilet alımınızı tamamlamanız yeterlidir. İndirim, ödeme adımında otomatik olarak uygulanır veya size iletilen indirim kodunu ödeme ekranında kullanabilirsiniz.</p>' +
      '<ul class="dot"><li>Kampanya, belirtilen tarihler arasında geçerlidir.</li><li>Diğer kampanyalarla birleştirilemez.</li><li>obilet kampanya koşullarında değişiklik yapma hakkını saklı tutar.</li></ul>' +
      '<div style="margin-top:16px"><a class="btn btn-green" href="/" data-testid="campaign-cta">Hemen Bilet Al</a></div></div>' +
      (others.length ? '<h2 style="font-size:17px;font-weight:500;margin:18px 0 10px">Diğer Kampanyalar</h2>' + campaignCards(others) : ''));
  }

  var HELP = [
    { q: 'Biletimi nasıl iptal edebilirim?', a: 'Menüdeki "Seyahat Sorgula" sayfasından PNR numaranız ve iletişim bilginiz ile biletinizi bulup iptal edebilirsiniz. Üye iseniz "Seyahatlerim" sayfasından da işlem yapabilirsiniz.' },
    { q: 'Biletimi açığa alabilir miyim?', a: 'Firma kurallarına bağlı olarak seferden belirli bir süre öncesine kadar biletinizi açığa alabilir, daha sonra başka bir sefer için kullanabilirsiniz.' },
    { q: 'Ödememi hangi yöntemlerle yapabilirim?', a: 'Banka ve kredi kartları (Visa, Mastercard, American Express, Troy) ile güvenli ödeme yapabilirsiniz.' },
    { q: 'Biletim e-posta adresime gelmedi, ne yapmalıyım?', a: 'Gereksiz (spam) klasörünüzü kontrol edin. Biletinizi "Seyahat Sorgula" sayfasından PNR numaranızla görüntüleyebilirsiniz.' },
  ];
  function faqHtml(list) {
    return '<div class="card faq" data-testid="faq-list">' + list.map(function (f, i) {
      return '<div class="it"><div class="q" data-testid="faq-q-' + i + '">' + esc(f.q) + '</div><div class="a">' + esc(f.a) + '</div></div>';
    }).join('') + '</div>';
  }
  function bindFaq() {
    [].forEach.call(root.querySelectorAll('.faq .q'), function (qq) { qq.addEventListener('click', function () { qq.parentNode.classList.toggle('open'); }); });
  }
  function help() {
    render(head('Yardım Merkezi', 'Size nasıl yardımcı olabiliriz?') + faqHtml(HELP.concat(D.faq)) +
      '<form class="card" id="contact"><h2>Bize Ulaşın</h2><div class="fld"><label>E-Posta</label><input type="email" name="email" required data-testid="contact-email"></div>' +
      '<div class="fld"><label>Mesajınız</label><textarea name="m" required data-testid="contact-message"></textarea></div>' +
      '<button class="btn btn-green" data-testid="contact-submit">Gönder</button><div id="cMsg" class="msg" style="display:none"></div></form>',
      function () { bindFaq(); onSubmit('contact', function (f) { f.reset(); msg('cMsg', 'ok', 'Mesajınız alındı. En kısa sürede size dönüş yapacağız.'); }); });
  }

  var POPULAR_FIRMS = ['Kamil Koç', 'Metro Turizm', 'Pamukkale Turizm', 'Ali Osman Ulusoy', 'Varan Turizm', 'Nilüfer Turizm', 'Süha Turizm', 'Efe Tur', 'Has Turizm', 'Lüks Artvin'];
  function firms() {
    var known = Object.keys(D.firms).map(function (k) { return [k, D.firms[k]]; });
    POPULAR_FIRMS.forEach(function (n) {
      var slug = n.toLocaleLowerCase('tr-TR').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/\s+/g, '-');
      if (!known.some(function (x) { return x[1] === n; })) known.push(['/otobus-firmalari/' + slug, n]);
    });
    known.sort(function (a, b) { return a[1].localeCompare(b[1], 'tr'); });
    render(head('Otobüs Firmaları', 'Türkiye\'nin önde gelen otobüs firmalarının seferlerini karşılaştırın, en uygun bileti seçin.') +
      '<div class="card"><div class="list" data-testid="firm-list">' + known.map(function (f, i) {
        return '<a href="' + link(f[0], '&t=' + encodeURIComponent(f[1])) + '" data-testid="firm-link-' + i + '"><span>' + esc(f[1]) + '</span></a>';
      }).join('') + '</div></div>');
  }
  function firm(p) {
    var name = D.firms[p] || T || titleize(p.split('/').pop());
    render(head(name + ' Otobüs Bileti', name + ' seferlerini inceleyin, koltuğunuzu seçin ve biletinizi güvenle satın alın.', [['Otobüs Firmaları', link('/otobus-firmalari')], [name]]) +
      searchForm() + '<div class="card"><h2>' + esc(name) + ' Hakkında</h2><p>' + esc(name) + ', konforlu araçları ve deneyimli kadrosuyla birçok şehre düzenli seferler yapmaktadır. obilet üzerinden ' + esc(name) +
      ' seferlerini fiyat, saat ve koltuk düzenine göre karşılaştırabilirsiniz.</p></div>' + routesList(8), function () { bindSearch(); });
  }

  function route(p) {
    var slug = p.split('/').pop();
    var parts = slug.split('-');
    var label = (D.routes[p] || '').replace(/\s*Otobüs Bileti.*$/, '') || titleize(parts[0]) + ' - ' + titleize(parts.slice(1).join('-'));
    render(head(label + ' Otobüs Bileti', label + ' arası otobüs seferlerini karşılaştırın, en uygun fiyatlı bileti hemen alın.', [['Otobüs Bileti', link('/otobus-bileti-al')], [label]]) +
      searchForm() + '<div class="card"><h2>' + esc(label) + ' Otobüs Seferleri</h2><p>' + esc(label) + ' güzergahında günün her saatinde sefer düzenleyen firmaları tek ekranda görebilirsiniz. Sefer saatleri, süreleri ve fiyatlar firmalar tarafından anlık olarak güncellenir.</p></div>' + routesList(10),
      function () {
        var st = bindSearch(null, null);
        st.o = st.d = null;
        var oi = document.getElementById('sfO'), di = document.getElementById('sfD');
        oi.value = di.value = '';
        Promise.all([window.MirrorCity.resolve(parts[0]), window.MirrorCity.resolve(parts.slice(1).join('-'))]).then(function (r) {
          if (r[0] && !st.o) { st.o = r[0]; oi.value = r[0].name; }
          if (r[1] && !st.d) { st.d = r[1]; di.value = r[1].name; }
        });
      });
  }

  function busInfo(title, sub) {
    render(head(title, sub) + searchForm() + routesList(), function () { bindSearch(); });
  }

  var SERVICES = {
    '/ucak-bileti': ['Uçak Bileti', ['Nereden', 'Nereye', 'Gidiş Tarihi'], 'uçak bileti'],
    '/otel': ['Otel', ['Şehir veya Otel Adı', 'Giriş Tarihi', 'Çıkış Tarihi'], 'otel'],
    '/arac-kiralama': ['Araç Kiralama', ['Alış Yeri', 'Alış Tarihi', 'Teslim Tarihi'], 'araç kiralama'],
    '/feribot-bileti': ['Feribot Bileti', ['Nereden', 'Nereye', 'Gidiş Tarihi'], 'feribot bileti'],
  };
  function offService(name) {
    render(head(name, '') + '<div class="card empty" data-testid="service-off"><p>' + esc(name) + ' hizmeti şu an kullanılamıyor. Şu an yalnızca otobüs bileti satışı yapılmaktadır.</p><a class="btn btn-green" style="width:auto" href="/" data-testid="service-off-home">Otobüs Bileti Ara</a></div>');
  }

  function blog(p) {
    var list = D.blog.map(function (b) { return { p: '/blog' + b.p, title: b.title, img: b.img }; });
    var b = list.filter(function (x) { return x.p === p; })[0];
    if (!b && p !== '/blog') b = { p: p, title: T || titleize(p.split('/').pop()), img: '' };
    if (!b) {
      return render(head('obilet Blog', 'Gezi rehberleri, rota önerileri ve seyahat ipuçları.') + campaignCards(list));
    }
    render(head(b.title, '', [['Blog', link('/blog')], [b.title]]) + (b.img ? '<img class="hero-img" src="' + esc(b.img) + '" alt="">' : '') +
      '<div class="card"><p>Seyahat planınızı yaparken ulaşımdan konaklamaya kadar tüm ihtiyaçlarınızı obilet ile tek yerden karşılayabilirsiniz. Bu yazıda, rotanızı oluştururken işinize yarayacak öneriler ve görülmesi gereken yerleri derledik.</p>' +
      '<p>Gideceğiniz şehre otobüs ile ulaşmak hem ekonomik hem de konforlu bir seçenektir. Sefer saatlerini ve fiyatlarını karşılaştırarak size en uygun bileti seçebilirsiniz.</p>' +
      '<div style="margin-top:16px"><a class="btn btn-green" href="/" data-testid="blog-cta">Otobüs Bileti Ara</a></div></div>' +
      (list.length ? campaignCards(list.filter(function (x) { return x.p !== p; })) : ''));
  }

  function app() {
    render(head('obilet Mobil Uygulaması', 'Otobüs, uçak, otel ve araç kiralama işlemlerinizi tek uygulamadan yapın.') +
      '<div class="card"><h2>Neden obilet uygulaması?</h2><ul class="dot"><li>Uygulamaya özel indirim kodları</li><li>Biletlerinize internet olmadan da erişim</li><li>Sefer hatırlatmaları ve koltuk alarmı</li><li>Hızlı ve güvenli ödeme</li></ul>' +
      '<div class="badges" style="margin-top:16px"><span>App Store</span><span>Google Play</span><span>AppGallery</span></div>' +
      '<p style="margin-top:14px;font-size:13px">Uygulama mağazalarında "obilet" araması yaparak uygulamayı bulabilirsiniz.</p></div>');
  }

  var LANGS = [['tr-TR', 'Türkçe'], ['en-US', 'English'], ['de-DE', 'Deutsch'], ['ru-RU', 'Русский'], ['ro-RO', 'Română'], ['bg-BG', 'Български'], ['fr-FR', 'Français'], ['es-ES', 'Español']];
  function lang() {
    render(head('Dilinizi Seçin') + '<div class="card lang" data-testid="language-list">' + LANGS.map(function (l, i) {
      return '<a class="' + (i === 0 ? 'sel' : '') + '" data-l="' + l[0] + '" data-testid="language-' + l[0] + '"><img src="https://s3.eu-central-1.amazonaws.com/static.obilet.com/language/' + l[0] + '.svg" alt="">' + l[1] + '</a>';
    }).join('') + '</div>', function () {
      [].forEach.call(root.querySelectorAll('.lang a'), function (a) {
        a.addEventListener('click', function () {
          if (a.getAttribute('data-l') === 'tr-TR') { location.href = '/'; return; }
          toast('Bu dil seçeneği yakında eklenecek.');
        });
      });
    });
  }

  var LEGAL = {
    '/aydinlatma-metni': 'Kişisel Verilerin Korunması Aydınlatma Metni',
    '/cookie-policy': 'Çerez Politikası',
    '/otobus-kullanim-sartlari': 'Otobüs Bileti Kullanım Koşulları',
    '/bilgi-toplumu-hizmetleri': 'Bilgi Toplumu Hizmetleri',
    '/etbis': 'ETBİS Kaydı',
  };
  function textPage(title, trail) {
    render(head(title, '', trail) + '<div class="card"><p>Bu metin, obilet.com üzerinden sunulan hizmetlerin kullanımına ilişkin genel bilgileri içermektedir. Hizmetlerimizi kullanarak aşağıda yer alan koşulları kabul etmiş sayılırsınız.</p>' +
      '<h2>1. Kapsam</h2><p>obilet, kullanıcılarına otobüs, uçak, otel, araç kiralama ve feribot hizmetlerini karşılaştırma ve satın alma imkânı sunan bir seyahat platformudur.</p>' +
      '<h2>2. Kişisel Veriler</h2><p>Bilet satın alma sürecinde paylaştığınız kişisel veriler, 6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında yalnızca hizmetin sunulması amacıyla işlenir ve ilgili firmalarla paylaşılır.</p>' +
      '<h2>3. Çerezler</h2><p>Sitemizde deneyiminizi iyileştirmek amacıyla zorunlu ve analitik çerezler kullanılmaktadır. Tarayıcı ayarlarınızdan çerez tercihlerinizi değiştirebilirsiniz.</p>' +
      '<h2>4. İletişim</h2><p>Sorularınız için <a class="link" href="' + link('/yardim') + '">Yardım Merkezi</a> sayfamızı ziyaret edebilirsiniz.</p></div>');
  }

  function generic() {
    var title = T || titleize(P.split('/').pop() || 'obilet');
    if (P === '/sosyal-medya') title = 'Bizi Takip Edin';
    if (P === '/dis-baglanti') title = T || 'Bağlantı';
    render(head(title, '') + '<div class="card"><p>Türkiye\'nin önde gelen seyahat sitesi obilet ile otobüs, uçak, otel, araç kiralama ve feribot biletlerinizi kolayca karşılaştırıp satın alabilirsiniz.</p>' +
      '<div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn-green" style="width:auto" href="/" data-testid="generic-home">Ana Sayfaya Dön</a><a class="btn btn-line" href="' + link('/otobus-bileti-kampanyalari') + '">Kampanyalar</a></div></div>');
  }

  function boot() {
    var p = P;
    if (p.indexOf('/uye') === 0) return member(p);
    if (p === '/otobus-bileti-sorgulama-ve-iptali' || p === '/bilet-sorgula') return sorgula();
    if (p === '/kampanyalar' || p === '/otobus-bileti-kampanyalari') return campaigns();
    if (p.indexOf('/kampanyalar/') === 0) return campaign(p);
    if (p === '/yardim' || p.indexOf('/hc') === 0) return help();
    if (p === '/otobus-firmalari') return firms();
    if (p.indexOf('/otobus-firmalari/') === 0) return firm(p);
    if (p.indexOf('/otobus-bileti/') === 0) return route(p);
    if (p === '/otobus-bileti-al' || p === '/otobus-seferleri' || p === '/otobus-bileti') return busInfo('Otobüs Bileti', 'Yüzlerce otobüs firmasının seferlerini karşılaştırın, en uygun bileti seçin.');
    if (p === '/ucuz-otobus-bileti') return busInfo('Ucuz Otobüs Bileti', 'En uygun fiyatlı otobüs biletlerini tek ekranda karşılaştırın.');
    if (p === '/otogarlar' || p === '/duraklar') return busInfo('Otogarlar ve Duraklar', 'Türkiye\'deki otogar ve duraklardan kalkan otobüs seferlerini arayın.');
    if (SERVICES[p] || /^\/(ucak-bileti|otel|arac-kiralama|feribot-bileti)\//.test(p)) return offService(SERVICES[p] ? SERVICES[p][0] : titleize(p.split('/')[1]));
    if (p.indexOf('/blog') === 0) return blog(p);
    if (p.indexOf('/mobil-uygulama-indir') === 0) return app();
    if (p === '/dil-secimi') return lang();
    if (LEGAL[p]) return textPage(LEGAL[p]);
    if (p.indexOf('/kurumsal') === 0) return textPage(T || titleize(p.split('/').pop()), [['Kurumsal'], [T || titleize(p.split('/').pop())]]);
    generic();
  }
  boot();
})();
