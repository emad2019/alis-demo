/* Alis Store — لوحة إدارة المتجر (للموظفين فقط). الحماية الحقيقية على السيرفر بقواعد RLS. System by KAYAN CO. */
(function () {
  'use strict';
  var SB_URL = 'https://ayragopspprkcyiwhgbz.supabase.co', SB_KEY = 'sb_publishable_erpP3xwW9-HmlzVsTnafhg_bD_v8_q3';
  var sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'alis-admin-auth' } });
  var LOADERR = '', LASTN = -1, app = document.getElementById('app'), ME = null, TAB = 'orders', ORD = [], PRODS = [], SET = {}, chan = null, OF = 'active';
  var STS = { new: 'جديد', confirmed: 'تم التأكيد', preparing: 'جاري التجهيز', shipped: 'مع المندوب', delivered: 'تم التسليم', cancelled: 'ملغي' };
  var PAYN = { cod: 'عند الاستلام', instapay: 'إنستاباي', wallet: 'محفظة' };
  var PAYW = { cod: 'الدفع عند الاستلام (كاش للمندوب)', instapay: 'إنستاباي', wallet: 'محفظة إلكترونية' };
  /* رسالة واتساب للعميل حسب حالة الطلب */
  function waMsg(o) {
    var c = o.customer || {}, dd = Number(SET.deliveryDays) || 3, L = [];
    var head = { new: 'تم استلام طلبك من Alis Store', confirmed: 'تم تأكيد طلبك من Alis Store', preparing: 'طلبك من Alis Store جاري تجهيزه', shipped: 'طلبك من Alis Store خرج مع المندوب', delivered: 'تم تسليم طلبك من Alis Store', cancelled: 'تم إلغاء طلبك من Alis Store' }[o.status] || 'طلبك من Alis Store';
    L.push('أهلاً ' + (c.name || '') + '،', '');
    L.push(head);
    L.push('رقم الطلب: ' + o.code, '');
    (o.items || []).forEach(function (i) { L.push('• ' + i.name + (i.size ? ' — مقاس ' + i.size : '') + (i.color ? ' — ' + i.color : '') + ' × ' + i.qty); });
    if ((o.items || []).length) L.push('');
    if (o.payment === 'cod') { if (Number(o.shipping)) L.push('الشحن: ' + money(o.shipping)); L.push('إجمالي الطلب: ' + money(o.total)); }
    L.push('طريقة الدفع: ' + (PAYW[o.payment] || o.payment));
    if (o.status !== 'cancelled' && o.payment !== 'cod' && !o.proof_path) L.push('برجاء رفع صورة التحويل من صفحة «تتبّع طلبك» على الموقع لتأكيد الطلب.');
    L.push('');
    if (o.status === 'new' || o.status === 'confirmed' || o.status === 'preparing') L.push('سيتم التسليم خلال ' + (dd === 1 ? 'يوم عمل واحد' : dd === 2 ? 'يومين عمل' : dd + (dd <= 10 ? ' أيام' : ' يوم') + ' عمل') + '.');
    else if (o.status === 'shipped') L.push('المندوب هيتواصل معاك قبل الوصول.');
    if (c.city || c.address) L.push('عنوان التوصيل: ' + [c.city, c.address].filter(Boolean).join(' — '));
    L.push('', o.status === 'cancelled' ? 'لو عندك أي استفسار تواصل معانا.' : 'شكراً لتسوقكم مع Alis Store');
    return L.join('\n');
  }
  var MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  function waIcon() { var sp = document.createElement('span'); sp.setAttribute('aria-hidden', 'true'); sp.className = 'waic';
    sp.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><circle cx="12" cy="12" r="12" fill="#25D366"/><path fill="#fff" d="M17.3 14.4c-.3-.1-1.7-.8-1.9-.9-.3-.1-.5-.1-.7.1-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.4-2.2-1.4-.8-.7-1.4-1.6-1.5-1.9-.2-.3 0-.4.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.1c-.2-.5-.5-.5-.7-.5h-.6c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.6-.1 1.7-.7 1.9-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3z"/><path fill="none" stroke="#fff" stroke-width="1.3" d="M12 4.6a7.4 7.4 0 0 0-6.4 11.1L4.6 19.4l3.8-1a7.4 7.4 0 1 0 3.6-13.8z"/></svg>';
    return sp; }
  var ICPR = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/></svg>';
  /* زر طباعة بأيقونة طابعة بس */
  function prBtn(fn) { var b = h('button', { class: 'btn ghost', type: 'button', title: 'طباعة', 'aria-label': 'طباعة', on: { click: fn } }); b.innerHTML = ICPR; return b; }
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { var v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'on') for (var ev in v) e.addEventListener(ev, v[ev]); else if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v); }
    (kids || []).forEach(function (c) { if (c == null || c === false) return; e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c); });
    return e;
  }
  function money(v) { return Number(v || 0).toLocaleString('ar-EG', { maximumFractionDigits: 2 }) + ' ج.م'; }
  function dt(s) { var d = new Date(s); return d.toLocaleDateString('ar-EG') + ' ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }); }
  function img(p) { return !p ? '' : /^https?:\/\//.test(p) ? p : SB_URL + '/storage/v1/object/public/product-images/' + encodeURI(p); }
  function toast(t, bad) { var d = h('div', { class: 'toast', role: 'status', style: bad ? 'background:#8b1a1a' : '' }, [t]); document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3500); }
  function rid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function isAdmin() { return ME && ME.role === 'admin'; }

  /* ---------- الدخول ---------- */
  function loginView(msg) {
    app.textContent = '';
    var em = h('input', { class: 'in', type: 'email', id: 'em', autocomplete: 'username', required: true, dir: 'ltr' });
    var pw = h('input', { class: 'in', type: 'password', id: 'pw', autocomplete: 'current-password', required: true, dir: 'ltr' });
    var err = h('div', { class: 'err', role: 'alert' }, [msg || '']), btn = h('button', { class: 'btn navy block', type: 'submit' }, ['دخول']);
    var f = h('form', { class: 'form', style: 'max-width:420px;margin:60px auto' }, [
      h('div', { style: 'display:flex;align-items:center;gap:12px;margin-bottom:10px' }, [h('img', { src: '../assets/logo.jpg', alt: '', width: '44', height: '60', style: 'border-radius:6px' }), h('div', null, [h('h1', { style: 'margin:0;font-size:22px;color:var(--navy)' }, ['لوحة إدارة المتجر']), h('div', { class: 'note' }, ['Alis Store — للموظفين فقط'])])]),
      h('div', { class: 'fg' }, [h('label', { class: 'f full', for: 'em' }, ['الإيميل', em]), h('label', { class: 'f full', for: 'pw' }, ['كلمة المرور', pw])]), err, h('div', { style: 'margin-top:14px' }, [btn]),
      h('p', { class: 'note', style: 'text-align:center;direction:ltr;margin-top:14px' }, ['System by KAYAN CO.'])]);
    f.addEventListener('submit', function (e) { e.preventDefault(); err.textContent = ''; btn.disabled = true;
      sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value }).then(function (r) { btn.disabled = false; if (r.error) { err.textContent = 'الإيميل أو كلمة المرور غير صحيحة.'; pw.value = ''; return; } start(); }).catch(function () { btn.disabled = false; err.textContent = 'مش قادرين نوصل للسيرفر — راجع النت.'; }); });
    app.appendChild(f); setTimeout(function () { em.focus(); }, 30);
  }
  function start() {
    return sb.auth.getUser().then(function (r) {
      var u = r.data && r.data.user; if (!u) return loginView();
      return sb.from('staff').select('name,role').eq('user_id', u.id).maybeSingle().then(function (s) {
        if (s.error || !s.data) { sb.auth.signOut(); return loginView('الحساب ده مش مصرح له بالدخول على لوحة المتجر.'); }
        ME = { id: u.id, email: u.email, name: s.data.name, role: s.data.role }; shell(); loadAll(); listen(); if (!window.__poll) window.__poll = setInterval(function () { if (ME && TAB === 'orders' && !document.hidden) loadAll(); }, 30000);
      });
    });
  }

  /* ---------- الهيكل ---------- */
  function shell() {
    app.textContent = '';
    var tabs = [['orders', 'الطلبات'], ['products', 'المنتجات'], ['settings', 'الإعدادات']];
    app.appendChild(h('header', { class: 'top' }, [h('div', { class: 'wrap' }, [
      h('a', { class: 'brand', href: '../' , target: '_blank', rel: 'noopener' }, [h('img', { src: '../assets/logo.jpg', alt: '', width: '38', height: '52' }), h('b', null, ['إدارة المتجر'])]),
      h('nav', { class: 'nav', style: 'display:flex', 'aria-label': 'أقسام اللوحة' }, tabs.map(function (t) { return h('a', { href: '#' + t[0], 'aria-current': TAB === t[0] ? 'page' : null, on: { click: function (e) { e.preventDefault(); TAB = t[0]; shell(); draw(); } } }, [t[1], t[0] === 'orders' ? h('span', { id: 'newN', class: 'nb', hidden: true }) : null]); })),
      h('span', { class: 'sp' }), h('span', { class: 'note' }, [ME.name || ME.email]),
      h('button', { class: 'icbtn', type: 'button', on: { click: function () { sb.auth.signOut().then(function () { ME = null; if (chan) sb.removeChannel(chan); loginView(); }); } } }, ['خروج'])])]));
    app.appendChild(h('main', { id: 'main', class: 'wrap', style: 'padding:20px 18px 40px' }));
    app.appendChild(h('p', { class: 'note', style: 'text-align:center;direction:ltr' }, ['System by KAYAN CO.']));
  }
  function loadAll() {
    return Promise.all([sb.from('store_orders').select('*').order('created_at', { ascending: false }).limit(300), sb.from('store_products').select('*').order('sort').order('name'), sb.from('store_settings').select('data').eq('id', 1).maybeSingle()])
      .then(function (r) { if (r[0].error) throw r[0].error; var nw = (r[0].data || []).filter(function (o) { return o.status === 'new'; }).length; if (LASTN >= 0 && nw > LASTN) { toast('في طلب جديد من الموقع'); beep(); } LASTN = nw; LOADERR = ''; ORD = r[0].data || []; PRODS = r[1].data || []; SET = (r[2].data && r[2].data.data) || {}; if (!document.querySelector('.ov-on')) draw(); else badge(); })
      .catch(function (e) { LOADERR = (e && e.message) || 'مش قادرين نوصل للسيرفر'; toast('مش قادرين نحمّل البيانات — راجع النت.', true); draw(); });
  }
  function listen() {
    if (chan) sb.removeChannel(chan);
    chan = sb.channel('admin-orders').on('postgres_changes', { event: '*', schema: 'public', table: 'store_orders' }, function (p) {
      if (p.eventType === 'INSERT') { ORD.unshift(p.new); toast('طلب جديد من الموقع: ' + p.new.code); beep(); }
      else if (p.eventType === 'UPDATE') { var i = ORD.findIndex(function (o) { return o.id === p.new.id; }); if (i >= 0) ORD[i] = p.new; }
      if (TAB === 'orders' && !document.querySelector('.ov-on')) draw(); else badge();
    }).subscribe();
  }
  function beep() { try { var c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = .08; o.start(); setTimeout(function () { o.stop(); c.close(); }, 250); } catch (e) {} }
  function badge() { var n = ORD.filter(function (o) { return o.status === 'new'; }).length, b = document.getElementById('newN'); if (b) { b.textContent = n; b.hidden = !n; } }
  function draw() { badge(); var m = document.getElementById('main'); if (!m) return; m.textContent = ''; if (TAB === 'orders') ordersView(m); else if (TAB === 'products') productsView(m); else settingsView(m); }

  /* ---------- الطلبات ---------- */
  function ordersView(m) {
    var f = h('div', { class: 'chips' });
    [['active', 'المفتوحة'], ['new', 'الجديدة'], ['delivered', 'المسلّمة'], ['cancelled', 'الملغية'], ['all', 'الكل']].forEach(function (x) { f.appendChild(h('button', { class: 'chip', type: 'button', 'aria-pressed': String(OF === x[0]), on: { click: function () { OF = x[0]; draw(); } } }, [x[1]])); });
    m.appendChild(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap' }, [h('h1', { style: 'margin:0 0 10px;font-size:24px;color:var(--navy)' }, ['طلبات الموقع']), h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' }, [f, h('button', { class: 'btn ghost', type: 'button', on: { click: function () { loadAll().then(function () { toast('تم التحديث'); }); } } }, ['تحديث'])])]));
    if (LOADERR) m.appendChild(h('div', { class: 'box-note', style: 'margin-bottom:12px' }, ['مشكلة في تحميل الطلبات: ' + LOADERR]));
    var list = ORD.filter(function (o) { return OF === 'all' ? true : OF === 'active' ? ['new', 'confirmed', 'preparing', 'shipped'].indexOf(o.status) >= 0 : o.status === OF; });
    if (!list.length) { m.appendChild(h('div', { class: 'empty' }, ['مفيش طلبات هنا دلوقتي. الطلبات الجديدة بتظهر لوحدها أول ما العميل يأكدها.'])); return; }
    list.forEach(function (o) {
      var c = o.customer || {}, sel = h('select', { class: 'in', 'aria-label': 'حالة الطلب ' + o.code, style: 'min-height:42px;width:auto' }, Object.keys(STS).map(function (k) { return h('option', { value: k, selected: o.status === k ? true : null }, [STS[k]]); }));
      sel.addEventListener('change', function () { var v = sel.value; if (v === 'cancelled' && !confirm('إلغاء الطلب ' + o.code + '؟')) { sel.value = o.status; return; }
        sb.from('store_orders').update({ status: v, updated_at: new Date().toISOString() }).eq('id', o.id).then(function (r) { if (r.error) { toast('ما اتحفظتش الحالة', true); sel.value = o.status; } else { o.status = v; toast('تم تحديث الحالة: ' + STS[v]); } }); });
      var waPh = '20' + String(c.phone || '').replace(/\D/g, '').replace(/^(00)?20/, '').replace(/^0/, ''), waTx = encodeURIComponent(waMsg(o));
      /* على الكمبيوتر بنفتح واتساب ويب في تاب واحد ثابت بدل بروتوكول تطبيق الديسكتوب (كان بيقفل المتصفح) */
      var wa = MOBILE ? 'https://wa.me/' + waPh + '?text=' + waTx : 'https://web.whatsapp.com/send?phone=' + waPh + '&text=' + waTx;
      var proofBtn = o.proof_path ? h('button', { class: 'btn ghost', type: 'button', on: { click: function () { sb.storage.from('proofs').createSignedUrl(o.proof_path, 120).then(function (r) { if (r.error) return toast('مش قادرين نفتح الصورة', true); window.open(r.data.signedUrl, '_blank', 'noopener'); }); } } }, ['عرض صورة التحويل']) : (o.payment !== 'cod' ? h('span', { class: 'note' }, ['لسه ما اترفعتش صورة تحويل']) : null);
      m.appendChild(h('article', { class: 'form', style: 'margin-bottom:12px;padding:16px' }, [
        h('div', { style: 'display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center' }, [h('div', null, [h('b', { class: 'code', style: 'font-size:18px' }, [o.code]), ' ', h('span', { class: 'st st-' + o.status }, [STS[o.status]])]), h('span', { class: 'note' }, [dt(o.created_at)])]),
        h('div', { class: 'fg', style: 'margin-top:10px' }, [
          h('div', null, [h('b', null, [c.name || '']), h('div', { dir: 'ltr', style: 'text-align:right' }, [h('a', { href: 'tel:' + c.phone }, [c.phone || ''])]), h('div', null, [(c.city || '') + ' — ' + (c.address || '')]), c.loc && /^https?:\/\//.test(c.loc) ? h('a', { href: c.loc, target: '_blank', rel: 'noopener' }, ['فتح اللوكيشن']) : null, o.notes ? h('div', { class: 'note' }, ['ملاحظات: ' + o.notes]) : null]),
          h('div', null, (o.items || []).map(function (i) { return h('div', { class: 'row' }, [h('span', null, [i.name + (i.size ? ' — ' + i.size : '') + (i.color ? ' — ' + i.color : '') + ' × ' + i.qty]), h('span', null, [money(i.price * i.qty)])]); }).concat([
            h('div', { class: 'row note' }, [h('span', null, ['الشحن']), h('span', null, [money(o.shipping)])]), h('div', { class: 'row tot' }, [h('span', null, ['الإجمالي']), h('span', null, [money(o.total)])]), h('div', { class: 'note' }, ['الدفع: ' + PAYN[o.payment]])]))]),
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;align-items:center' }, [sel, h('a', { class: 'btn ghost wabtn', href: wa, target: MOBILE ? '_blank' : 'alis-wa', rel: 'noopener', title: 'رسالة واتساب للعميل', 'aria-label': 'رسالة واتساب للعميل' }, [waIcon()]), proofBtn,
          prBtn(function () { printOrder(o); })])]));
    });
  }
  function printOrder(o) {
    var c = o.customer || {}, w = window.open('', '_blank', 'width=420,height=700'); if (!w) return toast('افتح النوافذ المنبثقة للطباعة', true);
    var d = w.document; d.open(); d.write('<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' + o.code + '</title><style>body{font-family:Tahoma,Arial,sans-serif;width:72mm;margin:0 auto;font-size:13px;padding:0 8px}@media screen{html{background:#e9edf3}body{background:#fff;min-height:100vh;box-shadow:0 0 12px rgba(0,0,0,.15)}}h2{text-align:center;margin:6px 0}.pbar{position:sticky;top:0;display:flex;gap:6px;align-items:center;flex-wrap:wrap;background:#13294f;color:#fff;padding:8px;margin:0 -8px 8px;font-size:12px}.pbar span{flex:1 1 100%}.pbar button{font:inherit;font-size:14px;font-weight:700;border:1px solid #fff;border-radius:8px;padding:8px 14px;background:#fff;color:#13294f;cursor:pointer}.pbar .pp{background:#8b1a1a;color:#fff;border-color:#8b1a1a}@media print{.pbar{display:none}}.r{display:flex;justify-content:space-between;gap:6px}hr{border:0;border-top:1px dashed #000}.k{text-align:center;font-size:10px;direction:ltr;margin-top:8px}.qr{text-align:center;margin-top:6px}.qr svg{width:44mm;height:44mm}.qt{text-align:center;margin-top:6px}.qn{font-size:11px;text-align:center}</style></head><body></body></html>'); d.close();
    var b = d.body, add = function (tag, txt, cls) { var e = d.createElement(tag); if (cls) e.className = cls; e.textContent = txt; b.appendChild(e); return e; };
    add('h2', 'Alis Store'); add('div', 'طلب أونلاين: ' + o.code); add('div', 'التاريخ: ' + dt(o.created_at)); add('div', 'العميل: ' + (c.name || '')); add('div', 'رقم التواصل: ' + (c.phone || '')); add('div', 'العنوان: ' + (c.city || '') + ' — ' + (c.address || '')); b.appendChild(d.createElement('hr'));
    (o.items || []).forEach(function (i) { var r = add('div', '', 'r'); var a = d.createElement('span'); a.textContent = i.name + (i.size ? ' ' + i.size : '') + (i.color ? ' ' + i.color : '') + ' × ' + i.qty; var p = d.createElement('span'); p.textContent = money(i.price * i.qty); r.appendChild(a); r.appendChild(p); });
    b.appendChild(d.createElement('hr')); add('div', 'الشحن: ' + money(o.shipping)); add('b', 'الإجمالي: ' + money(o.total)); add('div', 'الدفع: ' + PAYN[o.payment]);
    var loc = String(c.loc || '').trim(), url = /^https?:\/\//.test(loc) ? loc : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([c.address, c.city, 'مصر'].filter(Boolean).join('، '));
    if (window.qrcode) { try { var q = qrcode(0, 'M'); q.addData(/^[\x20-\x7e]*$/.test(url) ? url : encodeURI(url)); q.make(); b.appendChild(d.createElement('hr')); add('b', 'توجيه المندوب', 'qt').style.display = 'block'; var qb = add('div', '', 'qr'); qb.innerHTML = q.createSvgTag(4, 4); qb.appendChild(add('div', 'امسح الكود لفتح ' + (/^https?:/.test(loc) ? 'لوكيشن العميل' : 'العنوان') + ' على خرائط جوجل', 'qn')); } catch (e) { console.error(e); } }
    add('div', 'System by KAYAN CO. — ' + new Date().toLocaleString('ar-EG'), 'k'); var bar = d.createElement('div'); bar.className = 'pbar';
    var pb = d.createElement('button'); pb.type = 'button'; pb.className = 'pp'; pb.title = 'طباعة'; pb.setAttribute('aria-label', 'طباعة'); pb.innerHTML = ICPR; pb.addEventListener('click', function () { w.focus(); w.print(); });
    var cb = d.createElement('button'); cb.type = 'button'; cb.textContent = 'إغلاق'; cb.addEventListener('click', function () { w.close(); });
    var nt = d.createElement('span'); nt.textContent = 'معاينة الطباعة — راجع البيانات وبعدين دوس «طباعة»'; bar.appendChild(nt); bar.appendChild(pb); bar.appendChild(cb); b.insertBefore(bar, b.firstChild); w.focus();
  }

  /* ---------- المنتجات ---------- */
  function productsView(m) {
    var q = h('input', { class: 'in', type: 'search', placeholder: 'بحث بالاسم', 'aria-label': 'بحث', style: 'max-width:320px' });
    var imp = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    imp.addEventListener('change', function () { var f = imp.files[0]; if (f) importBackup(f); imp.value = ''; });
    m.appendChild(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px' }, [h('h1', { style: 'margin:0;font-size:24px;color:var(--navy)' }, ['منتجات الموقع (' + PRODS.length + ')']),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, [q, h('button', { class: 'btn red', type: 'button', on: { click: function () { editProduct(null); } } }, ['+ منتج جديد']), h('label', { class: 'btn ghost' }, ['استيراد من نسخة السيستم', imp])])]));
    var tb = h('tbody');
    m.appendChild(h('div', { class: 'tblw' }, [h('table', { class: 'tbl' }, [h('thead', null, [h('tr', null, ['', 'المنتج', 'القسم', 'السعر', 'المخزون', 'على الموقع', ''].map(function (t) { return h('th', null, [t]); }))]), tb])]));
    function fill() { tb.textContent = ''; var t = q.value.trim();
      var L = PRODS.filter(function (p) { return !t || p.name.indexOf(t) >= 0; });
      if (!L.length) { tb.appendChild(h('tr', null, [h('td', { colspan: '7', class: 'empty' }, [PRODS.length ? 'مفيش نتائج' : 'مفيش منتجات لسه — دوس «+ منتج جديد» أو «استيراد من نسخة السيستم».'])])); return; }
      L.forEach(function (p) {
        var act = h('input', { type: 'checkbox', checked: p.active ? true : null, 'aria-label': 'عرض ' + p.name + ' على الموقع' });
        act.addEventListener('change', function () { sb.from('store_products').update({ active: act.checked, updated_at: new Date().toISOString() }).eq('id', p.id).then(function (r) { if (r.error) { toast('ما اتحفظش', true); act.checked = !act.checked; } else { p.active = act.checked; toast(act.checked ? 'المنتج ظاهر على الموقع' : 'المنتج اتخفى من الموقع'); } }); });
        tb.appendChild(h('tr', null, [h('td', null, [p.images && p.images[0] ? h('img', { src: img(p.images[0]), alt: '', class: 'thumb' }) : h('span', { class: 'thumb ph' }, [p.name.charAt(0)])]), h('td', null, [h('b', null, [p.name]), p.featured ? h('div', { class: 'note' }, ['مميز']) : null]), h('td', null, [p.category]), h('td', null, [money(p.price)]), h('td', { class: p.stock <= 0 ? 'bad' : '' }, [p.stock]), h('td', null, [act]), h('td', null, [h('button', { class: 'btn ghost', type: 'button', on: { click: function () { editProduct(p); } } }, ['تعديل'])])]));
      }); }
    q.addEventListener('input', fill); fill();
  }
  function modal(title, body, onClose) {
    var ov = h('div', { class: 'ovl ov-on', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
    var box = h('div', { class: 'mbox' }, [h('div', { style: 'display:flex;justify-content:space-between;align-items:center' }, [h('h2', { style: 'margin:0;color:var(--navy)' }, [title]), h('button', { class: 'icbtn', type: 'button', 'aria-label': 'إغلاق', on: { click: close } }, ['✕'])]), body]);
    function close() { ov.remove(); if (onClose) onClose(); }
    ov.appendChild(box); ov.addEventListener('click', function (e) { if (e.target === ov) close(); }); document.body.appendChild(ov); return close;
  }
  function editProduct(p) {
    var isNew = !p; p = p || { id: 'p' + rid(), name: '', category: '', origin: 'محلي', price: 0, old_price: null, description: '', images: [], sizes: [], colors: [], stock: 0, active: true, featured: false, sort: 0 };
    var imgs = (p.images || []).slice();
    function inp(lbl, attrs, full) { var e = h('input', Object.assign({ class: 'in' }, attrs)); return [h('label', { class: 'f' + (full ? ' full' : '') }, [lbl, e]), e]; }
    var cats = {}; PRODS.forEach(function (x) { if (x.category) cats[x.category] = 1; });
    var dl = h('datalist', { id: 'catl' }, Object.keys(cats).map(function (c) { return h('option', { value: c }); }));
    var nm = inp('اسم المنتج', { value: p.name, maxlength: 120, required: true }, true), ct = inp('القسم', { value: p.category, list: 'catl', maxlength: 40 }),
      og = h('select', { class: 'in' }, [['محلي', 'لوكال براند'], ['مستورد', 'مستورد']].map(function (o) { return h('option', { value: o[0], selected: p.origin === o[0] ? true : null }, [o[1]]); })),
      pr = inp('السعر (ج.م)', { type: 'number', min: '0', step: '0.01', value: p.price, inputmode: 'decimal' }), op = inp('السعر قبل الخصم (اختياري)', { type: 'number', min: '0', step: '0.01', value: p.old_price == null ? '' : p.old_price, inputmode: 'decimal' }),
      sk = inp('الكمية المتاحة للموقع', { type: 'number', min: '0', step: '1', value: p.stock, inputmode: 'numeric' }),
      sz = inp('المقاسات (افصل بينها بفاصلة)', { value: (p.sizes || []).join('، '), placeholder: 'S، M، L، XL' }, true), cl = inp('الألوان (افصل بينها بفاصلة)', { value: (p.colors || []).join('، '), placeholder: 'أسود، كحلي' }, true),
      ds = h('textarea', { class: 'in', maxlength: 2000 }, [p.description || '']),
      ft = h('input', { type: 'checkbox', checked: p.featured ? true : null }), ac = h('input', { type: 'checkbox', checked: p.active ? true : null });
    var gal = h('div', { class: 'gall' }), fileIn = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true, hidden: true }), upSt = h('span', { class: 'note' });
    function drawGal() { gal.textContent = ''; imgs.forEach(function (src, i) { gal.appendChild(h('div', { class: 'gi' }, [h('img', { src: img(src), alt: 'صورة ' + (i + 1) }), h('div', { class: 'gb' }, [
      i ? h('button', { type: 'button', title: 'اجعلها الأولى', on: { click: function () { imgs.unshift(imgs.splice(i, 1)[0]); drawGal(); } } }, ['الأولى']) : h('span', { class: 'note' }, ['الرئيسية']),
      h('button', { type: 'button', title: 'حذف الصورة', on: { click: function () { imgs.splice(i, 1); drawGal(); } } }, ['حذف'])])])); });
      gal.appendChild(h('label', { class: 'gi add' }, ['+ صور', fileIn])); }
    fileIn.addEventListener('change', function () { var fs = [].slice.call(fileIn.files || []).slice(0, 8); fileIn.value = ''; if (!fs.length) return; upSt.textContent = 'جاري رفع الصور…';
      fs.reduce(function (pr2, f) { return pr2.then(function () { return shrink(f, 1400).then(function (b) { var path = p.id + '/' + rid() + '.jpg'; return sb.storage.from('product-images').upload(path, b, { contentType: 'image/jpeg', upsert: false }).then(function (r) { if (r.error) throw r.error; imgs.push(path); drawGal(); }); }); }); }, Promise.resolve())
        .then(function () { upSt.textContent = 'تم رفع الصور — دوس «حفظ المنتج».'; }).catch(function () { upSt.textContent = 'صورة ما اترفعتش (JPG/PNG أقل من 3 ميجا).'; }); });
    drawGal();
    var err = h('div', { class: 'err', role: 'alert' }), save = h('button', { class: 'btn red', type: 'button' }, ['حفظ المنتج']);
    var del = isNew ? null : h('button', { class: 'btn ghost', type: 'button', style: 'color:#8b1a1a' }, ['حذف المنتج من الموقع']);
    var body = h('div', null, [dl, h('div', { class: 'fg', style: 'margin-top:12px' }, [nm[0], ct[0], h('label', { class: 'f' }, ['النوع', og]), pr[0], op[0], sk[0], sz[0], cl[0], h('label', { class: 'f full' }, ['الوصف', ds]),
      h('label', { class: 'f', style: 'flex-direction:row;align-items:center;gap:8px' }, [ac, 'ظاهر على الموقع']), h('label', { class: 'f', style: 'flex-direction:row;align-items:center;gap:8px' }, [ft, 'منتج مميز (يظهر الأول)'])]),
      h('h3', { style: 'margin:16px 0 8px;color:var(--navy)' }, ['الصور']), gal, upSt, err, h('div', { style: 'display:flex;gap:8px;justify-content:space-between;margin-top:14px;flex-wrap:wrap' }, [del, save])]);
    var close = modal(isNew ? 'منتج جديد' : 'تعديل: ' + p.name, body);
    function arr(s) { return s.split(/[,،]/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 30); }
    save.addEventListener('click', function () {
      var row = { id: p.id, name: nm[1].value.trim(), category: ct[1].value.trim(), origin: og.value, price: Number(pr[1].value), old_price: op[1].value === '' ? null : Number(op[1].value), stock: Math.max(0, parseInt(sk[1].value || '0', 10)), sizes: arr(sz[1].value), colors: arr(cl[1].value), description: ds.value.trim(), images: imgs, active: ac.checked, featured: ft.checked, updated_at: new Date().toISOString() };
      if (!row.name) { err.textContent = 'اكتب اسم المنتج'; return; } if (!(row.price >= 0)) { err.textContent = 'السعر غير صحيح'; return; }
      save.disabled = true; sb.from('store_products').upsert(row).then(function (r) { save.disabled = false; if (r.error) { err.textContent = 'ما اتحفظش — راجع البيانات وجرّب تاني.'; return; }
        var i = PRODS.findIndex(function (x) { return x.id === row.id; }); if (i >= 0) PRODS[i] = Object.assign(PRODS[i], row); else PRODS.push(row); close(); draw(); toast('تم حفظ المنتج'); }); });
    if (del) del.addEventListener('click', function () { if (!confirm('حذف «' + p.name + '» من الموقع؟ (مش هيتحذف من السيستم)')) return;
      sb.from('store_products').delete().eq('id', p.id).then(function (r) { if (r.error) return toast('ما اتحذفش', true); PRODS = PRODS.filter(function (x) { return x.id !== p.id; }); close(); draw(); toast('تم حذف المنتج من الموقع'); }); });
  }
  function shrink(file, max) {
    return new Promise(function (res, rej) { if (file.size > 20 * 1048576) return rej(new Error('big')); var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res(b) : rej(new Error('enc')); }, 'image/jpeg', 0.85); };
      im.onerror = function () { rej(new Error('img')); }; im.src = u; });
  }
  /* استيراد المنتجات من ملف «نسخة احتياطية» من سيستم Alis: بيحدّث الاسم والقسم والنوع والسعر والمقاسات والألوان والمخزون، ومش بيلمس الصور والوصف */
  function importBackup(file) {
    var rd = new FileReader();
    rd.onload = function () {
      var d; try { d = JSON.parse(rd.result); } catch (e) { return toast('الملف ده مش نسخة احتياطية من السيستم', true); }
      var ps = Array.isArray(d.products) ? d.products : []; if (!ps.length) return toast('مفيش منتجات في الملف', true);
      var uniq = function (a) { return a.filter(function (v, i) { return v && a.indexOf(v) === i; }); };
      var rows = ps.filter(function (p) { return p && p.id && p.name && p.active !== false; }).map(function (p) {
        var vars = Array.isArray(p.vars) ? p.vars : [], stock = vars.reduce(function (s, v) { return s + Object.values(v.stock || {}).reduce(function (a, n) { return a + (Number(n) || 0); }, 0); }, 0);
        var ex = PRODS.find(function (x) { return x.id === String(p.id); });
        return { id: String(p.id), name: String(p.name).slice(0, 120), category: String(p.cat || ''), origin: p.origin === 'مستورد' ? 'مستورد' : 'محلي', price: Math.max(0, Number(p.price) || 0), stock: Math.max(0, stock),
          sizes: uniq(vars.map(function (v) { return v.size; })).slice(0, 30), colors: uniq(vars.map(function (v) { return v.color; })).slice(0, 30), active: ex ? ex.active : false, updated_at: new Date().toISOString() };
      });
      if (!confirm('هيتم استيراد/تحديث ' + rows.length + ' منتج. المنتجات الجديدة هتتضاف مخفية لحد ما تضيف صورها وتعلّم «ظاهر على الموقع». نكمّل؟')) return;
      var chunks = []; for (var i = 0; i < rows.length; i += 200) chunks.push(rows.slice(i, i + 200));
      chunks.reduce(function (pr, ch) { return pr.then(function () { return sb.from('store_products').upsert(ch).then(function (r) { if (r.error) throw r.error; }); }); }, Promise.resolve())
        .then(function () { toast('تم استيراد ' + rows.length + ' منتج'); loadAll(); }).catch(function () { toast('الاستيراد ما كملش — جرّب تاني', true); });
    };
    rd.readAsText(file);
  }

  /* ---------- الإعدادات ---------- */
  function settingsView(m) {
    if (!isAdmin()) { m.appendChild(h('div', { class: 'empty' }, ['الإعدادات للمدير بس.'])); return; }
    function inp(lbl, k, attrs, help) { var e = h('input', Object.assign({ class: 'in', value: SET[k] == null ? '' : SET[k] }, attrs || {})); e.dataset.k = k; return h('label', { class: 'f' }, [lbl, null /* التوضيحات ملغية خارج نسخة Claude */, e]); }
    var open = h('input', { type: 'checkbox', checked: SET.open !== false ? true : null });
    var f = h('form', { class: 'form', style: 'max-width:760px' }, [h('h1', { style: 'margin:0 0 12px;font-size:24px;color:var(--navy)' }, ['إعدادات المتجر']),
      h('label', { class: 'f', style: 'flex-direction:row;align-items:center;gap:8px;margin-bottom:12px' }, [open, 'استقبال الطلبات شغال']),
      h('div', { class: 'fg' }, [inp('رسوم الشحن (ج.م)', 'shipping', { type: 'number', min: '0', step: '1', inputmode: 'numeric' }), inp('شحن مجاني للطلبات من (ج.م)', 'freeOver', { type: 'number', min: '0', step: '1', inputmode: 'numeric' }, 'سيبها فاضية لو مفيش شحن مجاني'),
        inp('رقم/حساب إنستاباي', 'instapay', { dir: 'ltr', maxlength: 60 }, 'لو فاضي، اختيار إنستاباي مش هيظهر للعميل'), inp('رقم المحفظة الإلكترونية', 'wallet', { dir: 'ltr', maxlength: 20 }, 'لو فاضي، اختيار المحفظة مش هيظهر'),
        inp('تليفون المحل', 'phone', { dir: 'ltr', maxlength: 20 }), inp('واتساب المحل', 'whatsapp', { dir: 'ltr', maxlength: 20 }),
        inp('مدة التسليم (أيام)', 'deliveryDays', { type: 'number', min: '1', max: '30', step: '1', inputmode: 'numeric', placeholder: '3' }, 'بتظهر في رسالة الواتساب للعميل')]),
      h('div', { style: 'margin-top:14px' }, [h('button', { class: 'btn red', type: 'submit' }, ['حفظ الإعدادات'])])]);
    f.addEventListener('submit', function (e) { e.preventDefault(); var d = Object.assign({}, SET, { open: open.checked });
      f.querySelectorAll('input[data-k]').forEach(function (i) { var k = i.dataset.k, v = i.value.trim(); d[k] = (k === 'shipping' || k === 'freeOver' || k === 'deliveryDays') ? (v === '' ? null : Number(v)) : v; });
      sb.from('store_settings').update({ data: d }).eq('id', 1).then(function (r) { if (r.error) return toast('ما اتحفظتش الإعدادات', true); SET = d; toast('تم حفظ الإعدادات'); }); });
    m.appendChild(f);
  }

  sb.auth.getSession().then(function (r) { if (r.data && r.data.session) start(); else loginView(); }).catch(function () { loginView('مش قادرين نوصل للسيرفر.'); });
})();
