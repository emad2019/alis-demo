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
          orders.forEach(function (o) { var t = +o.price + +o.waiting_charge;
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
    var rev = os.reduce(function (s, o) { return s + +o.price + +o.waiting_charge; }, 0), toll = os.reduce(function (s, o) { return s + +o.toll_amount; }, 0),
      fines = os.reduce(function (s, o) { return s + +o.fines_amount; }, 0);
    var fuel = sum("fuel"), oil = sum("oil"), maint = sum("maintenance"), fixed = +v.fixed_monthly || 0;
    var cost = fuel + oil + maint + toll + fines + fixed;
    return { km: km, liters: sum("fuel", "liters"), fuel: fuel, oil: oil, maint: maint, toll: toll, fines: fines, fixed: fixed, trips: outs.length, orders: os.length,
      rev: rev, cost: cost, profit: rev - cost, cpk: km ? cost / km : 0, oilDates: ev.filter(function (e) { return e.kind === "oil"; }).map(function (e) { return e.ev_date; }) };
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
        if (!C.confirm("حذف العربية " + v.name + " نهائيًا؟ (مش هينفع لو ليها طلعات أو سجلات)")) return;
        a.remove("vehicles", { id: id }).then(function () { C.toast("تم الحذف"); App.loadCache().then(function () { App.go("vehicles"); }); }).catch(function () { C.toast("مش هينفع تتحذف لأن ليها طلعات أو سجلات. غيّر حالتها لـ «متوقفة».", "err"); }); }, "dangerbtn"));
      var mf = el("form", { "class": "filters" }, [el("label", null, ["الشهر ", el("input", { type: "month", name: "m", value: month })]), el("button", { type: "submit" }, ["عرض"])]);
      mf.addEventListener("submit", function (e) { e.preventDefault(); App.go("vehicle/" + id + "?month=" + mf.elements.m.value); });
      var fin = App.perm("payments", "select") && App.perm("vehicle_events", "insert");
      App.page(v.name + " (" + v.code + ")", actions, [el("div", { "class": "kvs panel" }, [App.kv("النوع", v.kind), App.kv("انتهاء الترخيص", v.license_expiry), App.kv("جمالون", v.has_crane ? "نعم" : "لا"), App.kv("الحالة", App.badge(v.status))]),
        mf, App.panel("حساب العربية لشهر " + month, [el("div", { "class": "kvs" }, [App.kv("الكيلومترات (من العداد)", C.int(s.km) + " كم"), App.kv("عدد الطلعات / الأوردرات", s.trips + " / " + s.orders),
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
          MA ? App.kv("المرتب الشهري", C.money(sal ? sal.base_salary : 0)) : null, MA ? App.kv("رصيد العهدة", C.money(custody)) : null, e.job === "سواق" ? App.kv("عدد الطلعات", String(outs.length)) : null]),
          MA ? App.panel("الخصومات والحوافز والعهد", [App.table(["التاريخ", "الشهر", "النوع", "المبلغ", "السبب"], moves.map(function (m) {
            return el("tr", null, [App.td(m.mv_date, "n"), App.td(m.month, "n"), App.td(App.MOVE[m.kind]), App.td(C.money(m.amount), "n"), App.td(m.reason)]); }))]) : null,
          e.job === "سواق" ? App.panel("المشاوير اللي طلعها", [App.table(["الطلعة", "التاريخ", "العربية"], outs.map(function (x) {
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
  R.reports = function (p, q) {
    var month = q.month || C.month(), a = App.api;
    return Promise.all([a.list("vehicle_events", { gte: { ev_date: month + "-01" } }), a.list("outings", { gte: { out_date: month + "-01" } }),
      a.list("orders", { gte: { order_date: C.addDays(month + "-01", -5) } })]).then(function (r) {
      var T = { km: 0, rev: 0, cost: 0 };
      var rows = App.cache.vehicles.map(function (v) { var s = App.vehicleMonth(v, month, r[0].filter(function (e) { return e.vehicle_id === v.id; }), r[1], r[2]);
        T.km += s.km; T.rev += s.rev; T.cost += s.cost;
        return el("tr", null, [el("td", null, [App.link("#vehicle/" + v.id + "?month=" + month, v.name)]), App.td(String(s.trips), "n"), App.td(C.int(s.km), "n"), App.td(C.money(s.fuel), "n"),
          App.td(C.money(s.oil + s.maint), "n"), App.td(C.money(s.toll + s.fines), "n"), App.td(C.money(s.rev), "n"), App.td(C.money(s.cost), "n"),
          App.td(C.money(s.profit), "n " + (s.profit < 0 ? "neg" : "")), App.td(C.money(s.cpk), "n")]); });
      var mf = el("form", { "class": "filters" }, [el("label", null, ["الشهر ", el("input", { type: "month", name: "m", value: month })]), el("button", { type: "submit" }, ["عرض"])]);
      mf.addEventListener("submit", function (e) { e.preventDefault(); App.go("reports?month=" + mf.elements.m.value); });
      var cs = el("form", { "class": "filters" }, [el("select", { name: "c", "aria-label": "العميل" }, [el("option", { value: "" }, ["— اختر العميل —"])].concat(App.cache.customers.map(function (c) { return el("option", { value: c.id }, [c.name]); }))),
        el("label", null, ["من ", el("input", { type: "date", name: "f", value: month + "-01" })]), el("label", null, ["إلى ", el("input", { type: "date", name: "t", value: C.today() })]),
        el("button", { type: "submit", name: "k", value: "statement" }, ["كشف حساب"]), el("button", { type: "button", on: { click: function () { if (cs.elements.c.value) App.go("print/custreport/" + cs.elements.c.value + "?from=" + cs.elements.f.value + "&to=" + cs.elements.t.value); } } }, ["التقرير المفصل"])]);
      cs.addEventListener("submit", function (e) { e.preventDefault(); if (cs.elements.c.value) App.go("print/statement/" + cs.elements.c.value + "?from=" + cs.elements.f.value + "&to=" + cs.elements.t.value); });
      App.page("التقارير", [App.link("#print/vehicles?month=" + month, "طباعة تقرير العربيات", "btn")], [
        App.panel("كشف حساب وتقرير مفصل لعميل", [cs]), mf,
        App.panel("حساب كل عربية لشهر " + month, [App.table(["العربية", "الطلعات", "كم", "السولار", "زيت وصيانة", "كارتة ومخالفات", "الإيراد", "التكلفة", "الربح", "تكلفة الكيلو"], rows,
          el("tr", null, [el("td", { colspan: 2 }, ["الإجمالي"]), App.td(C.int(T.km), "n"), el("td", { colspan: 3 }), App.td(C.money(T.rev), "n"), App.td(C.money(T.cost), "n"), App.td(C.money(T.rev - T.cost), "n"), el("td")]))]),
        App.panel("الشيكات", [App.link("#cheques", "قايمة الشيكات اللي لسه ما اتحصلتش")])]);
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
  var PERM_T = [["orders", "الأوردرات"], ["outings", "الطلعات"], ["order_photos", "صور الأوردرات", "sid"], ["order_events", "سجل حالات الأوردر", "s"],
    ["customers", "العملاء"], ["payments", "المدفوعات والشيكات"], ["payment_allocations", "توزيع المدفوعات على الأوردرات"],
    ["vehicles", "العربيات"], ["vehicle_events", "سجل العربيات (سولار، زيت، عداد، صيانة)"], ["employees", "الموظفين"],
    ["employee_salaries", "المرتب الأساسي"], ["employee_moves", "الخصومات والحوافز والعُهد"], ["payroll_periods", "كشوف المرتبات الشهرية"],
    ["payroll_lines", "تفاصيل المرتبات"], ["audit_log", "سجل التعديلات", "s"], ["settings", "الإعدادات", "su"]];
  var PERM_R = ["manager", "accountant", "maintenance", "service"], PERM_C = [["select", "عرض", "s"], ["insert", "إضافة", "i"], ["update", "تعديل", "u"], ["delete", "حذف", "d"]];
  R.perms = function (p, q) {
    if (App.realRole !== "admin") throw new Error("مصفوفة الصلاحيات للأدمن فقط");
    var sel = (q && q.role) || "";
    return App.api.list("role_perms").then(function (rows) {
      var have = {}; rows.forEach(function (r) { have[r.role + ":" + r.tbl + ":" + r.cmd] = true; });
      var roleSel = el("select", { on: { change: function () { App.go("perms?role=" + this.value); } } },
        PERM_R.map(function (r) { return el("option", { value: r }, [App.ROLES[r]]); }));
      var role = PERM_R.indexOf(sel) >= 0 ? sel : "accountant"; roleSel.value = role;
      var toggle = function (t, c, on, box) {
        box.disabled = true;
        var pr = on ? App.api.insert("role_perms", { role: role, tbl: t, cmd: c }) : App.api.remove("role_perms", { role: role, tbl: t, cmd: c });
        pr.then(function () { C.toast("تم حفظ الصلاحية"); }, function (e) { box.checked = !on; C.toast(C.errMsg(e), "err"); }).then(function () { box.disabled = false; });
      };
      var body = PERM_T.map(function (t) {
        var only = t[2] ? t[2].replace(/ /g, "") : "siud";
        return el("tr", null, [App.td(t[1])].concat(PERM_C.map(function (c) {
          if (only.indexOf(c[2]) < 0) return App.td("—");
          var box = el("input", { type: "checkbox", "aria-label": t[1] + " - " + c[1] });
          box.checked = !!have[role + ":" + t[0] + ":" + c[0]];
          box.addEventListener("change", function () { toggle(t[0], c[0], box.checked, box); });
          return el("td", { "class": "c" }, [box]);
        })));
      });
      App.page("مصفوفة الصلاحيات", [], [
        el("div", { "class": "filters" }, [el("label", null, ["الصلاحية: ", roleSel])]),
        App.table(["الشاشة / البيانات"].concat(PERM_C.map(function (c) { return c[1]; })), body),
        App.panel("قواعد ثابتة (مابتتغيرش من هنا)", [el("ul", null, [
          el("li", null, ["اعتماد المرتبات أو رفضها، وإلغاء الأوردر أو إعادة فتحه: للأدمن والمالك/المدير."]),
          el("li", null, ["الحالة مابتتغيرش من غير صورتها، والأوردر مابيتقفلش من غير سداد كامل وصور الكارتة والمخالفات."]),
          el("li", null, ["إدارة المستخدمين: الأدمن والمالك/المدير، ومحدش غير الأدمن يلمس حساب الأدمن."]),
          el("li", null, ["التعديل بيتطبق على المستخدم من أول ما يفتح السيستم تاني."])])])]);
    });
  };
  R.audit = function () {
    if (!App.perm("audit_log", "select")) throw new Error("ليس لديك صلاحية سجل التعديلات");
    var T = { orders: "أوردر", outings: "طلعة", payments: "دفعة", payment_allocations: "توزيع دفعة", customers: "عميل", vehicles: "عربية", vehicle_events: "سجل عربية",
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
      { name: "cheque_alert_days", label: "تنبيه الشيك قبل ميعاده بكام يوم", type: "number", min: 1, max: 30, step: 1 }], s, function (d) {
      return Object.keys(d).reduce(function (pr, k) { return pr.then(function () { return App.api.update("settings", { key: k }, { value: d[k] === null ? "" : String(d[k]) }); }); }, Promise.resolve())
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
      "order_events", "payments", "payment_allocations", "settings", "profiles"];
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
    var s = App.cache.settings, m = C.clear(document.getElementById("main"));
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
            ["الكارتة / المخالفات", C.money(o.toll_amount) + " / " + C.money(o.fines_amount)], ["إجمالي الرحلة", C.money(+o.price + +o.waiting_charge)], ["طريقة الدفع", App.PAY[o.pay_method]], ["الحالة", o.status]])]), locs])]);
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
      return App.sheet("أمر طلعة " + x.code, [dt([["التاريخ", x.out_date], ["العربية", App.veh(x.vehicle_id).name + " (" + App.veh(x.vehicle_id).code + ")"], ["السواق", App.emp(x.driver_id).name], ["جمالون", x.with_crane ? "نعم" : "لا"]]),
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
          var rows = orders.map(function (o) { var x = om[o.outing_id] || {}, v = App.veh(x.vehicle_id), tot = +o.price + +o.waiting_charge;
            T.p += +o.price; T.w += +o.waiting_charge; T.t += +o.toll_amount; T.f += +o.fines_amount; T.tot += tot;
            return el("tr", null, [App.td(o.order_date), App.td(o.order_no + " / " + o.invoice_no), App.td(o.cargo), App.td(o.pickup_place + " ← " + o.delivery_place),
              App.td(v.name + " (" + v.kind + ")"), App.td(App.emp(x.driver_id).name), App.td(C.money(o.toll_amount)), App.td(C.money(o.fines_amount)), App.td(o.waiting_minutes + " د"), App.td(C.money(tot))]); });
          return App.sheet("تقرير مفصل بشغل العميل", [dt([["العميل", c.name + " (" + c.code + ")"], ["الفترة", from + " إلى " + to], ["عدد الأوردرات", String(orders.length)]]),
            el("table", { "class": "doc lines small" }, [el("thead", null, [el("tr", null, ["التاريخ", "الأوردر / الفاتورة", "البضاعة", "من ← إلى", "العربية", "السواق", "الكارتة", "المخالفات", "الانتظار", "إجمالي الرحلة"].map(function (h) { return el("th", null, [h]); }))]),
              el("tbody", null, rows), el("tfoot", null, [el("tr", null, [el("td", { colspan: 6 }, ["الإجمالي"]), App.td(C.money(T.t)), App.td(C.money(T.f)), el("td"), App.td(C.money(T.tot))])])])], { wide: true });
        }
        var pays = r[2].filter(function (p2) { return p2.cheque_status !== "مرتد"; });
        var before = r[0].filter(function (o) { return o.status !== "ملغي" && o.order_date < from; }).reduce(function (s, o) { return s + +o.price + +o.waiting_charge; }, 0)
          - pays.filter(function (p2) { return p2.pay_date < from; }).reduce(function (s, p2) { return s + +p2.amount; }, 0);
        var moves = orders.map(function (o) { var x = om[o.outing_id] || {}; return { d: o.order_date, doc: o.order_no + " / " + o.invoice_no, desc: o.cargo + " — " + o.pickup_place + " ← " + o.delivery_place + " — " + App.veh(x.vehicle_id).name + " / " + App.emp(x.driver_id).name, dr: +o.price + +o.waiting_charge, cr: 0 }; })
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
        e.job === "سواق" ? el("h3", null, ["المشاوير اللي طلعها (" + r[1].length + ")"]) : null,
        e.job === "سواق" ? el("table", { "class": "doc lines" }, [el("thead", null, [el("tr", null, ["الطلعة", "التاريخ", "العربية"].map(function (h) { return el("th", null, [h]); }))]),
          el("tbody", null, r[1].map(function (x) { return el("tr", null, [App.td(x.code), App.td(x.out_date), App.td(App.veh(x.vehicle_id).name)]); }))]) : null]);
    });
    if (kind === "cheques") return a.list("payments", { eq: { method: "cheque", cheque_status: "تحت التحصيل" }, order: "cheque_due" }).then(function (list) {
      return App.sheet("الشيكات تحت التحصيل", [el("table", { "class": "doc lines" }, [el("thead", null, [el("tr", null, ["العميل", "رقم الشيك", "البنك", "المبلغ", "تاريخ التحصيل"].map(function (h) { return el("th", null, [h]); }))]),
        el("tbody", null, list.map(function (x) { return el("tr", null, [App.td(App.cust(x.customer_id).name), App.td(x.cheque_no), App.td(x.cheque_bank), App.td(C.money(x.amount)), App.td(x.cheque_due)]); }))])]);
    });
    if (kind === "vehicles") { var month = q.month || C.month();
      return Promise.all([a.list("vehicle_events", { gte: { ev_date: month + "-01" } }), a.list("outings", { gte: { out_date: month + "-01" } }), a.list("orders", { gte: { order_date: C.addDays(month + "-01", -5) } })]).then(function (r) {
        return App.sheet("تقرير العربيات — " + month, [el("table", { "class": "doc lines small" }, [el("thead", null, [el("tr", null, ["العربية", "الطلعات", "كم", "السولار", "زيت وصيانة", "كارتة ومخالفات", "الإيراد", "التكلفة", "الربح"].map(function (h) { return el("th", null, [h]); }))]),
          el("tbody", null, App.cache.vehicles.map(function (v) { var s = App.vehicleMonth(v, month, r[0].filter(function (e) { return e.vehicle_id === v.id; }), r[1], r[2]);
            return el("tr", null, [App.td(v.name), App.td(s.trips), App.td(C.int(s.km)), App.td(C.money(s.fuel)), App.td(C.money(s.oil + s.maint)), App.td(C.money(s.toll + s.fines)), App.td(C.money(s.rev)), App.td(C.money(s.cost)), App.td(C.money(s.profit))]); }))])], { wide: true });
      }); }
    throw new Error("مستند غير معروف");
  };
})(window);
