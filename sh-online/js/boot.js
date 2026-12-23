(function () {
  "use strict";
  var c = window.SH_CONFIG || {};
  if (!c.url || !c.key || !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(c.url) || !/^sb_publishable_/.test(c.key)) {
    document.getElementById("app").textContent = "السيستم لسه ما اتربطش بقاعدة البيانات. (System by KAYAN CO.)";
    return;
  }
  window.App.boot(window.makeSupabaseApi(c.url, c.key));
})();
