/* المتحدة SH: العملاء، الدفع والشيكات، العربيات، الموظفين والمرتبات، التقارير، الإدارة، المطبوعات */
(function (W) {
  "use strict";
  var C = W.C, el = C.el, App = W.App, R = App.routes;

  // ======================================================================
  // العملاء
  // ======================================================================
  var CUST_F = [{ name: "name", label: "اسم العميل / الشركة", req: true, maxlength: 120 }, { name: "phone", label: "التليفون", type: "tel" },
    { name: "address", label: "العنوان", maxlength: 200 }, { name: "tax_reg_no", label: "رقم التسجيل الضريبي", pattern: /^[0-9]{9}$/, patternMsg: "9 أرقام", dir: "ltr", maxlength: 9 },
    { name: "notes", label: "ملاحظات", type: "textarea", maxlength: 1000 }];
  R.customers = function (p, q) {
    var term = (q.q || "").toLowerCase();
    var list = App.cache.customers.filter(function (c) { return !term || (c.name + " " + c.code + " " + (c.phone || "")).toLowerCase().indexOf(term) >= 0; });
    var f = el("form", { "class": "filters" }, [el("input", { type: "search", name: "q", value: q.q || "", placeholder: "بحث باسم العميل أو كوده", "class": "grow", "aria-label": "بحث" }), el("button", { type: "submit" }, ["بحث"])]);
    f.addEventListener("submit", function (e) { e.preventDefault(); App.go("customers?q=" + encodeURIComponent(f.elements.q.value)); });
    var add = App.perm("customers", "insert") ? [App.btn("إضافة عميل", function () {
      var m = C.modal("إضافة عميل", C.form(CUST_F, {}, function (d) { return App.api.insert("customers", d).then(function (c) { m.close(); C.toast("تمت إضافة " + c.name); App.loadCache().then(App.render); }); }, "حفظ")); }, "primary")] : [];
    App.page("العملاء", add, [f, App.table(["الكود", "اسم العميل", "التليفون", "العنوان"], list.map(function (c) {
      return el("tr", null, [el("td", null, [App.link("#customer/" + c.id, c.code, "code")]), el("td", null, [App.link("#customer/" + c.id, c.name)]), App.td(c.phone, "n"), App.td(c.address)]); })),
      el("p", { "class": "count" }, ["عدد العملاء: " + list.length])]);
  };
  R.customer = function (p, q) {
    var id = +p[0], c = App.cust(id), a = App.api;
    if (!c.id) throw new Error("العميل غير موجود");
    var from = q.from || C.month() + "-01", to = q.to || C.today();
    return Promise.all([a.list("orders", { eq: { customer_id: id }, order: "order_date", desc: true }), a.list("outings", {})]).then(function (r) {
      var orders = r[0].filter(function (o) { o._veh = ""; return true; });
      var om = {}; r[1].forEach(function (x) { om[x.id] = x; });
      orders.forEach(function (o) { var x = om[o.outing_id]; if (x) o._veh = App.veh(x.vehicle_id).name + " / " + App.emp(x.driver_id).name; });
      var open = orders.filter(function (o) { return o.status !== "مقفول" && o.status !== "ملغي"; });
      var actions = [App.link("#print/statement/" + id + "?from=" + from + "&to=" + to, "كشف حساب على ورق الشركة", "btn primary"),
        App.link("#print/custreport/" + id + "?from=" + from + "&to=" + to, "التقرير المفصل", "btn")];
      if (App.perm("customers", "update")) actions.push(App.btn("تعديل بيانات العميل", function () {
        var m = C.modal("تعديل " + c.name, C.form(CUST_F, c, function (d) { return a.update("customers", { id: id }, d).then(function () { m.close(); C.toast("تم الحفظ"); App.loadCache().then(App.render); }); }, "حفظ")); }));
      var per = el("form", { "class": "filters" }, [el("label", null, ["الفترة من ", el("input", { type: "date", name: "from", value: from })]),
        el("label", null, ["إلى ", el("input", { type: "date", name: "to", value: to })]), el("button", { type: "submit" }, ["تطبيق على الكشف والتقرير"])]);
      per.addEventListener("submit", function (e) { e.preventDefault(); App.go("customer/" + id + "?from=" + per.elements.from.value + "&to=" + per.elements.to.value); });
      App.page(c.name + " (" + c.code + ")", actions, [el("div", { "class": "kvs panel" }, [App.kv("التليفون", c.phone), App.kv("العنوان", c.address),
        App.kv("إجمالي الأوردرات", String(orders.length)), App.kv("أوردرات مفتوحة", String(open.length))]), per,
        App.panel("كل رحلات العميل", [App.ordersTable(orders)])]);
    });
  };

  // ======================================================================
  // الدفع والشيكات
  // ======================================================================
  R.payments = function (p, q) {
    var a = App.api;
    return a.list("payments", { order: "id", desc: true, limit: 500 }).then(function (pays) {
      var rows = pays.map(function (x) { return el("tr", null, [App.td(x.code, "code"), App.td(x.pay_date, "n"), App.td(App.cust(x.customer_id).name), App.td(App.PAY[x.method]),
        App.td(C.money(x.amount), "n"), el("td", null, [x.method === "cheque" ? App.badge(x.cheque_status, "— " + x.cheque_due) : "—"]), App.td(x.ref || x.cheque_no || x.payer)]); });
      App.page("المدفوعات", App.perm("payments", "insert") ? [App.link("#new-payment", "تسجيل دفعة", "btn primary")] : [],
        [App.table(["الدفعة", "التاريخ", "العميل", "الطريقة", "المبلغ", "الشيك", "مرجع"], rows)]);
    });
  };
  R["new-payment"] = function (p, q) {
    if (!App.perm("payments", "insert")) throw new Error("ليس لديك صلاحية تسجيل الدفع");
    var a = App.api, cid = +(q.customer || 0);
    var pick = el("form", { "class": "filters" }, [el("label", null, ["العميل ", el("select", { name: "c" }, [el("option", { value: "" }, ["— اختر —"])].concat(App.cache.customers.map(function (c) {
      var o = el("option", { value: c.id }, [c.name + " (" + c.code + ")"]); if (c.id === cid) o.selected = true; return o; })))]), el("button", { type: "submit" }, ["عرض الأوردرات المفتوحة"])]);
    pick.addEventListener("submit", function (e) { e.preventDefault(); App.go("new-payment?customer=" + pick.elements.c.value); });
    if (!cid) return App.page("تسجيل دفعة", [App.link("#payments", "رجوع", "btn")], [pick]);
    return a.list("orders", { eq: { customer_id: cid }, order: "order_date" }).then(function (orders) {
      orders = orders.filter(function (o) { return o.status !== "مقفول" && o.status !== "ملغي"; });
      var ids = orders.map(function (o) { return o.id; });
      return (ids.length ? a.list("payment_allocations", { in: { order_id: ids } }) : Promise.resolve([])).then(function (allocs) {
        var pids = allocs.map(function (x) { return x.payment_id; });
        return (pids.length ? a.list("payments", { in: { id: pids } }) : Promise.resolve([])).then(function (pays) {
          var remain = {};
          orders.forEach(function (o) { var t = App.due(o);
            allocs.filter(function (x) { return x.order_id === o.id; }).forEach(function (x) { var pp = pays.find(function (y) { return y.id === x.payment_id; });
              if (pp && pp.cheque_status !== "مرتد") t -= +x.amount; });
            remain[o.id] = Math.max(0, Math.round(t * 100) / 100); });
          var fields = [{ name: "method", label: "طريقة الدفع", type: "select", req: true, opts: [["cash", "كاش"], ["instapay", "إنستاباي"], ["wallet", "محفظة إلكترونية"], ["cheque", "شيك"], ["bank", "تحويل بنكي"]] },
            { name: "amount", label: "المبلغ (جنيه)", type: "number", req: true, min: 0.01, max: 100000000 }, { name: "pay_date", label: "تاريخ الدفع", type: "date", req: true, value: C.today() },
            { name: "cheque_no", label: "رقم الشيك", maxlength: 30, dir: "ltr" }, { name: "cheque_bank", label: "البنك المسحوب عليه", maxlength: 80 },
            { name: "cheque_due", label: "تاريخ تحصيل الشيك", type: "date" },
            { name: "payer", label: "اسم المحوّل / صاحب المحفظة", maxlength: 120 }, { name: "wallet_type", label: "نوع المحفظة", type: "select", opts: [["فودافون كاش", "فودافون كاش"], ["اتصالات كاش", "اتصالات كاش"], ["أورنج كاش", "أورنج كاش"], ["وي باي", "وي باي"], ["أخرى", "أخرى"]] },
            { name: "ref", label: "الرقم المرجعي للعملية", maxlength: 60, dir: "ltr" }, { name: "notes", label: "ملاحظات", type: "textarea", maxlength: 500 }];
          var allocBox = el("div", { "class": "panel" }, [el("h3", null, ["توزيع الدفعة على الأوردرات (الشيك الواحد ممكن يغطي كذا أوردر)"])]);
          var inputs = {};
          allocBox.appendChild(App.table(["الأوردر", "التاريخ", "من ← إلى", "المتبقي", "المبلغ من الدفعة دي"], orders.map(function (o) {
            var i = el("input", { type: "number", min: 0, step: "0.01", max: remain[o.id], dir: "ltr", "class": "alloc", "aria-label": "مبلغ " + o.order_no });
            if (+q.order === o.id) i.value = remain[o.id];
            inputs[o.id] = i;
            return el("tr", null, [App.td(o.order_no, "code"), App.td(o.order_date, "n"), App.td(o.pickup_place + " ← " + o.delivery_place), App.td(C.money(remain[o.id]), "n"), el("td", null, [i])]);
          })));
          var photo = el("input", { type: "file", accept: "image/*,application/pdf" });
          allocBox.appendChild(el("div", { "class": "field" }, [el("label", null, ["صورة الدفع (الشيك أو إشعار التحويل)"]), photo, el("small", { "class": "help" }, ["الصورة بتتحفظ مع كل الأوردرات اللي الدفعة دي بتغطيها."])]));
          var f = C.form(fields, { method: (orders.find(function (o) { return o.id === +q.order; }) || {}).pay_method }, function (d) {
            var allocs2 = []; var sum = 0;
            orders.forEach(function (o) { var v = +inputs[o.id].value || 0; if (v > 0) { if (v > remain[o.id] + 0.009) throw new Error("مبلغ الأوردر " + o.order_no + " أكبر من المتبقي"); allocs2.push({ order_id: o.id, amount: v }); sum += v; } });
            if (sum > d.amount + 0.009) throw new Error("مجموع التوزيع أكبر من مبلغ الدفعة");
            if (d.method === "cheque" && (!d.cheque_no || !d.cheque_due)) throw new Error("اكتب رقم الشيك وتاريخ تحصيله");
            var row = { customer_id: cid, method: d.method, amount: d.amount, pay_date: d.pay_date, ref: d.ref, payer: d.payer, notes: d.notes,
              wallet_type: d.method === "wallet" ? d.wallet_type : null };
            if (d.method === "cheque") { row.cheque_no = d.cheque_no; row.cheque_bank = d.cheque_bank; row.cheque_due = d.cheque_due; row.cheque_status = "تحت التحصيل"; }
            var up = photo.files[0] ? C.compressImage(photo.files[0]).then(function (r2) { var path = "payments/" + C.randHex() + "." + r2.ext; return a.upload(path, r2.blob, r2.type).then(function () { return path; }); }) : Promise.resolve(null);
            return up.then(function (path) {
              if (path) row.photo_path = path;
              return a.insert("payments", row).then(function (pay) {
                return allocs2.reduce(function (pr, x) { return pr.then(function () { return a.insert("payment_allocations", { payment_id: pay.id, order_id: x.order_id, amount: x.amount }); }); }, Promise.resolve())
                  .then(function () { return path ? allocs2.reduce(function (pr, x) { return pr.then(function () { return a.insert("order_photos", { order_id: x.order_id, kind: "payment", path: path }); }); }, Promise.resolve()) : null; })
                  .then(function () { App.dirty = false; C.toast("تم تسجيل الدفعة " + pay.code); App.go(q.order ? "order/" + q.order : "payments"); });
              });
            });
          }, "حفظ الدفعة", allocBox);
          var toggle = function () { var m = f.elements.method.value;
            ["cheque_no", "cheque_bank", "cheque_due"].forEach(function (n) { f.elements[n].closest(".field").classList.toggle("hidden", m !== "cheque"); });
            f.elements.wallet_type.closest(".field").classList.toggle("hidden", m !== "wallet");
            ["payer", "ref"].forEach(function (n) { f.elements[n].closest(".field").classList.toggle("hidden", m === "cash" || m === "cheque" || !m); }); };
          f.elements.method.addEventListener("change", toggle); toggle();
          App.page("تسجيل دفعة — " + App.cust(cid).name, [App.link("#payments", "رجوع", "btn")], [pick, orders.length ? f : el("p", { "class": "empty" }, ["مفيش أوردرات مفتوحة للعميل ده."])]);
        });
      });
    });
  };
  R.cheques = function () {
    var a = App.api, t = C.today();
    return a.list("payments", { eq: { method: "cheque" }, order: "cheque_due" }).then(function (list) {
      var pending = list.filter(function (x) { return x.cheque_status === "تحت التحصيل"; });
      var set = function (x, st) { if (!C.confirm("تسجيل الشيك " + x.cheque_no + " كـ «" + st + "»؟")) return;
        a.update("payments", { id: x.id }, { cheque_status: st }).then(function () { C.toast("تم"); App.render(); }).catch(function (e) { C.toast(C.errMsg(e), "err"); }); };
      var rows = pending.map(function (x) { var d = C.daysBetween(t, x.cheque_due);
        return el("tr", { "class": d <= 3 ? "warnrow" : null }, [App.td(x.code, "code"), App.td(App.cust(x.customer_id).name), App.td(x.cheque_no, "n"), App.td(x.cheque_bank),
          App.td(C.money(x.amount), "n"), App.td(x.cheque_due, "n"), App.td(d < 0 ? "فات من " + (-d) + " يوم" : d === 0 ? "النهارده" : d === 1 ? "بكرة" : "بعد " + d + " يوم"),
          el("td", null, App.perm("payments", "update") ? [App.btn("اتحصل", function () { set(x, "اتحصل"); }, "small primary"), " ", App.btn("مرتد", function () { set(x, "مرتد"); }, "small dangerbtn")] : [])]); });
      var total = pending.reduce(function (s, x) { return s + +x.amount; }, 0);
      App.page("الشيكات اللي لسه ما اتحصلتش", [App.link("#print/cheques", "طباعة القايمة", "btn")], [
        App.hint(["الأوردر المدفوع بشيك يفضل مفتوح لحد ما الشيك يتحصل. التنبيه بيظهر للمدير والمحاسب قبل الميعاد بـ " + (App.cache.settings.cheque_alert_days || 3) + " أيام."]),
        App.table(["الدفعة", "العميل", "رقم الشيك", "البنك", "المبلغ", "تاريخ التحصيل", "الباقي", ""], rows,
          el("tr", null, [el("td", { colspan: 4 }, ["الإجمالي (" + pending.length + " شيك)"]), App.td(C.money(total), "n"), el("td", { colspan: 3 })])),
        App.panel("آخر الشيكات المحصلة أو المرتدة", [App.table(["الدفعة", "العميل", "رقم الشيك", "المبلغ", "الحالة"], list.filter(function (x) { return x.cheque_status !== "تحت التحصيل"; }).slice(-20).reverse().map(function (x) {
          return el("tr", null, [App.td(x.code, "code"), App.td(App.cust(x.customer_id).name), App.td(x.cheque_no, "n"), App.td(C.money(x.amount), "n"), el("td", null, [App.badge(x.cheque_status)])]); }))])]);
    });
  };

  // ======================================================================
  // العربيات والصيانة
  // ======================================================================
  var VEH_F = [{ name: "name", label: "اسم العربية", req: true, maxlength: 60, help: "زي: جامبو حمرا 2003" }, { name: "code", label: "الكود", req: true, maxlength: 12, dir: "ltr", pattern: /^[0-9A-Za-z\-]{1,12}$/, patternMsg: "أرقام وحروف إنجليزي" },
    { name: "kind", label: "النوع", type: "select", req: true, opts: [["جامبو", "جامبو"], ["دبابة", "دبابة"], ["نقل", "نقل"], ["أخرى", "أخرى"]] },
    { name: "license_expiry", label: "انتهاء الترخيص", type: "date" }, { name: "has_crane", label: "العربية عليها جمالون", type: "check" },
    { name: "status", label: "الحالة", type: "select", req: true, opts: [["متاحة", "متاحة"], ["في مشوار", "في مشوار"], ["في الصيانة", "في الصيانة"], ["متوقفة", "متوقفة"]] },
    { name: "var_cost_km", label: "تكلفة كاوتش وصيانة تقديرية (جنيه/كم)", type: "number", min: 0, max: 1000 },
    { name: "fixed_monthly", label: "التكاليف الثابتة الشهرية (ترخيص، تأمين، إهلاك...)", type: "number", min: 0, max: 10000000 },
    { name: "notes", label: "ملاحظات", type: "textarea", maxlength: 1000 }];
  R.vehicles = function () {
    var t = C.today();
    var rows = App.cache.vehicles.map(function (v) { var d = v.license_expiry ? C.daysBetween(t, v.license_expiry) : null;
      return el("tr", { "class": d !== null && d <= 20 ? "warnrow" : null }, [el("td", null, [App.link("#vehicle/" + v.id, v.name)]), App.td(v.code, "code"), App.td(v.kind),
        App.td(v.license_expiry ? v.license_expiry + " (" + (d < 0 ? "منتهي" : d + " يوم") + ")" : "—", "n"), App.td(v.has_crane ? "نعم" : "لا"), el("td", null, [App.badge(v.status)])]); });
    var add = App.perm("vehicles", "insert") ? [App.btn("إضافة عربية", function () {
      var m = C.modal("إضافة عربية", C.form(VEH_F, { kind: "جامبو", status: "متاحة", var_cost_km: 0, fixed_monthly: 0 }, function (d) {
        return App.api.insert("vehicles", d).then(function () { m.close(); C.toast("تمت إضافة العربية"); App.loadCache().then(App.render); }); }, "حفظ")); }, "primary")] : [];
    App.page("العربيات والصيانة", add, [App.table(["العربية", "الكود", "النوع", "انتهاء الترخيص", "جمالون", "الحالة"], rows),
      App.hint(["تنبيه انتهاء الترخيص بيظهر للمدير ومدير الصيانة قبلها بـ " + (App.cache.settings.license_alert_days || 20) + " يوم."])]);
  };
  App.vehicleMonth = function (v, month, events, outings, orders) {
    var ev = events.filter(function (e) { return e.ev_date.slice(0, 7) === month; });
    var sum = function (k, f) { return ev.filter(function (e) { return e.kind === k; }).reduce(function (s, e) { return s + (+e[f || "amount"] || 0); }, 0); };
    var odos = ev.filter(function (e) { return e.odometer; }).map(function (e) { return +e.odometer; });
    var outs = outings.filter(function (x) { return x.vehicle_id === v.id && x.out_date.slice(0, 7) === month; });
    outs.forEach(function (x) { if (x.odo_start) odos.push(+x.odo_start); if (x.odo_end) odos.push(+x.odo_end); });
    var km = odos.length > 1 ? Math.max.apply(null, odos) - Math.min.apply(null, odos) : 0;
    var oids = outs.map(function (x) { return x.id; });
    var os = orders.filter(function (o) { return oids.indexOf(o.outing_id) >= 0 && o.status !== "ملغي"; });
    // الكارتة والمخالفات «على العميل» بتدخل في الإيراد، و«علينا» بتدخل في التكلفة
    var rev = os.reduce(function (s, o) { return s + App.due(o); }, 0),
      toll = os.reduce(function (s, o) { return s + (o.toll_on_customer ? 0 : +o.toll_amount); }, 0),
      fines = os.reduce(function (s, o) { return s + (o.fines_on_customer ? 0 : +o.fines_amount); }, 0);
    // تكلفة التشغيل المحسوبة: الكيلومترات ÷ استهلاك العربية × سعر السولار × المعامل
    var opCost = outs.reduce(function (s, x) { return s + App.outingCost(x).cost; }, 0);
    var fuel = sum("fuel"), oil = sum("oil"), maint = sum("maintenance"), fixed = +v.fixed_monthly || 0;
    var cost = fuel + oil + maint + toll + fines + fixed;
    return { km: km, liters: sum("fuel", "liters"), fuel: fuel, oil: oil, maint: maint, toll: toll, fines: fines, fixed: fixed, trips: outs.length, orders: os.length,
      rev: rev, cost: cost, profit: rev - cost, opCost: opCost, cpk: km ? cost / km : 0, oilDates: ev.filter(function (e) { return e.kind === "oil"; }).map(function (e) { return e.ev_date; }) };
  };
  R.vehicle = function (p, q) {
    var a = App.api, id = +p[0], v = App.veh(id), month = q.month || C.month();
    if (!v.id) throw new Error("العربية غير موجودة");
    return Promise.all([a.list("vehicle_events", { eq: { vehicle_id: id }, order: "ev_date", desc: true }), a.list("outings", { eq: { vehicle_id: id } }),
      a.list("orders", { gte: { order_date: C.addDays(month + "-01", -5) } })]).then(function (r) {
      var events = r[0], s = App.vehicleMonth(v, month, events, r[1], r[2]);
      var KIND = { fuel: "سولار", oil: "تغيير زيت", odometer: "قراءة عداد", maintenance: "صيانة / قطعة غيار" };
      var canLog = App.perm("vehicle_events", "insert");
      var addEv = function (kind) {
        var fl = [{ name: "ev_date", label: "التاريخ", type: "date", req: true, value: C.today() }];
        if (kind === "fuel") fl.push({ name: "liters", label: "عدد اللترات", type: "number", min: 0, max: 5000 }, { name: "amount", label: "المبلغ (جنيه)", type: "number", req: true, min: 0, max: 1000000 });
        if (kind === "oil") fl.push({ name: "amount", label: "التكلفة (جنيه)", type: "number", req: true, min: 0, max: 1000000 });
        if (kind === "maintenance") fl.push({ name: "part", label: "اسم القطعة اللي اتغيرت / الشغل", req: true, maxlength: 120 }, { name: "amount", label: "التكلفة (جنيه)", type: "number", req: true, min: 0, max: 10000000 });
        fl.push({ name: "odometer", label: "قراءة العداد (كم)", type: "number", min: 0, max: 9999999, step: 1, req: kind === "odometer" }, { name: "notes", label: "ملاحظات", type: "textarea", maxlength: 500 });
        var m = C.modal(KIND[kind] + " — " + v.name, C.form(fl, {}, function (d) { d.vehicle_id = id; d.kind = kind; if (d.amount === null || d.amount === undefined) d.amount = 0;
          return a.insert("vehicle_events", d).then(function () { m.close(); C.toast("تم التسجيل"); App.render(); }); }, "حفظ"));
      };
      var actions = canLog ? [App.btn("سولار", function () { addEv("fuel"); }, "primary"), App.btn("تغيير زيت", function () { addEv("oil"); }), App.btn("قراءة عداد", function () { addEv("odometer"); }),
        App.btn("صيانة / قطعة غيار", function () { addEv("maintenance"); })] : [];
      if (App.perm("vehicles", "update")) actions.push(App.btn("تعديل بيانات العربية", function () {
        var fields = App.perm("vehicles", "insert") ? VEH_F : VEH_F.filter(function (f) { return ["license_expiry", "has_crane", "status", "notes"].indexOf(f.name) >= 0; });
        var m = C.modal("تعديل " + v.name, C.form(fields, v, function (d) { return a.update("vehicles", { id: id }, d).then(function () { m.close(); C.toast("تم الحفظ"); App.loadCache().then(App.render); }); }, "حفظ")); }));
      if (App.perm("vehicles", "delete")) actions.push(App.btn("حذف العربية", function () {
        if (!C.confirm("حذف العربية " + v.name + " نهائيًا؟ (مش هينفع لو ليها أوامر تشغيل أو سجلات)")) return;
        a.remove("vehicles", { id: id }).then(function () { C.toast("تم الحذف"); App.loadCache().then(function () { App.go("vehicles"); }); }).catch(function () { C.toast("مش هينفع تتحذف لأن ليها أوامر تشغيل أو سجلات. غيّر حالتها لـ «متوقفة».", "err"); }); }, "dangerbtn"));
      var mf = el("form", { "class": "filters" }, [el("label", null, ["الشهر ", el("input", { type: "month", name: "m", value: month })]), el("button", { type: "submit" }, ["عرض"])]);
      mf.addEventListener("submit", function (e) { e.preventDefault(); App.go("vehicle/" + id + "?month=" + mf.elements.m.value); });
      var fin = App.perm("payments", "select") && App.perm("vehicle_events", "insert");
      App.page(v.name + " (" + v.code + ")", actions, [el("div", { "class": "kvs panel" }, [App.kv("النوع", v.kind), App.kv("انتهاء الترخيص", v.license_expiry), App.kv("جمالون", v.has_crane ? "نعم" : "لا"), App.kv("الحالة", App.badge(v.status))]),
        mf, App.panel("حساب العربية لشهر " + month, [el("div", { "class": "kvs" }, [App.kv("الكيلومترات (من العداد)", C.int(s.km) + " كم"), App.kv("عدد أوامر التشغيل / الأوردرات", s.trips + " / " + s.orders),
          App.kv("السولار", C.money(s.fuel) + " ج — " + C.int(s.liters) + " لتر"), App.kv("الزيت", C.money(s.oil) + (s.oilDates.length ? " (" + s.oilDates.join("، ") + ")" : "")),
          App.kv("الصيانة وقطع الغيار", C.money(s.maint)), App.kv("الكارتة / المخالفات", C.money(s.toll) + " / " + C.money(s.fines)),
          fin ? App.kv("الإيراد", C.money(s.rev)) : null, fin ? App.kv("التكلفة (شاملة الثابتة " + C.money(s.fixed) + ")", C.money(s.cost)) : null,
          fin ? App.kv("الربح", el("span", { "class": s.profit < 0 ? "neg" : "pos" }, [C.money(s.profit)])) : null, fin ? App.kv("تكلفة الكيلو", C.money(s.cpk)) : null])]),
        App.panel("سجل العربية", [App.table(["التاريخ", "النوع", "القطعة / البيان", "اللترات", "العداد", "المبلغ"], events.map(function (e) {
          return el("tr", null, [App.td(e.ev_date, "n"), App.td(KIND[e.kind]), App.td(e.part || e.notes), App.td(e.liters ? C.int(e.liters) : "—", "n"), App.td(e.odometer ? C.int(e.odometer) : "—", "n"), App.td(C.money(e.amount), "n")]); }))])]);
    });
  };

  // ======================================================================
  // الموظفين
  // ======================================================================
  var EMP_F = [{ name: "name", label: "الاسم", req: true, maxlength: 80 }, { name: "job", label: "الوظيفة", type: "select", req: true, opts: [["سواق", "سواق"], ["مدير صيانة", "مدير صيانة"], ["محاسب", "محاسب"], ["خدمة عملاء", "خدمة عملاء"], ["مدير", "مدير"], ["أخرى", "أخرى"]] },
    { name: "phone", label: "الموبايل (للواتساب)", type: "tel" }, { name: "hire_date", label: "تاريخ التعيين", type: "date" }, { name: "active", label: "على رأس العمل", type: "check" }];
  R.employees = function () {
    var MA = App.perm("employee_moves", "select");
    return (MA ? App.api.list("employee_salaries", {}) : Promise.resolve([])).then(function (sal) {
      var rows = App.cache.employees.map(function (e) { var s = sal.find(function (x) { return x.employee_id === e.id; });
        return el("tr", null, [el("td", null, [App.link("#employee/" + e.id, e.code, "code")]), el("td", null, [App.link("#employee/" + e.id, e.name)]), App.td(e.job), App.td(e.phone, "n"),
          MA ? App.td(s ? C.money(s.base_salary) : "—", "n") : null, App.td(e.active ? "نعم" : "لا")]); });
      var add = MA ? [App.btn("إضافة موظف", function () {
        var m = C.modal("إضافة موظف", C.form(EMP_F, { active: true, job: "سواق" }, function (d) { return App.api.insert("employees", d).then(function (e) {
          return App.api.upsert("employee_salaries", { employee_id: e.id, base_salary: 0 }).then(function () { m.close(); C.toast("تمت الإضافة"); App.loadCache().then(App.render); }); }); }, "حفظ")); }, "primary")] : [];
      App.page("الموظفين", add, [App.table(["الكود", "الاسم", "الوظيفة", "الموبايل", MA ? "المرتب الشهري" : null, "على رأس العمل"].filter(Boolean), rows)]);
    });
  };
  App.MOVE = { deduction: "خصم", incentive: "حافز", custody_out: "عهدة (صرف)", custody_settle: "تسوية / رد عهدة" };
  R.employee = function (p, q) {
    var a = App.api, id = +p[0], e = App.emp(id), MA = App.perm("employee_moves", "select");
    if (!e.id) throw new Error("الموظف غير موجود");
    return Promise.all([null, MA ? a.list("employee_moves", { eq: { employee_id: id }, order: "mv_date", desc: true }) : [],
      e.job === "سواق" ? a.list("outings", { eq: { driver_id: id }, order: "out_date", desc: true, limit: 200 }) : []]).then(function (r) {
      return (MA ? a.list("employee_salaries", { eq: { employee_id: id } }) : Promise.resolve([])).then(function (sl) {
        var sal = sl[0], moves = r[1], outs = r[2];
        var custody = moves.reduce(function (s, m) { return s + (m.kind === "custody_out" ? +m.amount : m.kind === "custody_settle" ? -m.amount : 0); }, 0);
        var actions = [];
        if (MA) {
          actions.push(App.btn("خصم / حافز / عهدة", function () {
            var m = C.modal("حركة للموظف " + e.name, C.form([{ name: "kind", label: "النوع", type: "select", req: true, opts: Object.keys(App.MOVE).map(function (k) { return [k, App.MOVE[k]]; }) },
              { name: "amount", label: "المبلغ", type: "number", req: true, min: 0.01, max: 10000000 }, { name: "reason", label: "السبب", req: true, maxlength: 300 },
              { name: "month", label: "شهر المرتب", type: "month", req: true, value: C.month() }, { name: "mv_date", label: "التاريخ", type: "date", req: true, value: C.today() }], {}, function (d) {
              d.employee_id = id; return a.insert("employee_moves", d).then(function () { m.close(); C.toast("تم التسجيل"); App.render(); }); }, "حفظ")); }, "primary"));
          actions.push(App.btn("المرتب الأساسي", function () {
            var m = C.modal("المرتب الشهري — " + e.name, C.form([{ name: "base_salary", label: "المرتب الشهري (جنيه)", type: "number", req: true, min: 0, max: 10000000 }], sal || {}, function (d) {
              return a.upsert("employee_salaries", { employee_id: id, base_salary: d.base_salary }).then(function () { m.close(); C.toast("تم الحفظ"); App.render(); }); }, "حفظ")); }));
          actions.push(App.btn("تعديل البيانات", function () {
            var m = C.modal("تعديل " + e.name, C.form(EMP_F, e, function (d) { return a.update("employees", { id: id }, d).then(function () { m.close(); C.toast("تم الحفظ"); App.loadCache().then(App.render); }); }, "حفظ")); }));
          actions.push(App.link("#print/employee/" + id, "كشف حساب الموظف", "btn"));
        }
        App.page(e.name + " — " + e.job, actions, [el("div", { "class": "kvs panel" }, [App.kv("الكود", e.code), App.kv("الموبايل", e.phone), App.kv("تاريخ التعيين", e.hire_date),
          MA ? App.kv("المرتب الشهري", C.money(sal ? sal.base_salary : 0)) : null, MA ? App.kv("رصيد العهدة", C.money(custody)) : null, e.job === "سواق" ? App.kv("عدد أوامر التشغيل", String(outs.length)) : null]),
          MA ? App.panel("الخصومات والحوافز والعهد", [App.table(["التاريخ", "الشهر", "النوع", "المبلغ", "السبب"], moves.map(function (m) {
            return el("tr", null, [App.td(m.mv_date, "n"), App.td(m.month, "n"), App.td(App.MOVE[m.kind]), App.td(C.money(m.amount), "n"), App.td(m.reason)]); }))]) : null,
          e.job === "سواق" ? App.panel("أوامر التشغيل اللي طلعها", [App.table(["أمر التشغيل", "التاريخ", "العربية"], outs.map(function (x) {
            return el("tr", null, [el("td", null, [App.link("#outing/" + x.id, x.code, "code")]), App.td(x.out_date, "n"), App.td(App.veh(x.vehicle_id).name)]); }))]) : null]);
      });
    });
  };

  // ======================================================================
  // المرتبات
  // ======================================================================
  R.payroll = function (p, q) {
    if (!App.perm("payroll_periods", "select")) throw new Error("ليس لديك صلاحية المرتبات");
    var a = App.api, month = q.month || C.month();
    return a.list("payroll_periods", { eq: { month: month } }).then(function (per) {
      per = per[0];
      var mf = el("form", { "class": "filters" }, [el("label", null, ["الشهر ", el("input", { type: "month", name: "m", value: month })]), el("button", { type: "submit" }, ["عرض"])]);
      mf.addEventListener("submit", function (e) { e.preventDefault(); App.go("payroll?month=" + mf.elements.m.value); });
      var prep = App.btn(per ? "تحديث المرتبات من الخصومات والحوافز" : "تجهيز مرتبات الشهر", function () {
        a.rpc("payroll_prepare", { p_month: month }).then(function () { C.toast("تم تجهيز المرتبات"); App.render(); }).catch(function (e) { C.toast(C.errMsg(e), "err"); }); }, "primary");
      if (!per) return App.page("المرتبات", [], [mf, el("p", { "class": "empty" }, ["مرتبات الشهر ده لسه ما اتجهزتش."]), prep]);
      return a.list("payroll_lines", { eq: { period_id: per.id }, order: "employee_id" }).then(function (lines) {
        var open = per.status === "مفتوح" || per.status === "مرفوض";
        var T = { b: 0, i: 0, d: 0, c: 0, n: 0 };
        var rows = lines.map(function (l) {
          T.b += +l.base_salary; T.i += +l.incentives; T.d += +l.deductions; T.c += +l.custody_deducted; T.n += +l.net;
          var cd = open ? el("input", { type: "number", min: 0, step: "0.01", value: l.custody_deducted, dir: "ltr", "class": "alloc", "aria-label": "خصم من العهدة" }) : C.money(l.custody_deducted);
          if (open) cd.addEventListener("change", function () { var v = Math.max(0, +cd.value || 0);
            a.update("payroll_lines", { id: l.id }, { custody_deducted: v }).then(function () { C.toast("تم"); App.render(); }).catch(function (e) { C.toast(C.errMsg(e), "err"); }); });
          return el("tr", null, [App.td(App.emp(l.employee_id).name), App.td(App.emp(l.employee_id).job), App.td(C.money(l.base_salary), "n"), App.td(C.money(l.incentives), "n"),
            App.td(C.money(l.deductions), "n"), App.td(C.money(l.custody_balance), "n"), el("td", { "class": "n" }, [cd]), App.td(C.money(l.net), "n strong")]);
        });
        var actions = [App.link("#print/payroll/" + per.id, "طباعة كشف المرتبات", "btn")];
        if (open) { actions.unshift(prep); actions.unshift(App.btn("قفل وإرسال للمدير", function () {
          if (!C.confirm("قفل مرتبات " + month + " وإرسالها للمدير للاعتماد؟")) return;
          a.update("payroll_periods", { id: per.id }, { status: "مرسل للمدير" }).then(function () { C.toast("تم الإرسال للمدير"); App.render(); }).catch(function (e) { C.toast(C.errMsg(e), "err"); }); }, "primary")); }
        if (per.status === "مرسل للمدير" && App.role === "manager") {
          actions.unshift(App.btn("رفض بملاحظة", function () { var note = prompt("سبب الرفض:"); if (!note) return;
            a.update("payroll_periods", { id: per.id }, { status: "مرفوض", manager_note: note.slice(0, 500) }).then(function () { C.toast("تم الرفض"); App.render(); }).catch(function (e) { C.toast(C.errMsg(e), "err"); }); }, "dangerbtn"));
          actions.unshift(App.btn("اعتماد المرتبات", function () { var note = prompt("ملاحظة (اختياري):", "") || null;
            a.update("payroll_periods", { id: per.id }, { status: "معتمد", manager_note: note }).then(function () { C.toast("تم الاعتماد"); App.render(); }).catch(function (e) { C.toast(C.errMsg(e), "err"); }); }, "primary"));
        }
        App.page("المرتبات — " + month, actions, [mf, el("div", { "class": "statusbar" }, [App.badge(per.status), per.manager_note ? el("span", null, ["ملاحظة المدير: " + per.manager_note]) : null]),
          App.hint(["المرتبات بالشهر. الخصومات والحوافز والعهد بتتسجل من شاشة كل موظف، وبعدين «تحديث المرتبات». المحاسب يحدد الخصم من العهدة ويقفل ويبعت للمدير."]),
          App.table(["الموظف", "الوظيفة", "المرتب", "الحوافز", "الخصومات", "رصيد العهدة", "خصم من العهدة", "الصافي"], rows,
            el("tr", null, [el("td", { colspan: 2 }, ["الإجمالي"]), App.td(C.money(T.b), "n"), App.td(C.money(T.i), "n"), App.td(C.money(T.d), "n"), el("td"), App.td(C.money(T.c), "n"), App.td(C.money(T.n), "n")]))]);
      });
    });
  };

  // ======================================================================
  // التقارير
  // ======================================================================
  // ---------- التقارير التفصيلية ----------
  var REP_T = [["customers", "حسب العملاء"], ["trips", "حسب أوامر التشغيل"], ["drivers", "حسب السواقين"], ["vehicles", "حسب العربيات"], ["collections", "حسب التحصيلات"]];
  var PAYF = [["", "كل طرق الدفع"], ["cash", "كاش"], ["instapay", "إنستاباي"], ["wallet", "محفظة إلكترونية"], ["cheque", "شيك"], ["bank", "تحويل بنكي"]];
  App.reportData = function (t, from, to, method) {
    var a = App.api, M = C.money;
    var inRange = function (d) { return d >= from && d <= to; };
    var base = Promise.all([a.list("orders", { gte: { order_date: from }, lte: { order_date: to } }), a.list("outings", { gte: { out_date: C.addDays(from, -3) }, lte: { out_date: to } })]);
    if (t === "collections") {
      var q2 = { gte: { pay_date: from }, lte: { pay_date: to }, order: "pay_date" }; if (method) q2.eq = { method: method };
      return a.list("payments", q2).then(function (ps) {
        return a.list("payment_allocations", { in: { payment_id: ps.map(function (x) { return x.id; }).concat([0]) } }).then(function (al) {
          return a.list("orders", { in: { id: al.map(function (x) { return x.order_id; }).concat([0]) } }).then(function (os) {
            var om = {}; os.forEach(function (o) { om[o.id] = o; });
            var byM = {}, tot = 0, ok = 0;
            var rows = ps.map(function (x) {
              var ords = al.filter(function (y) { return y.payment_id === x.id; }).map(function (y) { return (om[y.order_id] || {}).order_no || ""; }).join("، ");
              var good = x.method !== "cheque" || x.cheque_status === "اتحصل";
              tot += +x.amount; if (good) ok += +x.amount; byM[x.method] = (byM[x.method] || 0) + +x.amount;
              return [x.code, x.pay_date, App.cust(x.customer_id).name, App.PAY[x.method] || x.method, M(x.amount),
                x.method === "cheque" ? (x.cheque_no || "") + " — " + (x.cheque_due || "") + " — " + (x.cheque_status || "") : "", ords];
            });
            var sum = Object.keys(byM).map(function (k) { return (App.PAY[k] || k) + ": " + M(byM[k]); }).join(" | ");
            return { title: "تقرير التحصيلات" + (method ? " — " + (App.PAY[method] || method) : ""), head: ["رقم السند", "التاريخ", "العميل", "طريقة الدفع", "المبلغ", "الشيك (رقم — ميعاد — حالة)", "الأوردرات"],
              rows: rows, foot: ["الإجمالي", "", "", "", M(tot), "المحصّل فعلًا (من غير شيكات لسه): " + M(ok), ""], note: sum };
          });
        });
      });
    }
    return base.then(function (r) {
      var os = r[0].filter(function (o) { return o.status !== "ملغي"; }), outs = r[1], om = {};
      outs.forEach(function (x) { om[x.id] = x; });
      var usedOuts = outs.filter(function (x) { return inRange(x.out_date); });
      var oc = {}; usedOuts.forEach(function (x) { oc[x.id] = App.outingCost(x); });
      if (t === "customers") {
        return a.list("payment_allocations", { in: { order_id: os.map(function (o) { return o.id; }).concat([0]) } }).then(function (al) {
          return a.list("payments", { in: { id: al.map(function (x) { return x.payment_id; }).concat([0]) } }).then(function (ps) {
            var pm = {}; ps.forEach(function (x) { pm[x.id] = x; });
            var paid = {}; al.forEach(function (x) { var p2 = pm[x.payment_id]; if (p2 && (p2.method !== "cheque" || p2.cheque_status === "اتحصل")) paid[x.order_id] = (paid[x.order_id] || 0) + +x.amount; });
            var g = {}, T = [0, 0, 0, 0, 0, 0];
            os.forEach(function (o) { var k = o.customer_id, x = g[k] || (g[k] = [0, 0, 0, 0, 0, 0]);
              var tc = (o.toll_on_customer ? +o.toll_amount : 0) + (o.fines_on_customer ? +o.fines_amount : 0), due = App.due(o), pd = Math.min(due, paid[o.id] || 0);
              x[0]++; x[1] += +o.price; x[2] += +o.waiting_charge; x[3] += tc; x[4] += due; x[5] += pd; });
            var rows = Object.keys(g).map(function (k) { var x = g[k]; for (var i = 0; i < 6; i++) T[i] += x[i];
              return [App.cust(+k).name, String(x[0]), M(x[1]), M(x[2]), M(x[3]), M(x[4]), M(x[5]), M(x[4] - x[5])]; })
              .sort(function (p1, p2) { return p1[0] < p2[0] ? -1 : 1; });
            return { title: "تقرير حسب العملاء", head: ["العميل", "الأوردرات", "النقل", "الانتظار", "كارتة ومخالفات على العميل", "المستحق", "المحصّل", "المتبقي"],
              rows: rows, foot: ["الإجمالي", String(T[0]), M(T[1]), M(T[2]), M(T[3]), M(T[4]), M(T[5]), M(T[4] - T[5])] };
          });
        });
      }
      var byOut = {}; os.forEach(function (o) { (byOut[o.outing_id] = byOut[o.outing_id] || []).push(o); });
      var outStat = function (x) { var list = byOut[x.id] || [], c = oc[x.id] || App.outingCost(x);
        var rev = list.reduce(function (s2, o) { return s2 + App.due(o); }, 0), own = list.reduce(function (s2, o) { return s2 + App.ownExp(o); }, 0);
        var toll = list.reduce(function (s2, o) { return s2 + +o.toll_amount; }, 0), fines = list.reduce(function (s2, o) { return s2 + +o.fines_amount; }, 0);
        return { n: list.length, km: c.km, liters: c.liters, cost: c.cost, own: own, rev: rev, toll: toll, fines: fines, profit: rev - c.cost - own }; };
      if (t === "trips") {
        var T2 = { n: 0, km: 0, cost: 0, own: 0, rev: 0, profit: 0 };
        var rows2 = usedOuts.sort(function (x, y) { return x.out_date < y.out_date ? -1 : 1; }).map(function (x) { var st = outStat(x);
          Object.keys(T2).forEach(function (k) { T2[k] += st[k]; });
          return [x.code, x.out_date, App.veh(x.vehicle_id).name, App.emp(x.driver_id).name, String(st.n), C.int(st.km), M(st.cost), M(st.own), M(st.rev), M(st.profit)]; });
        return { title: "تقرير حسب أوامر التشغيل", head: ["أمر التشغيل", "التاريخ", "العربية", "السواق", "الأوردرات", "كم", "تكلفة التشغيل", "كارتة ومخالفات علينا", "الإيراد", "الربح"],
          rows: rows2, foot: ["الإجمالي", "", "", "", String(T2.n), C.int(T2.km), M(T2.cost), M(T2.own), M(T2.rev), M(T2.profit)] };
      }
      if (t === "drivers" || t === "vehicles") {
        var keyOf = t === "drivers" ? function (x) { return x.driver_id; } : function (x) { return x.vehicle_id; };
        var pr = t === "vehicles" ? a.list("vehicle_events", { gte: { ev_date: from }, lte: { ev_date: to } }) : Promise.resolve([]);
        return pr.then(function (evs) {
          var g = {};
          usedOuts.forEach(function (x) { var k = keyOf(x), st = outStat(x), y = g[k] || (g[k] = { outs: 0, n: 0, km: 0, liters: 0, cost: 0, own: 0, rev: 0, toll: 0, fines: 0, maint: 0 });
            y.outs++; ["n", "km", "liters", "cost", "own", "rev", "toll", "fines"].forEach(function (f) { y[f] += st[f]; }); });
          evs.forEach(function (e) { if (e.kind !== "oil" && e.kind !== "maintenance") return; var y = g[e.vehicle_id] || (g[e.vehicle_id] = { outs: 0, n: 0, km: 0, liters: 0, cost: 0, own: 0, rev: 0, toll: 0, fines: 0, maint: 0 }); y.maint += +e.amount || 0; });
          var T3 = { outs: 0, n: 0, km: 0, liters: 0, cost: 0, own: 0, rev: 0, toll: 0, fines: 0, maint: 0 };
          var rows3 = Object.keys(g).map(function (k) { var y = g[k]; Object.keys(T3).forEach(function (f) { T3[f] += y[f]; });
            if (t === "drivers") return [App.emp(+k).name, String(y.outs), String(y.n), C.int(y.km), M(y.rev), M(y.cost), M(y.toll), M(y.fines), M(y.rev - y.cost - y.own)];
            return [App.veh(+k).name + " (" + App.veh(+k).code + ")", String(y.outs), String(y.n), C.int(y.km), M(y.liters), M(y.cost), M(y.maint), M(y.own), M(y.rev), M(y.rev - y.cost - y.own - y.maint)]; })
            .sort(function (p1, p2) { return p1[0] < p2[0] ? -1 : 1; });
          if (t === "drivers") return { title: "تقرير حسب السواقين", head: ["السواق", "أوامر التشغيل", "الأوردرات", "كم", "الإيراد", "تكلفة التشغيل", "الكارتة", "المخالفات", "الربح"],
            rows: rows3, foot: ["الإجمالي", String(T3.outs), String(T3.n), C.int(T3.km), M(T3.rev), M(T3.cost), M(T3.toll), M(T3.fines), M(T3.rev - T3.cost - T3.own)] };
          return { title: "تقرير حسب العربيات", head: ["العربية", "أوامر التشغيل", "الأوردرات", "كم", "لترات (محسوبة)", "تكلفة التشغيل", "زيت وصيانة", "كارتة ومخالفات علينا", "الإيراد", "الربح"],
            rows: rows3, foot: ["الإجمالي", String(T3.outs), String(T3.n), C.int(T3.km), M(T3.liters), M(T3.cost), M(T3.maint), M(T3.own), M(T3.rev), M(T3.rev - T3.cost - T3.own - T3.maint)] };
        });
      }
      throw new Error("تقرير غير معروف");
    });
  };
  App.reportTable = function (d) {
    return el("table", { "class": "doc lines small" }, [el("thead", null, [el("tr", null, d.head.map(function (h) { return el("th", null, [h]); }))]),
      el("tbody", null, d.rows.length ? d.rows.map(function (rw) { return el("tr", null, rw.map(function (c, i) { return App.td(c, i > 0 && /^[\d,.\-]+$/.test(String(c)) ? "n" : ""); })); })
        : [el("tr", null, [el("td", { colspan: d.head.length }, ["لا توجد بيانات في الفترة دي."])])]),
      el("tfoot", null, [el("tr", null, d.foot.map(function (c) { return el("td", null, [c]); }))])]);
  };
  R.reports = function (p, q) {
    var t = q.t || "customers", from = q.from || (C.month() + "-01"), to = q.to || C.today(), method = q.m || "";
    if (!REP_T.some(function (x) { return x[0] === t; })) t = "customers";
    var qs = function (tt) { return "reports?t=" + tt + "&from=" + from + "&to=" + to + (method ? "&m=" + method : ""); };
    return App.reportData(t, from, to, method).then(function (d) {
      var tabs = el("nav", { "class": "tabs", "aria-label": "نوع التقرير" }, REP_T.map(function (x) { return App.link("#" + qs(x[0]), x[1], "tab" + (x[0] === t ? " cur" : "")); }));
      var ff = el("form", { "class": "filters" }, [el("label", null, ["من ", el("input", { type: "date", name: "f", value: from })]), el("label", null, ["إلى ", el("input", { type: "date", name: "t", value: to })]),
        t === "collections" ? el("label", null, ["طريقة الدفع ", el("select", { name: "m" }, PAYF.map(function (x) { var op = el("option", { value: x[0] }, [x[1]]); if (x[0] === method) op.selected = true; return op; }))]) : null,
        el("button", { type: "submit" }, ["عرض"])]);
      ff.addEventListener("submit", function (e) { e.preventDefault(); App.go("reports?t=" + t + "&from=" + ff.elements.f.value + "&to=" + ff.elements.t.value + (ff.elements.m && ff.elements.m.value ? "&m=" + ff.elements.m.value : "")); });
      var printQ = "#print/report?t=" + t + "&from=" + from + "&to=" + to + (method ? "&m=" + method : "");
      var cs = el("form", { "class": "filters" }, [el("select", { name: "c", "aria-label": "العميل" }, [el("option", { value: "" }, ["— اختر العميل —"])].concat(App.cache.customers.map(function (c) { return el("option", { value: c.id }, [c.name]); }))),
        el("button", { type: "submit" }, ["كشف حساب"]), el("button", { type: "button", on: { click: function () { if (cs.elements.c.value) App.go("print/custreport/" + cs.elements.c.value + "?from=" + from + "&to=" + to); } } }, ["تقرير مفصل للعميل"])]);
      cs.addEventListener("submit", function (e) { e.preventDefault(); if (cs.elements.c.value) App.go("print/statement/" + cs.elements.c.value + "?from=" + from + "&to=" + to); });
      App.page("التقارير", [App.link(printQ, "طباعة التقرير", "btn"), App.link("#print/vehicles?month=" + from.slice(0, 7), "تقرير العربيات الشهري", "btn")], [
        tabs, ff, App.panel(d.title + " — من " + from + " إلى " + to, [App.reportTable(d), d.note ? el("p", { "class": "small" }, [d.note]) : null]),
        App.panel("كشف حساب عميل (نفس الفترة)", [cs])]);
    });
  };

  // ======================================================================
  // الإدارة
  // ======================================================================
  R.users = function () {
    if (!App.canUsers) throw new Error("إدارة المستخدمين للأدمن والمالك/المدير");
    var isAdmin = App.realRole === "admin";
    var roleOpts = Object.keys(App.ROLES).filter(function (k) { return isAdmin || k !== "admin"; }).map(function (k) { return [k, App.ROLES[k]]; });
    var call = function (action, body, done) { return App.api.usersAdmin(action, body).then(function () { C.toast(done); App.render(); }); };
    return App.api.list("profiles", { order: "created_at" }).then(function (list) {
      var rows = list.map(function (u) {
        var locked = u.role === "admin" && !isAdmin, self = App.me && u.id === App.me.id;
        var acts = locked ? [el("span", { "class": "muted" }, ["للأدمن فقط"])] : [
          App.btn("تعديل", function () {
            var fields = [{ name: "full_name", label: "الاسم", req: true, maxlength: 80 },
              { name: "role", label: "الصلاحية", type: "select", req: true, opts: roleOpts },
              { name: "active", label: "الحساب مفعّل", type: "check" }];
            if (isAdmin) fields.push({ name: "can_manage_users", label: "يقدر يدير المستخدمين (يضيف ويعدّل ويوقف)", type: "check" });
            var m = C.modal("المستخدم " + u.email, C.form(fields, u, function (d) {
              return App.api.update("profiles", { id: u.id }, d).then(function () { m.close(); C.toast("تم الحفظ"); App.render(); }); }, "حفظ"));
          }, "small"),
          App.btn("كلمة سر مؤقتة", function () {
            var m = C.modal("كلمة سر مؤقتة لـ " + u.email, C.form([{ name: "password", label: "كلمة السر المؤقتة", type: "password", req: true, maxlength: 72 }], {}, function (d) {
              var e = App.pwProblem(d.password); if (e) throw new Error(e);
              return call("set_password", { id: u.id, password: d.password }, "تم تغيير كلمة السر، وهيطلب منه يغيّرها أول ما يدخل").then(function () { m.close(); }); }, "حفظ كلمة السر"));
          }, "small"),
          App.btn("تغيير الإيميل", function () {
            var m = C.modal("تغيير إيميل " + u.email, C.form([{ name: "email", label: "الإيميل الجديد", type: "email", req: true, maxlength: 120 }], {}, function (d) {
              return call("set_email", { id: u.id, email: d.email }, "تم تغيير الإيميل").then(function () { m.close(); }); }, "تغيير الإيميل"));
          }, "small"),
          self ? null : App.btn("حذف", function () {
            if (!C.confirm("حذف حساب " + u.email + " نهائيًا؟ (لو موقف مؤقتًا الأفضل تلغي تفعيله بدل الحذف)")) return;
            call("delete", { id: u.id }, "تم حذف المستخدم").catch(function (e) { C.toast(C.errMsg(e), "err"); });
          }, "small dangerbtn")];
        return el("tr", null, [App.td(u.email, "n"), App.td(u.full_name), App.td(App.ROLES[u.role]),
          App.td(u.active ? "مفعّل" : "غير مفعّل"), App.td(u.role === "admin" ? "كل الصلاحيات" : u.can_manage_users ? "أيوه" : "لأ"),
          el("td", { "class": "acts" }, acts)]);
      });
      var add = App.btn("إضافة مستخدم", function () {
        var m = C.modal("إضافة مستخدم", C.form([{ name: "full_name", label: "الاسم", req: true, maxlength: 80 },
          { name: "email", label: "الإيميل", type: "email", req: true, maxlength: 120 },
          { name: "role", label: "الصلاحية", type: "select", req: true, opts: roleOpts },
          { name: "password", label: "كلمة سر مؤقتة (هيغيّرها أول ما يدخل)", type: "password", req: true, maxlength: 72 }], { role: "service" }, function (d) {
          var e = App.pwProblem(d.password); if (e) throw new Error(e);
          return call("create", d, "تم إضافة المستخدم " + d.email).then(function () { m.close(); }); }, "إضافة المستخدم"));
      }, "primary");
      App.page("المستخدمين والصلاحيات", [add], [
        App.table(["الإيميل", "الاسم", "الصلاحية", "الحالة", "إدارة المستخدمين", ""], rows),
        App.realRole !== "admin" ? null : App.panel("الصلاحيات", [App.table(["الصلاحية", "تقدر تعمل إيه"], [
          ["الأدمن", "كل حاجة، وإضافة المستخدمين وتعديلهم وحذفهم، وتعديل مصفوفة الصلاحيات، ويدي أي مستخدم صلاحية «إدارة المستخدمين»"],
          ["المالك / المدير", "يعتمد المرتبات أو يرفضها بملاحظة، ويضيف ويعدّل ويحذف العربيات، ويضيف المستخدمين ويحدد صلاحياتهم (ماعدا الأدمن)"],
          ["المحاسب", "حسابات العملاء والعربيات والسواقين، ويقفل المرتبات ويبعتها للمدير لاعتمادها"],
          ["مدير الصيانة", "العربيات، وتنبيهات التراخيص والزيت، ومشاكل العربيات"],
          ["مسؤول الحركة / خدمة العملاء", "يعمل الأوردرات ويبعتها للسواق على الواتساب، ويرفع الصور ويغيّر حالة الأوردر"]].map(function (x) { return el("tr", null, [App.td(x[0]), App.td(x[1])]); })),
          App.realRole === "admin" ? el("p", null, [App.link("#perms", "تعديل تفاصيل كل صلاحية من «مصفوفة الصلاحيات»")]) : null,
          App.hint(["أي مستخدم جديد بيدخل بكلمة السر المؤقتة، والسيستم بيطلب منه يغيّرها أول مرة."])])]);
    });
  };
  // مصفوفة الصلاحيات: الأدمن بس يعدّلها، والتعديل بيتطبق في قاعدة البيانات نفسها
  // الصلاحيات بالتابات الرئيسية: كل تابة مربوطة بجداولها، وعلامة المجموعة بتعلّم كل التابات اللي تحتها
  var PERM_C = [["select", "عرض"], ["insert", "إضافة"], ["update", "تعديل"], ["delete", "حذف"]];
  var PERM_G = [
    ["التشغيل", [
      ["الأوردرات", { select: ["orders", "order_photos", "order_events"], insert: ["orders", "order_photos"], update: ["orders"], "delete": ["orders", "order_photos"] }],
      ["أوامر التشغيل ورسائل الواتساب", { select: ["outings"], insert: ["outings"], update: ["outings"], "delete": ["outings"] }]]],
    ["العملاء والحسابات", [
      ["العملاء", { select: ["customers"], insert: ["customers"], update: ["customers"], "delete": ["customers"] }],
      ["المدفوعات والشيكات", { select: ["payments", "payment_allocations"], insert: ["payments", "payment_allocations"], update: ["payments", "payment_allocations"], "delete": ["payments", "payment_allocations"] }]]],
    ["العربيات والموظفين", [
      ["العربيات والصيانة", { select: ["vehicles", "vehicle_events"], insert: ["vehicles", "vehicle_events"], update: ["vehicles", "vehicle_events"], "delete": ["vehicles", "vehicle_events"] }],
      ["الموظفين والعُهد", { select: ["employees", "employee_moves"], insert: ["employees", "employee_moves"], update: ["employees", "employee_moves"], "delete": ["employees", "employee_moves"] }],
      ["المرتبات", { select: ["employee_salaries", "payroll_periods", "payroll_lines"], insert: ["employee_salaries", "payroll_periods", "payroll_lines"], update: ["employee_salaries", "payroll_periods", "payroll_lines"], "delete": ["payroll_periods", "payroll_lines"] }]]],
    ["الإدارة", [
      ["سجل التعديلات", { select: ["audit_log"] }],
      ["الإعدادات", { select: ["settings"], update: ["settings"] }]]]];
  var PERM_R = ["manager", "accountant", "maintenance", "service"];
  var TBL_AR = { orders: "الأوردرات", order_photos: "صور الأوردرات", order_events: "سجل حالات الأوردر", outings: "أوامر التشغيل", customers: "العملاء",
    payments: "المدفوعات (السندات والشيكات)", payment_allocations: "توزيع المدفوعات على الأوردرات", vehicles: "العربيات", vehicle_events: "سجل العربيات (سولار، زيت، عداد، صيانة)",
    employees: "الموظفين", employee_moves: "الخصومات والحوافز والعُهد", employee_salaries: "المرتب الأساسي", payroll_periods: "كشوف المرتبات الشهرية",
    payroll_lines: "تفاصيل المرتبات", audit_log: "سجل التعديلات", settings: "الإعدادات" };
  R.perms = function (p, q) {
    if (App.realRole !== "admin") throw new Error("مصفوفة الصلاحيات للأدمن فقط");
    var sel = (q && q.role) || "";
    return App.api.list("role_perms").then(function (rows) {
      var role = PERM_R.indexOf(sel) >= 0 ? sel : "accountant";
      var have = {}; rows.forEach(function (r) { if (r.role === role) have[r.tbl + ":" + r.cmd] = true; });
      var roleSel = el("select", { "aria-label": "الصلاحية", on: { change: function () { App.go("perms?role=" + this.value); } } },
        PERM_R.map(function (r) { return el("option", { value: r }, [App.ROLES[r]]); }));
      roleSel.value = role;
      var boxes = []; // كل علامة ومعاها الجداول بتاعتها
      var keysOf = function (map, c) { return (map[c] || []).map(function (t) { return t + ":" + c; }); };
      var stateOf = function (keys) { var n = keys.filter(function (k) { return have[k]; }).length; return n === 0 ? 0 : n === keys.length ? 2 : 1; };
      var paint = function () { boxes.forEach(function (b) { var st = stateOf(b.keys); b.box.checked = st === 2; b.box.indeterminate = st === 1; }); };
      var apply = function (keys, on, box) {
        var todo = keys.filter(function (k) { return !!have[k] !== on; });
        if (!todo.length) return paint();
        boxes.forEach(function (b) { b.box.disabled = true; });
        todo.reduce(function (pr, k) { var t = k.split(":"); return pr.then(function () {
          return (on ? App.api.insert("role_perms", { role: role, tbl: t[0], cmd: t[1] }) : App.api.remove("role_perms", { role: role, tbl: t[0], cmd: t[1] })).then(function () { have[k] = on; }); }); }, Promise.resolve())
          .then(function () { C.toast("تم حفظ الصلاحية"); }, function (e) { C.toast(C.errMsg(e), "err"); })
          .then(function () { boxes.forEach(function (b) { b.box.disabled = false; }); paint(); });
      };
      var mkBox = function (keys, label) {
        if (!keys.length) return App.td("—");
        var box = el("input", { type: "checkbox", "aria-label": label });
        boxes.push({ box: box, keys: keys });
        box.addEventListener("change", function () { apply(keys, box.checked, box); });
        return el("td", { "class": "c" }, [box]);
      };
      var body = [];
      PERM_G.forEach(function (g) {
        var gKeys = function (c) { return g[1].reduce(function (acc, t) { return acc.concat(keysOf(t[1], c)); }, []); };
        body.push(el("tr", { "class": "permgroup" }, [el("th", { scope: "row" }, [g[0] + " (كل التابات)"])].concat(PERM_C.map(function (c) { return mkBox(gKeys(c[0]), g[0] + " كلها - " + c[1]); }))));
        g[1].forEach(function (t) {
          var det = el("tr", { "class": "permdetail hidden" }, [el("td", { colspan: 5 }, [App.table(["البيانات اللي بتتأثر", "عرض", "إضافة", "تعديل", "حذف"],
            Object.keys(t[1].select ? (function () { var u = {}; PERM_C.forEach(function (c) { (t[1][c[0]] || []).forEach(function (x) { u[x] = 1; }); }); return u; })() : {}).map(function (tb) {
              return el("tr", null, [App.td(TBL_AR[tb] || tb)].concat(PERM_C.map(function (c) { return (t[1][c[0]] || []).indexOf(tb) >= 0 ? mkBox([tb + ":" + c[0]], (TBL_AR[tb] || tb) + " - " + c[1]) : App.td("—"); })));
            }))])]);
          var more = el("button", { type: "button", "class": "linkbtn small", "aria-expanded": "false", on: { click: function () {
            var open = det.classList.toggle("hidden") === false; this.setAttribute("aria-expanded", open ? "true" : "false"); this.textContent = open ? "إخفاء التفاصيل" : "التفاصيل"; } } }, ["التفاصيل"]);
          body.push(el("tr", null, [el("td", null, [t[0], " ", more])].concat(PERM_C.map(function (c) { return mkBox(keysOf(t[1], c[0]), t[0] + " - " + c[1]); }))));
          body.push(det);
        });
      });
      paint();
      App.page("مصفوفة الصلاحيات", [], [
        el("div", { "class": "filters" }, [el("label", null, ["الصلاحية: ", roleSel])]),
        App.table(["التابة", "عرض", "إضافة", "تعديل", "حذف"], body),
        App.panel("قواعد ثابتة (مابتتغيرش من هنا)", [el("ul", null, [
          el("li", null, ["لوحة التحكم مفتوحة للكل، والتقارير بتظهر لأي صلاحية عندها «عرض» المدفوعات."]),
          el("li", null, ["اعتماد المرتبات أو رفضها، وإلغاء الأوردر أو إعادة فتحه: للأدمن والمالك/المدير."]),
          el("li", null, ["الحالة مابتتغيرش من غير صورتها، والأوردر مابيتقفلش من غير سداد كامل وصور الكارتة والمخالفات."]),
          el("li", null, ["إدارة المستخدمين: الأدمن والمالك/المدير، ومحدش غير الأدمن يلمس حساب الأدمن."]),
          el("li", null, ["التعديل بيتطبق على المستخدم من أول ما يفتح السيستم تاني."])])])]);
    });
  };
  R.audit = function () {
    if (!App.perm("audit_log", "select")) throw new Error("ليس لديك صلاحية سجل التعديلات");
    var T = { orders: "أوردر", outings: "أمر تشغيل", payments: "دفعة", payment_allocations: "توزيع دفعة", customers: "عميل", vehicles: "عربية", vehicle_events: "سجل عربية",
      employees: "موظف", employee_salaries: "مرتب", employee_moves: "خصم/حافز/عهدة", payroll_periods: "مرتبات شهر", payroll_lines: "سطر مرتب", order_photos: "صورة", profiles: "مستخدم", settings: "إعدادات" };
    var A = { INSERT: "إضافة", UPDATE: "تعديل", DELETE: "حذف" };
    return App.api.list("audit_log", { order: "id", desc: true, limit: 300 }).then(function (list) {
      App.page("سجل التعديلات", [], [App.table(["الوقت", "العملية", "الجدول", "السجل", "التفاصيل"], list.map(function (x) {
        var n = x.new_data || x.old_data || {}, det = n.order_no || n.code || n.name || n.email || n.kind || "";
        if (x.action === "UPDATE" && x.old_data && x.new_data) { var ch = Object.keys(x.new_data).filter(function (k) { return JSON.stringify(x.new_data[k]) !== JSON.stringify(x.old_data[k]); });
          det += ch.length ? " — " + ch.slice(0, 4).map(function (k) { return k + ": " + (x.old_data[k] === null ? "—" : x.old_data[k]) + " ← " + (x.new_data[k] === null ? "—" : x.new_data[k]); }).join("، ") : ""; }
        return el("tr", null, [App.td(C.dt(x.at), "n"), App.td(A[x.action] || x.action), App.td(T[x.tbl] || x.tbl), App.td(x.row_id, "n"), App.td(String(det).slice(0, 200))]); }))]);
    });
  };
  R.settings = function () {
    if (!App.perm("settings", "update")) throw new Error("ليس لديك صلاحية الإعدادات");
    var s = App.cache.settings;
    var f = C.form([{ name: "company_name", label: "اسم الشركة", req: true, maxlength: 80 }, { name: "company_phone", label: "تليفون الشركة", maxlength: 40 },
      { name: "company_address", label: "عنوان الشركة", maxlength: 200 }, { name: "tax_reg_no", label: "رقم التسجيل الضريبي", maxlength: 20 },
      { name: "fuel_price", label: "سعر لتر السولار", type: "number", min: 1, max: 500 }, { name: "license_alert_days", label: "تنبيه الترخيص قبلها بكام يوم", type: "number", min: 1, max: 90, step: 1 },
      { name: "cheque_alert_days", label: "تنبيه الشيك قبل ميعاده بكام يوم", type: "number", min: 1, max: 30, step: 1 },
      { type: "section", label: "تكلفة أمر التشغيل" },
      { name: "kml_jumbo", label: "الجامبو: كام كيلو لكل لتر سولار", type: "number", min: 0.5, max: 50, step: 0.1, value: 6 },
      { name: "kml_dababa", label: "الدبابة: كام كيلو لكل لتر سولار", type: "number", min: 0.5, max: 50, step: 0.1, value: 10 },
      { name: "kml_other", label: "باقي العربيات: كام كيلو لكل لتر", type: "number", min: 0.5, max: 50, step: 0.1, value: 6 },
      { name: "cost_multiplier", label: "معامل التكلفة (تكلفة السولار × المعامل)", type: "number", min: 1, max: 20, step: 0.1, value: 4 }], s, function (d) {
      return Object.keys(d).reduce(function (pr, k) { return pr.then(function () { var val = { value: d[k] === null ? "" : String(d[k]) };
        return s[k] === undefined ? App.api.insert("settings", { key: k, value: val.value }) : App.api.update("settings", { key: k }, val); }); }, Promise.resolve())
        .then(function () { App.dirty = false; C.toast("تم حفظ الإعدادات"); return App.loadCache(); });
    }, "حفظ الإعدادات");
    var backup = App.btn("تنزيل نسخة احتياطية كاملة (ملف)", function () { App.exportBackup(); }, "primary");
    var demoReset = App.api.mode === "demo" && App.realRole === "admin" && App.api.reset ? App.panel("النسخة التجريبية", [
      el("p", { "class": "muted" }, ["إرجاع كل البيانات التجريبية لأولها عند كل الأجهزة المتصلة (الأوردرات والمدفوعات والصلاحيات)."]),
      App.btn("إرجاع البيانات التجريبية لأولها", function () { if (C.confirm("إرجاع كل البيانات التجريبية لأولها عند كل الأجهزة؟")) { App.api.reset(); C.toast("تم إرجاع البيانات"); App.go("dash"); } }, "dangerbtn")]) : null;
    App.page("الإعدادات والنسخ الاحتياطي", [], [f, App.panel("النسخ الاحتياطي", [App.hint(["نزّل نسخة كاملة من كل البيانات مرة في الأسبوع على الأقل، واحفظها في فولدر D:\\ALMOTAHEDA_SH\\backups. الصور نفسها بتفضل محفوظة في مخزن الصور."]), backup]), demoReset]);
  };
  App.exportBackup = function () {
    var tables = ["customers", "vehicles", "vehicle_events", "employees", "employee_salaries", "employee_moves", "payroll_periods", "payroll_lines", "outings", "orders", "order_photos",
      "order_events", "order_stops", "payments", "payment_allocations", "settings", "role_perms", "profiles"];
    var out = { exported_at: new Date().toISOString(), system: "ALMOTAHEDA SH", by: "System by KAYAN CO." };
    C.toast("جاري تجهيز النسخة...", "info");
    tables.reduce(function (p, t) { return p.then(function () { return App.api.list(t, { limit: 100000 }).then(function (r) { out[t] = r; }); }); }, Promise.resolve()).then(function () {
      var blob = new Blob([JSON.stringify(out, null, 1)], { type: "application/json" });
      var a = el("a", { href: URL.createObjectURL(blob), download: "almotaheda-backup-" + C.today() + ".json" }); document.body.appendChild(a); a.click(); a.remove();
      C.toast("تم تنزيل النسخة الاحتياطية");
    }).catch(function (e) { C.toast(C.errMsg(e), "err"); });
  };

  // ======================================================================
  // المطبوعات (ورق الشركة الرسمي - تصميم مؤقت)
  // ======================================================================
  App.sheet = function (title, kids, opts) {
    var mm = document.getElementById("main"); if (!mm) return;
    var s = App.cache.settings, m = C.clear(mm);
    m.appendChild(el("div", { "class": "printbar noprint" }, [App.btn("طباعة", function () { W.print(); }, "primary"), " ", App.btn("رجوع", function () { history.back(); })]));
    var head = el("header", { "class": "letterhead" }, [el("div", { "class": "lh-brand" }, [el("img", { "class": "lh-logo", src: (window.SH_BRAND || {}).logo || "", alt: "United Transport" }), el("div", null, [
      el("div", { "class": "doc-co" }, [s.company_name || "المتحدة SH للنقل"]), el("div", { "class": "muted small" }, [[s.company_address, s.company_phone].filter(Boolean).join(" — ") || "نقل بضائع — جامبو ودبابات"]),
      s.tax_reg_no ? el("div", { "class": "muted small" }, ["رقم التسجيل الضريبي: " + s.tax_reg_no]) : null])]), el("div", { "class": "doc-title" }, [title])]);
    var sh = el("article", { "class": "sheet" + (opts && opts.wide ? " landscape" : "") }, [head].concat(kids));
    m.appendChild(sh); C.signSheets(m);
  };
  var dt = function (rows) { return el("table", { "class": "doc" }, [el("tbody", null, rows.map(function (r) { return el("tr", null, [el("th", null, [r[0]]), el("td", null, [r[1] === null || r[1] === undefined || r[1] === "" ? "—" : r[1]])]); }))]); };
  R.print = function (p, q) {
    var kind = p[0], id = +p[1], a = App.api;
    if (kind === "order" || kind === "delivery") return a.get("orders", id).then(function (o) { if (!o) throw new Error("غير موجود");
      return Promise.all([a.get("outings", o.outing_id), App.stopsOf([o.id])]).then(function (rr) { var out = rr[0], stops = rr[1];
        var v = out ? App.veh(out.vehicle_id) : {}, d = out ? App.emp(out.driver_id) : {}, c = App.cust(o.customer_id);
        var pu = C.mapUrl(o.pickup_map, o.pickup_address || o.pickup_place), du = C.mapUrl(o.delivery_map, o.delivery_address || o.delivery_place);
        var loc = function (t, u, txt) { return el("div", { "class": "locbox" }, [el("b", null, [t]), u ? C.qr(u, 92) : el("div", { "class": "noqr" }, ["لا يوجد"]), el("div", { "class": "small" }, [txt]), el("div", { "class": "muted small" }, ["امسح لفتح المكان على الخريطة"])]); };
        var head = el("div", { "class": "doc-grid" }, [dt([["رقم الأوردر", o.order_no], ["رقم الفاتورة", o.invoice_no], ["التاريخ", o.order_date], ["العميل", c.name],
          ["العربية", v.name ? v.name + " (" + v.code + ")" + (out.with_crane ? " — بجمالون" : "") : "—"], ["السواق", d.name ? d.name + (d.phone ? " — " + d.phone : "") : "—"]]),
          el("div", { "class": "codes" }, [C.qr(o.order_no + "|" + o.invoice_no + "|" + c.name, 96), C.code128(o.order_no), el("div", { "class": "small", dir: "ltr" }, [o.order_no])])]);
        var two = el("div", { "class": "two" }, [el("section", null, [el("h3", null, ["بيانات الاستلام (التحميل)"]), dt([["المكان", o.pickup_place], ["العنوان", o.pickup_address], ["المسؤول", (o.pickup_contact || "") + " " + (o.pickup_phone || "")], ["وقت التواجد", C.dt(o.pickup_time)]])]),
          el("section", null, [el("h3", null, ["بيانات المستلم (التسليم)"]), dt([["المكان", o.delivery_place], ["العنوان", o.delivery_address], ["المستلم", (o.receiver_name || "") + " " + (o.receiver_phone || "")]])])]);
        var cargo = dt([["نوع البضاعة", o.cargo], ["نوع العربية", o.vehicle_type], ["محتاجة جمالون", o.needs_crane ? "نعم" : "لا"]]);
        var pS = stops.filter(function (x) { return x.kind === "pickup"; }), dS = stops.filter(function (x) { return x.kind === "delivery"; });
        var locs = el("div", { "class": "two locs" + (stops.length ? " many" : "") }, [loc(pS.length ? "مكان الاستلام 1" : "مكان الاستلام", pu, o.pickup_address || o.pickup_place), loc(dS.length ? "مكان التسليم 1" : "مكان التسليم", du, o.delivery_address || o.delivery_place)]
          .concat(pS.map(function (x) { return loc("مكان الاستلام " + x.seq, C.mapUrl(x.map, x.address || x.place), [x.place, x.address, x.contact, x.phone].filter(Boolean).join(" — ")); }))
          .concat(dS.map(function (x) { return loc("مكان التسليم " + x.seq, C.mapUrl(x.map, x.address || x.place), [x.place, x.address, x.contact, x.phone].filter(Boolean).join(" — ")); })));
        if (kind === "order") {
          return App.sheet("تفاصيل رحلة", [el("div", { "class": stops.length ? "compact" : null }, [head, two, el("h3", null, ["الشحنة والحساب"]), el("div", { "class": "two" }, [cargo, dt([["السعر", C.money(o.price)], ["رسوم الانتظار", C.money(o.waiting_charge) + " (" + o.waiting_minutes + " دقيقة)"],
            ["الكارتة / المخالفات", C.money(o.toll_amount) + " / " + C.money(o.fines_amount)], ["إجمالي الرحلة", C.money(App.due(o))], ["طريقة الدفع", App.PAY[o.pay_method]], ["الحالة", o.status]])]), locs])]);
        }
        var sign = function (rows) { return el("table", { "class": "doc" }, [el("tbody", null, rows.map(function (r) { return el("tr", null, [el("th", null, [r]), el("td", { "class": "tall" })]); }))]); };
        return App.sheet("إيصال استلام وتسليم شحنة", [el("div", { "class": stops.length ? "compact" : null }, [head, two, el("h3", null, ["بيانات الشحنة"]), cargo, locs,
          el("div", { "class": "two" }, [el("section", null, [el("h3", null, ["أولًا: الاستلام من الشاحن"]), sign(["تاريخ ووقت التحميل", "الشاحن: الاسم والتوقيع والختم", "السواق: الاسم والتوقيع"])]),
            el("section", null, [el("h3", null, ["ثانيًا: التسليم للمستلم"]), sign(["تاريخ ووقت التسليم", "حالة البضاعة: سليمة / نواقص / تلفيات", "المستلم: الاسم والتوقيع والختم"])])]),
          el("p", { "class": "terms" }, ["يقر المستلم باستلام البضاعة الموضحة أعلاه بالحالة المدونة. أي نواقص أو تلفيات تُدوّن في هذا الإيصال وقت التسليم."])])]);
      }); });
    if (kind === "outing") return Promise.all([a.get("outings", id), a.list("orders", { eq: { outing_id: id }, order: "seq" })]).then(function (r) {
      return App.stopsOf(r[1].map(function (o) { return o.id; })).then(function (st) { r.push(st); return r; }); }).then(function (r) {
      var x = r[0], os = r[1], st = r[2];
      var chain = function (o, k) { var first = k === "pickup" ? o.pickup_place : o.delivery_place;
        return [first].concat(st.filter(function (y) { return y.order_id === o.id && y.kind === k; }).sort(function (a2, b2) { return a2.seq - b2.seq; }).map(function (y) { return y.place; })).join(" ← "); };
      return App.sheet("أمر تشغيل " + x.code, [dt([["التاريخ", x.out_date], ["العربية", App.veh(x.vehicle_id).name + " (" + App.veh(x.vehicle_id).code + ")"], ["السواق", App.emp(x.driver_id).name], ["جمالون", x.with_crane ? "نعم" : "لا"]]),
        el("table", { "class": "doc lines" }, [el("thead", null, [el("tr", null, ["م", "الأوردر", "العميل", "الاستلام", "التسليم", "البضاعة", "الدفع"].map(function (h) { return el("th", null, [h]); }))]),
          el("tbody", null, os.map(function (o) { return el("tr", null, [App.td(o.seq), App.td(o.order_no), App.td(App.cust(o.customer_id).name), App.td(chain(o, "pickup")), App.td(chain(o, "delivery")), App.td(o.cargo),
            App.td(App.PAY[o.pay_method] + (o.pay_method === "cash" ? " " + C.money(o.cash_to_collect || o.price) : ""))]); }))])]);
    });
    if (kind === "statement" || kind === "custreport") {
      var c = App.cust(id), from = q.from || C.month() + "-01", to = q.to || C.today();
      return Promise.all([a.list("orders", { eq: { customer_id: id }, order: "order_date" }), a.list("outings", {}),
        App.perm("payments", "select") ? a.list("payments", { eq: { customer_id: id }, order: "pay_date" }) : Promise.resolve([])]).then(function (r) {
        var om = {}; r[1].forEach(function (x) { om[x.id] = x; });
        var orders = r[0].filter(function (o) { return o.status !== "ملغي" && o.order_date >= from && o.order_date <= to; });
        if (kind === "custreport") {
          var T = { p: 0, w: 0, t: 0, f: 0, tot: 0 };
          var rows = orders.map(function (o) { var x = om[o.outing_id] || {}, v = App.veh(x.vehicle_id), tot = App.due(o);
            T.p += +o.price; T.w += +o.waiting_charge; T.t += +o.toll_amount; T.f += +o.fines_amount; T.tot += tot;
            return el("tr", null, [App.td(o.order_date), App.td(o.order_no + " / " + o.invoice_no), App.td(o.cargo), App.td(o.pickup_place + " ← " + o.delivery_place),
              App.td(v.name + " (" + v.kind + ")"), App.td(App.emp(x.driver_id).name), App.td(C.money(o.toll_amount)), App.td(C.money(o.fines_amount)), App.td(o.waiting_minutes + " د"), App.td(C.money(tot))]); });
          return App.sheet("تقرير مفصل بشغل العميل", [dt([["العميل", c.name + " (" + c.code + ")"], ["الفترة", from + " إلى " + to], ["عدد الأوردرات", String(orders.length)]]),
            el("table", { "class": "doc lines small" }, [el("thead", null, [el("tr", null, ["التاريخ", "الأوردر / الفاتورة", "البضاعة", "من ← إلى", "العربية", "السواق", "الكارتة", "المخالفات", "الانتظار", "إجمالي الرحلة"].map(function (h) { return el("th", null, [h]); }))]),
              el("tbody", null, rows), el("tfoot", null, [el("tr", null, [el("td", { colspan: 6 }, ["الإجمالي"]), App.td(C.money(T.t)), App.td(C.money(T.f)), el("td"), App.td(C.money(T.tot))])])])], { wide: true });
        }
        var pays = r[2].filter(function (p2) { return p2.cheque_status !== "مرتد"; });
        var before = r[0].filter(function (o) { return o.status !== "ملغي" && o.order_date < from; }).reduce(function (s, o) { return s + App.due(o); }, 0)
          - pays.filter(function (p2) { return p2.pay_date < from; }).reduce(function (s, p2) { return s + +p2.amount; }, 0);
        var moves = orders.map(function (o) { var x = om[o.outing_id] || {}; return { d: o.order_date, doc: o.order_no + " / " + o.invoice_no, desc: o.cargo + " — " + o.pickup_place + " ← " + o.delivery_place + " — " + App.veh(x.vehicle_id).name + " / " + App.emp(x.driver_id).name, dr: App.due(o), cr: 0 }; })
          .concat(pays.filter(function (p2) { return p2.pay_date >= from && p2.pay_date <= to; }).map(function (p2) { return { d: p2.pay_date, doc: p2.code, desc: "دفعة " + App.PAY[p2.method] + (p2.method === "cheque" ? " رقم " + p2.cheque_no + " (" + p2.cheque_status + ")" : ""), dr: 0, cr: +p2.amount }; }))
          .sort(function (x, y) { return x.d < y.d ? -1 : x.d > y.d ? 1 : 0; });
        var bal = before, TD = 0, TC = 0;
        var rows2 = [el("tr", { "class": "sub" }, [el("td", { colspan: 5 }, ["رصيد أول المدة"]), App.td(C.money(bal))])].concat(moves.map(function (m) { bal += m.dr - m.cr; TD += m.dr; TC += m.cr;
          return el("tr", null, [App.td(m.d), App.td(m.doc), App.td(m.desc), App.td(m.dr ? C.money(m.dr) : ""), App.td(m.cr ? C.money(m.cr) : ""), App.td(C.money(bal))]); }));
        return App.sheet("كشف حساب عميل", [dt([["العميل", c.name + " (" + c.code + ")"], ["الفترة", from + " إلى " + to], ["عدد الأوردرات", String(orders.length)]]),
          el("table", { "class": "doc lines small" }, [el("thead", null, [el("tr", null, ["التاريخ", "المستند", "البيان (البضاعة — من فين لفين — العربية والسواق)", "مدين", "دائن", "الرصيد"].map(function (h) { return el("th", null, [h]); }))]),
            el("tbody", null, rows2), el("tfoot", null, [el("tr", null, [el("td", { colspan: 3 }, ["الإجمالي ورصيد آخر المدة"]), App.td(C.money(TD)), App.td(C.money(TC)), App.td(C.money(bal))])])]),
          el("p", { "class": "muted small" }, ["الشيكات المرتدة لا تُحسب. الشيكات تحت التحصيل محسوبة كدفعات ومكتوب حالتها."])], { wide: true });
      });
    }
    if (kind === "payroll") return Promise.all([a.list("payroll_periods", { eq: { id: id } }), a.list("payroll_lines", { eq: { period_id: id }, order: "employee_id" })]).then(function (r) {
      var per = r[0][0];
      return App.sheet("كشف مرتبات شهر " + per.month, [dt([["الحالة", per.status], ["ملاحظة المدير", per.manager_note]]),
        el("table", { "class": "doc lines" }, [el("thead", null, [el("tr", null, ["الموظف", "الوظيفة", "المرتب", "الحوافز", "الخصومات", "خصم العهدة", "الصافي", "التوقيع"].map(function (h) { return el("th", null, [h]); }))]),
          el("tbody", null, r[1].map(function (l) { return el("tr", null, [App.td(App.emp(l.employee_id).name), App.td(App.emp(l.employee_id).job), App.td(C.money(l.base_salary)), App.td(C.money(l.incentives)),
            App.td(C.money(l.deductions)), App.td(C.money(l.custody_deducted)), App.td(C.money(l.net)), el("td")]); }))]),
        el("table", { "class": "doc sign" }, [el("tbody", null, [el("tr", null, [el("th", null, ["المحاسب"]), el("td"), el("th", null, ["اعتماد المدير"]), el("td")])])])]);
    });
    if (kind === "employee") return Promise.all([a.list("employee_moves", { eq: { employee_id: id }, order: "mv_date" }), a.list("outings", { eq: { driver_id: id }, order: "out_date" })]).then(function (r) {
      var e = App.emp(id), custody = 0;
      return App.sheet("كشف حساب موظف", [dt([["الموظف", e.name + " (" + e.code + ")"], ["الوظيفة", e.job]]),
        el("h3", null, ["الخصومات والحوافز والعهد"]),
        el("table", { "class": "doc lines" }, [el("thead", null, [el("tr", null, ["التاريخ", "الشهر", "النوع", "المبلغ", "السبب", "رصيد العهدة"].map(function (h) { return el("th", null, [h]); }))]),
          el("tbody", null, r[0].map(function (m) { if (m.kind === "custody_out") custody += +m.amount; if (m.kind === "custody_settle") custody -= +m.amount;
            return el("tr", null, [App.td(m.mv_date), App.td(m.month), App.td(App.MOVE[m.kind]), App.td(C.money(m.amount)), App.td(m.reason), App.td(C.money(custody))]); }))]),
        e.job === "سواق" ? el("h3", null, ["أوامر التشغيل اللي طلعها (" + r[1].length + ")"]) : null,
        e.job === "سواق" ? el("table", { "class": "doc lines" }, [el("thead", null, [el("tr", null, ["أمر التشغيل", "التاريخ", "العربية"].map(function (h) { return el("th", null, [h]); }))]),
          el("tbody", null, r[1].map(function (x) { return el("tr", null, [App.td(x.code), App.td(x.out_date), App.td(App.veh(x.vehicle_id).name)]); }))]) : null]);
    });
    if (kind === "report") { var tt = q.t || "customers", fr = q.from || (C.month() + "-01"), to2 = q.to || C.today();
      return App.reportData(tt, fr, to2, q.m || "").then(function (d) {
        return App.sheet(d.title, [el("p", null, ["الفترة: من " + fr + " إلى " + to2]), App.reportTable(d), d.note ? el("p", { "class": "small" }, [d.note]) : null], { wide: true }); }); }
    if (kind === "cheques") return a.list("payments", { eq: { method: "cheque", cheque_status: "تحت التحصيل" }, order: "cheque_due" }).then(function (list) {
      return App.sheet("الشيكات تحت التحصيل", [el("table", { "class": "doc lines" }, [el("thead", null, [el("tr", null, ["العميل", "رقم الشيك", "البنك", "المبلغ", "تاريخ التحصيل"].map(function (h) { return el("th", null, [h]); }))]),
        el("tbody", null, list.map(function (x) { return el("tr", null, [App.td(App.cust(x.customer_id).name), App.td(x.cheque_no), App.td(x.cheque_bank), App.td(C.money(x.amount)), App.td(x.cheque_due)]); }))])]);
    });
    if (kind === "vehicles") { var month = q.month || C.month();
      return Promise.all([a.list("vehicle_events", { gte: { ev_date: month + "-01" } }), a.list("outings", { gte: { out_date: month + "-01" } }), a.list("orders", { gte: { order_date: C.addDays(month + "-01", -5) } })]).then(function (r) {
        return App.sheet("تقرير العربيات — " + month, [el("table", { "class": "doc lines small" }, [el("thead", null, [el("tr", null, ["العربية", "أوامر التشغيل", "كم", "السولار", "زيت وصيانة", "كارتة ومخالفات", "الإيراد", "التكلفة", "الربح"].map(function (h) { return el("th", null, [h]); }))]),
          el("tbody", null, App.cache.vehicles.map(function (v) { var s = App.vehicleMonth(v, month, r[0].filter(function (e) { return e.vehicle_id === v.id; }), r[1], r[2]);
            return el("tr", null, [App.td(v.name), App.td(s.trips), App.td(C.int(s.km)), App.td(C.money(s.fuel)), App.td(C.money(s.oil + s.maint)), App.td(C.money(s.toll + s.fines)), App.td(C.money(s.rev)), App.td(C.money(s.cost)), App.td(C.money(s.profit))]); }))])], { wide: true });
      }); }
    throw new Error("مستند غير معروف");
  };
})(window);
