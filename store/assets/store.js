/* Alis Store — المتجر الإلكتروني. كل الأسعار والإجماليات بتتحسب على السيرفر (place_order). System by KAYAN CO. */
(function () {
  'use strict';
  var SB_URL = 'https://ayragopspprkcyiwhgbz.supabase.co', SB_KEY = 'sb_publishable_erpP3xwW9-HmlzVsTnafhg_bD_v8_q3';
  var sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  var GOV = ['القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'الشرقية', 'الدقهلية', 'الغربية', 'المنوفية', 'البحيرة', 'كفر الشيخ', 'دمياط', 'بورسعيد', 'الإسماعيلية', 'السويس', 'الفيوم', 'بني سويف', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر', 'الوادي الجديد', 'مطروح', 'شمال سيناء', 'جنوب سيناء'];
  var ST = { products: [], settings: {}, loaded: false, failed: false };
  var CK = 'alis-web-cart';
  var app = document.getElementById('app');

  /* ---------- أدوات ---------- */
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'on') for (var ev in v) e.addEventListener(ev, v[ev]);
      else if (k === 'class') e.className = v;
      else if (k === 'html') e.innerHTML = v; /* للأيقونات الثابتة فقط */
      else e.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach(function (c) { if (c == null || c === false) return; e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c); });
    return e;
  }
  var IC = {
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L22 7H6"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 3h15v13H1zM16 8h4l3 3v5h-7"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3l4 4-4 4M21 7H7M7 21l-4-4 4-4M3 17h14"/></svg>',
    cash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 11.6a8.6 8.6 0 0 1-12.6 7.6L3 20.6l1.4-4.6a8.6 8.6 0 1 1 16.1-4.4z"/></svg>'
  };
  function ic(n) { return h('span', { html: IC[n], 'aria-hidden': 'true', style: 'display:inline-flex' }); }
  function money(v) { return Number(v || 0).toLocaleString('ar-EG', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' ج.م'; }
  function img(p) { if (!p) return ''; return /^https?:\/\//.test(p) ? p : SB_URL + '/storage/v1/object/public/product-images/' + encodeURI(p); }
  function toast(t) { var d = h('div', { class: 'toast', role: 'status' }, [t]); document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3200); }
  function digits(s) { return String(s || '').replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }).replace(/\D/g, ''); }
  function prod(id) { return ST.products.find(function (p) { return p.id === id; }); }
  function art(p) { var ch = (p && p.name || 'A').trim().charAt(0); return h('div', { class: 'ph-art', 'aria-hidden': 'true' }, [h('span', null, [ch])]); }
  function pimg(p, alt) { return p.images && p.images.length ? h('img', { src: img(p.images[0]), alt: alt || p.name, loading: 'lazy', decoding: 'async' }) : art(p); }

  /* ---------- اختيار اللوكيشن على الخريطة (Leaflet + OpenStreetMap، محلي بدون سكربتات خارجية) ---------- */
  var LF = null;
  function loadLeaflet() {
    if (LF) return LF;
    LF = new Promise(function (ok, no) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'assets/leaflet/leaflet.css'; document.head.appendChild(l);
      var s = document.createElement('script'); s.src = 'assets/leaflet/leaflet.js'; s.onload = function () { ok(window.L); }; s.onerror = function () { LF = null; no(new Error('leaflet')); }; document.head.appendChild(s);
    });
    return LF;
  }
  function mapPicker(cur, done) {
    var m0 = /(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/.exec(cur || ''), start = m0 ? [+m0[1], +m0[2]] : null;
    var box = h('div', { class: 'mapbox' }), info = h('p', { class: 'maphint', role: 'status' }, ['دوس على مكانك بالظبط على الخريطة، أو استخدم «موقعي الحالي».']);
    var okB = h('button', { class: 'btn red', type: 'button', disabled: true }, ['تأكيد الموقع']);
    var meB = h('button', { class: 'btn ghost', type: 'button' }, ['📍 موقعي الحالي']);
    var close = function () { ov.remove(); document.removeEventListener('keydown', esc); };
    var esc = function (e) { if (e.key === 'Escape') close(); };
    var ov = h('div', { class: 'mapov', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'mapT' }, [h('div', { class: 'mappn' }, [
      h('header', null, [h('h2', { id: 'mapT' }, ['حدد مكان التوصيل']), h('button', { class: 'icbtn', type: 'button', 'aria-label': 'إغلاق', on: { click: function () { close(); } } }, [ic('x')])]),
      box, info, h('div', { class: 'mapact' }, [meB, okB])])]);
    document.body.appendChild(ov); document.addEventListener('keydown', esc);
    loadLeaflet().then(function (L) {
      var map = L.map(box, { zoomControl: true, attributionControl: true }).setView(start || [29.9668, 30.9442], start ? 17 : 12), mk = null, pos = start;
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map);
      var icon = L.icon({ iconUrl: 'assets/leaflet/images/marker-icon.png', iconRetinaUrl: 'assets/leaflet/images/marker-icon-2x.png', shadowUrl: 'assets/leaflet/images/marker-shadow.png', iconSize: [25, 41], iconAnchor: [12, 41], shadowSize: [41, 41] });
      function put(ll, zoom) { pos = [ll.lat, ll.lng]; if (!mk) { mk = L.marker(ll, { draggable: true, icon: icon }).addTo(map); mk.on('dragend', function () { var p = mk.getLatLng(); pos = [p.lat, p.lng]; }); } else mk.setLatLng(ll); if (zoom) map.setView(ll, 17); okB.disabled = false; info.textContent = 'تقدر تسحب العلامة لو محتاج تظبط المكان، وبعدين دوس «تأكيد الموقع».'; }
      if (start) put(L.latLng(start[0], start[1]));
      map.on('click', function (e) { put(e.latlng); });
      meB.onclick = function () {
        if (!navigator.geolocation) { info.textContent = 'المتصفح ده مش بيدعم تحديد الموقع — دوس على مكانك على الخريطة.'; return; }
        info.textContent = 'جاري تحديد موقعك…'; meB.disabled = true;
        navigator.geolocation.getCurrentPosition(function (p) { meB.disabled = false; put(L.latLng(p.coords.latitude, p.coords.longitude), true); },
          function () { meB.disabled = false; info.textContent = 'مقدرناش نحدد موقعك تلقائياً (اتأكد إن الـ GPS شغال وإنك سمحت للموقع). دوس على مكانك على الخريطة.'; }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
      };
      okB.onclick = function () { if (!pos) return; done(pos[0].toFixed(6), pos[1].toFixed(6)); close(); };
      setTimeout(function () { map.invalidateSize(); }, 60);
    }).catch(function () { info.textContent = 'الخريطة مش بتحمّل دلوقتي — الصق لينك من خرائط جوجل في الخانة.'; });
  }

  /* ---------- اختيار اللوكيشن على الخريطة (Leaflet + OpenStreetMap) ---------- */
  var LF = null;
  function loadLeaflet() {
    if (LF) return LF;
    LF = new Promise(function (ok, no) {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'assets/leaflet/leaflet.css'; document.head.appendChild(l);
      var s = document.createElement('script'); s.src = 'assets/leaflet/leaflet.js'; s.onload = function () { ok(window.L); }; s.onerror = function () { LF = null; no(new Error('leaflet')); }; document.head.appendChild(s);
    });
    return LF;
  }
  function mapPicker(cur, done) {
    var m0 = String(cur || '').match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/), start = m0 ? [Number(m0[1]), Number(m0[2])] : [29.9668, 30.9276];
    var box = h('div', { class: 'mapbox', dir: 'ltr' }), st = h('p', { class: 'mapst', role: 'status' }, ['حرّك الخريطة لحد ما العلامة الحمرا تبقى على بيتك بالظبط.']);
    var gps = h('button', { class: 'btn ghost', type: 'button' }, ['موقعي الحالي']), ok = h('button', { class: 'btn red', type: 'button' }, ['تأكيد الموقع']), cancel = h('button', { class: 'btn ghost', type: 'button' }, ['إلغاء']);
    var dlg = h('div', { class: 'mapdlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'تحديد الموقع على الخريطة' }, [h('div', { class: 'mapcard' }, [h('h2', null, ['حدد موقع التوصيل']), st, h('div', { class: 'mapwrap' }, [box, h('img', { class: 'mappin', src: 'assets/leaflet/pin.png', alt: '' })]), h('div', { class: 'mapact' }, [gps, h('span', { style: 'flex:1' }), cancel, ok])])]);
    document.body.appendChild(dlg); document.body.style.overflow = 'hidden';
    function close() { dlg.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', esc); }
    function esc(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', esc); cancel.addEventListener('click', close);
    loadLeaflet().then(function (L) {
      var map = L.map(box, { zoomControl: true, attributionControl: true }).setView(start, m0 ? 17 : 12);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
      setTimeout(function () { map.invalidateSize(); }, 60);
      function locate() {
        if (!navigator.geolocation) { st.textContent = 'المتصفح مش بيدعم تحديد الموقع — حرّك الخريطة بإيدك.'; return; }
        st.textContent = 'جاري تحديد موقعك…'; gps.disabled = true;
        navigator.geolocation.getCurrentPosition(function (p) { gps.disabled = false; map.setView([p.coords.latitude, p.coords.longitude], 18); st.textContent = 'ده موقعك التقريبي — عدّل العلامة لو محتاج، وبعدين دوس «تأكيد الموقع».'; },
          function () { gps.disabled = false; st.textContent = 'مقدرناش نحدد موقعك تلقائياً — حرّك الخريطة وقرّب على بيتك بإيدك.'; }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
      }
      gps.addEventListener('click', locate); if (!m0) locate();
      ok.addEventListener('click', function () { if (map.getZoom() < 15) { st.textContent = 'قرّب على الخريطة أكتر عشان الموقع يبقى دقيق، وبعدين أكّد.'; return; } var c = map.getCenter(); done(c.lat.toFixed(6), c.lng.toFixed(6)); close(); });
    }).catch(function () { st.textContent = 'الخريطة مش راضية تفتح — اتأكد من النت وجرّب تاني، أو الصق لينك اللوكيشن بإيدك.'; });
  }

  /* ---------- السلة ---------- */
  /* السلة في الذاكرة أولاً، والتخزين المحلي نسخة احتياطية (بعض متصفحات الموبايل بتمنع التخزين أو بتمسحه) */
  var MEM = (function () { try { var c = JSON.parse(localStorage.getItem(CK) || '[]'); return Array.isArray(c) ? c : []; } catch (e) { return []; } })();
  function cart() { return MEM.map(function (i) { return Object.assign({}, i); }); }
  function saveCart(c) { MEM = (c || []).map(function (i) { return Object.assign({}, i); }); try { localStorage.setItem(CK, JSON.stringify(MEM)); } catch (e) {} updBadge(); }
  var SS = {};
  function ssGet(k) { try { var v = sessionStorage.getItem(k); if (v != null) return v; } catch (e) {} return SS[k] == null ? null : SS[k]; }
  function ssSet(k, v) { SS[k] = v; try { sessionStorage.setItem(k, v); } catch (e) {} }
  window.addEventListener('storage', function (e) { if (e.key === CK) { try { var c = JSON.parse(e.newValue || '[]'); if (Array.isArray(c)) { MEM = c; updBadge(); } } catch (x) {} } });
  function cartCount() { return cart().reduce(function (a, i) { return a + i.qty; }, 0); }
  function cartLines() { return cart().map(function (i) { return { it: i, p: prod(i.id) }; }).filter(function (x) { return x.p; }); }
  function cartSub() { return cartLines().reduce(function (a, x) { return a + x.p.price * x.it.qty; }, 0); }
  function addToCart(id, qty, size, color) {
    var c = cart(), f = c.find(function (i) { return i.id === id && (i.size || '') === (size || '') && (i.color || '') === (color || ''); });
    if (f) f.qty = Math.min(10, f.qty + qty); else c.push({ id: id, qty: qty, size: size || '', color: color || '' });
    saveCart(c); openCart();
  }
  function updBadge() { var b = document.getElementById('cartN'); if (b) { var n = cartCount(); b.textContent = n; b.hidden = !n; } }

  /* ---------- الهيكل ---------- */
  function shell() {
    document.body.insertBefore(h('header', { class: 'top' }, [h('div', { class: 'wrap' }, [
      h('a', { class: 'brand', href: '#/' }, [h('img', { src: 'assets/logo.jpg', alt: '', width: '38', height: '52' }), h('b', null, ['Alis Store'])]),
      h('nav', { class: 'nav', id: 'nav', 'aria-label': 'الأقسام' }),
      h('span', { class: 'sp' }),
      h('a', { class: 'icbtn', href: '#/track', 'aria-label': 'تتبّع طلبك' }, [ic('truck'), h('span', { class: 'lbl' }, ['تتبّع طلبك'])]),
      h('button', { class: 'icbtn cartbtn', type: 'button', id: 'cartBtn', 'aria-label': 'السلة', on: { click: openCart } }, [ic('cart'), h('span', { class: 'n', id: 'cartN', hidden: true }, ['0'])])
    ])]), app);
    document.body.appendChild(h('footer', { class: 'foot' }, [h('div', { class: 'wrap' }, [
      h('div', null, [h('b', null, ['Alis Store']), h('div', null, ['لوكال براند ومستورد — ملابس رجالي'])]),
      h('div', { id: 'footContact' }),
      h('div', null, [h('a', { href: '#/policy' }, ['سياسة الاستبدال والاسترجاع'])]),
      h('div', { class: 'kyn' }, ['System by KAYAN CO.'])
    ])]));
    document.body.appendChild(h('div', { class: 'drawer', id: 'drawer', 'aria-hidden': 'true' }, [
      h('div', { class: 'ov', on: { click: closeCart } }),
      h('aside', { class: 'pn', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'cartTitle' }, [
        h('header', null, [h('h2', { id: 'cartTitle' }, ['سلة المشتريات']), h('button', { class: 'icbtn', type: 'button', 'aria-label': 'إغلاق السلة', on: { click: closeCart } }, [ic('x')])]),
        h('div', { class: 'items', id: 'cartItems' }), h('footer', { id: 'cartFoot' })])]));
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeCart(); });
    updBadge();
  }
  function cats() { var s = {}; ST.products.forEach(function (p) { if (p.category) s[p.category] = 1; }); return Object.keys(s); }
  function navDraw(cur) {
    var n = document.getElementById('nav'); if (!n) return; n.textContent = '';
    n.appendChild(h('a', { href: '#/', 'aria-current': cur === '' ? 'page' : null }, ['الكل']));
    cats().forEach(function (c) { n.appendChild(h('a', { href: '#/c/' + encodeURIComponent(c), 'aria-current': cur === c ? 'page' : null }, [c])); });
    var fc = document.getElementById('footContact'); if (fc) { fc.textContent = ''; var s = ST.settings;
      if (s.phone) fc.appendChild(h('div', null, ['تليفون: ', h('a', { href: 'tel:' + digits(s.phone), dir: 'ltr' }, [s.phone])]));
      if (s.whatsapp) fc.appendChild(h('div', null, ['واتساب: ', h('a', { href: 'https://wa.me/2' + digits(s.whatsapp).replace(/^2/, ''), target: '_blank', rel: 'noopener', dir: 'ltr' }, [s.whatsapp])])); }
  }

  /* ---------- السلة: العرض ---------- */
  var lastFocus = null;
  function openCart() { lastFocus = document.activeElement; drawCart(); var d = document.getElementById('drawer'); d.classList.add('on'); d.setAttribute('aria-hidden', 'false'); var b = d.querySelector('header button'); if (b) b.focus(); }
  function closeCart() { var d = document.getElementById('drawer'); if (!d || !d.classList.contains('on')) return; d.classList.remove('on'); d.setAttribute('aria-hidden', 'true'); if (lastFocus) lastFocus.focus(); }
  function drawCart() {
    var box = document.getElementById('cartItems'), ft = document.getElementById('cartFoot'); box.textContent = ''; ft.textContent = '';
    var L = cartLines();
    if (!L.length) { box.appendChild(h('div', { class: 'empty', style: 'margin-top:14px' }, ['السلة فاضية — اختار منتج وضيفه للسلة.'])); return; }
    L.forEach(function (x) {
      var c = cart(), idx = c.findIndex(function (i) { return i.id === x.it.id && i.size === x.it.size && i.color === x.it.color; });
      var q = h('div', { class: 'qty' }, [
        h('button', { type: 'button', 'aria-label': 'تقليل', on: { click: function () { var c2 = cart(); if (c2[idx].qty > 1) c2[idx].qty--; saveCart(c2); drawCart(); } } }, ['−']),
        h('output', null, [x.it.qty]),
        h('button', { type: 'button', 'aria-label': 'زيادة', on: { click: function () { var c2 = cart(); if (c2[idx].qty < Math.min(10, x.p.stock)) c2[idx].qty++; else toast('ده أقصى كمية متاحة'); saveCart(c2); drawCart(); } } }, ['+'])]);
      box.appendChild(h('div', { class: 'ci' }, [h('div', { class: 'im' }, [pimg(x.p, '')]),
        h('div', null, [h('div', { class: 'nm' }, [x.p.name]), h('div', { class: 'meta' }, [[x.it.size && ('المقاس: ' + x.it.size), x.it.color && ('اللون: ' + x.it.color)].filter(Boolean).join(' — ')]), h('div', { class: 'price' }, [money(x.p.price * x.it.qty)]), q]),
        h('button', { class: 'rm', type: 'button', on: { click: function () { var c2 = cart(); c2.splice(idx, 1); saveCart(c2); drawCart(); } } }, ['حذف'])]));
    });
    var sub = cartSub(), s = ST.settings, ship = sub >= Number(s.freeOver || 1e12) ? 0 : Number(s.shipping || 0);
    ft.appendChild(h('div', { class: 'row' }, [h('span', null, ['المنتجات']), h('span', null, [money(sub)])]));
    ft.appendChild(h('div', { class: 'row' }, [h('span', null, ['الشحن']), h('span', null, [ship ? money(ship) : 'مجاني'])]));
    if (ship && s.freeOver) ft.appendChild(h('div', { class: 'note' }, ['شحن مجاني للطلبات من ' + money(s.freeOver)]));
    ft.appendChild(h('div', { class: 'row tot' }, [h('span', null, ['الإجمالي']), h('span', null, [money(sub + ship)])]));
    ft.appendChild(h('a', { class: 'btn red block', href: '#/checkout', on: { click: closeCart } }, ['إتمام الطلب']));
  }

  /* ---------- الصفحات ---------- */
  function home(cat) {
    navDraw(cat || '');
    var main = h('main', { id: 'main' });
    if (!cat) main.appendChild(h('section', { class: 'hero' }, [h('div', { class: 'wrap' }, [
      h('div', null, [h('h1', null, ['لوكال براند ومستورد، بمقاسات تلبس صح']), h('p', null, ['قمصان وتيشيرتات وبناطيل وجواكت من Alis Store. اطلب أونلاين وادفع عند الاستلام أو بإنستاباي.']),
        h('div', { class: 'btns' }, [h('a', { class: 'btn light', href: '#products' }, ['تسوّق الآن']), h('a', { class: 'btn ghost', href: '#/track', style: 'background:transparent;color:#fff;border-color:rgba(255,255,255,.5)' }, ['تتبّع طلبك'])]),
        h('div', { class: 'facts' }, [h('span', null, [ic('truck'), 'توصيل لكل المحافظات']), h('span', null, [ic('cash'), 'الدفع عند الاستلام']), h('span', null, [ic('swap'), 'استبدال خلال 14 يوم'])])]),
      h('img', { class: 'logo', src: 'assets/logo.jpg', alt: 'Alis Store' })])]));
    var sec = h('section', { class: 'sec', id: 'products' }, [h('div', { class: 'wrap' })]), w = sec.firstChild;
    w.appendChild(h('h2', null, [cat || 'كل المنتجات']));
    var q = h('input', { type: 'search', placeholder: 'دوّر باسم المنتج', 'aria-label': 'بحث' });
    var originSel = 'all';
    var chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'النوع' });
    [['all', 'الكل'], ['محلي', 'لوكال براند'], ['مستورد', 'مستورد']].forEach(function (o) {
      chips.appendChild(h('button', { class: 'chip', type: 'button', 'aria-pressed': String(o[0] === 'all'), on: { click: function (e) { originSel = o[0]; chips.querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); }); e.currentTarget.setAttribute('aria-pressed', 'true'); draw(); } } }, [o[1]]));
    });
    w.appendChild(h('div', { class: 'tools' }, [h('div', { class: 'search' }, [ic('search'), q]), chips]));
    var grid = h('div', { class: 'grid' }); w.appendChild(grid);
    function draw() {
      grid.textContent = ''; var t = q.value.trim();
      var list = ST.products.filter(function (p) { return (!cat || p.category === cat) && (originSel === 'all' || p.origin === originSel) && (!t || p.name.indexOf(t) >= 0); })
        .sort(function (a, b) { return (b.featured - a.featured) || (a.sort - b.sort) || a.name.localeCompare(b.name, 'ar'); });
      if (!ST.loaded) { grid.appendChild(h('div', { class: 'empty', style: 'grid-column:1/-1' }, [ST.failed ? 'مش قادرين نوصل للمتجر دلوقتي — جرّب تحدّث الصفحة.' : 'جاري تحميل المنتجات…'])); return; }
      if (!list.length) { grid.appendChild(h('div', { class: 'empty', style: 'grid-column:1/-1' }, [ST.products.length ? 'مفيش منتجات مطابقة — جرّب كلمة تانية.' : 'المنتجات هتنزل قريب.'])); return; }
      list.forEach(function (p) {
        var ph = h('div', { class: 'ph' }, [pimg(p), p.origin ? h('span', { class: 'tag' + (p.origin === 'مستورد' ? ' imp' : '') }, [p.origin === 'مستورد' ? 'مستورد' : 'لوكال']) : null, p.stock <= 0 ? h('span', { class: 'soldout' }, ['نفدت الكمية']) : null]);
        grid.appendChild(h('a', { class: 'pcard', href: '#/p/' + encodeURIComponent(p.id) }, [ph, h('div', { class: 'bd' }, [h('div', { class: 'nm' }, [p.name]), h('div', { class: 'price' }, [money(p.price), p.old_price > p.price ? h('s', null, [money(p.old_price)]) : null])])]));
      });
    }
    q.addEventListener('input', draw); draw();
    main.appendChild(sec); return main;
  }
  function product(id) {
    navDraw(null);
    var p = prod(id), main = h('main', { id: 'main', class: 'wrap' });
    if (!p) { main.appendChild(h('div', { class: 'empty', style: 'margin:30px 0' }, [ST.loaded ? 'المنتج ده مش متاح دلوقتي.' : 'جاري التحميل…', ' ', h('a', { href: '#/' }, ['ارجع للمنتجات'])])); return main; }
    document.title = p.name + ' — Alis Store';
    main.appendChild(h('div', { class: 'crumb' }, [h('a', { href: '#/' }, ['المنتجات']), p.category ? ' ‹ ' : '', p.category ? h('a', { href: '#/c/' + encodeURIComponent(p.category) }, [p.category]) : null, ' ‹ ', p.name]));
    var cur = 0, mainImg = h('div', { class: 'main' }, [pimg(p)]), thumbs = h('div', { class: 'thumbs' });
    (p.images || []).forEach(function (src, i) { thumbs.appendChild(h('button', { type: 'button', 'aria-label': 'صورة ' + (i + 1), 'aria-pressed': String(i === 0), on: { click: function () { cur = i; mainImg.textContent = ''; mainImg.appendChild(h('img', { src: img(src), alt: p.name })); thumbs.querySelectorAll('button').forEach(function (b, j) { b.setAttribute('aria-pressed', String(j === i)); }); } } }, [h('img', { src: img(src), alt: '' })])); });
    var grp = {}, err = h('div', { class: 'err', role: 'alert' });
    var size = p.sizes.length === 1 ? p.sizes[0] : '', color = p.colors.length === 1 ? p.colors[0] : '', qty = 1;
    function optGroup(title, arr, set) { if (!arr.length) return null; var g = h('div', { class: 'opts', role: 'group', 'aria-label': title });
      arr.forEach(function (v) { g.appendChild(h('button', { type: 'button', 'aria-pressed': String(arr.length === 1), on: { click: function (e) { set(v); g.classList.remove('need'); err.textContent = ''; g.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); e.currentTarget.setAttribute('aria-pressed', 'true'); } } }, [v])); });
      grp[title] = g; return h('div', { class: 'opt' }, [h('b', null, [title]), g]); }
    function need(t, msg) { var g = grp[t]; err.textContent = msg; toast(msg); if (g) { g.classList.add('need'); g.scrollIntoView({ block: 'center', behavior: 'smooth' }); var b = g.querySelector('button'); if (b) b.focus({ preventScroll: true }); } }
    var out = h('output', null, ['1']);
    var qtyBox = h('div', { class: 'qty' }, [h('button', { type: 'button', 'aria-label': 'تقليل', on: { click: function () { if (qty > 1) qty--; out.textContent = qty; } } }, ['−']), out, h('button', { type: 'button', 'aria-label': 'زيادة', on: { click: function () { if (qty < Math.min(10, p.stock)) qty++; out.textContent = qty; } } }, ['+'])]);
    var addBtn = h('button', { class: 'btn red', type: 'button', disabled: p.stock <= 0, on: { click: function () {
      if (p.sizes.length && !size) { need('المقاس', 'اختار المقاس الأول، وبعدين دوس «أضف للسلة»'); return; }
      if (p.colors.length && !color) { need('اللون', 'اختار اللون الأول، وبعدين دوس «أضف للسلة»'); return; }
      err.textContent = ''; addToCart(p.id, qty, size, color); } } }, [p.stock > 0 ? 'أضف للسلة' : 'نفدت الكمية']);
    main.appendChild(h('div', { class: 'pdp' }, [h('div', { class: 'gal' }, [mainImg, (p.images || []).length > 1 ? thumbs : null]),
      h('div', null, [p.origin ? h('span', { class: 'note' }, [p.origin === 'مستورد' ? 'مستورد' : 'لوكال براند']) : null, h('h1', null, [p.name]),
        h('div', { class: 'price' }, [money(p.price), p.old_price > p.price ? h('s', null, [money(p.old_price)]) : null]),
        optGroup('المقاس', p.sizes, function (v) { size = v; }), optGroup('اللون', p.colors, function (v) { color = v; }),
        h('div', { class: 'opt' }, [h('b', null, ['الكمية']), qtyBox]),
        h('div', { class: 'opt', style: 'display:flex;gap:10px;flex-wrap:wrap' }, [addBtn]), err,
        p.stock > 0 && p.stock <= 3 ? h('p', { class: 'note' }, ['فاضل ' + p.stock + ' قطع بس']) : null,
        p.description ? h('div', { class: 'desc' }, [p.description]) : null,
        h('p', { class: 'note' }, ['الدفع عند الاستلام أو إنستاباي — استبدال خلال 14 يوم.'])])]));
    return main;
  }
  function checkout() {
    navDraw(null);
    var main = h('main', { id: 'main', class: 'wrap' }), L = cartLines();
    if (!L.length) { main.appendChild(h('div', { class: 'empty', style: 'margin:30px 0' }, ['السلة فاضية. ', h('a', { href: '#/' }, ['اختار منتجات'])])); return main; }
    if (ST.settings.open === false) { main.appendChild(h('div', { class: 'empty', style: 'margin:30px 0' }, ['استقبال الطلبات متوقف مؤقتاً. جرّب تاني بعد شوية.'])); return main; }
    var s = ST.settings, saved = {}; try { saved = JSON.parse(localStorage.getItem('alis-web-cust') || '{}'); } catch (e) {}
    function inp(name, label, attrs, help) { var a = Object.assign({ class: 'in', name: name, id: 'f_' + name, value: saved[name] || '' }, attrs || {}); var el = a.tag === 'textarea' ? h('textarea', Object.assign({}, a, { tag: null, value: null }), [saved[name] || '']) : h('input', Object.assign({}, a, { tag: null })); return h('label', { class: 'f' + (attrs && attrs.full ? ' full' : ''), for: 'f_' + name }, [label, help ? h('small', null, [help]) : null, el]); }
    function locField() {
      var el = h('input', { class: 'in', name: 'loc', id: 'f_loc', value: saved.loc || '', dir: 'ltr', maxlength: 300, placeholder: 'https://maps.google.com/?q=...', inputmode: 'url' });
      var msg = h('small', { class: 'locmsg', role: 'status' }), view = h('a', { class: 'locview', target: '_blank', rel: 'noopener', hidden: true }, ['عرض موقعي على خرائط جوجل']);
      function showView() { var v = el.value.trim(); view.hidden = !/^https?:\/\//.test(v); if (!view.hidden) view.href = v; }
      el.addEventListener('input', showView); showView();
      var pick = h('button', { class: 'btn red locbtn', type: 'button', on: { click: function () { mapPicker(el.value, function (la, lo) {
        el.value = 'https://maps.google.com/?q=' + la + ',' + lo; showView(); msg.textContent = 'تم تسجيل موقعك على الخريطة ✓';
      }); } } }, ['📍 حدد موقعي على الخريطة']);
      return h('div', { class: 'f full' }, [h('label', { for: 'f_loc' }, ['لينك اللوكيشن (اختياري)']), h('small', null, ['حط العلامة على بيتك، واللينك هيتكتب لوحده ويوصل للمندوب']),
        h('div', { class: 'locrow' }, [pick]), el, msg, view]);
    }
    var gov = h('select', { class: 'in', name: 'city', id: 'f_city', required: true }, [h('option', { value: '' }, ['اختار المحافظة'])].concat(GOV.map(function (g) { return h('option', { value: g, selected: saved.city === g ? true : null }, [g]); })));
    var pays = h('div', { class: 'pays', role: 'radiogroup', 'aria-label': 'طريقة الدفع' });
    function pay(v, t, d, chk) { pays.appendChild(h('label', { class: 'pay' }, [h('input', { type: 'radio', name: 'pay', value: v, checked: chk || null }), h('span', null, [h('b', null, [t]), h('small', null, [d])])])); }
    pay('cod', 'الدفع عند الاستلام', 'تدفع كاش للمندوب لما الطلب يوصلك.', true);
    if (s.instapay) pay('instapay', 'إنستاباي', 'حوّل على ' + s.instapay + ' وارفع صورة التحويل بعد تأكيد الطلب.');
    if (s.wallet) pay('wallet', 'محفظة إلكترونية', 'حوّل على ' + s.wallet + ' وارفع صورة التحويل بعد تأكيد الطلب.');
    var err = h('div', { class: 'err', role: 'alert', id: 'coErr' });
    var btn = h('button', { class: 'btn red block', type: 'submit' }, ['تأكيد الطلب']);
    var form = h('form', { class: 'form', novalidate: true }, [h('h2', { style: 'margin:0 0 12px;color:var(--navy)' }, ['بيانات التوصيل']),
      h('div', { class: 'fg' }, [inp('name', 'الاسم بالكامل', { required: true, autocomplete: 'name', maxlength: 80 }),
        inp('phone', 'رقم الموبايل', { required: true, type: 'tel', inputmode: 'tel', autocomplete: 'tel', dir: 'ltr', maxlength: 14, placeholder: '01xxxxxxxxx' }),
        h('label', { class: 'f', for: 'f_city' }, ['المحافظة', gov]),
        inp('area', 'المنطقة / الحي', { required: true, maxlength: 60 }),
        inp('address', 'العنوان بالتفصيل', { required: true, full: true, maxlength: 240, placeholder: 'الشارع، رقم العمارة، الدور، علامة مميزة' }),
        locField(),
        inp('notes', 'ملاحظات (اختياري)', { tag: 'textarea', full: true, maxlength: 500 })]),
      h('h2', { style: 'margin:20px 0 10px;color:var(--navy)' }, ['طريقة الدفع']), pays, err, h('div', { style: 'margin-top:14px' }, [btn])]);
    var sub = cartSub(), ship = sub >= Number(s.freeOver || 1e12) ? 0 : Number(s.shipping || 0);
    var sum = h('aside', { class: 'sum' }, [h('h2', null, ['ملخص الطلب'])].concat(L.map(function (x) { return h('div', { class: 'li' }, [h('span', null, [x.p.name + (x.it.size ? ' — ' + x.it.size : '') + (x.it.color ? ' — ' + x.it.color : '') + ' × ' + x.it.qty]), h('span', null, [money(x.p.price * x.it.qty)])]); }))
      .concat([h('div', { class: 'row', style: 'margin-top:10px' }, [h('span', null, ['الشحن']), h('span', null, [ship ? money(ship) : 'مجاني'])]), h('div', { class: 'row tot' }, [h('span', null, ['الإجمالي']), h('span', null, [money(sub + ship)])]), h('p', { class: 'note' }, ['الإجمالي النهائي بيتأكد عند تسجيل الطلب.'])]));
    form.addEventListener('submit', function (e) {
      e.preventDefault(); err.textContent = '';
      var f = form.elements, v = function (n) { return (f[n] && f[n].value || '').trim(); };
      var phone = digits(v('phone')).replace(/^0020/, '0').replace(/^20(?=1)/, '0');
      var bad = !v('name') || v('name').length < 2 ? 'اكتب اسمك بالكامل' : !/^01[0125]\d{8}$/.test(phone) ? 'رقم الموبايل لازم يكون 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015' : !v('city') ? 'اختار المحافظة' : v('area').length < 2 ? 'اكتب المنطقة' : v('address').length < 5 ? 'اكتب العنوان بالتفصيل' : '';
      if (bad) { err.textContent = bad; return; }
      var payV = (form.querySelector('input[name=pay]:checked') || {}).value || 'cod';
      try { localStorage.setItem('alis-web-cust', JSON.stringify({ name: v('name'), phone: phone, city: v('city'), area: v('area'), address: v('address'), loc: v('loc') })); } catch (x) {}
      var placed = false;
      btn.disabled = true; btn.textContent = 'جاري تسجيل الطلب…';
      sb.rpc('place_order', { p_customer: { name: v('name'), phone: phone, city: v('city'), address: v('area') + ' — ' + v('address'), loc: v('loc') }, p_items: cart().map(function (i) { return { id: i.id, qty: i.qty, size: i.size, color: i.color }; }), p_payment: payV, p_notes: v('notes') })
        .then(function (r) {
          if (r.error) throw r.error;
          var d = r.data; placed = true; saveCart([]); ssSet('alis-last-order', JSON.stringify({ code: d.code, total: d.total, pay: payV, phone: phone }));
          location.hash = '#/done/' + encodeURIComponent(d.code); load(true);
        }).catch(function (e2) {
          if (placed) { console.error(e2); return; }
          var m = String(e2 && e2.message || ''); btn.disabled = false; btn.textContent = 'تأكيد الطلب';
          err.textContent = /OUT_OF_STOCK:(.+)/.test(m) ? 'الكمية المطلوبة من «' + m.split(':')[1] + '» مش متاحة — قلّل الكمية من السلة.' : /NOT_FOUND/.test(m) ? 'منتج في السلة مبقاش متاح — شيله من السلة وكمّل.' : /BAD_PHONE/.test(m) ? 'رقم الموبايل غير صحيح.' : /TOO_MANY/.test(m) ? 'اتعمل طلبات كتير من الرقم ده في آخر ساعة — كلّمنا على واتساب.' : /STORE_CLOSED/.test(m) ? 'استقبال الطلبات متوقف مؤقتاً.' : /BAD_SIZE|BAD_COLOR/.test(m) ? 'المقاس أو اللون اللي اخترته مبقاش متاح.' : /BAD_NAME/.test(m) ? 'اكتب اسمك بالكامل.' : /BAD_CITY/.test(m) ? 'اختار المحافظة.' : /BAD_ADDRESS/.test(m) ? 'اكتب العنوان بالتفصيل (من 5 لـ 300 حرف).' : /TOO_LONG/.test(m) ? 'لينك اللوكيشن أو الملاحظات طويلة — اختصرها.' : /BAD_QTY|BAD_ITEMS/.test(m) ? 'راجع الكميات في السلة (من 1 لـ 10 لكل صنف).' : /fetch|network|Load failed/i.test(m) ? 'الطلب ما اتسجلش بسبب مشكلة في الاتصال بالإنترنت — جرّب تاني.' : 'الطلب ما اتسجلش — جرّب تاني، ولو المشكلة فضلت كلّمنا على واتساب. (' + m.slice(0, 60) + ')';
        });
    });
    main.appendChild(h('div', { class: 'co' }, [form, sum])); return main;
  }
  function done(code) {
    navDraw(null);
    var o = {}; try { o = JSON.parse(ssGet('alis-last-order') || '{}'); } catch (e) {}
    var main = h('main', { id: 'main', class: 'wrap' }), box = h('div', { class: 'ok-box' });
    box.appendChild(h('h1', null, ['تم تسجيل طلبك']));
    box.appendChild(h('p', null, ['رقم الطلب:']));
    box.appendChild(h('div', { class: 'code' }, [code]));
    if (o.total != null && o.code === code) box.appendChild(h('p', null, ['الإجمالي: ', h('b', null, [money(o.total)])]));
    box.appendChild(h('p', { class: 'note' }, ['احتفظ برقم الطلب. هنتواصل معاك على موبايلك لتأكيد ميعاد التوصيل، وتقدر تتابع حالته من «تتبّع طلبك».']));
    if (o.code === code && (o.pay === 'instapay' || o.pay === 'wallet')) {
      var s = ST.settings, to = o.pay === 'instapay' ? s.instapay : s.wallet;
      var fileIn = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', class: 'in', 'aria-label': 'صورة التحويل' });
      var st = h('div', { class: 'err', role: 'status' }), up = h('button', { class: 'btn navy', type: 'button' }, ['رفع صورة التحويل']);
      up.addEventListener('click', function () {
        var f = fileIn.files[0]; if (!f) { st.textContent = 'اختار صورة التحويل الأول'; return; }
        up.disabled = true; st.textContent = 'جاري الرفع…';
        shrink(f).then(function (blob) {
          var path = code + '/' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4) + '.jpg';
          return sb.storage.from('proofs').upload(path, blob, { contentType: 'image/jpeg', upsert: false }).then(function (r) { if (r.error) throw r.error; return sb.rpc('attach_proof', { p_code: code, p_path: path }); });
        }).then(function (r) { if (r.error || !r.data) throw r.error || new Error('x'); st.style.color = 'var(--ok)'; st.textContent = 'تم رفع صورة التحويل — هنراجعها ونأكد الطلب.'; fileIn.disabled = true; })
          .catch(function () { up.disabled = false; st.textContent = 'ما اترفعتش. الصورة لازم تكون JPG أو PNG أقل من 5 ميجا، والرفع متاح لمدة ساعتين من الطلب.'; });
      });
      box.appendChild(h('div', { class: 'box-note', style: 'margin-top:14px' }, [h('b', null, ['خطوة أخيرة: ']), 'حوّل ', h('b', null, [money(o.total)]), ' على ', h('b', { dir: 'ltr' }, [to || '']), ' وارفع صورة التحويل هنا:', h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:10px' }, [fileIn, up]), st]));
    }
    box.appendChild(h('div', { style: 'display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:18px' }, [h('a', { class: 'btn navy', href: '#/track?c=' + encodeURIComponent(code) }, ['تتبّع الطلب']), h('a', { class: 'btn ghost', href: '#/' }, ['كمّل تسوّق'])]));
    main.appendChild(box); return main;
  }
  function shrink(file) {
    return new Promise(function (res, rej) {
      if (file.size > 15 * 1048576) return rej(new Error('big'));
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res(b) : rej(new Error('enc')); }, 'image/jpeg', 0.85); };
      im.onerror = function () { rej(new Error('img')); }; im.src = u;
    });
  }
  var STATUS = [['new', 'استلمنا الطلب'], ['confirmed', 'تم التأكيد'], ['preparing', 'جاري التجهيز'], ['shipped', 'مع المندوب'], ['delivered', 'تم التسليم']];
  function track(pre) {
    navDraw(null);
    var main = h('main', { id: 'main', class: 'wrap' }), o = {}; try { o = JSON.parse(ssGet('alis-last-order') || '{}'); } catch (e) {}
    var code = h('input', { class: 'in', id: 't_code', dir: 'ltr', placeholder: 'WEB-XXXXXX-XXXXX', value: pre || o.code || '', required: true, autocomplete: 'off' });
    var phone = h('input', { class: 'in', id: 't_phone', dir: 'ltr', type: 'tel', inputmode: 'tel', placeholder: '01xxxxxxxxx', value: o.phone || '', required: true });
    var out = h('div', { 'aria-live': 'polite' }), btn = h('button', { class: 'btn navy block', type: 'submit' }, ['اعرض حالة الطلب']);
    var form = h('form', { class: 'form', style: 'max-width:560px;margin:26px auto' }, [h('h1', { style: 'margin:0 0 12px;font-size:24px;color:var(--navy)' }, ['تتبّع طلبك']),
      h('div', { class: 'fg' }, [h('label', { class: 'f full', for: 't_code' }, ['رقم الطلب', code]), h('label', { class: 'f full', for: 't_phone' }, ['رقم الموبايل اللي اتسجل بيه الطلب', phone])]), h('div', { style: 'margin-top:14px' }, [btn]), out]);
    form.addEventListener('submit', function (e) {
      e.preventDefault(); out.textContent = ''; btn.disabled = true;
      sb.rpc('track_order', { p_code: code.value.trim().toUpperCase(), p_phone: digits(phone.value) }).then(function (r) {
        btn.disabled = false; if (r.error) throw r.error;
        if (!r.data) { out.appendChild(h('p', { class: 'err' }, ['مفيش طلب بالرقم ده على الموبايل ده — راجع الرقمين.'])); return; }
        var d = r.data, steps = h('div', { class: 'steps' });
        if (d.status === 'cancelled') steps.appendChild(h('span', { class: 'x' }, ['الطلب اتلغى']));
        else { var idx = STATUS.findIndex(function (s) { return s[0] === d.status; }); STATUS.forEach(function (s, i) { steps.appendChild(h('span', { class: i <= idx ? 'on' : '' }, [s[1]])); }); }
        out.appendChild(h('div', { style: 'margin-top:16px;text-align:center' }, [h('div', { class: 'code' }, [d.code]), steps, h('p', null, ['الإجمالي: ', h('b', null, [money(d.total)])]),
          (d.payment !== 'cod' && !d.proof) ? h('p', { class: 'note' }, ['لسه مستنيين صورة التحويل.']) : null]));
      }).catch(function () { btn.disabled = false; out.appendChild(h('p', { class: 'err' }, ['مش قادرين نوصل دلوقتي — جرّب تاني.'])); });
    });
    main.appendChild(form); if (pre) setTimeout(function () { if (phone.value) form.requestSubmit ? form.requestSubmit() : btn.click(); }, 50); return main;
  }
  function policy() {
    navDraw(null);
    return h('main', { id: 'main', class: 'wrap' }, [h('div', { class: 'form', style: 'max-width:760px;margin:26px auto' }, [h('h1', { style: 'margin-top:0;color:var(--navy);font-size:24px' }, ['سياسة الاستبدال والاسترجاع']),
      h('p', null, ['تقدر تستبدل أو ترجّع المنتج خلال 14 يوم من الاستلام، بشرط يكون بحالته الأصلية وبالتيكت.']),
      h('p', null, ['مصاريف الشحن في الاستبدال على العميل، إلا لو في عيب صناعة أو المنتج مختلف عن الطلب.']),
      h('p', null, ['للاستبدال كلّمنا على واتساب ومعاك رقم الطلب.'])])]);
  }

  /* ---------- التوجيه ---------- */
  function route() {
    var hs = location.hash || '#/', parts = hs.replace(/^#\/?/, '').split('?'), seg = parts[0].split('/'), qs = new URLSearchParams(parts[1] || '');
    if (hs === '#products') { var el = document.getElementById('products'); if (el) { el.scrollIntoView({ behavior: 'smooth' }); return; } }
    document.title = 'Alis Store — لوكال براند ومستورد';
    var v;
    if (seg[0] === 'p') v = product(decodeURIComponent(seg[1] || ''));
    else if (seg[0] === 'c') v = home(decodeURIComponent(seg[1] || ''));
    else if (seg[0] === 'checkout') v = checkout();
    else if (seg[0] === 'done') v = done(decodeURIComponent(seg[1] || ''));
    else if (seg[0] === 'track') v = track(qs.get('c') || '');
    else if (seg[0] === 'policy') v = policy();
    else v = home('');
    app.textContent = ''; app.appendChild(v);
    if (hs !== '#products') window.scrollTo(0, 0);
  }
  function load(quiet) {
    return Promise.all([sb.from('store_products').select('id,name,category,origin,price,old_price,description,images,sizes,colors,stock,featured,sort').order('sort'), sb.from('store_settings').select('data').eq('id', 1).maybeSingle()])
      .then(function (r) {
        if (r[0].error) throw r[0].error;
        ST.products = (r[0].data || []).map(function (p) { p.price = Number(p.price); p.old_price = p.old_price == null ? null : Number(p.old_price); p.sizes = p.sizes || []; p.colors = p.colors || []; p.images = p.images || []; return p; });
        ST.settings = (r[1].data && r[1].data.data) || {}; ST.loaded = true; ST.failed = false;
        var c = cart().filter(function (i) { return prod(i.id); }); saveCart(c);
        if (!quiet) route();
      }).catch(function (e) { console.error(e); ST.failed = true; ST.loaded = false; if (!quiet) route(); });
  }
  shell(); route(); load();
  window.addEventListener('hashchange', route);
})();
