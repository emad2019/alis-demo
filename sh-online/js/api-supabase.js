/* طبقة البيانات الأونلاين (Supabase): الصلاحيات الحقيقية محمية في قاعدة البيانات (RLS + Triggers). */
(function (W) {
  "use strict";
  W.makeSupabaseApi = function (url, key) {
    var sb = W.supabase.createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "sh-auth" },
      realtime: { params: { eventsPerSecond: 5 } }
    });
    var BUCKET = "sh-photos";
    function chk(r) { if (r.error) throw r.error; return r.data; }
    function apply(q, o) {
      o = o || {};
      if (o.eq) for (var k in o.eq) q = q.eq(k, o.eq[k]);
      if (o.neq) for (var k2 in o.neq) q = q.neq(k2, o.neq[k2]);
      if (o.in) for (var k3 in o.in) q = q.in(k3, o.in[k3]);
      if (o.gte) for (var k4 in o.gte) q = q.gte(k4, o.gte[k4]);
      if (o.lte) for (var k5 in o.lte) q = q.lte(k5, o.lte[k5]);
      if (o.isnull) o.isnull.forEach(function (c) { q = q.is(c, null); });
      if (o.search && o.search.term) {
        var t = String(o.search.term).replace(/[%,()*]/g, " ").trim();
        if (t) q = q.or(o.search.cols.map(function (c) { return c + ".ilike.%" + t + "%"; }).join(","));
      }
      if (o.order) q = q.order(o.order, { ascending: !o.desc });
      q = q.limit(o.limit || 2000);
      return q;
    }
    return {
      mode: "online",
      signIn: function (email, pw) { return sb.auth.signInWithPassword({ email: email, password: pw }).then(chk); },
      signOut: function () { return sb.auth.signOut(); },
      session: function () { return sb.auth.getSession().then(function (r) { return r.data.session; }); },
      onAuth: function (cb) { sb.auth.onAuthStateChange(function (ev, s) { cb(ev, s); }); },
      resetPassword: function (email) { return sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + "#reset" }).then(chk); },
      updatePassword: function (pw) { return sb.auth.updateUser({ password: pw }).then(chk); },
      me: function () {
        return sb.auth.getUser().then(chk).then(function (d) {
          if (!d.user) return null;
          return sb.from("profiles").select("*").eq("id", d.user.id).maybeSingle().then(chk);
        });
      },
      list: function (t, o) { return apply(sb.from(t).select((o && o.select) || "*"), o).then(chk); },
      get: function (t, id) { return sb.from(t).select("*").eq("id", id).maybeSingle().then(chk); },
      insert: function (t, obj) { return sb.from(t).insert(obj).select().single().then(chk); },
      insertMany: function (t, arr) { return sb.from(t).insert(arr).select().then(chk); },
      update: function (t, match, patch) {
        var q = sb.from(t).update(patch);
        for (var k in match) q = q.eq(k, match[k]);
        return q.select().then(chk).then(function (rows) {
          if (!rows || !rows.length) throw new Error("ليس لديك صلاحية لهذه العملية أو السجل غير موجود.");
          return rows[0];
        });
      },
      upsert: function (t, obj) { return sb.from(t).upsert(obj).select().then(chk); },
      remove: function (t, match) {
        var q = sb.from(t).delete();
        for (var k in match) q = q.eq(k, match[k]);
        return q.select().then(chk).then(function (rows) { if (!rows || !rows.length) throw new Error("ليس لديك صلاحية للحذف."); });
      },
      rpc: function (name, args) { return sb.rpc(name, args || {}).then(chk); },
      usersAdmin: function (action, body) {
        var b = {}; for (var k in body) b[k] = body[k]; b.action = action;
        return sb.functions.invoke("admin-users", { body: b }).then(function (r) {
          if (!r.error) return r.data;
          var ctx = r.error.context;
          var msg = function (j) { throw new Error((j && j.error) || "تعذر الاتصال بخدمة المستخدمين. اتأكد إن خدمة admin-users متفعلة في Supabase."); };
          if (ctx && typeof ctx.json === "function") return ctx.json().then(msg, function () { msg(null); });
          msg(null);
        });
      },
      upload: function (path, blob, type) {
        return sb.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false, cacheControl: "3600" }).then(chk);
      },
      fileUrl: function (path) {
        return sb.storage.from(BUCKET).createSignedUrl(path, 300).then(chk).then(function (d) { return d.signedUrl; });
      },
      subscribe: function (tables, cb) {
        var ch = sb.channel("sh-live");
        tables.forEach(function (t) { ch = ch.on("postgres_changes", { event: "*", schema: "public", table: t }, function () { cb(t); }); });
        ch.subscribe(function (st) { if (W.App) W.App.setLive(st === "SUBSCRIBED"); });
        W.addEventListener("online", function () { cb("*"); });
      }
    };
  };
})(window);
