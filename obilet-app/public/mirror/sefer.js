(function () {
  'use strict';
  var API = window.location.origin + '/api';
  var q = new URLSearchParams(window.location.search);
  var S = {
    originId: q.get('o') || '349', destId: q.get('d') || '356',
    originName: q.get('on') || 'İstanbul Avrupa', destName: q.get('dn') || 'Ankara',
    date: q.get('date') || isoToday(),
    journeys: [], sortMode: 'onerilen', journey: null, seatmap: null,
    selected: [], pkg: null,
    filters: { companies: {}, times: {}, types: {} },
  };
  var pastDate=!/^\d{4}-\d{2}-\d{2}$/.test(S.date)||S.date<isoToday();
  if(pastDate){S.date=isoToday();q.set('date',S.date);history.replaceState(null,'','?'+q.toString());}
  var LOADING_GIF = 'https://s3.eu-central-1.amazonaws.com/static.obilet.com/images/web/loading-bus-v3.gif';
  var HOTEL = 'https://images.unsplash.com/photo-1582719508461-905c673771fd?crop=entropy&cs=srgb&fm=jpg&q=70&w=500';
  var CAR = 'https://images.unsplash.com/photo-1758223724963-5c4f5ef0ce60?crop=entropy&cs=srgb&fm=jpg&q=70&w=500';
  var CARDLOGOS = ['visa-150','visa-electron-150','mastercard-i-150','maestro-150','american-express','troy-150']
    .map(function(n){return 'https://s3.eu-central-1.amazonaws.com/static.obilet.com/images/web/'+n+'.png';});

  var MONTHS=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
  var DAYS=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
  function isoToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
  function pad(n){return (n<10?'0':'')+n;}
  function parseISO(s){var p=(s||'').split('-');return new Date(+p[0],+p[1]-1,+p[2]);}
  function longDate(s){var d=parseISO(s);return d.getDate()+' '+MONTHS[d.getMonth()]+' '+d.getFullYear()+' '+DAYS[d.getDay()];}
  function shortDate(s){var d=parseISO(s);return d.getDate()+' '+MONTHS[d.getMonth()]+' '+DAYS[d.getDay()];}
  function money(n){return Number(n).toLocaleString('tr-TR');}
  function depHour(j){return parseInt(j.departure.split(':')[0],10);}
  function isNight(j){var h=depHour(j);return h<6;}
  function el(h){var t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstChild;}
  function $(s){return document.querySelector(s);}
  function screen(){return document.getElementById('screen');}

  var IC={
    moon:'<svg width="16" height="16" viewBox="0 0 24 24" fill="#1e3a6e"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    sun:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f1a500" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" stroke-linecap="round"/></svg>',
    clock:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#8a9298" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2" stroke-linecap="round"/></svg>',
    clockRed:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#d7403b" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2" stroke-linecap="round"/></svg>',
    seat:'<svg width="18" height="16" viewBox="0 0 24 24" fill="none" stroke="#8a9298" stroke-width="1.8"><rect x="5" y="3" width="11" height="14" rx="2"/><path d="M16 9h3a2 2 0 0 1 2 2v7M5 17v3"/></svg>',
    gift:'<svg width="15" height="15" viewBox="0 0 24 24" fill="#fff"><path d="M20 7h-2.2a3 3 0 0 0-5.8-1 3 3 0 0 0-5.8 1H4a2 2 0 0 0-2 2v2h20V9a2 2 0 0 0-2-2zM2 13v6a2 2 0 0 0 2 2h7v-8H2zm11 8h7a2 2 0 0 0 2-2v-6h-9v8z"/></svg>',
    cityBus:'<svg width="18" height="16" viewBox="0 0 24 24" fill="#e0a52a"><path d="M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a1 1 0 0 1-1 1h-1a2 2 0 1 1-4 0H9a2 2 0 1 1-4 0H5a1 1 0 0 1-1-1zm2-9v4h12V7H6z"/></svg>',
    man:'<svg width="38" height="38" viewBox="0 0 48 48" fill="#3f7fcf"><circle cx="24" cy="16" r="8"/><path d="M14 20c0-2 2-3 4-2 1 3 7 4 12 0 2-1 4 0 4 2M8 44c0-9 7-15 16-15s16 6 16 15z"/><rect x="16" y="22" width="16" height="4" rx="2"/></svg>',
    woman:'<svg width="38" height="38" viewBox="0 0 48 48" fill="#c76591"><path d="M24 6c7 0 11 6 11 13 0 2-1 6-2 8 2 1 3 3 3 5H12c0-2 1-4 3-5-1-2-2-6-2-8 0-7 4-13 11-13z"/><path d="M8 44c0-9 7-14 16-14s16 5 16 14z"/></svg>',
    shield:'<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z"/><path d="M8.5 12l2.5 2.5 4.5-5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    shieldRed:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#d7403b" stroke-width="2"><path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z"/><rect x="9" y="10" width="6" height="5" rx="1" fill="#d7403b" stroke="none"/><path d="M10 10V8.5a2 2 0 0 1 4 0V10"/></svg>',
    person:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7a8186" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M5 21c0-4 3-6 7-6s7 2 7 6"/></svg>',
    umbrella:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7a8186" stroke-width="1.8"><path d="M12 3v2M3 12a9 9 0 0 1 18 0zM12 12v7a2 2 0 0 0 4 0"/></svg>',
    tag:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7a8186" stroke-width="1.8"><path d="M3 11l8-8 10 10-8 8z"/><circle cx="8.5" cy="8.5" r="1.4" fill="#7a8186"/></svg>',
    busw:'<svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="M4 16V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10a1 1 0 0 1-1 1h-1a2 2 0 1 1-4 0H9a2 2 0 1 1-4 0H5a1 1 0 0 1-1-1zm2-9v4h12V7H6z"/></svg>',
    personw:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M5 21c0-4 3-6 7-6s7 2 7 6"/></svg>',
    umbw:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><path d="M12 3v2M3 12a9 9 0 0 1 18 0zM12 12v7a2 2 0 0 0 4 0"/></svg>',
    tagw:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><path d="M3 11l8-8 10 10-8 8z"/></svg>',
  };

  var H={routeBar:$('#routeBar'),sortPill:$('#sortPill'),toTop:$('#toTop'),header:$('#ob-header')};
  function setRouteBar(show,dim){
    H.routeBar.classList.toggle('hidden',!show);
    H.routeBar.classList.toggle('loading-dim',!!dim);
    $('#rbOrigin').textContent=S.originName;$('#rbDest').textContent=S.destName;$('#rbDate').textContent=longDate(S.date);
  }
  function showFloating(show){H.sortPill.classList.toggle('hidden',!show);H.toTop.classList.toggle('hidden',!show);}
  function showFilter(show){$('#filterBtn').style.display=show?'':'none';}
  function toast(m){var t=el('<div class="toast">'+m+'</div>');document.body.appendChild(t);setTimeout(function(){t.remove();},2600);}

  // ---------- LOADING ----------
  function renderLoading(sub){
    setRouteBar(true,true);showFloating(false);showFilter(false);
    var sk='<div class="sk-card"><div class="sk-row"><div class="sk-b" style="width:84px;height:40px"></div>'+
      '<div style="flex:1"><div class="sk-b" style="width:60%;height:14px;margin-bottom:8px"></div><div class="sk-b" style="width:40%;height:12px"></div></div>'+
      '<div class="sk-b" style="width:70px;height:20px"></div></div>'+
      '<div class="sk-row" style="margin-top:14px"><div class="sk-b" style="width:45%;height:12px"></div><div class="sk-b" style="width:28%;height:12px;margin-left:auto"></div></div></div>';
    screen().innerHTML='<div class="load-wrap">'+
      '<div class="load-title">Türkiyenin Önde Gelen Otobüs Bileti Sitesi!</div>'+
      '<img class="load-bus" src="'+LOADING_GIF+'" alt="yükleniyor" onerror="this.style.display=\'none\'">'+
      '<div class="load-sub">'+(sub||'Seferler yükleniyor')+'</div>'+ sk +
      '<div class="promo-ob"><div class="obw">obilet</div>'+
        '<div class="promo-two"><div class="pc" style="background-image:url('+HOTEL+')"><span class="lbl">Otel Rezervasyonu</span></div>'+
        '<div class="pc" style="background-image:url('+CAR+')"><span class="lbl">Araç Kiralama</span></div></div></div>'+
      '</div>';
  }

  // ---------- FILTERS ----------
  function filtered(){
    var f=S.filters;
    var compSel=Object.keys(f.companies).filter(function(k){return f.companies[k];});
    var timeSel=Object.keys(f.times).filter(function(k){return f.times[k];});
    var typeSel=Object.keys(f.types).filter(function(k){return f.types[k];});
    return S.journeys.filter(function(j){
      if(compSel.length && compSel.indexOf(j.partnerName)<0) return false;
      if(typeSel.length && typeSel.indexOf(j.busType)<0) return false;
      if(timeSel.length){var h=depHour(j);var b=h<6?'00-06':h<12?'06-12':h<18?'12-18':'18-24';if(timeSel.indexOf(b)<0) return false;}
      return true;
    });
  }
  function sortList(arr){
    var j=arr.slice();
    if(S.sortMode==='onerilen')return j;
    if(S.sortMode==='price')j.sort(function(a,b){return a.price-b.price;});
    else if(S.sortMode==='departure')j.sort(function(a,b){return ((a.departureDate||'')+a.departure).localeCompare((b.departureDate||'')+b.departure);});
    else j.sort(function(a,b){return a.durationMin-b.durationMin;});
    return j;
  }

  function openFilter(){
    var comps={};S.journeys.forEach(function(j){comps[j.partnerName]=comps[j.partnerName]||{n:0,logo:j.logo};comps[j.partnerName].n++;});
    var times=[['00-06','Gece (00:00 - 06:00)'],['06-12','Sabah (06:00 - 12:00)'],['12-18','Öğlen (12:00 - 18:00)'],['18-24','Akşam (18:00 - 24:00)']];
    var types={};S.journeys.forEach(function(j){types[j.busType]=(types[j.busType]||0)+1;});
    var compHtml=Object.keys(comps).sort().map(function(nm){
      return '<label class="fopt"><input type="checkbox" data-f="companies" value="'+nm+'" '+(S.filters.companies[nm]?'checked':'')+'>'+
        '<img class="flogo" src="'+comps[nm].logo+'" onerror="this.style.display=\'none\'"><span>'+nm+'</span><span class="cnt">'+comps[nm].n+'</span></label>';
    }).join('');
    var timeHtml=times.map(function(t){var cnt=S.journeys.filter(function(j){var h=depHour(j);var b=h<6?'00-06':h<12?'06-12':h<18?'12-18':'18-24';return b===t[0];}).length;
      return '<label class="fopt"><input type="checkbox" data-f="times" value="'+t[0]+'" '+(S.filters.times[t[0]]?'checked':'')+'><span>'+t[1]+'</span><span class="cnt">'+cnt+'</span></label>';}).join('');
    var typeHtml=Object.keys(types).sort().map(function(tp){
      return '<label class="fopt"><input type="checkbox" data-f="types" value="'+tp+'" '+(S.filters.types[tp]?'checked':'')+'><span>'+tp+' Düzen</span><span class="cnt">'+types[tp]+'</span></label>';}).join('');
    var dr=$('#filterDrawer');
    dr.innerHTML='<div class="drawer-ov" data-testid="filter-overlay"></div>'+
      '<div class="drawer" data-testid="filter-drawer"><div class="drawer-head"><h3>Filtrele</h3><span class="x" data-testid="filter-x">✕</span></div>'+
      '<div class="drawer-body">'+
        '<div class="fgroup"><h4>Firma</h4>'+compHtml+'</div>'+
        '<div class="fgroup"><h4>Kalkış Saati</h4>'+timeHtml+'</div>'+
        '<div class="fgroup"><h4>Koltuk Düzeni</h4>'+typeHtml+'</div>'+
      '</div>'+
      '<div class="drawer-foot"><button class="btn-clear" data-testid="filter-clear">Temizle</button><button class="btn-apply" data-testid="filter-apply">Uygula</button></div></div>';
    requestAnimationFrame(function(){dr.querySelector('.drawer').classList.add('open');});
    function close(){var d=dr.querySelector('.drawer');if(d)d.classList.remove('open');setTimeout(function(){dr.innerHTML='';},250);}
    dr.querySelector('.drawer-ov').addEventListener('click',close);
    dr.querySelector('[data-testid=filter-x]').addEventListener('click',close);
    [].forEach.call(dr.querySelectorAll('input[type=checkbox]'),function(cb){
      cb.addEventListener('change',function(){S.filters[cb.getAttribute('data-f')][cb.value]=cb.checked;});
    });
    dr.querySelector('[data-testid=filter-clear]').addEventListener('click',function(){
      S.filters={companies:{},times:{},types:{}};
      [].forEach.call(dr.querySelectorAll('input[type=checkbox]'),function(cb){cb.checked=false;});
    });
    dr.querySelector('[data-testid=filter-apply]').addEventListener('click',function(){close();renderList();});
  }

  // ---------- JOURNEY LIST ----------
  function journeyCard(j){
    var tags='';
    if(j.features.indexOf('Şehir içi Servis')>=0) tags+='<span class="tag">'+IC.cityBus+'Şehir içi Servis</span>';
    j.features.forEach(function(f){if(f.indexOf('İndirim')>=0)tags+='<span class="tag green">'+f+'</span>';});
    var timeHtml = isNight(j)?('<div class="jc-time night">'+IC.moon+j.departure+'</div>'):('<div class="jc-time">'+j.departure+'</div>');
    return '<div class="jcard" data-id="'+j.id+'" data-testid="journey-card-'+j.id+'">'+
      '<div class="jc-grid">'+
        '<div class="jc-logo"><img src="'+j.logo+'" alt="'+j.partnerName+'" onerror="this.outerHTML=\'<b style=\\\'font-size:13px;color:#3c4448\\\'>'+j.partnerName+'</b>\'"></div>'+
        timeHtml+'<div class="jc-price">'+money(j.price)+' TL</div>'+
      '</div>'+
      '<div class="jc-sub">'+
        '<div class="jc-type">'+IC.seat+'<span>'+j.busType+'</span></div>'+
        '<div class="jc-dur">'+IC.clock+j.durationText+' *</div>'+
        (j.availableSeats<=0?'<div class="jc-dolu">Sefer Dolu</div>':'<div class="jc-seats">'+(j.availableSeats<=9?('Son '+j.availableSeats+' Koltuk'):(j.availableSeats+' Koltuk'))+'</div>')+
      '</div>'+
      '<div class="jc-route">'+j.originStation+'<span class="arr">›</span>'+j.destStation+'</div>'+
      '<div class="jc-foot"><div class="jc-tags">'+tags+'</div><div class="incele">İncele ⌄</div></div>'+
    '</div>';
  }
  function renderList(){
    setRouteBar(true,false);showFloating(true);showFilter(true);
    var list=sortList(filtered());
    var emptyMsg=S.unavailable?'Seferler obilet\'ten şu an alınamıyor, lütfen biraz sonra tekrar deneyin.':(S.journeys.length?'Seçtiğiniz filtrelere uygun sefer bulunamadı.':'Bu tarihte sefer bulunamadı.');
    var cards=list.length?list.map(journeyCard).join(''):'<div class="no-journey" data-testid="no-journey-message">'+emptyMsg+'</div>';
    screen().innerHTML='<div class="list-wrap">'+
      '<div class="promo-head">'+IC.gift+' Obilet Fırsatları</div>'+
      '<div class="promo-scroll">'+
        '<div class="pbanner"><div class="t">İlk Otobüs Biletine</div><div class="s">350 TL\'ye Varan İndirim</div><span class="btn">Detaylı Bilgi</span></div>'+
        '<div class="pbanner"><div class="t">Akbanklı Ol</div><div class="s">750 TL İndirim Fırsatı!</div><span class="btn">Detaylı Bilgi</span></div>'+
        '<div class="pbanner"><div class="t">150 TL İndirim Kodu</div><div class="s">Uygulamaya Özel</div><span class="btn">Detaylı Bilgi</span></div>'+
      '</div>'+ cards +
      '<div class="list-foot"><p>* Süreler firmalar tarafından iletilir ve tahminidir. Operasyonel sebeplerden dolayı değişiklik gösterebilir. obilet.com sorumluluk kabul etmemektedir.</p>'+
      '<div class="pay-logos">'+CARDLOGOS.map(function(u){return '<img src="'+u+'" onerror="this.style.display=\'none\'">';}).join('')+'</div></div>'+
    '</div>';
    [].forEach.call(document.querySelectorAll('.jcard'),function(c){c.addEventListener('click',function(e){if(e.target.closest('.jc-panel'))return;openSeat(+c.getAttribute('data-id'),c);});});
    [].forEach.call(document.querySelectorAll('.pbanner'),function(b){b.style.cursor='pointer';b.addEventListener('click',function(){location.href='/sayfa.html?p=%2Fotobus-bileti-kampanyalari';});});
  }

  // ---------- SEAT (inline panel inside the journey card) ----------
  function closePanel(){
    closeG();
    var c=document.querySelector('.jcard.open');if(!c)return;
    c.classList.remove('open');var p=c.querySelector('.jc-panel');if(p)p.remove();
    S.journey=null;S.seatmap=null;S.selected=[];
  }
  function openSeat(id,card){
    if(card.classList.contains('open')){closePanel();return;}
    closePanel();
    S.journey=S.journeys.filter(function(j){return j.id===id;})[0];
    S.selected=[];S.pkg=null;
    card.classList.add('open');
    var panel=el('<div class="jc-panel" data-testid="seat-panel"><div class="jp-load" data-testid="seat-loading"><span class="spin"></span><div>Koltuklar yükleniyor</div></div></div>');
    card.appendChild(panel);
    var top=card.getBoundingClientRect().top+window.scrollY-60;window.scrollTo({top:top,behavior:'smooth'});
    fetch(API+'/seatmap/'+id+'?availableSeats='+S.journey.availableSeats+'&totalSeats='+(S.journey.totalSeats||0)+'&layout='+encodeURIComponent(S.journey.busType))
      .then(function(r){if(!r.ok)throw new Error('seatmap');return r.json();})
      .then(function(m){
        if(!card.classList.contains('open'))return;
        if(m.source!=='live'&&S.journey.availableSeats>0)throw new Error('notlive');
        if(m.source==='live'){S.journey.availableSeats=Object.keys(m.seats).filter(function(k){return m.seats[k].status==='empty';}).length;}
        S.seatmap=m;renderSeat(panel);})
      .catch(function(){if(card.classList.contains('open')){closePanel();toast('Koltuk bilgisi obilet\'ten şu an alınamıyor, lütfen tekrar deneyin.');}});
  }
  var VERTICAL=function(){return window.innerWidth<700;};
  function seatCell(no){
    var m=S.seatmap,s=m.seats[no];if(!s)return '<div class="seat" style="visibility:hidden"></div>';
    var sel=S.selected.filter(function(x){return x.no===no;})[0];
    var cls='seat'+(sel?' sel':(s.status==='full'?' full '+s.gender:''));
    var st='';
    if(m.source==='live'){
      var k=m._k;
      st=m._v?(' style="position:absolute;left:'+Math.round((s.y-m._minY)*k)+'px;top:'+Math.round((s.x-m._minX)*k)+'px;width:'+(Math.round(s.h*k)-4)+'px;height:'+(Math.round(s.w*k)-8)+'px"')
        :(' style="position:absolute;left:'+Math.round((s.x-m._minX)*k)+'px;top:'+Math.round((s.y-m._minY)*k)+'px"');
    }
    return '<div class="'+cls+'"'+st+' data-no="'+no+'" data-testid="seat-'+no+'">'+(s.label||no)+'</div>';
  }
  function liveDeck(){
    var m=S.seatmap,vals=Object.keys(m.seats).map(function(k){return m.seats[k];});
    m._v=VERTICAL();
    m._minX=Math.min.apply(null,vals.map(function(v){return v.x;}));
    m._minY=Math.min.apply(null,vals.map(function(v){return v.y;}));
    var w=Math.max.apply(null,vals.map(function(v){return v.x+v.w;}))-m._minX;
    var card=document.querySelector('.jcard.open'),avail=(card?card.clientWidth:800)-150;
    m._k=m._v?0.86:Math.min(0.8,avail/w);
    var h=Math.max.apply(null,vals.map(function(v){return v.y+v.h;}))-m._minY;
    var W=Math.round((m._v?h:w)*m._k),Hh=Math.round((m._v?w:h)*m._k);
    return '<div class="deck live" data-testid="seat-deck" style="width:'+W+'px;height:'+Hh+'px">'+
      vals.map(function(v){return seatCell(v.no);}).join('')+'</div>';
  }
  function neighbour(no){
    var s=S.seatmap.seats[no];if(!s||s.x===undefined||s.single)return null;
    var vals=Object.keys(S.seatmap.seats).map(function(k){return S.seatmap.seats[k];});
    return vals.filter(function(v){return v.no!==no&&!v.single&&Math.abs(v.x-s.x)<5&&Math.abs(Math.abs(v.y-s.y)-s.h)<12;})[0]||null;
  }
  function renderSeat(panel){
    var j=S.journey,live=S.seatmap.source==='live';
    var cols=live?liveDeck():('<div class="deck">'+S.seatmap.columns.map(function(c){
      var top=c.top.map(seatCell).join('');
      var bot=c.bottom.map(seatCell).join('');
      return '<div class="col"><div class="grp">'+top+'</div><div class="gap"></div><div class="grp">'+bot+'</div></div>';
    }).join('')+'</div>');
    var bus=live&&S.seatmap._v?
      ('<div class="vbus" data-testid="seat-bus"><div class="vfront"><div class="wheel"></div><div class="vdoor">Kapı</div></div>'+cols+'</div>'):
      ('<div class="bus" data-testid="seat-bus"><div class="chassis"><div class="nose"><div class="wheel"></div><div class="door">▷ ·····</div></div>'+cols+'</div></div>');
    var isFull=!Object.keys(S.seatmap.seats).some(function(k){return S.seatmap.seats[k].status==='empty';});
    panel.innerHTML='<div class="seat-note"><div class="ln">'+IC.sun+'<span>Bu seferde güneş çoğunlukla sağ taraftan vuracaktır.</span></div>'+
        (isNight(j)?('<div class="ln">'+IC.clockRed+'<span>Bu sefer gece kalkışlıdır.</span></div>'):'')+'</div>'+
      '<div class="legend"><span class="lg"><span class="chip-seat male"></span>Dolu - Erkek</span>'+
        '<span class="lg"><span class="chip-seat female"></span>Dolu - Kadın</span>'+
        '<span class="lg"><span class="chip-seat"></span>Boş Koltuk</span></div>'+
      bus+'<div id="selArea"></div>'+
      '<div class="seat-bottom"><span></span><span class="kapat" data-testid="seat-close">Kapat ⌃</span></div>';
    panel.querySelector('[data-testid=seat-close]').addEventListener('click',function(){
      var c=panel.parentNode;closePanel();var t=c.getBoundingClientRect().top+window.scrollY-60;window.scrollTo({top:t});
    });
    if(isFull){
      var area=$('#selArea');
      area.innerHTML='<div class="alarm-box"><div class="q">Yer açıldığında haberdar olmak ister misiniz?</div></div>'+
        '<button class="btn-alarm" data-testid="alarm-button">Alarm Kur</button>';
      area.querySelector('[data-testid=alarm-button]').addEventListener('click',function(){toast('Yer açıldığında size haber vereceğiz.');});
    }else{
      [].forEach.call(panel.querySelectorAll('.seat'),function(c){c.addEventListener('click',function(){onSeat(c);});});
      updateSel();
    }
  }
  function onSeat(cell){
    var no=+cell.getAttribute('data-no');var s=S.seatmap.seats[no];
    var ex=S.selected.filter(function(x){return x.no===no;})[0];
    if(ex){S.selected=S.selected.filter(function(x){return x.no!==no;});rerender();return;}
    if(s.status==='full')return;
    if(S.selected.length>=4){toast('En fazla 4 koltuk seçebilirsiniz');return;}
    gender(cell,no);
  }
  function gender(cell,no){
    closeG();
    var ov=el('<div class="gpop-ov"></div>');document.body.appendChild(ov);
    var pop=el('<div class="gpop"><div class="opt male" data-g="male"><div class="circle">'+IC.man+'</div><span>Erkek</span></div>'+
      '<div class="opt female" data-g="female"><div class="circle">'+IC.woman+'</div><span>Kadın</span></div></div>');
    document.body.appendChild(pop);
    var r=cell.getBoundingClientRect();var top=r.top-104;if(top<60)top=r.bottom+10;
    var left=r.left+r.width/2-95;left=Math.max(10,Math.min(left,window.innerWidth-200));
    pop.style.top=top+'px';pop.style.left=left+'px';cell.classList.add('pick');
    function cl(){closeG();cell.classList.remove('pick');}
    ov.addEventListener('click',cl);
    [].forEach.call(pop.querySelectorAll('.opt'),function(o){o.addEventListener('click',function(){
      var g=o.getAttribute('data-g'),nb=neighbour(no);
      var nbSel=nb&&S.selected.filter(function(x){return x.no===nb.no;})[0];
      var nbG=nb&&(nb.status==='full'?nb.gender:(nbSel&&nbSel.gender));
      if(nbG&&nbG!==g&&!nbSel){cl();toast('Yan koltukta '+(nbG==='male'?'erkek':'kadın')+' yolcu var, bu koltuk yalnızca '+(nbG==='male'?'erkek':'kadın')+' yolcuya satılabilir.');return;}
      S.selected.push({no:no,gender:g});cl();rerender();});});
  }
  function closeG(){var p=document.querySelector('.gpop');var o=document.querySelector('.gpop-ov');if(p)p.remove();if(o)o.remove();}
  function rerender(){
    [].forEach.call(document.querySelectorAll('.seat'),function(c){
      var no=+c.getAttribute('data-no');var s=S.seatmap.seats[no];
      var sel=S.selected.filter(function(x){return x.no===no;})[0];
      c.className='seat'+(sel?' sel':(s.status==='full'?' full '+s.gender:''));
    });
    updateSel();
  }
  function updateSel(){
    var area=$('#selArea');if(!area)return;
    S.selected.sort(function(a,b){return a.no-b.no;});
    if(!S.selected.length){
      area.innerHTML='<div class="seat-hint">Lütfen yukarıdan koltuk seçin.</div><button class="btn-green" data-testid="confirm-seat-button" disabled>Onayla ve Devam Et</button>';
    }else{
      var chips='';for(var i=0;i<Math.max(4,S.selected.length);i++){var x=S.selected[i];chips+=x?('<div class="chip-seat '+x.gender+'">'+x.no+'</div>'):'<div class="chip-seat"></div>';}
      var total=S.selected.length*S.journey.price;
      area.innerHTML='<div class="sel-box"><div class="sel-left"><div class="t">Seçtiğiniz Koltuklar</div><div class="sel-chips">'+chips+'</div></div>'+
        '<div class="sel-right"><div class="t">Toplam Fiyat</div><div class="amt">'+money(total)+' TL</div></div></div>'+
        '<button class="btn-green" data-testid="confirm-seat-button">Onayla ve Devam Et</button>';
      area.querySelector('.btn-green').addEventListener('click',openPayLoading);
    }
  }

  // ---------- PACKAGE (full page) ----------
  function openPackage(){
    setRouteBar(false);showFloating(false);showFilter(false);window.scrollTo(0,0);
    var base=S.selected.length*S.journey.price;
    var premium=Math.round(base*1.331),prime=Math.round(base*1.30);
    screen().innerHTML='<div class="pkg-page" data-testid="package-page">'+
      '<div class="pkg-top"><h3>BİLET PAKETLERİ</h3><span class="pkg-x" data-testid="package-close">✕</span></div>'+
      '<div class="pkg-sub">Biletinizi bir üst pakete yükseltin, avantajlı fiyatlarla ek hizmetlere sahip olun.</div>'+
      '<div class="pkg premium" data-pkg="premium" data-testid="package-premium"><div class="pkg-h"><div class="corner"></div>'+
        '<div class="icos">'+IC.busw+IC.personw+IC.umbw+IC.tagw+'</div><div class="nm">Premium</div></div>'+
        '<div class="pkg-price">'+money(premium)+' TL</div>'+
        '<div class="pkg-body">'+
          '<div class="pkg-li"><span class="ic">'+IC.person+'</span><div><div class="tt">Öncelikli VIP Destek</div><div class="dd">Çağrı merkezinde sıra beklemeden VIP Hizmet</div></div></div>'+
          '<div class="pkg-li"><span class="ic">'+IC.umbrella+'</span><div><div class="tt">Son Dakika İade Hakkı</div><div class="dd">Son dakikaya kadar bilet iptal işleminizde kesintisiz iade</div></div></div>'+
          '<div class="pkg-li"><span class="ic">'+IC.tag+'</span><div><div class="tt">Otel Rezervasyonunda 500 TL İndirim</div><div class="dd">2026 yıl sonuna kadar geçerlidir.</div></div></div>'+
        '</div></div>'+
      '<div class="pkg prime" data-pkg="prime" data-testid="package-prime"><div class="pkg-h"><div class="corner"></div>'+
        '<div class="icos">'+IC.busw+IC.umbw+'</div><div class="nm">Prime</div></div>'+
        '<div class="pkg-price">'+money(prime)+' TL</div>'+
        '<div class="pkg-body">'+
          '<div class="pkg-li"><span class="ic">'+IC.person+'</span><div><div class="tt">Standart Destek</div></div></div>'+
          '<div class="pkg-li"><span class="ic">'+IC.umbrella+'</span><div><div class="tt">Son Dakika İade Hakkı</div><div class="dd">Son dakikaya kadar bilet iptal işleminizde kesintisiz iade</div></div></div>'+
        '</div></div>'+
      '<button class="pkg-skip" data-pkg="" data-testid="package-skip">Paket seçmeden devam et ('+money(base)+',00 TL) ›</button>'+
    '</div>';
    $('[data-testid=package-close]').addEventListener('click',function(){window.scrollTo(0,0);renderPayment();});
    [].forEach.call(document.querySelectorAll('[data-pkg]'),function(p){p.addEventListener('click',function(){S.pkg=p.getAttribute('data-pkg')||null;openPayLoading();});});
  }

  // ---------- PAY LOADING ----------
  function openPayLoading(){
    setRouteBar(false);showFloating(false);showFilter(false);window.scrollTo(0,0);
    screen().innerHTML='<div class="load-wrap"><div class="load-title">Lütfen bekleyiniz</div>'+
      '<img class="load-bus" src="'+LOADING_GIF+'" onerror="this.style.display=\'none\'">'+
      '<div class="load-sub">Ödeme bilgileriniz yükleniyor</div></div>';
    setTimeout(renderPayment,1700);
  }

  function pkgExtra(){var b=S.selected.length*S.journey.price;return S.pkg==='premium'?Math.round(b*0.331):S.pkg==='prime'?Math.round(b*0.30):0;}
  function renderPayment(){
    setRouteBar(false);showFloating(false);showFilter(false);
    var j=S.journey;var base=S.selected.length*j.price;var total=base+pkgExtra();
    var pkgName=S.pkg==='premium'?'Premium':S.pkg==='prime'?'Prime':'Standart';
    var koltukChips=S.selected.map(function(x){return '<span class="c '+x.gender+'">'+x.no+'</span>';}).join('');
    var pax=S.selected.map(function(x,i){
      var contact=i===0?'<div class="field"><label>E-Mail</label><input type="email" placeholder="E-Mail adresiniz" data-testid="pax-email"></div>'+
        '<div class="field"><label>Cep Telefonu</label><div class="phone-row"><select class="boxed"><option>TR (+90)</option></select><input type="tel" placeholder="5** *** ** **" data-testid="pax-phone"></div></div>'+
        '<label class="chk"><input type="checkbox"><span>Biletimi ÜCRETSİZ SMS ile alıp, kampanya ve duyurulardan haberdar olmak istiyorum.</span></label>':'';
      return contact+'<div class="pax"><h4>'+(i+1)+'. Yolcu <small>(Koltuk No: '+x.no+')</small></h4>'+
        '<div class="field"><label>Adı Soyadı</label><input type="text" data-testid="pax-name-'+x.no+'"></div>'+
        '<div class="field"><label>T.C Kimlik No</label><input type="text" inputmode="numeric" maxlength="11" data-testid="pax-tc-'+x.no+'"></div>'+
        '<label class="chk"><input type="checkbox"><span>Biniş servisi istiyorum</span></label></div>';
    }).join('');
    screen().innerHTML='<div class="pay-wrap">'+
      '<div class="pay-head"><img src="'+j.logo+'" onerror="this.style.visibility=\'hidden\'"><div><div class="pt"><b>Son Adımdasınız</b></div>'+
        '<div class="ps">Bu adımda yolcu ve kart bilgilerinizi girerek kolayca bilet satın alabilirsiniz.</div></div></div>'+
      '<div class="sec-title">Sefer Bilgileri</div>'+
      '<div class="sec"><div class="cn">'+j.partnerName+'</div>'+
        '<div class="kv"><div class="k">Kalkış</div><div class="v">: '+j.originStation+'</div></div>'+
        '<div class="kv"><div class="k">Varış</div><div class="v">: '+j.destStation+'</div></div>'+
        '<div class="kv"><div class="k">Hareket Zamanı</div><div class="v">: '+shortDate(j.departureDate||S.date)+'</div><div class="k2">Saat</div><div class="v">: '+j.departure+'</div></div>'+
        '<div class="kv" style="align-items:center"><div class="k">Koltuk</div><div class="v">: <span class="koltuk-chips">'+koltukChips+'</span></div></div>'+
        '<div class="cn" style="margin:14px 0 2px">Paket Seçimi</div>'+
        '<div class="pkg-sel"><span class="pill">'+pkgName+' ⓘ</span><span class="chg" data-testid="change-package">Değiştir</span></div>'+
        '<div class="bilet-isl"><div class="bi-h">Bilet İşlemleri ⌃</div>'+
          '<p>Paket seçiminiz sayesinde biletinizi son dakikaya kadar iptal edebilir ve açığa alabilirsiniz. Seferin 6 saat öncesine kadar biletinizi değiştirebilirsiniz.</p>'+
          (isNight(j)?(function(){var dd=parseISO(j.departureDate||S.date);var pv=new Date(dd);pv.setDate(dd.getDate()-1);
            return '<p class="red" data-testid="night-trip-note">Sefer '+DAYS[pv.getDay()]+'-'+DAYS[dd.getDay()]+' gecesi gerçekleşecektir.</p>';})():'')+'</div>'+
      '</div>'+
      '<div class="sec-title">FİYAT BİLGİLERİ</div>'+
      '<div class="sec"><div class="fiyat"><span class="l">Bilet Tutarı: ⌄</span><span>'+money(total)+',00 TL</span></div></div>'+
      '<div class="sec-title">Yolcu Bilgileri</div>'+
      '<div class="sec">'+pax+
        '<div class="vip"><div class="vh"><span>✈ ÖNCELİKLİ VIP DESTEK</span><span>+ 56 TL</span></div>'+
          '<div class="vb"><div class="li">✓ 7/24 Canlı Destek</div><div class="li">✓ Çağrı Merkezinde sıra beklemeden işlem</div><div class="li">✓ Seferin 10 gün sonrasına kadar VIP hizmet</div></div></div>'+
        '<div class="std"><div class="sh"><span>Standart Destek</span><span>Ücretsiz</span></div><div class="sb">• 7/24 Online Asistan ve Çağrı Merkezi<br>• Bilet iptal ve değişimi</div></div>'+
      '</div>'+
      '<div class="sec-title">Ödeme Bilgileri</div>'+
      '<div class="sec"><span class="pay-tab">Banka/Kredi Kartı</span>'+
        '<div class="cardlogos">'+CARDLOGOS.map(function(u){return '<img src="'+u+'" onerror="this.style.display=\'none\'">';}).join('')+'</div>'+
        '<div class="field"><label>Kart Numarası</label><input type="tel" inputmode="numeric" placeholder="●●●●  ●●●●  ●●●●  ●●●●" data-testid="card-number"></div>'+
        '<div class="row2"><div class="field"><label>Son Kullanma Tarihi</label><input type="text" placeholder="AA  /  YY" data-testid="card-exp"></div>'+
          '<div class="field"><div class="cvc-head"><label>CVC2</label><span class="q">CVC2 Nedir?</span></div><input type="text" inputmode="numeric" maxlength="4" placeholder="●●●" data-testid="card-cvc"></div></div>'+
        '<div class="field"><div class="taksit-head"><label>Taksit Seçimi</label><span class="lnk">Kartlara göre taksit seçenekleri</span></div>'+
          '<div class="taksit-note">Taksit seçenekleri kart bilgilerinin ilk 8 hanesi girildikten sonra gösterilecektir.</div></div>'+
        '<label class="chk"><input type="checkbox" data-testid="consent"><span>Kişisel verilerin işlenmesine ilişkin <u>Aydınlatma Metni</u>\'ni okudum. <u>Ön Bilgilendirme Formu</u>\'nu ve <u>Mesafeli Satış Sözleşmesi</u>\'ni okudum ve onaylıyorum. <u>Kullanım Koşulları</u>\'nı kabul ediyorum.</span></label>'+
        '<button class="btn-pay" id="payNow" data-testid="pay-button">'+IC.shield+'<span class="mid"><b>'+money(total)+' TL</b><small>Güvenli Ödeme Yap</small></span><span class="arr">›</span></button>'+
      '</div>'+
      '<div class="pay-safe">'+IC.shieldRed+'<span>obilet üzerinden yapılan işlemler güvenlik sertifikalarıyla korunmaktadır.</span></div>'+
    '</div>';
    $('#payNow').addEventListener('click',function(){toast('Ödeme altyapısı yakında eklenecek. (Demo klon ekranı)');});
    var chg=$('[data-testid=change-package]');if(chg)chg.addEventListener('click',function(){openPackage();});
  }

  // ---------- nav ----------
  $('#filterBtn').addEventListener('click',openFilter);
  H.sortPill.addEventListener('click',function(){
    var modes=['onerilen','price','departure','duration'];var labels={onerilen:'Önerilen',price:'Fiyata Göre',departure:'Kalkışa Göre',duration:'Süreye Göre'};
    S.sortMode=modes[(modes.indexOf(S.sortMode)+1)%modes.length];$('#sortLabel').textContent=labels[modes[(modes.indexOf(S.sortMode)+1)%modes.length]];renderList();
  });
  H.toTop.addEventListener('click',function(){window.scrollTo({top:0,behavior:'smooth'});});
  function shiftDay(n){
    var d=parseISO(S.date);d.setDate(d.getDate()+n);
    S.date=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
    q.set('date',S.date);history.replaceState(null,'','?'+q.toString());
    window.scrollTo(0,0);load();
  }
  function todayISO(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
  // ---------- ROUTE EDIT (tap on cities) ----------
  function openRouteEdit(focus){
    var box=$('#routeEdit');
    var st={o:{id:S.originId,name:S.originName},d:{id:S.destId,name:S.destName}};
    box.innerHTML='<div class="re-ov" data-testid="route-edit-overlay"></div>'+
      '<div class="re-sheet" data-testid="route-edit-sheet"><div class="re-head"><span class="re-x" data-testid="route-edit-close">✕</span><h3>Güzergah Değiştir</h3></div>'+
      '<div class="re-body"><div class="re-f"><label>Nereden</label><input id="reO" autocomplete="off" data-testid="route-edit-origin"></div>'+
      '<button type="button" class="re-swap" id="reSwap" aria-label="Değiştir" data-testid="route-edit-swap">⇅</button>'+
      '<div class="re-f"><label>Nereye</label><input id="reD" autocomplete="off" data-testid="route-edit-destination"></div>'+
      '<div class="re-err" id="reErr" data-testid="route-edit-error"></div>'+
      '<button class="btn-green" id="reGo" data-testid="route-edit-submit">Seferleri Listele</button></div></div>';
    var oi=$('#reO'),di=$('#reD');oi.value=st.o.name;di.value=st.d.name;
    window.MirrorCity.attach(oi,'origin',function(x){st.o=x;});
    window.MirrorCity.attach(di,'destination',function(x){st.d=x;});
    requestAnimationFrame(function(){box.querySelector('.re-sheet').classList.add('open');});
    function close(){var s=box.querySelector('.re-sheet');if(s)s.classList.remove('open');setTimeout(function(){box.innerHTML='';},220);}
    box.querySelector('.re-ov').addEventListener('click',close);
    box.querySelector('.re-x').addEventListener('click',close);
    $('#reSwap').addEventListener('click',function(){var t=st.o;st.o=st.d;st.d=t;oi.value=st.o.name;di.value=st.d.name;});
    $('#reGo').addEventListener('click',function(){
      if(String(st.o.id)===String(st.d.id)){$('#reErr').textContent='Kalkış ve varış noktası aynı olamaz.';return;}
      S.originId=st.o.id;S.originName=st.o.name;S.destId=st.d.id;S.destName=st.d.name;
      q.set('o',S.originId);q.set('d',S.destId);q.set('on',S.originName);q.set('dn',S.destName);
      history.replaceState(null,'','?'+q.toString());
      close();window.scrollTo(0,0);load();
    });
    setTimeout(function(){(focus==='d'?di:oi).focus();},250);
  }
  $('#routeText').addEventListener('click',function(e){openRouteEdit(e.target.closest('#rbDest')?'d':'o');});
  // ---------- DATE EDIT (tap on date) ----------
  function openDateEdit(){
    var box=$('#routeEdit'),today=parseISO(todayISO()),sel=S.date;
    var view=parseISO(S.date);view.setDate(1);
    var DAYS=['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'];
    function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
    function grid(){
      var y=view.getFullYear(),m=view.getMonth(),first=(new Date(y,m,1).getDay()+6)%7,n=new Date(y,m+1,0).getDate();
      var h='<div class="dc-nav"><button type="button" id="dcPrev" data-testid="date-edit-prev-month"'+(y===today.getFullYear()&&m===today.getMonth()?' disabled':'')+'>‹</button>'+
        '<b data-testid="date-edit-month">'+MONTHS[m]+' '+y+'</b><button type="button" id="dcNext" data-testid="date-edit-next-month">›</button></div>'+
        '<div class="dc-grid">'+DAYS.map(function(d){return '<span class="dc-wd">'+d+'</span>';}).join('');
      for(var i=0;i<first;i++)h+='<span></span>';
      for(var d=1;d<=n;d++){var v=iso(new Date(y,m,d)),past=v<todayISO();
        h+='<button type="button" class="dc-d'+(v===sel?' sel':'')+(v===todayISO()?' today':'')+'" data-d="'+v+'"'+(past?' disabled':'')+' data-testid="date-edit-day-'+v+'">'+d+'</button>';}
      return h+'</div>';
    }
    box.innerHTML='<div class="re-ov" data-testid="date-edit-overlay"></div>'+
      '<div class="re-sheet" data-testid="date-edit-sheet"><div class="re-head"><span class="re-x" data-testid="date-edit-close">✕</span><h3>Gidiş Tarihi Seçin</h3></div>'+
      '<div class="re-body"><div class="dc-quick"><button type="button" data-q="0" data-testid="date-edit-today">Bugün</button><button type="button" data-q="1" data-testid="date-edit-tomorrow">Yarın</button></div><div id="dcCal"></div></div></div>';
    var cal=$('#dcCal');
    function draw(){cal.innerHTML=grid();}
    draw();
    requestAnimationFrame(function(){box.querySelector('.re-sheet').classList.add('open');});
    function close(){var s=box.querySelector('.re-sheet');if(s)s.classList.remove('open');setTimeout(function(){box.innerHTML='';},220);}
    function pick(v){
      close();if(v===S.date)return;
      S.date=v;q.set('date',S.date);history.replaceState(null,'','?'+q.toString());window.scrollTo(0,0);load();
    }
    box.querySelector('.re-ov').addEventListener('click',close);
    box.querySelector('.re-x').addEventListener('click',close);
    [].forEach.call(box.querySelectorAll('[data-q]'),function(b){b.addEventListener('click',function(){var d=parseISO(todayISO());d.setDate(d.getDate()+(+b.getAttribute('data-q')));pick(iso(d));});});
    cal.addEventListener('click',function(e){
      var b=e.target.closest('button');if(!b||b.disabled)return;
      if(b.id==='dcPrev'){view.setMonth(view.getMonth()-1);draw();return;}
      if(b.id==='dcNext'){view.setMonth(view.getMonth()+1);draw();return;}
      if(b.getAttribute('data-d'))pick(b.getAttribute('data-d'));
    });
  }
  $('#rbDate').addEventListener('click',openDateEdit);
  $('#nextDayBtn').addEventListener('click',function(){shiftDay(1);});
  $('#prevDayBtn').addEventListener('click',function(){if(S.date>todayISO())shiftDay(-1);});

  function load(){
    $('#prevDayBtn').disabled=S.date<=todayISO();
    S.filters={companies:{},times:{},types:{}};
    renderLoading();var t0=Date.now();
    fetch(API+'/journeys',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({originId:+S.originId,destId:+S.destId,originName:S.originName,destName:S.destName,date:S.date})})
      .then(function(r){return r.json();}).then(function(d){S.journeys=d.journeys||[];S.unavailable=d.source==='unavailable';
        setTimeout(renderList,Math.max(0,1400-(Date.now()-t0)));})
      .catch(function(){setTimeout(function(){S.journeys=[];S.unavailable=true;renderList();},1200);});
  }
  load();
  if(pastDate)toast('Geçmiş bir tarih seçilemez, bugünün seferleri gösteriliyor.');
})();
