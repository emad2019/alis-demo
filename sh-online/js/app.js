/* سيستم المتحدة SH للنقل - الواجهة الرئيسية (System by KAYAN CO.) */
(function (W) {
  "use strict";
  var C = W.C, el = C.el;
  var App = W.App = {
    api: null, me: null, role: null, cache: { customers: [], vehicles: [], employees: [], settings: {} }, live: false,
    ROLES: { admin: "الأدمن", manager: "المالك / المدير", accountant: "المحاسب", maintenance: "مدير الصيانة", service: "مسؤول الحركة / خدمة العملاء" },
    PAY: { cash: "كاش", instapay: "إنستاباي", wallet: "محفظة إلكترونية", cheque: "شيك", bank: "تحويل بنكي" },
    STATUS: ["لسه مطلعش", "في الطريق", "اتسلم", "مقفول", "ملغي"],
    PHOTO: { loading: "صورة التحميل", delivery: "صورة التسليم", payment: "صورة الدفع", toll: "صورة الكارتة", fine: "صورة المخالفة", other: "صورة أخرى" }
  };
  App.markEl = function () { return el("img", { "class": "mark", src: (W.SH_BRAND || {}).mark || "", alt: "SH" }); };
  App.can = function () { return Array.prototype.indexOf.call(arguments, App.role) >= 0; };
  App.perm = function (t, c) { return App.realRole === "admin" || !!(App.perms && App.perms[t + ":" + c]); };
  App.cust = function (id) { return App.cache.customers.find(function (c) { return c.id === id; }) || { name: "—", code: "" }; };
  App.veh = function (id) { return App.cache.vehicles.find(function (v) { return v.id === id; }) || { name: "—", code: "" }; };
  App.emp = function (id) { return App.cache.employees.find(function (e) { return e.id === id; }) || { name: "—", code: "" }; };
  App.drivers = function () { return App.cache.employees.filter(function (e) { return e.job === "سواق" && e.active; }); };

  // ---------- عناصر متكررة ----------
  App.badge = function (s, extra) {
    var m = { "لسه مطلعش": "st-plan", "في الطريق": "st-run", "اتسلم": "st-deliv", "مقفول": "st-done", "ملغي": "st-cancel",
      "تحت التحصيل": "st-warn", "اتحصل": "st-done", "مرتد": "st-cancel", "مفتوح": "st-plan", "مرسل للمدير": "st-warn", "معتمد": "st-done", "مرفوض": "st-cancel",
      "متاحة": "st-done", "في مشوار": "st-run", "في الصيانة": "st-warn", "متوقفة": "st-cancel" };
    return el("span", { "class": "badge " + (m[s] || "st-plan") }, [s + (extra ? " " + extra : "")]);
  };
  App.statusText = function (o) {
    if (o.status === "في الطريق") return "في الطريق لتسليم الشحنة لـ " + o.delivery_place;
    if (o.status === "اتسلم") return "اتسلّم لـ " + o.delivery_place;
    return o.status;
  };
  App.table = function (head, rows, foot) {
    if (!rows.length) return el("p", { "class": "empty" }, ["لا توجد بيانات."]);
    return el("div", { "class": "tablewrap" }, [el("table", null, [
      el("thead", null, [el("tr", null, head.map(function (h) { return el("th", null, [h]); }))]),
      el("tbody", null, rows), foot ? el("tfoot", null, [foot]) : null])]);
  };
  App.td = function (v, cls) { return el("td", cls ? { "class": cls } : null, [v === null || v === undefined || v === "" ? "—" : v]); };
  App.kv = function (label, value) { return el("div", { "class": "kv" }, [el("span", null, [label]), el("b", null, [value === null || value === undefined || value === "" ? "—" : value])]); };
  App.panel = function (title, kids, cls) { return el("section", { "class": "panel " + (cls || "") }, [title ? el("h2", null, [title]) : null].concat(kids)); };
  App.link = function (href, text, cls) { return el("a", { href: href, "class": cls || null }, [text]); };
  App.btn = function (text, fn, cls) { return el("button", { type: "button", "class": cls || "", on: { click: fn } }, [text]); };
  App.page = function (title, actions, kids) {
    var mm = document.getElementById("main"); if (!mm) return; // الشاشة اتقفلت (خروج) قبل ما البيانات توصل
    var m = C.clear(mm);
    m.appendChild(el("div", { "class": "titlebar" }, [el("h1", null, [title]), el("div", { "class": "actions" }, actions || [])]));
    (kids || []).forEach(function (k) { if (k) m.appendChild(k); });
    return m;
  };
  App.loading = function () { if (!document.getElementById("main")) return; C.clear(document.getElementById("main")).appendChild(el("p", { "class": "empty" }, ["جاري التحميل..."])); };
  App.opts = function (list, label) { return list.map(function (x) { return [x.id, label ? label(x) : x.name]; }); };

  // ---------- القائمة ----------
  var ALLR = ["manager", "accountant", "maintenance", "service"], MAS = ["manager", "accountant", "service"], MA = ["manager", "accountant"];
  var NAV = [["dash", "لوحة التحكم", ALLR], ["التشغيل", null, ALLR], ["orders", "الأوردرات", ALLR], ["new-order", "أوردر جديد", ["manager", "service"]],
    ["outings", "أوامر التشغيل ورسائل الواتساب", ALLR], ["العملاء والحسابات", null, ALLR], ["customers", "العملاء", ALLR],
    ["payments", "المدفوعات", MAS], ["cheques", "الشيكات تحت التحصيل", MA], ["العربيات والموظفين", null, ALLR],
    ["vehicles", "العربيات والصيانة", ALLR], ["employees", "الموظفين", ALLR], ["payroll", "المرتبات", MA],
    ["reports", "التقارير", MA], ["الإدارة", null, ["manager"]], ["users", "المستخدمين والصلاحيات", ["manager"]], ["perms", "مصفوفة الصلاحيات", ["manager"]],
    ["audit", "سجل التعديلات", ["manager"]], ["settings", "الإعدادات والنسخ الاحتياطي", ["manager"]]];
  var P = function (t, c) { return function () { return App.perm(t, c || "select"); }; };
  var NAVP = { orders: P("orders"), "new-order": P("orders", "insert"), outings: P("outings"), customers: P("customers"),
    payments: P("payments"), cheques: function () { return App.perm("payments", "update"); }, vehicles: P("vehicles"), employees: P("employees"),
    payroll: P("payroll_periods"), reports: function () { return App.perm("payments") || App.perm("payroll_periods"); },
    users: function () { return App.canUsers; }, perms: function () { return App.realRole === "admin"; },
    audit: P("audit_log"), settings: P("settings", "update") };
  var anyOf = function (keys) { return function () { return keys.some(function (k) { return NAVP[k] ? NAVP[k]() : true; }); }; };
  var NAVG = { "التشغيل": anyOf(["orders", "outings"]), "العملاء والحسابات": anyOf(["customers", "payments", "cheques"]),
    "العربيات والموظفين": anyOf(["vehicles", "employees", "payroll", "reports"]), "الإدارة": anyOf(["users", "perms", "audit", "settings"]) };
  App.buildNav = function () {
    var nav = C.clear(document.getElementById("snav"));
    NAV.forEach(function (n) {
      var ok = n[1] === null ? NAVG[n[0]]() : NAVP[n[0]] ? NAVP[n[0]]() : true;
      if (!ok) return;
      nav.appendChild(n[1] === null ? el("div", { "class": "nav-group" }, [n[0]]) : el("a", { href: "#" + n[0], "data-v": n[0] }, [n[1]]));
    });
  };

  // ---------- الموجّه ----------
  App.routes = {};
  App.go = function (h) { if (location.hash === "#" + h) App.render(); else location.hash = h; };
  App.render = function () {
    if (!App.me || !document.getElementById("main")) return;
    var h = (location.hash || "#dash").slice(1), parts = h.split("?")[0].split("/"), q = {};
    (h.split("?")[1] || "").split("&").forEach(function (p) { var kv = p.split("="); if (kv[0]) q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ""); });
    var name = parts[0] || "dash";
    document.body.classList.toggle("print", name === "print");
    document.querySelectorAll("#snav a").forEach(function (a) { a.className = a.getAttribute("data-v") === (App.navAlias[name] || name) ? "cur" : ""; });
    var nw = document.querySelector("details.navwrap");
    if (nw && W.matchMedia("screen and (max-width:900px)").matches) nw.removeAttribute("open");
    App.dirty = false;
    var fn = App.routes[name] || App.routes.dash;
    App.loading();
    new Promise(function (res) { res(fn(parts.slice(1), q)); }).then(function () { C.signSheets(); }).catch(function (e) {
      App.page("تعذّر عرض الصفحة", [], [el("div", { "class": "flash err" }, [C.errMsg(e)])]);
    });
    W.scrollTo(0, 0);
  };
  App.navAlias = { order: "orders", outing: "outings", customer: "customers", vehicle: "vehicles", employee: "employees", "new-payment": "payments" };

  App.loadCache = function () {
    var a = App.api;
    return Promise.all([
      a.list("customers", { order: "name" }), a.list("vehicles", { order: "name" }), a.list("employees", { order: "id" }),
      a.list("settings", {})
    ]).then(function (r) {
      App.cache.customers = r[0]; App.cache.vehicles = r[1]; App.cache.employees = r[2];
      App.cache.settings = {}; r[3].forEach(function (s) { App.cache.settings[s.key] = s.value; });
    });
  };
  var refreshTimer = null;
  // نسخة الأدمن: من جهاز الإدارة (النسخة المستقلة) أو من اختصار الأدمن على سطح المكتب (اللينك + ?admin)
  try { if (/[?&]admin(=|&|$)/.test(location.search)) W.SH_ADMIN_COPY = true; } catch (e) {}
  // المستحق على العميل: السعر + الانتظار + الكارتة/المخالفات لو «على العميل»
  App.due = function (o) { return +o.price + +(o.waiting_charge || 0) + (o.toll_on_customer ? +(o.toll_amount || 0) : 0) + (o.fines_on_customer ? +(o.fines_amount || 0) : 0); };
  // مصروفات علينا (داخل التكلفة)
  App.ownExp = function (o) { return (o.toll_on_customer ? 0 : +(o.toll_amount || 0)) + (o.fines_on_customer ? 0 : +(o.fines_amount || 0)); };
  // الوقت بصباحًا/مساءً
  App.timeAr = function (iso) {
    if (!iso) return ""; var d = new Date(iso); if (isNaN(d)) return "";
    var h = d.getHours(), m = d.getMinutes(), pm = h >= 12, h12 = h % 12 || 12;
    return h12 + ":" + (m < 10 ? "0" : "") + m + " " + (pm ? "مساءً" : "صباحًا");
  };
  App.dateTimeAr = function (iso) { if (!iso) return ""; var d = new Date(iso); if (isNaN(d)) return "";
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " الساعة " + App.timeAr(iso); };
  // تكلفة أمر التشغيل = (الكيلومترات ÷ استهلاك العربية) × سعر لتر السولار × المعامل
  App.outingCost = function (x) {
    var st = (App.cache && App.cache.settings) || {}, v = App.veh(x.vehicle_id) || {};
    var num = function (k, d) { var n = parseFloat(st[k]); return isFinite(n) && n > 0 ? n : d; };
    var km = null, src = "";
    if (x.odo_start != null && x.odo_end != null && +x.odo_end >= +x.odo_start && +x.odo_end > 0) { km = +x.odo_end - +x.odo_start; src = "من العداد"; }
    else if (x.trip_km != null && x.trip_km !== "") { km = +x.trip_km; src = "مكتوبة"; }
    var kml = v.kind === "جامبو" ? num("kml_jumbo", 6) : v.kind === "دبابة" ? num("kml_dababa", 10) : num("kml_other", 6);
    var price = num("fuel_price", 22.5), mult = num("cost_multiplier", 4);
    var liters = km ? km / kml : 0, fuel = liters * price;
    return { km: km || 0, src: src, kml: kml, liters: liters, price: price, fuel: fuel, mult: mult, cost: fuel * mult };
  };
  // التوضيحات والشرح بتظهر للأدمن بس
  App.hint = function (kids, cls) { return App.realRole === "admin" ? el("p", { "class": "muted " + (cls || "") }, kids) : null; };
  App.reloadPerms = function () {
    if (!App.me || App.realRole === "admin") return Promise.resolve();
    return App.api.list("role_perms", { eq: { role: App.realRole } }).then(function (rows) {
      App.perms = {}; rows.forEach(function (r) { App.perms[r.tbl + ":" + r.cmd] = true; });
    });
  };
  App.onChange = function (t) {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(function () {
      var p = /customers|vehicles|employees|settings|\*/.test(t) ? App.loadCache() : Promise.resolve();
      if (t === "*" || t === "role_perms") p = p.then(App.reloadPerms).then(function () { if (document.getElementById("snav")) App.buildNav(); });
      p.then(function () {
        if (document.querySelector(".modal-back") || App.dirty) { App.pending = true; App.showPending(); return; }
        if ((location.hash || "").indexOf("#print") === 0) return;
        App.render();
      });
    }, 400);
  };
  App.showPending = function () {
    var b = document.getElementById("pendingbar"); if (b) return;
    document.body.appendChild(el("button", { id: "pendingbar", type: "button", "class": "pendingbar", on: { click: function () { this.remove(); App.dirty = false; App.render(); } } },
      ["في تحديثات جديدة من جهاز تاني — اضغط لعرضها"]));
  };
  App.setLive = function (on) {
    App.live = on; var p = document.getElementById("livepill");
    if (p) { p.textContent = on ? "● متصل — التحديث لحظي" : "● غير متصل"; p.className = "livepill " + (on ? "on" : "off"); }
  };

  // ---------- الدخول ----------
  App.loginScreen = function (msg) {
    document.body.className = "bare";
    var root = C.clear(document.getElementById("app"));
    var box = el("main", { "class": "authbox" }, [el("div", { "class": "brand big" }, [App.markEl(), "المتحدة SH للنقل"])]);
    if (App.api.mode === "demo") {
      // اختيار الصلاحية من قائمة منسدلة؛ الأدمن بيظهر في نسخة التحكم بس
      var roles = Object.keys(App.ROLES).filter(function (r) { return r !== "admin" || W.SH_DEMO_ADMIN; });
      var sel = el("select", { id: "f_role", "aria-label": "الصلاحية" }, roles.map(function (r) { return el("option", { value: r }, [App.ROLES[r]]); }));
      var go = function () { var r = sel.value; try { sessionStorage.setItem("sh_demo_role", r); } catch (e) {} App.api.setRole(r); App.start(); };
      box.appendChild(el("h1", null, ["تسجيل الدخول"]));
      box.appendChild(el("div", { "class": "field" }, [el("label", { "for": "f_role" }, ["الدخول بصلاحية"]), sel]));
      box.appendChild(el("button", { type: "button", "class": "primary wide", on: { click: go } }, ["دخول"]));
    } else {
      box.appendChild(el("h1", null, ["تسجيل الدخول"]));
      if (msg) box.appendChild(el("div", { "class": "flash err", role: "alert" }, [msg]));
      var holder = el("div", null, [el("p", { "class": "muted" }, ["جاري تحميل المستخدمين..."])]);
      box.appendChild(holder);
      // الدخول باختيار الاسم من القائمة + كلمة السر. الإيميل مابيظهرش ومابيتطلبش
      App.api.rpc("login_users", { p_all: !!W.SH_ADMIN_COPY }).then(function (list) {
        C.clear(holder);
        if (!list || !list.length) throw new Error("no users");
        var opts = list.map(function (u) { return [u.id, u.name + " — " + (App.ROLES[u.role] || u.role)]; });
        var f = C.form([{ name: "uid", label: "المستخدم", type: "select", req: true, opts: opts },
          { name: "password", label: "كلمة السر", type: "password", req: true, maxlength: 128 }], {}, function (d) {
          return App.api.rpc("login_email", { p_id: d.uid, p_password: d.password }).then(function (email) {
            if (!email) throw new Error("كلمة السر غير صحيحة");
            return App.api.signIn(email, d.password);
          }).then(function () { try { localStorage.setItem("sh_last_user", d.uid); } catch (e) {} return App.start(); });
        }, "دخول");
        f.classList.add("auth"); f.elements.password.setAttribute("autocomplete", "current-password");
        try { var last = localStorage.getItem("sh_last_user"); if (last && list.some(function (u) { return u.id === last; })) f.elements.uid.value = last; } catch (e) {}
        holder.appendChild(f);
        if (W.SH_ADMIN_COPY) holder.appendChild(el("p", { "class": "muted small" }, ["نسيت كلمة السر؟ الأدمن أو المدير يعمل كلمة سر مؤقتة من «المستخدمين والصلاحيات»."]));
      }).catch(function () {
        // احتياطي: لو قائمة المستخدمين مش متاحة، الدخول بالإيميل
        C.clear(holder);
        var f = C.form([{ name: "email", label: "الإيميل", type: "email", req: true, maxlength: 120 },
          { name: "password", label: "كلمة السر", type: "password", req: true, maxlength: 128 }], {}, function (d) {
          return App.api.signIn(d.email, d.password).then(function () { return App.start(); });
        }, "دخول");
        f.classList.add("auth"); f.elements.password.setAttribute("autocomplete", "current-password");
        holder.appendChild(f);
      });
    }
    box.appendChild(el("p", { "class": "kayan-login", dir: "ltr" }, ["System by KAYAN CO."]));
    root.appendChild(box);
  };
  App.newPasswordScreen = function () {
    document.body.className = "bare";
    var root = C.clear(document.getElementById("app"));
    var box = el("main", { "class": "authbox" }, [el("div", { "class": "brand big" }, [App.markEl(), "المتحدة SH للنقل"]), el("h1", null, ["تعيين كلمة سر جديدة"])]);
    box.appendChild(C.form([{ name: "p1", label: "كلمة السر الجديدة (10 أحرف على الأقل، حروف وأرقام)", type: "password", req: true, maxlength: 128 },
      { name: "p2", label: "تأكيد كلمة السر", type: "password", req: true, maxlength: 128 }], {}, function (d) {
      var e = App.pwProblem(d.p1); if (e) throw new Error(e); if (d.p1 !== d.p2) throw new Error("كلمتا السر غير متطابقتين");
      return App.api.updatePassword(d.p1).then(function () { C.toast("تم تغيير كلمة السر"); location.hash = "dash"; return App.start(); });
    }, "حفظ كلمة السر"));
    box.appendChild(el("p", { "class": "kayan-login", dir: "ltr" }, ["System by KAYAN CO."]));
    root.appendChild(box);
  };
  App.pwProblem = function (p) {
    if (p.length < 10) return "كلمة السر لازم تكون 10 أحرف على الأقل";
    if (!/[A-Za-z\u0600-\u06FF]/.test(p) || !/[0-9]/.test(p)) return "كلمة السر لازم يكون فيها حروف وأرقام";
    if (/^(password|12345678|qwerty|admin)/i.test(p)) return "كلمة السر سهلة التخمين";
    return null;
  };

  App.shell = function () {
    document.body.className = "";
    var root = C.clear(document.getElementById("app"));
    root.appendChild(el("header", { "class": "top" }, [
      el("a", { "class": "brand", href: "#dash" }, [App.markEl(), App.cache.settings.company_name || "المتحدة SH للنقل"]),
      el("div", { "class": "userbox" }, [
        el("span", { id: "livepill", "class": "livepill " + (App.live ? "on" : "off") + (App.api.mode === "demo" && !(W.LiveDemo && W.LiveDemo.room) ? " hidden" : "") }, [App.live ? "● متصل — التحديث لحظي" : "● جاري الاتصال"]),
        el("span", null, [App.me.full_name || App.me.email]), el("span", { "class": "role" }, [App.ROLES[App.realRole] || ""]),
        App.api.mode === "online" ? App.btn("تغيير كلمة السر", function () { App.changePassword(); }, "linkbtn") : null,
        App.btn("خروج", function () { try { sessionStorage.removeItem("sh_demo_role"); } catch (e) {} App.api.signOut().then(function () { App.me = null; if (App.api.mode === "demo") App.loginScreen(); else location.reload(); }); }, "linkbtn")])]));
    root.appendChild(el("div", { "class": "shell" }, [
      el("details", { "class": "navwrap", open: true }, [el("summary", null, ["القائمة"]), el("nav", { id: "snav", "aria-label": "القائمة الرئيسية" })]),
      el("main", { id: "main" })]));
    App.buildNav();
  };
  App.changePassword = function () {
    var m = C.modal("تغيير كلمة السر", C.form([{ name: "p1", label: "كلمة السر الجديدة", type: "password", req: true, maxlength: 128 },
      { name: "p2", label: "تأكيد كلمة السر", type: "password", req: true, maxlength: 128 }], {}, function (d) {
      var e = App.pwProblem(d.p1); if (e) throw new Error(e); if (d.p1 !== d.p2) throw new Error("كلمتا السر غير متطابقتين");
      return App.api.updatePassword(d.p1).then(function () { m.close(); C.toast("تم تغيير كلمة السر"); });
    }, "تغيير كلمة السر"));
  };

  // أول دخول بكلمة سر مؤقتة: لازم يغيّرها
  App.firstPasswordScreen = function () {
    document.body.className = "bare";
    var root = C.clear(document.getElementById("app"));
    var box = el("main", { "class": "authbox" }, [el("div", { "class": "brand big" }, [App.markEl(), "المتحدة SH للنقل"]),
      el("h1", null, ["غيّر كلمة السر"]), el("p", { "class": "muted" }, ["دي أول مرة تدخل بكلمة السر المؤقتة. اكتب كلمة سر جديدة خاصة بيك (10 حروف على الأقل وفيها حروف وأرقام)."])]);
    box.appendChild(C.form([{ name: "p1", label: "كلمة السر الجديدة", type: "password", req: true, maxlength: 72 },
      { name: "p2", label: "تأكيد كلمة السر", type: "password", req: true, maxlength: 72 }], {}, function (d) {
      var e = App.pwProblem(d.p1); if (e) throw new Error(e); if (d.p1 !== d.p2) throw new Error("كلمتا السر غير متطابقتين");
      return App.api.updatePassword(d.p1).then(function () { return App.api.rpc("clear_must_change"); }).then(function () { C.toast("تم تغيير كلمة السر"); App.start(); });
    }, "حفظ كلمة السر"));
    box.appendChild(el("p", { "class": "kayan-login", dir: "ltr" }, ["System by KAYAN CO."]));
    root.appendChild(box);
  };

  App.start = function () {
    return App.api.me().then(function (me) {
      if (!me) return App.loginScreen();
      if (!me.active) { App.api.signOut(); return App.loginScreen("حسابك لسه ما اتفعّلش. اطلب من الأدمن يفعّله ويحدد صلاحيتك."); }
      // رابط المستخدمين بيخرّج الأدمن تلقائيًا؛ الأدمن يدخل من نسخة الأدمن بس
      if (me.role === "admin" && App.api.mode !== "demo" && !W.SH_ADMIN_COPY) return App.api.signOut().then(function () { return App.loginScreen(); }, function () { return App.loginScreen(); });
      App.me = me; App.realRole = me.role;
      App.role = me.role === "admin" ? "manager" : me.role; W.SH_SHOW_HINTS = me.role === "admin";
      App.canUsers = me.role === "admin" || me.role === "manager" || !!me.can_manage_users;
      if (me.must_change_password && App.api.mode !== "demo") return App.firstPasswordScreen();
      return (me.role === "admin" ? Promise.resolve([]) : App.api.list("role_perms", { eq: { role: me.role } })).then(function (rows) {
        App.perms = {}; rows.forEach(function (r) { App.perms[r.tbl + ":" + r.cmd] = true; });
        return App.loadCache();
      }).then(function () {
        App.shell();
        if (!App.subscribed) {
          App.subscribed = true;
          App.api.subscribe(["orders", "outings", "order_photos", "payments", "payment_allocations", "vehicles", "vehicle_events", "customers",
            "employees", "payroll_periods", "payroll_lines", "employee_moves"], App.onChange);
        }
        App.render();
      });
    }).catch(function (e) { App.loginScreen(C.errMsg(e)); });
  };

  App.boot = function (api) {
    App.api = api;
    W.addEventListener("hashchange", function () { if (App.me) App.render(); });
    document.addEventListener("input", function (e) { if (e.target.closest && e.target.closest("form")) App.dirty = true; }, true);
    if (api.mode === "demo") {
      api.init();
      var saved = null; try { saved = sessionStorage.getItem("sh_demo_role"); } catch (e) {}
      if (saved && App.ROLES[saved] && (saved !== "admin" || W.SH_DEMO_ADMIN)) { api.setRole(saved); return App.start(); }
      return App.loginScreen();
    }
    api.onAuth(function (ev) { if (ev === "PASSWORD_RECOVERY") App.newPasswordScreen(); if (ev === "SIGNED_OUT") { App.me = null; } });
    if (/type=recovery/.test(location.hash)) return;
    api.session().then(function (s) { if (s) App.start(); else App.loginScreen(); }).catch(function () { App.loginScreen(); });
  };

  // ======================================================================
  // لوحة التحكم
  // ======================================================================
  App.routes.dash = function () {
    var a = App.api, t = C.today(), s = App.cache.settings;
    var licDays = +(s.license_alert_days || 20), chqDays = +(s.cheque_alert_days || 3);
    var jobs = [a.list("orders", { gte: { order_date: C.addDays(t, -60) }, order: "id", desc: true, limit: 2000 })];
    jobs.push(App.perm("payments", "select") ? a.list("payments", { eq: { method: "cheque", cheque_status: "تحت التحصيل" }, order: "cheque_due" }) : Promise.resolve([]));
    jobs.push(App.perm("payroll_periods", "select") ? a.list("payroll_periods", { order: "month", desc: true, limit: 6 }) : Promise.resolve([]));
    return Promise.all(jobs).then(function (r) {
      var orders = r[0], cheques = r[1], payroll = r[2], alerts = [];
      if (App.perm("vehicles", "update")) App.cache.vehicles.forEach(function (v) {
        if (!v.license_expiry) return; var d = C.daysBetween(t, v.license_expiry);
        if (d <= licDays) alerts.push([d < 0 ? "err" : "warn", "ترخيص العربية " + v.name + " (" + v.code + ") " + (d < 0 ? "انتهى من " + (-d) + " يوم" : d === 0 ? "بينتهي النهارده" : "بينتهي بعد " + d + " يوم") + " — " + v.license_expiry, "#vehicle/" + v.id]);
      });
      if (App.perm("payments", "update")) cheques.forEach(function (c) {
        var d = C.daysBetween(t, c.cheque_due);
        if (d <= chqDays) alerts.push([d < 0 ? "err" : "warn", "عندك شيك شركة " + App.cust(c.customer_id).name + " بمبلغ " + C.money(c.amount) + " ميعاد تحصيله " +
          (d < 0 ? "فات من " + (-d) + " يوم" : d === 0 ? "النهارده" : d === 1 ? "بكرة" : "بعد " + d + " أيام") + " (" + c.cheque_due + ")", "#cheques"]);
      });
      payroll.forEach(function (p) {
        if (p.status === "مرسل للمدير" && App.role === "manager") alerts.push(["warn", "مرتبات شهر " + p.month + " مستنية اعتمادك", "#payroll?month=" + p.month]);
        if (p.status === "مرفوض" && App.role === "accountant") alerts.push(["err", "المدير رفض مرتبات شهر " + p.month + ": " + (p.manager_note || ""), "#payroll?month=" + p.month]);
      });
      App.cache.vehicles.filter(function (v) { return v.status === "في الصيانة"; }).forEach(function (v) { alerts.push(["info", "العربية " + v.name + " في الصيانة", "#vehicle/" + v.id]); });
      var waitClose = orders.filter(function (o) { return o.status === "اتسلم"; });
      if (waitClose.length) alerts.push(["info", waitClose.length + " أوردر اتسلّم ومستني تسجيل الدفع والقفل", "#orders?status=اتسلم"]);

      var todays = orders.filter(function (o) { return o.order_date === t && o.status !== "ملغي"; });
      var counts = App.STATUS.slice(0, 4).map(function (st) { return [st, orders.filter(function (o) { return o.status === st; }).length]; });
      var open = orders.filter(function (o) { return o.status !== "مقفول" && o.status !== "ملغي"; }).slice(0, 15);
      App.page("لوحة التحكم", App.perm("orders", "insert") ? [App.link("#new-order", "أوردر جديد", "btn primary")] : [], [
        el("div", { "class": "dash" }, [
          App.panel("تنبيهات تحتاج متابعة", [alerts.length ? el("ul", { "class": "alerts" }, alerts.map(function (x) {
            return el("li", { "class": "al-" + x[0] }, [el("a", { href: x[2] }, [x[1]])]); })) : el("p", { "class": "empty" }, ["لا توجد تنبيهات."])]),
          App.panel("حالة الأوردرات", [el("div", { "class": "kvs" }, [App.kv("أوردرات النهارده", String(todays.length))].concat(counts.map(function (c) {
            return App.kv(c[0], el("a", { href: "#orders?status=" + encodeURIComponent(c[0]) }, [String(c[1])])); })))]),
          App.panel("الأوردرات المفتوحة", [App.ordersTable(open)])
        ])]);
    });
  };

  App.ordersTable = function (rows) {
    return App.table(["رقم الأوردر", "الفاتورة", "التاريخ", "العميل", "من ← إلى", "العربية / السواق", "الحالة", "السعر"], rows.map(function (o) {
      return el("tr", null, [el("td", null, [App.link("#order/" + o.id, o.order_no, "code")]), App.td(o.invoice_no, "code"), App.td(o.order_date, "n"),
        App.td(App.cust(o.customer_id).name), App.td(o.pickup_place + " ← " + o.delivery_place),
        App.td(o._veh ? o._veh : "—"), el("td", null, [App.badge(o.status)]), App.td(C.money(App.due(o)), "n")]);
    }));
  };

  // ======================================================================
  // الأوردرات
  // ======================================================================
  function decorate(orders, outings) {
    var om = {}; outings.forEach(function (x) { om[x.id] = x; });
    orders.forEach(function (o) { var x = om[o.outing_id]; o._out = x; o._veh = x ? App.veh(x.vehicle_id).name + " / " + App.emp(x.driver_id).name : ""; });
    return orders;
  }
  App.routes.orders = function (p, q) {
    var a = App.api, from = q.from || C.addDays(C.today(), -30), to = q.to || C.today();
    return Promise.all([a.list("orders", { gte: { order_date: from }, lte: { order_date: to }, order: "id", desc: true }),
      a.list("outings", { gte: { out_date: C.addDays(from, -3) } })]).then(function (r) {
      var orders = decorate(r[0], r[1]), term = (q.q || "").trim().toLowerCase();
      if (q.status) orders = orders.filter(function (o) { return o.status === q.status; });
      if (q.customer) orders = orders.filter(function (o) { return String(o.customer_id) === q.customer; });
      if (term) orders = orders.filter(function (o) {
        var c = App.cust(o.customer_id);
        return [o.order_no, o.invoice_no, c.name, c.code, o.pickup_place, o.delivery_place, o.cargo].some(function (x) { return String(x || "").toLowerCase().indexOf(term) >= 0; });
      });
      var f = el("form", { "class": "filters" }, [
        el("input", { type: "search", name: "q", value: q.q || "", placeholder: "اسم العميل أو كوده أو رقم الأوردر أو الفاتورة", "aria-label": "بحث", "class": "grow" }),
        el("select", { name: "status", "aria-label": "الحالة" }, [el("option", { value: "" }, ["كل الحالات"])].concat(App.STATUS.map(function (s) { var o = el("option", { value: s }, [s]); if (s === q.status) o.selected = true; return o; }))),
        el("label", null, ["من ", el("input", { type: "date", name: "from", value: from })]), el("label", null, ["إلى ", el("input", { type: "date", name: "to", value: to })]),
        el("button", { type: "submit" }, ["بحث"])]);
      f.addEventListener("submit", function (e) { e.preventDefault(); var d = new FormData(f), s = [];
        d.forEach(function (v, k) { if (v) s.push(k + "=" + encodeURIComponent(v)); }); App.go("orders" + (s.length ? "?" + s.join("&") : "")); });
      App.page("الأوردرات", App.perm("orders", "insert") ? [App.link("#new-order", "أوردر جديد", "btn primary")] : [],
        [f, App.ordersTable(orders), el("p", { "class": "count" }, ["عدد الأوردرات: " + orders.length])]);
    });
  };

  App.quickCustomer = function (onDone) {
    var m = C.modal("إضافة عميل", C.form([{ name: "name", label: "اسم العميل / الشركة", req: true, maxlength: 120 }, { name: "phone", label: "التليفون", type: "tel" },
      { name: "address", label: "العنوان", maxlength: 200 }], {}, function (d) {
      return App.api.insert("customers", d).then(function (c) { App.cache.customers.push(c); m.close(); C.toast("تمت إضافة العميل " + c.name); onDone(c); });
    }, "حفظ العميل"));
  };

  App.routes["new-order"] = function (p, q) {
    if (!App.perm("orders", "insert")) return App.page("غير مسموح", [], [el("div", { "class": "flash err" }, ["ليس لديك صلاحية لإضافة أوردرات."])]);
    return App.api.list("outings", { gte: { out_date: C.addDays(C.today(), -3) }, order: "id", desc: true }).then(function (outs) {
      return App.api.list("orders", { in: { outing_id: outs.map(function (x) { return x.id; }).concat([0]) } }).then(function (ords) {
        var openOuts = outs.filter(function (x) { return ords.some(function (o) { return o.outing_id === x.id && o.status === "لسه مطلعش"; }); });
        var outOpts = [["new", "أمر تشغيل جديد"], ["multi", "أمر تشغيل متعدد (أكتر من مكان استلام أو تسليم)"]].concat(openOuts.map(function (x) {
          var n = ords.filter(function (o) { return o.outing_id === x.id; }).length;
          return [x.id, "إضافة لأمر تشغيل مفتوح: " + x.code + " — " + App.veh(x.vehicle_id).name + " / " + App.emp(x.driver_id).name + " (" + n + " أوردر)"]; }));
        var pEd = App.stopsEditor("pickup", []), dEd = App.stopsEditor("delivery", []);
        var fields = [
          { type: "section", label: "العميل وأمر التشغيل" },
          { name: "customer_id", label: "العميل", type: "select", req: true, num: true, opts: App.opts(App.cache.customers.filter(function (c) { return c.active !== false; }), function (c) { return c.name + " (" + c.code + ")"; }) },
          { name: "order_date", label: "تاريخ الأوردر", type: "date", req: true, value: C.today() },
          { name: "outing", label: "أمر التشغيل", type: "select", req: true, opts: outOpts, value: q.outing || "new", help: "لو السواق هيحمّل لأكتر من شركة في نفس أمر التشغيل، اختار أمر التشغيل المفتوح وحدد ترتيب التسليم." },
          { name: "seq", label: "ترتيب التسليم في أمر التشغيل", type: "number", min: 1, max: 20, step: 1, value: 1 },
          { name: "vehicle_id", label: "العربية", type: "select", num: true, opts: App.opts(App.cache.vehicles.filter(function (v) { return v.status !== "متوقفة"; }), function (v) { return v.name + " (" + v.code + ")" + (v.has_crane ? " — بجمالون" : ""); }) },
          { name: "driver_id", label: "السواق", type: "select", num: true, opts: App.opts(App.drivers()) },
          { name: "with_crane", label: "العربية طالعة بجمالون", type: "check" },
          { type: "section", label: "التحميل (الاستلام)" },
          { name: "pickup_place", label: "مكان التحميل (اسم الشركة أو المكان)", req: true, maxlength: 120 },
          { name: "pickup_address", label: "العنوان", maxlength: 200 },
          { name: "pickup_map", label: "لوكيشن جوجل ماب", isMap: true, addrFrom: "pickup_address", placeFrom: "pickup_place", maxlength: 300, dir: "ltr", placeholder: "الصق لينك الموقع أو الإحداثيات" },
          { name: "pickup_contact", label: "اسم اللي هيسلّم السواق", maxlength: 80 },
          { name: "pickup_phone", label: "رقمه", type: "tel" },
          { name: "pickup_time", label: "وقت التواجد للاستلام", type: "datetime-local" },
          { type: "section", label: "التسليم" },
          { name: "delivery_place", label: "مكان التسليم (اسم الشركة أو المكان)", req: true, maxlength: 120 },
          { name: "delivery_address", label: "العنوان", maxlength: 200 },
          { name: "delivery_map", label: "لوكيشن جوجل ماب", isMap: true, addrFrom: "delivery_address", placeFrom: "delivery_place", maxlength: 300, dir: "ltr", placeholder: "الصق لينك الموقع أو الإحداثيات" },
          { name: "receiver_name", label: "اسم المستلم", maxlength: 80 },
          { name: "receiver_phone", label: "رقم المستلم", type: "tel" },
          { name: "delivery_time", label: "وقت التسليم المطلوب", type: "datetime-local" },
          { type: "section", label: "الشحنة والسعر والدفع" },
          { name: "cargo", label: "نوع البضاعة", req: true, maxlength: 120, placeholder: "مثلًا: زجاج" },
          { name: "vehicle_type", label: "نوع العربية المطلوبة", type: "select", opts: [["جامبو", "جامبو"], ["دبابة", "دبابة"], ["نقل", "نقل"], ["أخرى", "أخرى"]] },
          { name: "needs_crane", label: "الشحنة محتاجة جمالون", type: "check" },
          { name: "price", label: "السعر (جنيه)", type: "number", req: true, min: 0, max: 10000000 },
          { name: "waiting_charge", label: "رسوم الانتظار على العميل (جنيه)", type: "number", min: 0, max: 1000000 },
          { name: "pay_method", label: "طريقة الدفع", type: "select", req: true, opts: [["cash", "كاش (السواق يحصّل)"], ["instapay", "إنستاباي"], ["wallet", "محفظة إلكترونية"], ["cheque", "شيك (يوصل للسواق مدفوع)"]] },
          { name: "cash_to_collect", label: "المبلغ اللي السواق يحصّله (للكاش)", type: "number", min: 0, max: 10000000 },
          { name: "notes", label: "ملاحظات", type: "textarea", maxlength: 1000, wide: true }
        ];
        var f = C.form(fields, { outing: q.outing || "new" }, function (d) {
          if (d.pay_method === "cash" && d.cash_to_collect === null) d.cash_to_collect = d.price;
          var multi = d.outing === "multi", eds = multi ? [pEd, dEd] : [];
          eds.forEach(function (ed) { ed.read(); }); // يتأكد من الأماكن الإضافية قبل الحفظ
          var outingP;
          if (d.outing === "new" || multi) {
            if (!d.vehicle_id || !d.driver_id) throw new Error("اختار العربية والسواق لأمر التشغيل الجديد");
            outingP = App.api.insert("outings", { out_date: d.order_date, vehicle_id: d.vehicle_id, driver_id: d.driver_id, with_crane: d.with_crane });
          } else outingP = Promise.resolve({ id: +d.outing });
          return outingP.then(function (out) {
            var o = {}; ["customer_id", "order_date", "seq", "pickup_place", "pickup_address", "pickup_map", "pickup_contact", "pickup_phone", "delivery_place",
              "delivery_address", "delivery_map", "receiver_name", "receiver_phone", "cargo", "vehicle_type", "needs_crane", "price", "waiting_charge", "pay_method", "cash_to_collect", "notes"].forEach(function (k) { o[k] = d[k]; });
            if (o.waiting_charge === null) o.waiting_charge = 0;
            o.delivery_time = d.delivery_time ? new Date(d.delivery_time).toISOString() : null;
            o.outing_id = out.id; o.seq = d.seq || 1;
            o.pickup_time = d.pickup_time ? new Date(d.pickup_time).toISOString() : null;
            return App.api.insert("orders", o).then(function (row) {
              return App.saveStops(row.id, eds).then(function () { App.dirty = false; C.toast("تم تسجيل الأوردر " + row.order_no); App.go("order/" + row.id); });
            });
          });
        }, "حفظ الأوردر");
        var sel = f.elements.outing, custSel = f.elements.customer_id;
        f.elements.pickup_time.closest(".field").after(pEd.node);
        f.elements.delivery_time.closest(".field").after(dEd.node);
        var toggle = function () {
          var isNew = sel.value === "new" || sel.value === "multi";
          pEd.node.classList.toggle("hidden", sel.value !== "multi"); dEd.node.classList.toggle("hidden", sel.value !== "multi");
          ["vehicle_id", "driver_id", "with_crane"].forEach(function (n) { var fl = f.elements[n].closest(".field"); fl.classList.toggle("hidden", !isNew); });
          if (!isNew) f.elements.seq.value = ords.filter(function (o) { return o.outing_id === +sel.value; }).length + 1;
          else f.elements.seq.value = 1;
        };
        sel.addEventListener("change", toggle); toggle();
        var cashF = f.elements.cash_to_collect.closest(".field");
        var payT = function () { cashF.classList.toggle("hidden", f.elements.pay_method.value !== "cash"); };
        f.elements.pay_method.addEventListener("change", payT); payT();
        custSel.closest(".field").appendChild(App.btn("+ إضافة عميل جديد", function () { App.quickCustomer(function (c) {
          custSel.appendChild(el("option", { value: c.id }, [c.name + " (" + c.code + ")"])); custSel.value = c.id; }); }, "linkbtn quickadd"));
        custSel.addEventListener("change", function () {
          var c = App.cust(+custSel.value);
          if (c && !f.elements.pickup_place.value) { f.elements.pickup_place.value = c.name; if (c.address && !f.elements.pickup_address.value) f.elements.pickup_address.value = c.address; }
        });
        App.page("أوردر جديد", [App.link("#orders", "رجوع", "btn")], [f]);
      });
    });
  };

  App.routes.order = function (p) {
    var a = App.api, id = +p[0];
    return a.get("orders", id).then(function (o) {
      if (!o) throw new Error("الأوردر غير موجود");
      return Promise.all([a.get("outings", o.outing_id), a.list("order_photos", { eq: { order_id: id }, order: "id" }), a.list("order_events", { eq: { order_id: id }, order: "id" }),
        App.perm("payment_allocations", "select") ? a.list("payment_allocations", { eq: { order_id: id } }) : Promise.resolve([]),
        a.list("orders", { eq: { outing_id: o.outing_id }, order: "seq" }), App.stopsOf([id])]).then(function (r) {
        var out = r[0], photos = r[1], events = r[2], allocs = r[3], siblings = r[4]; o._stops = r[5];
        var payIds = allocs.map(function (x) { return x.payment_id; });
        return (payIds.length ? a.list("payments", { in: { id: payIds } }) : Promise.resolve([])).then(function (pays) {
          App.orderView(o, out, photos, events, allocs, pays, siblings);
        });
      });
    });
  };

  App.orderView = function (o, out, photos, events, allocs, pays, siblings) {
    var a = App.api, closed = o.status === "مقفول" || o.status === "ملغي", total = App.due(o);
    var confirmed = 0, pendingChq = 0;
    allocs.forEach(function (x) { var p = pays.find(function (y) { return y.id === x.payment_id; }); if (!p) return;
      if (p.method !== "cheque" || p.cheque_status === "اتحصل") confirmed += +x.amount; else if (p.cheque_status === "تحت التحصيل") pendingChq += +x.amount; });
    var has = function (k) { return photos.some(function (ph) { return ph.kind === k; }); };
    var next = { "لسه مطلعش": ["في الطريق", "تم التحميل — في الطريق للتسليم", "loading"], "في الطريق": ["اتسلم", "تم التسليم لـ " + o.delivery_place, "delivery"], "اتسلم": ["مقفول", "قفل الأوردر", null] }[o.status];
    var setStatus = function (to) {
      return a.update("orders", { id: o.id }, { status: to }).then(function () { C.toast("تم تحديث الحالة: " + to); App.render(); }).catch(function (e) { C.toast(C.errMsg(e), "err"); });
    };
    var bar = el("div", { "class": "statusbar" }, [App.badge(o.status), el("b", null, [App.statusText(o)])]);
    if (next && App.perm("orders", "update")) {
      var missing = next[2] && !has(next[2]) ? "ارفع " + App.PHOTO[next[2]] + " الأول" : null;
      if (next[0] === "مقفول") {
        var need = [];
        if (confirmed + 0.009 < total) need.push("تسجيل الدفع بالكامل" + (pendingChq ? " (في شيك لسه ما اتحصلش)" : ""));
        if (o.pay_method !== "cash" && !has("payment")) need.push("صورة الدفع");
        if (+o.toll_amount > 0 && !has("toll")) need.push("صورة الكارتة");
        if (+o.fines_amount > 0 && !has("fine")) need.push("صورة المخالفة");
        missing = need.length ? "ناقص: " + need.join("، ") : null;
      }
      bar.appendChild(el("button", { type: "button", "class": "primary", disabled: !!missing, on: { click: function () { setStatus(next[0]); } } }, [next[1]]));
      if (missing) bar.appendChild(el("span", { "class": "muted" }, [missing]));
    }
    if (App.role === "manager" && o.status === "مقفول") bar.appendChild(App.btn("إعادة فتح الأوردر", function () { if (C.confirm("إعادة فتح الأوردر " + o.order_no + "؟")) setStatus("اتسلم"); }));
    if (App.role === "manager" && !closed) bar.appendChild(App.btn("إلغاء الأوردر", function () { if (C.confirm("إلغاء الأوردر " + o.order_no + " نهائيًا؟")) setStatus("ملغي"); }, "dangerbtn"));

    var info = el("div", { "class": "kvs" }, [App.kv("العميل", App.link("#customer/" + o.customer_id, App.cust(o.customer_id).name)), App.kv("التاريخ", o.order_date),
      App.kv("أمر التشغيل", out ? App.link("#outing/" + out.id, out.code + " — ترتيب " + o.seq + " من " + siblings.length) : "—"),
      App.kv("العربية", out ? App.veh(out.vehicle_id).name + " (" + App.veh(out.vehicle_id).code + ")" + (out.with_crane ? " — بجمالون" : "") : "—"),
      App.kv("السواق", out ? App.emp(out.driver_id).name : "—"), App.kv("البضاعة", o.cargo), App.kv("نوع العربية المطلوبة", o.vehicle_type),
      App.kv("محتاجة جمالون", o.needs_crane ? "نعم" : "لا")]);
    var pStops = (o._stops || []).filter(function (x) { return x.kind === "pickup"; }), dStops = (o._stops || []).filter(function (x) { return x.kind === "delivery"; });
    var place = function (title, pl, addr, map, nm, ph, extra) {
      var url = C.mapUrl(map, addr || pl);
      return el("div", { "class": "kvs" }, [App.kv(title, pl), App.kv("العنوان", addr), App.kv("اللوكيشن", url ? el("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, ["فتح الخريطة"]) : "—"),
        App.kv("الاسم", nm), App.kv("الرقم", ph ? el("a", { href: "tel:" + ph, dir: "ltr" }, [ph]) : "—"), extra || null]);
    };
    var money = el("div", { "class": "kvs" }, [App.kv("السعر", C.money(o.price)), App.kv("رسوم الانتظار", C.money(o.waiting_charge)),
      o.toll_on_customer && +o.toll_amount ? App.kv("كارتة على العميل", C.money(o.toll_amount)) : null,
      o.fines_on_customer && +o.fines_amount ? App.kv("مخالفات على العميل", C.money(o.fines_amount)) : null,
      App.kv("إجمالي الرحلة", C.money(total)),
      App.kv("طريقة الدفع", App.PAY[o.pay_method] + (o.pay_method === "cash" && o.cash_to_collect ? " — يحصّل " + C.money(o.cash_to_collect) : "")),
      App.perm("payment_allocations", "select") ? App.kv("المحصّل المؤكد", C.money(confirmed)) : null,
      pendingChq ? App.kv("شيكات تحت التحصيل", C.money(pendingChq)) : null,
      App.perm("payment_allocations", "select") ? App.kv("المتبقي", C.money(Math.max(0, total - confirmed))) : null]);
    // نهاية المشوار
    var endF = null;
    if (!closed && App.perm("order_photos", "insert")) {
      endF = C.form([{ name: "waiting_minutes", label: "وقت الانتظار (دقيقة)", type: "number", min: 0, max: 10000, step: 1 },
        { name: "waiting_charge", label: "رسوم الانتظار على العميل (اختياري)", type: "number", min: 0, max: 1000000 },
        { name: "toll_amount", label: "الكارتة (جنيه)", type: "number", min: 0, max: 1000000 }, { name: "toll_on_customer", label: "الكارتة", type: "check", checkLabel: "على العميل (خارج التكلفة)" },
        { name: "fines_amount", label: "المخالفات (جنيه)", type: "number", min: 0, max: 1000000 }, { name: "fines_on_customer", label: "المخالفات", type: "check", checkLabel: "على العميل (خارج التكلفة)" }],
        o, function (d) { Object.keys(d).forEach(function (k) { if (d[k] === null) d[k] = 0; });
          return a.update("orders", { id: o.id }, d).then(function () { App.dirty = false; C.toast("تم حفظ بيانات نهاية المشوار"); App.render(); }); }, "حفظ نهاية المشوار");
    }
    var endInfo = el("div", { "class": "kvs" }, [App.kv("وقت الانتظار", C.int(o.waiting_minutes) + " دقيقة"),
      App.kv("الكارتة", C.money(o.toll_amount) + (+o.toll_amount ? (o.toll_on_customer ? " — على العميل" : " — علينا (داخل التكلفة)") : "")),
      App.kv("المخالفات", C.money(o.fines_amount) + (+o.fines_amount ? (o.fines_on_customer ? " — على العميل" : " — علينا (داخل التكلفة)") : ""))]);

    var gallery = el("div", { "class": "photos" });
    Object.keys(App.PHOTO).forEach(function (k) {
      var list = photos.filter(function (ph) { return ph.kind === k; });
      var cell = el("div", { "class": "photocell" + (list.length ? " ok" : "") }, [el("b", null, [App.PHOTO[k] + (list.length ? " ✓" : "")])]);
      list.forEach(function (ph) {
        var img = el("img", { alt: App.PHOTO[k], "class": "thumb", loading: "lazy" });
        var holder = el("a", { href: "#", target: "_blank", rel: "noopener" }, [ph.path.slice(-3) === "pdf" ? "ملف PDF" : img]);
        a.fileUrl(ph.path).then(function (u) { holder.href = u; img.src = u; }).catch(function () {});
        cell.appendChild(holder);
      });
      if (App.perm("orders", "update") && o.status !== "ملغي" && (o.status !== "مقفول" || App.role === "manager")) {
        var inp = el("input", { type: "file", accept: "image/*,application/pdf", "class": "hidden", capture: null });
        inp.addEventListener("change", function () {
          var file = inp.files[0]; if (!file) return;
          C.toast("جاري رفع الصورة...", "info");
          C.compressImage(file).then(function (r) {
            var path = "orders/" + o.id + "/" + C.randHex() + "." + r.ext;
            return a.upload(path, r.blob, r.type).then(function () { return a.insert("order_photos", { order_id: o.id, kind: k, path: path }); });
          }).then(function () { C.toast("تم رفع " + App.PHOTO[k]); App.render(); }).catch(function (e) { C.toast(C.errMsg(e), "err"); });
        });
        cell.appendChild(inp);
        cell.appendChild(App.btn("رفع " + App.PHOTO[k].replace("صورة ", "صورة "), function () { inp.click(); }, "small"));
      }
      gallery.appendChild(cell);
    });

    var hist = App.table(["الوقت", "من", "إلى"], events.map(function (e) { return el("tr", null, [App.td(C.dt(e.at), "n"), App.td(e.from_status), App.td(e.to_status)]); }));
    var payRows = allocs.map(function (x) { var p = pays.find(function (y) { return y.id === x.payment_id; }) || {};
      return el("tr", null, [App.td(p.code, "code"), App.td(App.PAY[p.method]), App.td(p.pay_date, "n"), App.td(C.money(x.amount), "n"),
        el("td", null, [p.method === "cheque" ? App.badge(p.cheque_status, "— " + (p.cheque_due || "")) : "—"])]); });
    var actions = [App.btn("رسالة الواتساب للسواق", function () { App.whatsapp(out, siblings); }), App.link("#print/order/" + o.id, "طباعة تفاصيل الرحلة", "btn"),
      App.link("#print/delivery/" + o.id, "إيصال استلام وتسليم", "btn")];
    if (App.perm("payments", "insert") && !closed) actions.unshift(App.link("#new-payment?customer=" + o.customer_id + "&order=" + o.id, "تسجيل دفع", "btn primary"));
    if (App.perm("orders", "update") && o.status === "لسه مطلعش") actions.push(App.btn("تعديل", function () { App.editOrder(o, o._stops || []); }));
    App.page("الأوردر " + o.order_no + " — فاتورة " + o.invoice_no, actions, [bar,
      el("div", { "class": "cols2" }, [App.panel("بيانات الأوردر", [info]), App.panel("السعر والدفع", [money, payRows.length ? App.table(["الدفعة", "الطريقة", "التاريخ", "المبلغ", "الشيك"], payRows) : null]),
        App.panel("التحميل" + (pStops.length ? " (" + (pStops.length + 1) + " أماكن بالترتيب)" : ""), [place(pStops.length ? "المكان 1" : "المكان", o.pickup_place, o.pickup_address, o.pickup_map, o.pickup_contact, o.pickup_phone, App.kv("وقت التواجد", App.dateTimeAr(o.pickup_time) || "—"))].concat(
          pStops.map(function (x) { return place("المكان " + x.seq, x.place, x.address, x.map, x.contact, x.phone, App.kv("وقت التواجد", App.dateTimeAr(x.at) || "—")); }))),
        App.panel("التسليم" + (dStops.length ? " (" + (dStops.length + 1) + " أماكن بالترتيب)" : ""), [place(dStops.length ? "المكان 1" : "المكان", o.delivery_place, o.delivery_address, o.delivery_map, o.receiver_name, o.receiver_phone, o.delivery_time ? App.kv("وقت التسليم", App.dateTimeAr(o.delivery_time)) : null)].concat(
          dStops.map(function (x) { return place("المكان " + x.seq, x.place, x.address, x.map, x.contact, x.phone, x.at ? App.kv("وقت التسليم", App.dateTimeAr(x.at)) : null); })))]),
      App.panel("الصور", [gallery]),
      App.panel("نهاية المشوار (الكارتة والمخالفات ووقت الانتظار)", [endF || endInfo]),
      o.notes ? App.panel("ملاحظات", [el("p", null, [o.notes])]) : null,
      App.panel("سجل الحالات", [hist])]);
  };


  // ---------- أماكن الاستلام والتسليم الإضافية (أمر التشغيل المتعدد) ----------
  // kind: pickup | delivery. الترتيب تلقائي بترتيب الإدخال (المكان الأول في الأوردر نفسه = 1).
  App.stopsEditor = function (kind, rows) {
    var isP = kind === "pickup", word = isP ? "استلام" : "تسليم", boxes = [];
    var list = el("div", { "class": "stoplist" });
    var renum = function () { boxes.forEach(function (b, i) { b.title.textContent = "مكان " + word + " " + (i + 2); }); };
    var field = function (lab, attrs, val, wide) {
      var i = el("input", attrs);
      i.value = val == null ? "" : val;
      return { i: i, n: el("div", { "class": "field" + (wide ? " wide" : "") }, [el("label", null, [lab]), i]) };
    };
    var add = function (r) {
      r = r || {};
      var b = { title: el("b") };
      b.place = field("اسم المكان أو الشركة *", { type: "text", maxlength: 120 }, r.place);
      b.address = field("العنوان", { type: "text", maxlength: 200 }, r.address);
      b.map = field("لوكيشن جوجل ماب", { type: "text", maxlength: 300, dir: "ltr", placeholder: "لينك الموقع أو الإحداثيات" }, r.map);
      b.contact = field(isP ? "اسم اللي هيسلّم السواق" : "اسم المستلم", { type: "text", maxlength: 80 }, r.contact);
      b.phone = field(isP ? "رقمه" : "رقم المستلم", { type: "tel", dir: "ltr", inputmode: "tel", maxlength: 20 }, r.phone);
      b.map.n.appendChild(C.attachMapPicker(b.map.i, b.address.i, b.place.i, "مكان " + word));
      var kids = [b.place.n, b.address.n, b.map.n, b.contact.n, b.phone.n];
      b.at = field(isP ? "وقت التواجد" : "وقت التسليم", { type: "datetime-local", dir: "ltr" }, r.at ? C.dt(r.at).replace(" ", "T") : ""); kids.push(b.at.n);
      b.node = el("div", { "class": "stopbox" }, [el("div", { "class": "stophead" }, [b.title, App.btn("حذف", function () {
        boxes = boxes.filter(function (x) { return x !== b; }); b.node.remove(); renum(); App.dirty = true; }, "small linkbtn")]), el("div", { "class": "grid" }, kids)]);
      boxes.push(b); list.appendChild(b.node); renum();
      return b;
    };
    (rows || []).forEach(add);
    var node = el("div", { "class": "field wide stops" }, [list, App.btn("+ إضافة مكان " + word, function () { var b = add(); b.place.i.focus(); App.dirty = true; }, "small")]);
    return {
      node: node,
      count: function () { return boxes.length; },
      read: function () {
        return boxes.map(function (b, i) {
          var t = "مكان " + word + " " + (i + 2) + ": ", o = { kind: kind, seq: i + 2 };
          o.place = b.place.i.value.trim(); if (!o.place) throw new Error(t + "اكتب اسم المكان");
          o.address = b.address.i.value.trim() || null;
          o.contact = b.contact.i.value.trim() || null;
          var ph = b.phone.i.value.replace(/[\s-]/g, ""); if (ph && !/^\+?[0-9]{7,15}$/.test(ph)) throw new Error(t + "رقم التليفون غير صحيح"); o.phone = ph || null;
          var mv = b.map.i.value.trim(); if (mv) { var mm = C.cleanMap(mv); if (mm.err) throw new Error(t + mm.err); o.map = mm.v; } else o.map = null;
          o.at = b.at.i.value ? new Date(b.at.i.value).toISOString() : null;
          return o;
        });
      }
    };
  };
  App.saveStops = function (orderId, editors, old) {
    var a = App.api, rows = [];
    editors.forEach(function (ed) { ed.read().forEach(function (r) { r.order_id = orderId; rows.push(r); }); });
    return (old || []).reduce(function (p, x) { return p.then(function () { return a.remove("order_stops", { id: x.id }); }); }, Promise.resolve())
      .then(function () { return rows.length ? a.insertMany("order_stops", rows) : []; });
  };
  App.stopsOf = function (orderIds) {
    if (!orderIds.length || !App.perm("orders", "select")) return Promise.resolve([]);
    return App.api.list("order_stops", { in: { order_id: orderIds }, order: "seq" }).catch(function () { return []; });
  };

  App.editOrder = function (o, stops) {
    var pEd = App.stopsEditor("pickup", (stops || []).filter(function (x) { return x.kind === "pickup"; })),
      dEd = App.stopsEditor("delivery", (stops || []).filter(function (x) { return x.kind === "delivery"; }));
    var extra = el("div", null, [el("h3", { "class": "fsec" }, ["أماكن استلام إضافية (بالترتيب)"]), pEd.node, el("h3", { "class": "fsec" }, ["أماكن تسليم إضافية (بالترتيب)"]), dEd.node]);
    var fields = [{ name: "pickup_place", label: "مكان التحميل", req: true, maxlength: 120 }, { name: "pickup_address", label: "عنوان التحميل", maxlength: 200 },
      { name: "pickup_map", label: "لوكيشن التحميل", isMap: true, addrFrom: "pickup_address", placeFrom: "pickup_place", maxlength: 300, dir: "ltr" }, { name: "pickup_contact", label: "اسم اللي هيسلّم", maxlength: 80 },
      { name: "pickup_phone", label: "رقمه", type: "tel" }, { name: "delivery_place", label: "مكان التسليم", req: true, maxlength: 120 },
      { name: "delivery_address", label: "عنوان التسليم", maxlength: 200 }, { name: "delivery_map", label: "لوكيشن التسليم", isMap: true, addrFrom: "delivery_address", placeFrom: "delivery_place", maxlength: 300, dir: "ltr" },
      { name: "receiver_name", label: "اسم المستلم", maxlength: 80 }, { name: "receiver_phone", label: "رقم المستلم", type: "tel" },
      { name: "pickup_time", label: "وقت التواجد للاستلام", type: "datetime-local" }, { name: "delivery_time", label: "وقت التسليم المطلوب", type: "datetime-local" },
      { name: "cargo", label: "البضاعة", req: true, maxlength: 120 }, { name: "price", label: "السعر", type: "number", req: true, min: 0, max: 10000000 },
      { name: "waiting_charge", label: "رسوم الانتظار على العميل", type: "number", min: 0, max: 1000000 },
      { name: "pay_method", label: "طريقة الدفع", type: "select", req: true, opts: [["cash", "كاش"], ["instapay", "إنستاباي"], ["wallet", "محفظة إلكترونية"], ["cheque", "شيك"]] },
      { name: "cash_to_collect", label: "المبلغ اللي السواق يحصّله", type: "number", min: 0, max: 10000000 }, { name: "notes", label: "ملاحظات", type: "textarea", maxlength: 1000 }];
    var loc = function (iso) { return iso ? C.dt(iso).replace(" ", "T") : ""; };
    var vals = Object.assign({}, o, { pickup_time: loc(o.pickup_time), delivery_time: loc(o.delivery_time) });
    var m = C.modal("تعديل الأوردر " + o.order_no, C.form(fields, vals, function (d) {
      pEd.read(); dEd.read();
      d.pickup_time = d.pickup_time ? new Date(d.pickup_time).toISOString() : null;
      d.delivery_time = d.delivery_time ? new Date(d.delivery_time).toISOString() : null;
      if (d.waiting_charge === null) d.waiting_charge = 0;
      return App.api.update("orders", { id: o.id }, d).then(function () { return App.saveStops(o.id, [pEd, dEd], stops); })
        .then(function () { m.close(); C.toast("تم حفظ التعديلات"); App.render(); });
    }, "حفظ التعديلات", extra));
  };

  // ---------- رسالة الواتساب ----------
  App.waPhone = function (ph) {
    if (!ph) return "";
    var d = ph.replace(/[^0-9]/g, "");
    if (/^01[0-9]{9}$/.test(d)) return "2" + d;
    return d;
  };
  App.buildMessage = function (out, orders, stops) {
    var s = App.cache.settings, v = App.veh(out.vehicle_id), drv = App.emp(out.driver_id), L = [];
    stops = stops || [];
    orders = orders.filter(function (o) { return o.status !== "ملغي"; }).sort(function (a, b) { return a.seq - b.seq; });
    var first = orders[0] || {};
    L.push("*" + (s.company_name || "المتحدة SH للنقل") + "*");
    L.push("التاريخ: " + out.out_date + (first.pickup_time ? " — التواجد للاستلام الساعة " + App.timeAr(first.pickup_time) : ""));
    L.push("العربية: " + v.name + " (" + v.code + ")" + " — " + (out.with_crane ? "طالعة بالجمالون" : "من غير جمالون"));
    L.push("السواق: " + drv.name);
    if (orders.length > 1) L.push("أمر التشغيل فيه " + orders.length + " شركات — التسليم بالترتيب ده:");
    orders.forEach(function (o, i) {
      var cust = App.cust(o.customer_id).name;
      var ps = [{ place: o.pickup_place, address: o.pickup_address, map: o.pickup_map, contact: o.pickup_contact, phone: o.pickup_phone, at: o.pickup_time }]
        .concat(stops.filter(function (x) { return x.order_id === o.id && x.kind === "pickup"; }).sort(function (a2, b2) { return a2.seq - b2.seq; }));
      var ds = [{ place: o.delivery_place, address: o.delivery_address, map: o.delivery_map, contact: o.receiver_name, phone: o.receiver_phone, at: o.delivery_time }]
        .concat(stops.filter(function (x) { return x.order_id === o.id && x.kind === "delivery"; }).sort(function (a2, b2) { return a2.seq - b2.seq; }));
      L.push("");
      L.push((orders.length > 1 ? "(" + (i + 1) + ") " : "") + "رقم الأوردر: " + o.order_no + " — رقم الفاتورة: " + o.invoice_no);
      L.push("العميل: " + cust);
      L.push("البضاعة: " + o.cargo + (o.needs_crane ? " — لازم الجمالون يكون متحمّل" : ""));
      var stopLines = function (list, head, who, mapWord, timeWord) {
        L.push(list.length > 1 ? head + " (" + list.length + " أماكن بالترتيب):" : head + ":");
        list.forEach(function (x, k) {
          var pre = list.length > 1 ? (k + 1) + ") " : "";
          L.push(pre + x.place + (x.address ? " — " + x.address : ""));
          if (x.contact || x.phone) L.push("   " + who + ": " + (x.contact || "") + (x.phone ? " " + x.phone : ""));
          if (x.map) L.push("   " + mapWord + ": " + C.mapUrl(x.map));
          if (x.at) L.push("   " + timeWord + ": " + App.dateTimeAr(x.at));
        });
      };
      stopLines(ps, "الاستلام من", "هيسلّمك", "لوكيشن الاستلام", "وقت الاستلام");
      stopLines(ds, "التسليم لـ", "المستلم", "لوكيشن التسليم", "وقت التسليم");
      if (o.pay_method === "cash") L.push("الدفع كاش: حصّل " + C.money(o.cash_to_collect || o.price) + " جنيه");
      else if (o.pay_method === "cheque") L.push("الدفع: استلم الشيك من العميل");
      else L.push("الدفع: " + App.PAY[o.pay_method] + " (مش هتحصّل كاش)");
      if (o.notes && String(o.notes).trim()) L.push("ملاحظات: " + String(o.notes).trim());
    });
    L.push(""); L.push("ابعت صورة التحميل أول ما تحمّل، وصورة التسليم أول ما تسلّم.");
    return L.join("\n");
  };
  App.whatsapp = function (out, orders) {
    if (!out) return C.toast("الأوردر مش مربوط بأمر تشغيل", "err");
    return App.stopsOf(orders.map(function (o) { return o.id; })).then(function (stops) {
    var msg = App.buildMessage(out, orders, stops), drv = App.emp(out.driver_id), ph = App.waPhone(drv.phone);
    var ta = el("textarea", { rows: 16, readonly: true, "class": "msgbox", dir: "rtl" }); ta.value = msg;
    var copy = App.btn("نسخ الرسالة", function () {
      (navigator.clipboard ? navigator.clipboard.writeText(msg) : Promise.reject()).then(function () { C.toast("تم نسخ الرسالة"); })
        .catch(function () { ta.select(); try { document.execCommand("copy"); C.toast("تم نسخ الرسالة"); } catch (e) { C.toast("انسخ الرسالة يدويًا", "err"); } });
    }, "primary");
    var open = el("a", { "class": "btn", href: "https://wa.me/" + ph + "?text=" + encodeURIComponent(msg), target: "_blank", rel: "noopener noreferrer" },
      ["فتح الواتساب" + (ph ? " — " + drv.name : " (اختار السواق)")]);
    C.modal("رسالة الواتساب للسواق " + drv.name, el("div", null, [ta, !ph ? el("p", { "class": "muted" }, ["رقم السواق مش متسجل. ضيفه من شاشة الموظفين عشان الواتساب يفتح عليه على طول."]) : null]), [copy, open]);
    });
  };

  // ---------- أوامر التشغيل ----------
  App.routes.outings = function (p, q) {
    var a = App.api, from = q.from || C.addDays(C.today(), -7);
    return Promise.all([a.list("outings", { gte: { out_date: from }, order: "id", desc: true }), a.list("orders", { gte: { order_date: C.addDays(from, -3) } })]).then(function (r) {
      var rows = r[0].map(function (x) {
        var os = r[1].filter(function (o) { return o.outing_id === x.id; }).sort(function (a2, b) { return a2.seq - b.seq; });
        return el("tr", null, [el("td", null, [App.link("#outing/" + x.id, x.code, "code")]), App.td(x.out_date, "n"), App.td(App.veh(x.vehicle_id).name + " (" + App.veh(x.vehicle_id).code + ")"),
          App.td(App.emp(x.driver_id).name), App.td(x.with_crane ? "نعم" : "لا"), App.td(os.map(function (o) { return o.seq + ". " + o.delivery_place; }).join(" ← ")),
          App.td(String(os.length), "n"), el("td", null, [App.btn("رسالة الواتساب", function () { App.whatsapp(x, os); }, "small")])]);
      });
      App.page("أوامر التشغيل ورسائل الواتساب", App.perm("orders", "insert") ? [App.link("#new-order", "أوردر جديد", "btn primary")] : [],
        [App.hint(["أمر التشغيل = العربية والسواق في مشوار واحد، وممكن يكون فيه أكتر من أوردر لأكتر من شركة بترتيب التسليم."]),
          App.table(["أمر التشغيل", "التاريخ", "العربية", "السواق", "جمالون", "ترتيب التسليم", "الأوردرات", ""], rows)]);
    });
  };
  App.routes.outing = function (p) {
    var a = App.api, id = +p[0];
    return Promise.all([a.get("outings", id), a.list("orders", { eq: { outing_id: id }, order: "seq" })]).then(function (r) {
      var x = r[0], os = r[1]; if (!x) throw new Error("أمر التشغيل غير موجود");
      os.forEach(function (o) { o._veh = App.veh(x.vehicle_id).name + " / " + App.emp(x.driver_id).name; });
      var actions = [App.btn("رسالة الواتساب للسواق", function () { App.whatsapp(x, os); }, "primary"), App.link("#print/outing/" + id, "طباعة أمر التشغيل", "btn")];
      if (App.perm("orders", "insert") && os.some(function (o) { return o.status === "لسه مطلعش"; })) actions.push(App.link("#new-order?outing=" + id, "إضافة أوردر لأمر التشغيل ده", "btn"));
      var odoF = App.perm("outings", "update") ? C.form([{ name: "odo_start", label: "عداد البداية", type: "number", min: 0, max: 9999999, step: 1 },
        { name: "odo_end", label: "عداد النهاية", type: "number", min: 0, max: 9999999, step: 1 },
        { name: "trip_km", label: "الكيلومترات (لو مفيش عداد)", type: "number", min: 0, max: 100000, step: 0.1 }], x, function (d) {
        return a.update("outings", { id: id }, d).then(function () { C.toast("تم حفظ الكيلومترات"); App.render(); }); }, "حفظ الكيلومترات") : null;
      var oc = App.outingCost(x), showCost = App.perm("payments", "select") || App.role === "manager";
      var costP = showCost ? App.panel("تكلفة أمر التشغيل", [el("div", { "class": "kvs" }, [
        App.kv("الكيلومترات", oc.km ? C.int(oc.km) + " كم" + (oc.src ? " (" + oc.src + ")" : "") : "—"),
        App.kv("استهلاك العربية", oc.kml + " كم لكل لتر (" + (App.veh(x.vehicle_id).kind || "") + ")"),
        App.kv("لترات السولار", oc.km ? C.money(oc.liters) + " لتر" : "—"),
        App.kv("تكلفة السولار", oc.km ? C.money(oc.fuel) + " (سعر اللتر " + C.money(oc.price) + ")" : "—"),
        App.kv("تكلفة أمر التشغيل", oc.km ? C.money(oc.cost) + " (السولار × " + oc.mult + ")" : "—"),
        App.kv("الكارتة والمخالفات علينا", C.money(os.reduce(function (s2, o) { return s2 + App.ownExp(o); }, 0)))])]) : null;
      App.page("أمر التشغيل " + x.code, actions, [el("div", { "class": "kvs panel" }, [App.kv("التاريخ", x.out_date), App.kv("العربية", App.veh(x.vehicle_id).name + " (" + App.veh(x.vehicle_id).code + ")"),
        App.kv("السواق", App.emp(x.driver_id).name), App.kv("طالعة بجمالون", x.with_crane ? "نعم" : "لا"),
        App.kv("الكيلومترات", oc.km ? C.int(oc.km) + " كم" : "—")]),
        App.panel("الأوردرات بترتيب التسليم", [App.ordersTable(os)]), costP, odoF ? App.panel("العداد والكيلومترات", [odoF]) : null]);
    });
  };
})(window);
