(function () {
  'use strict';
  var A = window.LunchApp, pendingInstall = null, bar = null;
  // navigator.onLine can report "offline" while the network actually works (VPNs, virtual adapters,
  // a phone just waking up). So it is only a hint: before saying "offline" we try to reach the server.
  var cfg = (A && A.firebaseConfig) || {};
  var probeBase = cfg.databaseURL ? cfg.databaseURL.replace(/\/+$/,'') + '/.json?shallow=true' : './favicon.ico';
  var verifiedOffline = false, probing = null, retryTimer = null;
  function probe() {
    if (probing) return probing;
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
    // no-cors: any answer from the server (even an opaque or denied one) proves the network works.
    probing = fetch(probeBase + (probeBase.indexOf('?') < 0 ? '?' : '&') + '_p=' + Date.now(), {mode:'no-cors',cache:'no-store',signal:ctrl ? ctrl.signal : undefined})
      .then(function () { return true; }, function () { return false; })
      .then(function (ok) { clearTimeout(timer); probing = null; return ok; });
    return probing;
  }
  function render() {
    if (!bar) {
      bar = document.createElement('p');
      bar.className = 'connection-status';bar.setAttribute('role','status');
      bar.textContent = '網路暫時中斷。請保留購物車，恢復連線後再送出訂單或付款回報。';
      document.body.prepend(bar);
    }
    bar.hidden = !verifiedOffline;
  }
  function check() {
    return probe().then(function (ok) {
      verifiedOffline = !ok;render();
      clearTimeout(retryTimer);
      // While the banner is up, keep re-checking so it clears even if the browser never fires "online".
      if (verifiedOffline) retryTimer = setTimeout(check, 10000);
      return ok;
    });
  }
  render();
  if (navigator.onLine === false) check();
  window.addEventListener('offline', check);
  window.addEventListener('online', check);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && (verifiedOffline || navigator.onLine === false)) check(); });
  // Do not allow Firebase's offline write queue to accept a new order/report as an apparent success.
  // Only block when the server is really unreachable, not merely when the browser says so.
  if (A) ['set','update','writeGroupAccess','updateGroupAccess','transferOrder','removePaths','saveMemberIdentity','transaction'].forEach(function (name) {
    var original = A.DB[name];if (typeof original !== 'function') return;
    A.DB[name] = function () {
      var args = arguments;
      if (navigator.onLine !== false && !verifiedOffline) return original.apply(A.DB,args);
      return check().then(function (ok) {
        if (!ok) {var error = new Error('網路中斷，尚未送出。請恢復連線後重試。');error.code='network_error';throw error;}
        return original.apply(A.DB,args);
      });
    };
  });
  function standalone() {return navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;}
  window.addEventListener('beforeinstallprompt', function (event) {event.preventDefault();pendingInstall=event;});
  window.addEventListener('appinstalled', function () {pendingInstall=null;});
  window.LunchPWA = {install:function () {
    if (standalone()) {A.toast('已經以主畫面模式開啟');return Promise.resolve();}
    if (pendingInstall) {var prompt=pendingInstall;pendingInstall=null;return prompt.prompt().then(function(){return prompt.userChoice;});}
    A.toast(/iPad|iPhone|iPod/.test(navigator.userAgent)?'請在 Safari 點「分享」，再選「加入主畫面」。':'請在瀏覽器選單選「安裝應用程式」或「新增至主畫面」。');return Promise.resolve();
  }};
  if ('serviceWorker' in navigator && window.isSecureContext && !window.LUNCH_TEST_MODE) {
    window.addEventListener('load', function () {navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(function(registration){return registration.update();}).catch(function(){/* Browser still works if installation is unavailable. */});});
  }
})();
