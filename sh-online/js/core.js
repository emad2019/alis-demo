/* أدوات الواجهة المشتركة - المتحدة SH (System by KAYAN CO.)
   كل عنصر يُبنى بـ el() و textContent: لا يوجد innerHTML مع أي بيانات (حماية XSS). */
(function (W) {
  "use strict";
  var C = {};

  C.el = function (tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "on") for (var ev in v) n.addEventListener(ev, v[ev]);
      else if (k === "value") n.value = v;
      else n.setAttribute(k, v === true ? "" : String(v));
    }
    (kids || []).forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      n.appendChild(typeof c === "object" ? c : document.createTextNode(String(c)));
    });
    return n;
  };
  C.svg = function (tag, attrs, kids) {
    var n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  };
  C.clear = function (n) { while (n.firstChild) n.removeChild(n.firstChild); return n; };

  // ---------- تنسيق ----------
  C.money = function (v) { return (+v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  C.int = function (v) { return (+v || 0).toLocaleString("en-US", { maximumFractionDigits: 0 }); };
  C.pad = function (n) { return ("0" + n).slice(-2); };
  C.today = function () { var d = new Date(); return d.getFullYear() + "-" + C.pad(d.getMonth() + 1) + "-" + C.pad(d.getDate()); };
  C.month = function (d) { d = d || new Date(); return d.getFullYear() + "-" + C.pad(d.getMonth() + 1); };
  C.addDays = function (iso, n) { var d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + C.pad(d.getMonth() + 1) + "-" + C.pad(d.getDate()); };
  C.daysBetween = function (a, b) { return Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000); };
  C.dt = function (v) {
    if (!v) return "—";
    var d = new Date(v); if (isNaN(d)) return String(v);
    return d.getFullYear() + "-" + C.pad(d.getMonth() + 1) + "-" + C.pad(d.getDate()) + " " + C.pad(d.getHours()) + ":" + C.pad(d.getMinutes());
  };
  C.now = function () { return C.dt(new Date().toISOString()); };

  // ---------- رسائل ونوافذ ----------
  C.toast = function (msg, kind) {
    var box = document.getElementById("toasts");
    if (!box) { box = C.el("div", { id: "toasts", role: "status", "aria-live": "polite" }); document.body.appendChild(box); }
    var t = C.el("div", { "class": "toast " + (kind || "ok") }, [msg]);
    box.appendChild(t);
    setTimeout(function () { t.remove(); }, kind === "err" ? 7000 : 3500);
  };
  C.errMsg = function (e) {
    var m = (e && (e.message || e.error_description || e.msg)) || String(e || "");
    if (/Invalid login credentials/i.test(m)) return "الإيميل أو كلمة السر غير صحيحة.";
    if (/Failed to fetch|NetworkError|network/i.test(m)) return "مفيش اتصال بالإنترنت. حاول تاني.";
    if (/row-level security|permission denied|42501/i.test(m)) return "ليس لديك صلاحية لهذه العملية.";
    if (/duplicate key/i.test(m)) return "القيمة دي مسجلة قبل كده.";
    if (/violates check constraint/i.test(m)) return "في قيمة غير صحيحة في البيانات. راجع الحقول.";
    if (/Email rate limit/i.test(m)) return "محاولات كتير. استنى شوية وحاول تاني.";
    return m.replace(/^.*?ERROR:\s*/, "");
  };
  C.modal = function (title, body, actions) {
    var back = C.el("div", { "class": "modal-back", role: "dialog", "aria-modal": "true", "aria-label": title });
    var close = function () { back.remove(); document.removeEventListener("keydown", esc); };
    var esc = function (e) { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", esc);
    var box = C.el("div", { "class": "modal" }, [
      C.el("div", { "class": "modal-head" }, [C.el("h2", null, [title]), C.el("button", { type: "button", "class": "linkbtn", "aria-label": "إغلاق", on: { click: close } }, ["إغلاق"])]),
      body, actions ? C.el("div", { "class": "formbar" }, actions) : null]);
    back.appendChild(box);
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
    document.body.appendChild(back);
    var f = box.querySelector("input,select,textarea,button.primary"); if (f) f.focus();
    return { close: close, box: box };
  };
  C.confirm = function (msg) { return W.confirm(msg); };

  // زرار العين: إظهار/إخفاء كلمة السر وهي بتتكتب
  C.pwWrap = function (inp) {
    var btn = C.el("button", { type: "button", "class": "pweye", "aria-label": "إظهار كلمة السر", title: "إظهار كلمة السر", "aria-pressed": "false" });
    var draw = function (show) {
      C.clear(btn);
      var ns = "http://www.w3.org/2000/svg", g = document.createElementNS(ns, "svg");
      g.setAttribute("viewBox", "0 0 24 24"); g.setAttribute("width", "20"); g.setAttribute("height", "20"); g.setAttribute("aria-hidden", "true");
      var path = function (d) { var x = document.createElementNS(ns, "path"); x.setAttribute("d", d); x.setAttribute("fill", "none"); x.setAttribute("stroke", "currentColor"); x.setAttribute("stroke-width", "2"); x.setAttribute("stroke-linecap", "round"); g.appendChild(x); };
      path("M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"); path("M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z");
      if (show) path("M3 3l18 18");
      btn.appendChild(g);
    };
    draw(false);
    btn.addEventListener("click", function () {
      var show = inp.type === "password"; inp.type = show ? "text" : "password";
      btn.setAttribute("aria-pressed", show ? "true" : "false");
      var t = show ? "إخفاء كلمة السر" : "إظهار كلمة السر"; btn.setAttribute("aria-label", t); btn.title = t; draw(show); inp.focus();
    });
    var w = C.el("span", { "class": "pwwrap" }, [inp, btn]);
    w.input = inp;
    return w;
  };


  // ---------- تحديد المكان على الخريطة من العنوان (بتأكيد المستخدم) ----------
  // الخريطة: Leaflet + OpenStreetMap. البحث بالعنوان: Nominatim (مصر بس). الناتج إحداثيات بتتحول للينك جوجل ماب.
  var GEO = "https://nominatim.openstreetmap.org/search", TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  C.loadLeaflet = function () {
    if (W.L && W.L.map) return Promise.resolve(W.L);
    if (C._lf) return C._lf;
    C._lf = new Promise(function (ok, bad) {
      var css = document.createElement("link"); css.rel = "stylesheet"; css.href = "css/leaflet.css"; document.head.appendChild(css);
      var sc = document.createElement("script"); sc.src = "js/lib/leaflet.js"; sc.onload = function () { ok(W.L); }; sc.onerror = function () { C._lf = null; bad(new Error("تعذر تحميل الخريطة")); };
      document.head.appendChild(sc);
    });
    return C._lf;
  };
  C.geocode = function (text) {
    text = String(text || "").trim(); if (text.length < 3) return Promise.resolve(null);
    var tries = [text], parts = text.split(/[،,\-–]/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (parts.length > 1) tries.push(parts.slice(1).join(" "), parts[parts.length - 1]);
    var go = function (i) {
      if (i >= tries.length) return Promise.resolve(null);
      var url = GEO + "?format=json&limit=1&countrycodes=eg&accept-language=ar&q=" + encodeURIComponent(tries[i]);
      return fetch(url, { referrerPolicy: "origin", headers: { Accept: "application/json" } }).then(function (r) { return r.ok ? r.json() : []; })
        .then(function (j) { return j && j[0] ? { lat: +j[0].lat, lng: +j[0].lon, exact: i === 0 } : go(i + 1); }, function () { return null; });
    };
    return go(0);
  };
  C.openMapPicker = function (opts) {
    // opts: {title, address, value: "lat,lng", onPick(coords)}
    var box = C.el("div", { "class": "mappick" });
    var note = C.el("p", { "class": "mapnote", role: "status" }, ["جاري البحث عن العنوان على الخريطة..."]);
    var holder = C.el("div", { "class": "mapholder" });
    var coordsTxt = C.el("span", { dir: "ltr" });
    var okBtn = C.el("button", { type: "button", "class": "primary", disabled: true }, ["تأكيد الموقع"]);
    box.appendChild(note); box.appendChild(holder); box.appendChild(C.el("p", { "class": "muted small" }, ["حرّك العلامة أو دوس على المكان الصح على الخريطة. ", coordsTxt]));
    var m = C.modal(opts.title || "تحديد المكان على الخريطة", box, [okBtn]);
    var cur = null;
    var set = function (ll) { cur = ll; coordsTxt.textContent = ll.lat.toFixed(6) + "," + ll.lng.toFixed(6); okBtn.disabled = false; };
    okBtn.addEventListener("click", function () { if (!cur) return; opts.onPick(cur.lat.toFixed(6) + "," + cur.lng.toFixed(6)); m.close(); });
    var start = null, mv = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(opts.value || "");
    if (mv) start = { lat: +mv[1], lng: +mv[2], exact: true };
    Promise.all([C.loadLeaflet(), start ? Promise.resolve(start) : C.geocode(opts.address)]).then(function (r) {
      var L = r[0], g = r[1];
      var center = g ? [g.lat, g.lng] : [30.0444, 31.2357];
      note.textContent = g ? (g.exact ? "ده المكان حسب العنوان. اتأكد إن العلامة على المكان الصح، وبعدين دوس «تأكيد الموقع»." : "لقينا المنطقة بس مش العنوان بالظبط. حرّك العلامة على المكان الصح.") : "مالقيناش العنوان. دوّر على المكان على الخريطة وحط العلامة عليه.";
      var map = L.map(holder, { attributionControl: true }).setView(center, g ? (g.exact ? 16 : 13) : 6);
      L.tileLayer(TILES, { maxZoom: 19, referrerPolicy: "origin", attribution: "© OpenStreetMap" }).addTo(map);
      var icon = L.divIcon({ className: "mappin", html: "", iconSize: [26, 26], iconAnchor: [13, 26] });
      var mk = L.marker(center, { draggable: true, icon: icon, keyboard: true, title: "المكان" }).addTo(map);
      if (g) set({ lat: g.lat, lng: g.lng });
      mk.on("dragend", function () { set(mk.getLatLng()); });
      map.on("click", function (e) { mk.setLatLng(e.latlng); set(e.latlng); });
      setTimeout(function () { map.invalidateSize(); }, 150);
    }).catch(function (e) { note.textContent = (e && e.message) || "تعذر تحميل الخريطة. الصق لينك جوجل ماب في الخانة بدلها."; });
  };
  // زرار جنب خانة اللوكيشن + اقتراح تلقائي من العنوان (مابيتحفظش غير بعد التأكيد)
  C.attachMapPicker = function (mapInp, addrInp, placeInp, title) {
    var hint = C.el("div", { "class": "maphint hidden", role: "status" });
    var addrText = function () { return [addrInp && addrInp.value, placeInp && placeInp.value].filter(function (x) { return x && x.trim(); }).join("، "); };
    var open = function () {
      C.openMapPicker({ title: title, address: addrText(), value: mapInp.value, onPick: function (v) {
        mapInp.value = v; mapInp.dispatchEvent(new Event("input", { bubbles: true })); hint.classList.add("hidden"); } });
    };
    var btn = C.el("button", { type: "button", "class": "btn small mapbtn" }, ["📍 تحديد على الخريطة"]);
    btn.addEventListener("click", open);
    var t = null;
    var suggest = function () {
      if (mapInp.value.trim() || !addrInp || addrInp.value.trim().length < 4) { hint.classList.add("hidden"); return; }
      clearTimeout(t); t = setTimeout(function () {
        C.geocode(addrText()).then(function (g) {
          if (!g || mapInp.value.trim()) return;
          C.clear(hint); hint.appendChild(document.createTextNode(g.exact ? "لقينا العنوان على الخريطة. " : "لقينا المنطقة على الخريطة. "));
          var b2 = C.el("button", { type: "button", "class": "linkbtn" }, ["افتح الخريطة وأكّد المكان"]); b2.addEventListener("click", open);
          hint.appendChild(b2); hint.classList.remove("hidden");
        });
      }, 900);
    };
    if (addrInp) addrInp.addEventListener("change", suggest);
    var wrap = C.el("div", { "class": "maptools" }, [btn, hint]);
    return wrap;
  };

  // ---------- النماذج ----------
  // fields: [{name,label,type,req,opts:[[v,l]],min,max,step,maxlength,help,value,dir,placeholder}]
  C.form = function (fields, values, onSubmit, submitLabel, extra) {
    values = values || {};
    var f = C.el("form", { "class": "form", novalidate: true });
    var grid = C.el("div", { "class": "grid" }), mapFields = [];
    fields.forEach(function (fd) {
      if (fd.type === "section") { f.appendChild(grid); f.appendChild(C.el("h3", { "class": "fsec" }, [fd.label])); grid = C.el("div", { "class": "grid" }); return; }
      var v = values[fd.name] !== undefined && values[fd.name] !== null ? values[fd.name] : (fd.value !== undefined ? fd.value : "");
      var id = "f_" + fd.name, inp;
      if (fd.type === "select") {
        inp = C.el("select", { name: fd.name, id: id, required: fd.req }, [C.el("option", { value: "" }, ["— اختر —"])].concat(
          (fd.opts || []).map(function (o) { var op = C.el("option", { value: o[0] }, [o[1]]); if (String(o[0]) === String(v)) op.selected = true; return op; })));
      } else if (fd.type === "textarea") {
        inp = C.el("textarea", { name: fd.name, id: id, rows: 2, maxlength: fd.maxlength || 500 }); inp.value = v;
      } else if (fd.type === "check") {
        inp = C.el("input", { type: "checkbox", name: fd.name, id: id }); inp.checked = !!v;
        inp = C.el("label", { "class": "check" }, [inp, " ", fd.checkLabel || "نعم"]);
      } else {
        inp = C.el("input", { type: fd.type || "text", name: fd.name, id: id, required: fd.req, min: fd.min, max: fd.max,
          step: fd.step || (fd.type === "number" ? "0.01" : null), maxlength: fd.maxlength || (fd.type === "number" || fd.type === "date" || fd.type === "datetime-local" ? null : 120),
          dir: fd.dir || (/number|date|tel|email|url/.test(fd.type || "") ? "ltr" : null), placeholder: fd.placeholder, inputmode: fd.type === "tel" ? "tel" : null });
        inp.value = v;
        if (fd.type === "password") inp = C.pwWrap(inp);
      }
      var fieldEl = C.el("div", { "class": "field" + (fd.wide ? " wide" : "") }, [
        C.el("label", { "for": id }, [fd.label, fd.req ? C.el("span", { "class": "reqmark" }, [" *"]) : null]), inp,
        fd.help && window.SH_SHOW_HINTS ? C.el("small", { "class": "help" }, [fd.help]) : null, C.el("span", { "class": "ferr", "data-err": fd.name })]);
      if (fd.isMap) mapFields.push({ inp: inp, fd: fd, el: fieldEl });
      grid.appendChild(fieldEl);
    });
    f.appendChild(grid);
    mapFields.forEach(function (mf) {
      mf.el.appendChild(C.attachMapPicker(mf.inp, mf.fd.addrFrom ? f.elements[mf.fd.addrFrom] : null, mf.fd.placeFrom ? f.elements[mf.fd.placeFrom] : null, mf.fd.label));
    });
    if (extra) f.appendChild(extra);
    var msg = C.el("div", { "class": "flash err hidden", role: "alert" });
    f.insertBefore(msg, f.firstChild);
    var btn = C.el("button", { type: "submit", "class": "primary" }, [submitLabel || "حفظ"]);
    f.appendChild(C.el("div", { "class": "formbar" }, [btn]));
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      f.querySelectorAll("[data-err]").forEach(function (s) { s.textContent = ""; });
      f.querySelectorAll("[aria-invalid]").forEach(function (s) { s.removeAttribute("aria-invalid"); });
      msg.classList.add("hidden");
      var res = C.readForm(f, fields);
      if (res.errors.length) {
        res.errors.forEach(function (er) {
          var s = f.querySelector('[data-err="' + er[0] + '"]'); if (s) s.textContent = er[1];
          var i = f.elements[er[0]]; if (i && i.setAttribute) i.setAttribute("aria-invalid", "true");
        });
        msg.textContent = "راجع الحقول المعلّمة بالأحمر."; msg.classList.remove("hidden");
        return;
      }
      btn.disabled = true;
      new Promise(function (ok) { ok(onSubmit(res.data, f)); }).catch(function (er) {
        msg.textContent = C.errMsg(er); msg.classList.remove("hidden");
      }).then(function () { btn.disabled = false; });
    });
    return f;
  };
  C.PHONE = /^\+?[0-9]{7,15}$/;
  C.readForm = function (f, fields) {
    var data = {}, errors = [];
    fields.forEach(function (fd) {
      if (fd.type === "section") return;
      var inp = f.elements[fd.name]; if (!inp) return;
      if (fd.type === "check") { data[fd.name] = !!inp.checked; return; }
      var v = String(inp.value || "").trim();
      if (fd.type === "tel") v = v.replace(/[\s-]/g, "");
      if (v === "") { if (fd.req) errors.push([fd.name, "حقل إلزامي"]); data[fd.name] = null; return; }
      if (fd.type === "number") {
        var n = Number(v);
        if (!isFinite(n)) { errors.push([fd.name, "أدخل رقمًا"]); return; }
        if (fd.min !== undefined && n < fd.min) { errors.push([fd.name, "أقل قيمة " + fd.min]); return; }
        if (fd.max !== undefined && n > fd.max) { errors.push([fd.name, "أكبر قيمة " + fd.max]); return; }
        data[fd.name] = n; return;
      }
      if (fd.type === "tel" && !C.PHONE.test(v)) { errors.push([fd.name, "رقم تليفون غير صحيح"]); return; }
      if (fd.type === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { errors.push([fd.name, "إيميل غير صحيح"]); return; }
      if (fd.pattern && !fd.pattern.test(v)) { errors.push([fd.name, fd.patternMsg || "قيمة غير صحيحة"]); return; }
      if (fd.type === "select" && fd.opts && !fd.opts.some(function (o) { return String(o[0]) === v; })) { errors.push([fd.name, "اختر من القائمة"]); return; }
      if (fd.type === "url" || fd.isMap) { var mm = C.cleanMap(v); if (mm.err) { errors.push([fd.name, mm.err]); return; } v = mm.v; }
      if (fd.type === "select" && fd.num) v = Number(v);
      data[fd.name] = v;
    });
    return { data: data, errors: errors };
  };

  // ---------- اللوكيشن: إحداثيات أو رابط خرائط معروف فقط (منع الروابط الضارة في QR والرسائل) ----------
  var COORD = /^\s*(-?\d{1,2}(?:\.\d{1,8})?)\s*[,،]\s*(-?\d{1,3}(?:\.\d{1,8})?)\s*$/;
  var MAP_HOSTS = ["maps.google.com", "www.google.com", "google.com", "maps.app.goo.gl", "goo.gl", "www.google.com.eg",
    "google.com.eg", "www.openstreetmap.org", "openstreetmap.org"];
  C.cleanMap = function (v) {
    if (v.length > 300) return { err: "اللينك طويل جدًا" };
    var m = COORD.exec(v);
    if (m) { var a = +m[1], b = +m[2]; if (Math.abs(a) > 90 || Math.abs(b) > 180) return { err: "إحداثيات غير صحيحة" }; return { v: a.toFixed(6) + "," + b.toFixed(6) }; }
    try {
      var u = new URL(v);
      if (u.protocol !== "https:" || MAP_HOSTS.indexOf(u.hostname.toLowerCase()) < 0 || u.username || u.password || u.port) return { err: "مسموح بس بلينك جوجل ماب أو إحداثيات" };
      return { v: u.href };
    } catch (e) { return { err: "اكتب لينك جوجل ماب أو إحداثيات زي 30.0444,31.2357" }; }
  };
  C.mapUrl = function (loc, text) {
    if (loc) return COORD.test(loc) ? "https://www.google.com/maps?q=" + loc.replace(/\s/g, "") : loc;
    if (text) return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(text + " مصر");
    return "";
  };

  // ---------- الباركود ----------
  var C128 = "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(" ");
  C.code128 = function (text) {
    var vals = [104], chk = 104, i;
    for (i = 0; i < text.length; i++) { var c = text.charCodeAt(i) - 32; if (c < 0 || c > 94) c = 0; vals.push(c); chk += (i + 1) * c; }
    vals.push(chk % 103, 106);
    var x = 10, m = 2, rects = [];
    vals.forEach(function (v) { var bar = true; C128[v].split("").forEach(function (w) { w = +w; if (bar) rects.push(C.svg("rect", { x: x * m, y: 0, width: w * m, height: 50 })); x += w; bar = !bar; }); });
    var Wd = (x + 10) * m;
    return C.svg("svg", { viewBox: "0 0 " + Wd + " 50", width: Wd, height: 50, "class": "c128", role: "img", "aria-label": "باركود " + text },
      [C.svg("rect", { width: Wd, height: 50, fill: "#fff" }), C.svg("g", { fill: "#000" }, rects)]);
  };
  C.qr = function (text, size) {
    var q = W.qrcode(0, "M"); q.addData(unescape(encodeURIComponent(text))); q.make();
    var n = q.getModuleCount(), b = 4, d = "", y, x;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (q.isDark(y, x)) d += "M" + (x + b) + "," + (y + b) + "h1v1h-1z";
    var dim = n + 2 * b;
    return C.svg("svg", { viewBox: "0 0 " + dim + " " + dim, width: size || 110, height: size || 110, "shape-rendering": "crispEdges", "class": "qr", role: "img", "aria-label": "رمز QR" },
      [C.svg("rect", { width: dim, height: dim, fill: "#fff" }), C.svg("path", { d: d, fill: "#000" })]);
  };

  // ---------- تصغير الصور قبل الرفع (حوالي 150-250 كيلو) ----------
  C.compressImage = function (file) {
    return new Promise(function (resolve, reject) {
      if (file.type === "application/pdf") { if (file.size > 3 * 1024 * 1024) return reject(new Error("ملف PDF أكبر من 3 ميجا")); return resolve({ blob: file, ext: "pdf", type: file.type }); }
      if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) && !/\.(jpe?g|png|webp|heic)$/i.test(file.name)) return reject(new Error("الملف لازم يكون صورة أو PDF"));
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = 1600, w = img.naturalWidth, h = img.naturalHeight, r = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement("canvas"); cv.width = Math.round(w * r); cv.height = Math.round(h * r);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob(function (b) { if (!b) return reject(new Error("تعذر قراءة الصورة")); resolve({ blob: b, ext: "jpg", type: "image/jpeg" }); }, "image/jpeg", 0.75);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("تعذر قراءة الصورة")); };
      img.src = url;
    });
  };
  C.randHex = function () { var a = new Uint8Array(16); (W.crypto || W.msCrypto).getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); };

  // ---------- توقيع KAYAN CO. على المطبوعات ----------
  C.signSheets = function (root) {
    (root || document).querySelectorAll(".sheet").forEach(function (s) {
      if (s.querySelector(".kayan-sign")) return;
      s.appendChild(C.el("footer", { "class": "doc-foot kayan-sign" }, [C.el("span", null, ["طُبع في " + C.now()]),
        C.el("span", { "class": "dev", dir: "ltr" }, ["System by KAYAN CO. — " + C.now()])]));
    });
  };

  W.C = C;
})(window);
