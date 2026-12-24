/* 會員模組：只有 Firebase Auth 驗證後才建立會員身分。 */
(function () {
  'use strict';
  var A, auth = null, verified = null, authReady = false, startupError = '', pendingNext = '', activeRefresh = null;
  /* settled：已經知道「有沒有登入」（含讀完會員資料）。還不知道時先顯示「確認登入狀態中」，不急著送去登入頁。 */
  var settled = false, settleTimer = null, roleOff=null, roleWrites = new Map();
  var C = window.LUNCH_MEMBERS_CONFIG || window.LUNCH_MEMBER_CONFIG || {};
  // 2026-11-18 內建頭貼改成 7 個部門的簡易可愛圖（順序對應 departments：設計、企劃、影相、會計、工程、廣告、BOSS們）
  var avatars = ["<svg viewBox=\"0 0 40 40\" width=\"1.15em\" height=\"1.15em\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"12\" y=\"3.5\" width=\"16\" height=\"5.5\" rx=\"2.6\" fill=\"currentColor\"/><rect x=\"12\" y=\"9\" width=\"16\" height=\"3.5\" fill=\"#fff\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"12\" y=\"12.5\" width=\"16\" height=\"15\" fill=\"#fff\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M12 27.5 20 37.5 28 27.5Z\" fill=\"#fff\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M17.6 34.5 20 37.5 22.4 34.5Z\" fill=\"currentColor\"/><circle cx=\"17\" cy=\"19\" r=\"1.3\" fill=\"#3b2b20\"/><circle cx=\"23\" cy=\"19\" r=\"1.3\" fill=\"#3b2b20\"/><path d=\"M18.2 21.3q1.8 1.9 3.6 0\" fill=\"none\" stroke=\"#3b2b20\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle cx=\"14.7\" cy=\"21.2\" r=\"1.2\" fill=\"#ff9d6b\" opacity=\".6\"/><circle cx=\"25.3\" cy=\"21.2\" r=\"1.2\" fill=\"#ff9d6b\" opacity=\".6\"/></svg>", "<svg viewBox=\"0 0 40 40\" width=\"1.15em\" height=\"1.15em\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M7 6.5l2.6 2.6M33 6.5l-2.6 2.6M20 1.8v3\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><circle cx=\"20\" cy=\"17.5\" r=\"10.5\" fill=\"#fff\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"15\" y=\"27\" width=\"10\" height=\"4\" rx=\"1.6\" fill=\"currentColor\"/><rect x=\"16.5\" y=\"32.2\" width=\"7\" height=\"3.4\" rx=\"1.6\" fill=\"currentColor\"/><circle cx=\"16.8\" cy=\"17.5\" r=\"1.35\" fill=\"#3b2b20\"/><circle cx=\"23.2\" cy=\"17.5\" r=\"1.35\" fill=\"#3b2b20\"/><path d=\"M18.2 19.8q1.8 1.9 3.6 0\" fill=\"none\" stroke=\"#3b2b20\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle cx=\"14\" cy=\"19.7\" r=\"1.4\" fill=\"#ff9d6b\" opacity=\".6\"/><circle cx=\"26\" cy=\"19.7\" r=\"1.4\" fill=\"#ff9d6b\" opacity=\".6\"/></svg>", "<svg viewBox=\"0 0 40 40\" width=\"1.15em\" height=\"1.15em\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"12.5\" y=\"7\" width=\"9\" height=\"6\" rx=\"1.8\" fill=\"currentColor\"/><rect x=\"4.5\" y=\"11\" width=\"31\" height=\"21.5\" rx=\"5.5\" fill=\"#fff\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><circle cx=\"20\" cy=\"21.8\" r=\"7.6\" fill=\"#fff\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><circle cx=\"30.2\" cy=\"15.6\" r=\"1.5\" fill=\"currentColor\"/><circle cx=\"17.3\" cy=\"21.2\" r=\"1.25\" fill=\"#3b2b20\"/><circle cx=\"22.7\" cy=\"21.2\" r=\"1.25\" fill=\"#3b2b20\"/><path d=\"M18.2 23.5q1.8 1.9 3.6 0\" fill=\"none\" stroke=\"#3b2b20\" stroke-width=\"1.3\" stroke-linecap=\"round\"/></svg>", "<svg viewBox=\"0 0 40 40\" width=\"1.15em\" height=\"1.15em\" aria-hidden=\"true\" focusable=\"false\"><rect x=\"8.5\" y=\"3.5\" width=\"23\" height=\"33\" rx=\"5.5\" fill=\"#fff\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"12\" y=\"7\" width=\"16\" height=\"11\" rx=\"2.6\" fill=\"currentColor\" opacity=\".2\"/><circle cx=\"14.5\" cy=\"24\" r=\"1.7\" fill=\"currentColor\"/><circle cx=\"20\" cy=\"24\" r=\"1.7\" fill=\"currentColor\"/><circle cx=\"25.5\" cy=\"24\" r=\"1.7\" fill=\"currentColor\"/><circle cx=\"14.5\" cy=\"30\" r=\"1.7\" fill=\"currentColor\"/><circle cx=\"20\" cy=\"30\" r=\"1.7\" fill=\"currentColor\"/><circle cx=\"25.5\" cy=\"30\" r=\"1.7\" fill=\"currentColor\"/><circle cx=\"17\" cy=\"12\" r=\"1.25\" fill=\"#3b2b20\"/><circle cx=\"23\" cy=\"12\" r=\"1.25\" fill=\"#3b2b20\"/><path d=\"M18.2 14.3q1.8 1.9 3.6 0\" fill=\"none\" stroke=\"#3b2b20\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle cx=\"14.4\" cy=\"14.2\" r=\"1.1\" fill=\"#ff9d6b\" opacity=\".6\"/><circle cx=\"25.6\" cy=\"14.2\" r=\"1.1\" fill=\"#ff9d6b\" opacity=\".6\"/></svg>", "<svg viewBox=\"0 0 40 40\" width=\"1.15em\" height=\"1.15em\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M20 4.5v4\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><circle cx=\"20\" cy=\"3.6\" r=\"2.2\" fill=\"currentColor\"/><rect x=\"3.8\" y=\"16.5\" width=\"4.6\" height=\"9\" rx=\"2.2\" fill=\"currentColor\"/><rect x=\"31.6\" y=\"16.5\" width=\"4.6\" height=\"9\" rx=\"2.2\" fill=\"currentColor\"/><rect x=\"8\" y=\"8.5\" width=\"24\" height=\"23\" rx=\"7.5\" fill=\"#fff\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><circle cx=\"16.2\" cy=\"19.5\" r=\"1.6\" fill=\"#3b2b20\"/><circle cx=\"23.8\" cy=\"19.5\" r=\"1.6\" fill=\"#3b2b20\"/><path d=\"M18.2 21.8q1.8 1.9 3.6 0\" fill=\"none\" stroke=\"#3b2b20\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle cx=\"13\" cy=\"21.7\" r=\"1.4\" fill=\"#ff9d6b\" opacity=\".6\"/><circle cx=\"27\" cy=\"21.7\" r=\"1.4\" fill=\"#ff9d6b\" opacity=\".6\"/></svg>", "<svg viewBox=\"0 0 40 40\" width=\"1.15em\" height=\"1.15em\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M29 13.5q3.2 6.5 0 13M32.8 10.2q5.4 9.8 0 19.6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><path d=\"M13.8 26.5l1.8 7.2h4.2l-1.6-6.4\" fill=\"currentColor\"/><path d=\"M8 14.2 25 7.5v25L8 25.8Z\" fill=\"#fff\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"3.6\" y=\"13.6\" width=\"6\" height=\"12.8\" rx=\"2.2\" fill=\"currentColor\"/><circle cx=\"14.3\" cy=\"20\" r=\"1.25\" fill=\"#3b2b20\"/><circle cx=\"19.7\" cy=\"20\" r=\"1.25\" fill=\"#3b2b20\"/><path d=\"M15.2 22.3q1.8 1.9 3.6 0\" fill=\"none\" stroke=\"#3b2b20\" stroke-width=\"1.3\" stroke-linecap=\"round\"/></svg>", "<svg viewBox=\"0 0 40 40\" width=\"1.15em\" height=\"1.15em\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M6 14.5l7.2 6.3L20 9.5l6.8 11.3 7.2-6.3-2.6 15.5H8.6Z\" fill=\"#fff\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><circle cx=\"6\" cy=\"13.5\" r=\"2.2\" fill=\"currentColor\"/><circle cx=\"20\" cy=\"8.3\" r=\"2.4\" fill=\"currentColor\"/><circle cx=\"34\" cy=\"13.5\" r=\"2.2\" fill=\"currentColor\"/><circle cx=\"16.6\" cy=\"23.5\" r=\"1.3\" fill=\"#3b2b20\"/><circle cx=\"23.4\" cy=\"23.5\" r=\"1.3\" fill=\"#3b2b20\"/><path d=\"M18.2 25.8q1.8 1.9 3.6 0\" fill=\"none\" stroke=\"#3b2b20\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><circle cx=\"13.8\" cy=\"25.7\" r=\"1.3\" fill=\"#ff9d6b\" opacity=\".6\"/><circle cx=\"26.2\" cy=\"25.7\" r=\"1.3\" fill=\"#ff9d6b\" opacity=\".6\"/></svg>"];
  var departments = ['設計部', '企劃部', '影相部', '會計部', '工程部', '廣告部', 'BOSS們'];
  function departmentInput(value) {
    return '<input name="department" value="'+A.esc(value,true)+'" required maxlength="40" list="departmentSuggestions" autocomplete="organization" placeholder="輸入或選擇部門">'+
      '<datalist id="departmentSuggestions">'+departments.map(function(d){return '<option value="'+esc(d)+'"></option>';}).join('')+'</datalist>';
  }
  function esc(v) { return A.esc(String(v == null ? '' : v)); }
  function path(v) { return /^[A-Za-z0-9_-]{1,160}$/.test(String(v)); }
  function config() { return C.firebase || (A && Object.prototype.hasOwnProperty.call(A,'firebaseConfig') ? A.firebaseConfig : (typeof FIREBASE_CONFIG !== 'undefined' ? FIREBASE_CONFIG : null)); }
  function demo() { return C.demo === true && !config(); }
  function configured() { var c = config(); return !!(c && c.apiKey && c.authDomain && c.projectId && c.databaseURL); }
  function secure() { return (configured() || demo()) && (C.requireAuth === true || C.required === true); }
  function user() { return verified; }
  function go(h) { location.hash = h.indexOf('#/') === 0 ? h : '#/' + h.replace(/^\//, ''); }
  function safeNext(value) { return /^#\/(?!members\/login)[A-Za-z0-9_/?=&%+.#-]*$/.test(value || '') ? value : '#/'; }
  function errorText(e) {
    var code = e && e.code;
    return ({'auth/user-cancelled':'你已取消登入，可隨時再試。','auth/cancelled-popup-request':'登入已取消，可隨時再試。','auth/popup-closed-by-user':'登入視窗已關閉，尚未登入。','auth/popup-blocked':'瀏覽器擋住登入視窗，請允許彈出視窗後重試。','auth/unauthorized-domain':'此網址尚未加入登入授權網域，請聯絡站長。','auth/operation-not-allowed':'此登入方式尚未由站長啟用。','auth/invalid-credential':'電子郵件或密碼不正確。','auth/email-already-in-use':'此電子郵件已註冊，請直接登入。','auth/weak-password':'請使用至少 8 個字元的密碼。','auth/too-many-requests':'嘗試次數過多，請稍後重試。','auth/network-request-failed':'網路連線失敗，請稍後重試。','PERMISSION_DENIED':'目前沒有讀取這些資料的權限。','permission_denied':'目前沒有讀取這些資料的權限。'})[code] || '操作未成功，請稍後重試；若持續發生，請聯絡站長確認登入設定與資料權限。';
  }
  // 返回連結統一放在大標上方的小膠囊（2026-11-18）；back＝[網址, 文字]，沒給就回首頁。
  var BACK_ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  function shell(title, body, hint, back) {
    back = back || ['#/', '回首頁'];
    return '<div class="page member-page"><a class="backlink member-backlink" href="'+esc(back[0])+'">'+BACK_ICON+esc(back[1])+'</a><div class="member-kicker">FOODJUN／會員專區</div><div class="member-heading"><div><h1>'+esc(title)+'</h1>'+(hint?'<p>'+esc(hint)+'</p>':'')+'</div></div>'+body+'</div>';
  }
  // 2026-11-25 使用者畫的專屬頭貼（橘底線稿）：依姓名對應，只出現在「本人」的頭貼選單；選了才把圖存進自己的 avatarImage。
  // 新增一位：assets/ 放 160×160 webp，下面 map 加一行；要當他的預設頭貼，另外把圖寫進他的 members／memberAvatars（見專案 CLAUDE.md）。
  function memberPhotoByName(name) { var n=String(name||'').trim().toLowerCase().replace(/\s+/g,' ');var map={'江':'jiang','毛子':'maozi','eason':'eason','eason liu':'eason','eason（哥）':'eason','eason(哥)':'eason','哥':'eason'};var key=map[n]||(isJunDoodle(n)?'jun':'');return key?'./assets/'+key+'.webp?v=20261125own1':''; }
  // 2026-12-10 專屬頭貼選單改認帳號（uid）：以前看名字，Google 名字是 Jun 開頭的新帳號也看得到 Jun 的頭貼（使用者回報）。
  // uid 來源：江／毛子／Eason＝.claude/own-avatar-backfill-改前快照-20261125.json；Jun＝登入頁頭像名單裡名字「Jun」那位。新增一位＝這裡加一行。
  var OWN_AVATAR_UID={'hAj5Ki44tmR4450AqxA1i0d5gIo1':'jun','P7VoNXevvJUp4u85H1TQp8hbZcf2':'jiang','qqnpxTPLLgQ4ejwBRSe3hQjXR923':'maozi','Eti4l6BJTfWQgTA4qvTTV9a0Mno1':'eason'};
  function ownPhotoFor(u) { var key=u&&!u.demo&&OWN_AVATAR_UID[u.uid];return key?'./assets/'+key+'.webp?v=20261125own1':''; }
  var ownAvatarCache={};
  function ownAvatarData(u) { var src=ownPhotoFor(u);if(!src)return Promise.resolve('');if(!ownAvatarCache[src])ownAvatarCache[src]=fetch(src).then(function(r){if(!r.ok)throw new Error('專屬頭貼載入失敗');return r.arrayBuffer();}).then(function(buf){var b=new Uint8Array(buf),s='';for(var i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return 'data:image/webp;base64,'+btoa(s);}).catch(function(e){delete ownAvatarCache[src];throw e;});return ownAvatarCache[src]; }
  // 2026-12-24 使用者會幫每位會員畫專屬頭貼：最高管理者在會員管理上傳的圖存進 memberOwnAvatars/<uid>（規則只准最高管理者寫、本人與管理者讀），
  // 出現在那位會員頭貼選單的最後一格。資料庫有圖就用資料庫的，沒有才用上面 assets 的舊圖；都沒有＝空字串、不顯示那一格。
  function ownAvatar(u) {
    if(!u||!u.uid||u.demo)return Promise.resolve('');
    return A.DB.get('memberOwnAvatars/'+u.uid).catch(function(){return '';}).then(function(v){return typeof v==='string'&&v.length<=40000&&/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)?v:ownAvatarData(u);});
  }
  // 專屬頭貼那一格先藏著，圖讀到才顯示；current＝目前存的頭貼，就是這張時預設勾它。回傳圖的內容（沒有專屬頭貼＝空字串）
  function showOwnChoice(box,u,current,keep) {
    return ownAvatar(u).then(function(url){
      var label=box.querySelector('[data-own-choice]');if(!url||!label||!box.isConnected)return url;
      var radio=label.querySelector('input');label.querySelector('img').src=url;radio.disabled=false;label.hidden=false;
      if(current&&current===url)box.querySelectorAll('input[name="avatar"]').forEach(function(r){r.defaultChecked=r===radio;if(!keep())r.checked=r.defaultChecked;});
      return url;
    }).catch(function(){return '';});
  }
  // Only replace an older fluorescent-green uploaded image. Other user-selected photos remain untouched.
  // Recolor the logged-in Jun's existing fluorescent-green avatar without recreating the artwork.
  function isJunDoodle(name) { return /^jun(?:$|[\s(（]|胖達)/i.test(String(name||'').trim()); }
  // Presets use lossless source recolors; Jun's uploaded image can be recolored locally if not in the repo.
  function recolorIfGreen(img) {
    if(!img)return;
    var preset=img.getAttribute('data-orange-avatar')||'';
    try {
      if(/^data:image\//.test(img.getAttribute('src')||'')) {
        var sw=document.createElement('canvas'),sc=sw.getContext('2d');
        sw.width=1;sw.height=1;
        if(sc && img.naturalWidth>0 && img.naturalHeight>0) {
          var sample=Math.max(1,Math.min(12,img.naturalWidth,img.naturalHeight));
          sc.drawImage(img,0,0,sample,sample,0,0,1,1);
          var pix=sc.getImageData(0,0,1,1).data;
          if(pix[1]>185 && pix[1]>pix[0]*1.13 && pix[0]>90 && pix[2]<110) {
            img.removeAttribute('onload');
            if(preset) {
              img.src=preset;
            } else if(img.hasAttribute('data-orange-jun')) {
              var canvas=document.createElement('canvas'),scale=Math.min(1,512/img.naturalWidth);
              canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
              canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
              var ctx=canvas.getContext('2d',{willReadFrequently:true});
              if(ctx) {
                ctx.drawImage(img,0,0,canvas.width,canvas.height);
                var pixels=ctx.getImageData(0,0,canvas.width,canvas.height),arr=pixels.data;
                for(var k=0;k<arr.length;k+=4) {
                  var visible=Math.min(1,arr[k+1]/pix[1]);
                  arr[k]=Math.round(255*visible);
                  arr[k+1]=Math.round(193*visible);
                  arr[k+2]=Math.round(138*visible);
                }
                ctx.putImageData(pixels,0,0);
                img.src=canvas.toDataURL('image/png');
              }
            }
          }
        }
      }
    } catch(ignore) {}
    img.style.visibility='visible';
  }
  function avatar(u, cls) { var preset=memberPhotoByName(u&&u.name);var data=u&&typeof u.avatarImage==='string'?u.avatarImage:'';if(data && data.length<=40000 && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(data))return '<span class="member-avatar member-avatar-photo '+(cls||'')+'"><img src="'+esc(data)+'" alt="個人頭貼"'+(preset||isJunDoodle(u&&u.name)?' data-orange-avatar="'+esc(preset)+'"'+(isJunDoodle(u&&u.name)?' data-orange-jun="1"':'')+' style="visibility:hidden" onload="window.LunchMembers&&window.LunchMembers.recolorIfGreen(this)" onerror="this.style.visibility=\'visible\'"':'')+'></span>';var av=Number(u&&u.avatar);av=Number.isInteger(av)&&av>=0&&av<avatars.length?av:0;return '<span class="member-avatar '+(cls||'')+' tone-'+av+'" aria-hidden="true">'+avatars[av]+'</span>'; }
  function notify(root, message) { var el = root.querySelector('[data-member-status]'); if (el) { el.textContent = message; el.hidden = false; } }
  function waitView(root) { root.innerHTML = '<div class="page member-page" aria-busy="true"></div>'; } // 2026-11-18 使用者要求拿掉 loading 畫面：確認登入時留白
  function finishSignIn(fn){var m=window.LunchMascot;if(m){m.show('Hi！要來點什麼');return m.finish().then(fn);}fn();return Promise.resolve();}
  function settle() { settled = true; if (settleTimer) { clearTimeout(settleTimer); settleTimer = null; } }
  function messageBox() { return '<p class="member-status" data-member-status role="status" aria-live="polite" hidden></p>'; }
  function money(n) { return '$' + Math.round(Number(n) || 0).toLocaleString('zh-TW'); }
  function total(o) { return Number(A.orderTotal(o)) || 0; }
  // ===== 2026-12-09 FOODJUN 密碼登入（第二種登入；同一個 uid，舊訂單都在）=====
  // 伺服器端：relay/api/pass.js。登入成功拿到 custom token，再交給 signInWithCustomToken，之後流程同 Google 登入。
  var PASS_API = 'https://lunch-relay.vercel.app/api/pass', PASS_MUST = 'lunch_pw_must_change', mustOpen = false;
  // 2026-12-10 使用者：登入後還沒設 FOODJUN 密碼的人一律跳出關不掉的視窗要求設定。PASS_HAS＋uid＝這台確認過已設定，之後不再問伺服器
  var PASS_HAS = 'lunch_pw_has_', setupBusy = '', PASS_HINT = '至少 6 個字（最多 64），不限英文數字，中文、符號、空格都能用，沒有禁用字；英文大小寫要一致。';
  function passHasMark(uid) { try { if (uid) localStorage.setItem(PASS_HAS + uid, '1'); } catch (ignore) {} }
  function passHasKnown(uid) { try { return localStorage.getItem(PASS_HAS + uid) === '1'; } catch (ignore) { return false; } }
  function passCall(body, idToken) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function() { if (ctl) ctl.abort(); }, 15000);
    var headers = {'Content-Type': 'application/json'};
    if (idToken) headers.Authorization = 'Bearer ' + idToken;
    var net = function() { var er = new Error('連不到登入服務，請稍後再試。'); er.network = true; return er; };
    var timeout = new Promise(function(_, reject) { setTimeout(function() { reject(net()); }, 15500); });
    var req = fetch(PASS_API, {method: 'POST', headers: headers, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined}).then(function(r) {
      return r.text().then(function(txt) {
        var d = {}; try { d = JSON.parse(txt) || {}; } catch (ignore) {}
        if (!r.ok) { var er = new Error(d.message || '操作沒有成功，請稍後再試。'); er.status = r.status; er.data = d; throw er; }
        return d;
      });
    }, function() { throw net(); });
    return Promise.race([req, timeout]).finally(function() { clearTimeout(timer); });
  }
  function passToken() {
    if (!auth || !auth.currentUser) return Promise.reject(new Error('請先登入'));
    return auth.currentUser.getIdToken();
  }
  function passMsg(el, text) { if (!el) return; el.textContent = text || ''; el.hidden = !text; }
  function passDate(ms) { var d = new Date(Number(ms) || 0); if (!(d.getTime() > 0)) return ''; return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0'); }
  function passValidate(a, b) {
    if (a.length < 6) return '密碼至少要 6 個字。';
    if (a.length > 64) return '密碼最多 64 個字。';
    if (a !== b) return '兩次輸入的密碼不一樣。';
    return '';
  }
  // 共用的小視窗：locked＝不能按 Esc／外面關掉；回傳 {form, close}
  function passOverlay(html, locked, onClose) {
    var ov = document.createElement('div'), prev = document.activeElement, overflow = document.body.style.overflow;
    ov.className = 'modal-ov pass-ov';
    ov.innerHTML = '<form class="modal pass-dlg" role="dialog" aria-modal="true" aria-labelledby="passDlgT" novalidate>' + html + '</form>';
    var form = ov.querySelector('form'), closed = false, self = {form: form};
    function key(e) {
      if (e.key === 'Escape' && !locked) { e.preventDefault(); self.close(); return; }
      if (e.key !== 'Tab') return;
      var f = Array.prototype.filter.call(form.querySelectorAll('input,button'), function(x) { return !x.disabled && !x.hidden; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (!form.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    self.close = function() {
      if (closed) return; closed = true;
      document.removeEventListener('keydown', key);
      ov.remove(); document.body.style.overflow = overflow;
      if (prev && prev.isConnected && prev.focus && !locked) prev.focus();
      if (onClose) onClose();
    };
    if (!locked) ov.addEventListener('mousedown', function(e) { if (e.target === ov) self.close(); });
    document.addEventListener('keydown', key);
    document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    return self;
  }
  // 輸入密碼視窗：伺服器回錯誤時顯示在視窗內；登入成功回傳 {token,mustChange}；取消回傳 null
  function passwordDialog(person) {
    return new Promise(function(resolve) {
      var dlg = passOverlay('<h2 id="passDlgT">輸入 ' + esc(person.name) + ' 的 FOODJUN 密碼</h2>' +
        '<label class="pass-field"><input type="password" name="pw" autocomplete="current-password" maxlength="64" placeholder="FOODJUN 密碼" aria-label="FOODJUN 密碼"></label>' +
        '<p class="member-status" data-pass-err role="alert" hidden></p>' +
        '<div class="modal-actions"><button type="button" class="btn" data-pass-cancel>取消</button><button type="submit" class="btn primary">登入</button></div>', false, function() { resolve(null); });
      var form = dlg.form, input = form.elements.pw, err = form.querySelector('[data-pass-err]'), submit = form.querySelector('[type=submit]'), cancel = form.querySelector('[data-pass-cancel]'), busy = false;
      cancel.onclick = function() { if (!busy) dlg.close(); };
      form.onsubmit = function(e) {
        e.preventDefault(); if (busy) return;
        var pw = input.value;
        if (!pw) { passMsg(err, '請輸入密碼。'); input.focus(); return; }
        busy = true; submit.disabled = true; passMsg(err, '');
        passCall({op: 'login', uid: person.uid, password: pw}).then(function(d) {
          if (!d || !d.token) throw new Error('登入服務回應不完整，請稍後再試。');
          resolve({token: d.token, mustChange: !!d.mustChange}); dlg.close();
        }).catch(function(er) {
          passMsg(err, er && er.network ? '連不到登入服務，請稍後再試或用 Google 登入' : (er && er.message) || '登入沒有成功，請稍後再試。');
          input.value = ''; busy = false; submit.disabled = false; input.focus();
        });
      };
      input.focus();
    });
  }
  // 登入頁「用 FOODJUN 密碼登入」：名單 → 點頭像 → 輸入密碼。成功回傳 {uid,token,mustChange}
  function passPickAndLogin() {
    return passCall({op: 'roster'}).then(function(d) { return (d && d.people) || []; }, function(er) {
      if (er && er.network) throw new Error('連不到登入服務，請稍後再試或用 Google 登入');
      throw er;
    }).then(function(people) {
      if (!people.length) throw new Error('還沒有人設定 FOODJUN 密碼。請先用 Google 登入，到「我的帳號」→「登入密碼」設定。');
      people = people.filter(function(p) { return p && typeof p.uid === 'string' && p.name; });
      people.sort(function(a, b) { return String(a.department || '').localeCompare(String(b.department || ''), 'zh-Hant') || String(a.name).localeCompare(String(b.name), 'zh-Hant'); });
      var byUid = {};
      var list = people.map(function(p) { byUid[p.uid] = p; return [p.uid, {name: p.name, department: p.department || ''}, '']; });
      return window.LunchPersonPicker.choose(list, {title: '用 FOODJUN 密碼登入', intro: '點選你自己的頭像。', heading: '選擇你自己', okText: '下一步',
        avatar: function(entry) { var p = byUid[entry[0]] || {}; return avatar({name: p.name, avatar: p.avatar, avatarImage: p.avatarImage}); }
      }).then(function(uid) {
        if (!uid) return null;
        return passwordDialog(byUid[uid]).then(function(r) { return r ? {uid: uid, token: r.token, mustChange: r.mustChange} : null; });
      });
    });
  }
  // 強制改密碼：臨時密碼登入後，不能按外面關掉
  // setup＝還沒設過密碼（Google 登入的新舊帳號）；沒給＝管理員臨時密碼登入後強制改
  function mustChangeDialog(uid, setup) {
    var head = setup ? '<h2 id="passDlgT">設定你的 FOODJUN 專屬密碼</h2><p class="pass-lead">以防走失，請設定一組這個網站專用的密碼 ٩(ˊᗜˋ*)و 之後忘了 Google 信箱或密碼，也能點頭像＋這組密碼登入；連這組都忘了，請通知管理員幫你解鎖，別慌！</p>'
      : '<h2 id="passDlgT">請設定你自己的 FOODJUN 密碼</h2><p class="pass-lead">你剛用管理員給的臨時密碼登入，請改成只有你知道的密碼（6～64 個字）。</p>';
    var dlg = passOverlay(head +
      '<label class="pass-field"><span class="pass-label">新密碼</span><input type="password" name="pw1" autocomplete="new-password" maxlength="64" aria-describedby="passDlgHint"></label><p class="pass-hint" id="passDlgHint">' + PASS_HINT + '</p>' +
      '<label class="pass-field"><span class="pass-label">再輸入一次</span><input type="password" name="pw2" autocomplete="new-password" maxlength="64"></label>' +
      '<p class="member-status" data-pass-err role="alert" hidden></p>' +
      '<div class="modal-actions"><button type="button" class="btn" data-pass-logout>登出</button><button type="submit" class="btn primary">' + (setup ? '儲存密碼' : '儲存') + '</button></div>', true, function() { mustOpen = false; });
    var form = dlg.form, err = form.querySelector('[data-pass-err]'), submit = form.querySelector('[type=submit]'), busy = false;
    form.querySelector('[data-pass-logout]').onclick = function() { if (busy) return; dlg.close(); if (auth) auth.signOut().catch(function() { A.toast('登出未成功，請稍後重試'); }); };
    var off = function() { if (!verified || verified.uid !== uid) { window.removeEventListener('lunch:userchange', off); dlg.close(); } };
    window.addEventListener('lunch:userchange', off);
    form.onsubmit = function(e) {
      e.preventDefault(); if (busy) return;
      var bad = passValidate(form.elements.pw1.value, form.elements.pw2.value);
      if (bad) { passMsg(err, bad); return; }
      busy = true; submit.disabled = true; passMsg(err, '');
      passToken().then(function(t) { return passCall({op: 'set', password: form.elements.pw1.value}, t); }).then(function() {
        try { sessionStorage.removeItem(PASS_MUST); } catch (ignore) {}
        passHasMark(uid); window.removeEventListener('lunch:userchange', off); dlg.close(); A.toast(setup ? '密碼設定完成' : '密碼已更新');
      }).catch(function(er) { passMsg(err, (er && er.message) || '沒有儲存成功，請稍後再試。'); busy = false; submit.disabled = false; });
    };
    form.elements.pw1.focus();
  }
  function checkMustChange() {
    var flag = ''; try { flag = sessionStorage.getItem(PASS_MUST) || ''; } catch (ignore) {}
    if (!verified || verified.needsProfile || verified.demo || mustOpen) return;
    if (flag && flag === verified.uid) { mustOpen = true; mustChangeDialog(verified.uid); return; }
    checkPassSetup();
  }
  // 還沒設 FOODJUN 密碼 → 關不掉的設定視窗（只能設定或登出）。問伺服器失敗就這次先不擋，下次開站再問
  function checkPassSetup() {
    var uid = verified && verified.uid;
    if (!uid || passHasKnown(uid) || setupBusy === uid) return;
    setupBusy = uid;
    passToken().then(function(t) { return passCall({op: 'status'}, t); }).then(function(d) {
      setupBusy = '';
      if (d && d.has) { passHasMark(uid); return; }
      if (!verified || verified.uid !== uid || verified.needsProfile || verified.demo || mustOpen) return;
      mustOpen = true; mustChangeDialog(uid, true);
    }).catch(function() { setupBusy = ''; });
  }
  // 我的帳號 →「登入密碼」分頁
  function wirePassword(root) {
    var f = root.querySelector('[data-password]'); if (!f) return;
    var state = f.querySelector('[data-pass-state]'), err = f.querySelector('[data-pass-err]'), submit = f.querySelector('[type=submit]'), uid = verified && verified.uid, busy = false;
    var HOW = '還沒設定。設定後，在登入頁點「用 FOODJUN 密碼登入」，選你的頭像、輸入密碼就能登入；Google 登入照樣可以用。';
    function alive() { return f.isConnected && verified && verified.uid === uid; }
    function load() {
      state.textContent = '正在確認密碼狀態…';
      return passToken().then(function(t) { return passCall({op: 'status'}, t); }).then(function(d) {
        if (!alive()) return;
        if (!d || !d.has) { state.textContent = HOW; return; }
        passHasMark(uid);
        var when = passDate(d.setAt);
        state.textContent = d.mustChange ? '這是管理員給的臨時密碼，請改成你自己的' : '已設定' + (when ? '（' + when + ' 更新）' : '');
      }).catch(function() { if (alive()) state.textContent = '目前查不到密碼狀態'; });
    }
    f.onsubmit = function(e) {
      e.preventDefault(); if (busy) return;
      var bad = passValidate(f.elements.pw1.value, f.elements.pw2.value);
      if (bad) { passMsg(err, bad); return; }
      busy = true; submit.disabled = true; passMsg(err, '');
      passToken().then(function(t) { return passCall({op: 'set', password: f.elements.pw1.value}, t); }).then(function() {
        if (!alive()) return;
        f.elements.pw1.value = ''; f.elements.pw2.value = '';
        try { sessionStorage.removeItem(PASS_MUST); } catch (ignore) {}
        passHasMark(uid); A.toast('密碼已儲存'); return load();
      }).catch(function(er) { if (alive()) passMsg(err, (er && er.message) || '沒有儲存成功，請稍後再試。'); }).finally(function() { busy = false; if (submit.isConnected) submit.disabled = false; });
    };
    ['pw1', 'pw2'].forEach(function(n) { f.elements[n].oninput = function() { passMsg(err, ''); }; });
    load();
  }
  // 會員管理：最高管理者幫會員重設成臨時密碼
  function passResetFlow(id, name) {
    return A.ask({title: '重設 ' + name + ' 的 FOODJUN 密碼？', body: '會產生一組臨時密碼給你轉告他；他用頭像登入後要改成自己的密碼。原本的 FOODJUN 密碼會失效，Google 登入不受影響。', okText: '重設', cancelText: '取消'}).then(function(ok) {
      if (ok !== true) return;
      return passToken().then(function(t) { return passCall({op: 'reset', uid: id}, t); }).then(function(d) {
        var temp = String(d && d.temp || '');
        var dlg = passOverlay('<h2 id="passDlgT">' + esc(name) + ' 的臨時密碼</h2><p class="pass-temp" data-pass-temp>' + esc(temp) + '</p>' +
          '<p class="pass-lead">請轉告 ' + esc(name) + '。這組密碼只會顯示這一次。</p><p class="member-status" data-pass-err role="status" hidden></p>' +
          '<div class="modal-actions"><button type="button" class="btn" data-pass-copy>複製</button><button type="submit" class="btn primary">關閉</button></div>', false);
        var f = dlg.form, msg = f.querySelector('[data-pass-err]'), box = f.querySelector('[data-pass-temp]');
        function pick() { var r = document.createRange(); r.selectNodeContents(box); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
        f.onsubmit = function(e) { e.preventDefault(); dlg.close(); };
        f.querySelector('[data-pass-copy]').onclick = function() {
          var fail = function() { pick(); passMsg(msg, '無法自動複製，已幫你選取，請自行複製（Ctrl／⌘＋C）。'); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(temp).then(function() { passMsg(msg, '已複製。'); }, fail); else fail();
        };
        f.querySelector('[type=submit]').focus();
      });
    }).catch(function(er) { A.toast((er && er.message) || '重設沒有成功，請稍後再試。', true); });
  }
  // 2026-12-14 會員管理：最高管理者刪除會員。資料由伺服器一次刪完（網頁端沒有刪 members 的權限）；舊訂單、收款紀錄都留著
  function memberRemoveFlow(id, name) {
    return A.ask({title: '刪除「' + name + '」這位會員？', body: '個人資料、頭貼、收款方式和登入密碼會一起刪掉，無法復原；以前的訂單紀錄會保留。他之後如果再登入，會重新出現在名單，但眼睛是閉上的，要你打開才能訂餐。', okText: '刪除', cancelText: '取消', danger: true}).then(function(ok) {
      if (ok !== true) return false;
      return passToken().then(function(t) { return passCall({op: 'remove', uid: id}, t); }).then(function() { A.toast('已刪除「' + name + '」'); return true; });
    }).catch(function(er) { A.toast((er && er.message) || '刪除沒有成功，請稍後再試。', true); return false; });
  }
  function loginView(root, query) {
    if (demo()) return demoView(root,query);
    if (verified) { go(safeNext(query.next || pendingNext)); return; }
    var ready = configured();
    root.innerHTML = shell('會員登入', '<section class="member-login"><div class="member-art" aria-hidden="true"><span>一起</span><span>吃飯</span><i>午餐有人作伴</i><div class="member-art-orb">✦</div></div><div class="member-login-form"><h2>會員登入</h2><p class="member-muted">查看餐點、訂單與個人資料。</p>'+(!ready ? '<div class="member-notice"><strong>會員登入尚待啟用</strong><p>站長仍需完成帳戶登入設定與存取權限。現在仍可返回公開團訂頁。</p></div>' : '<button class="btn primary member-google" type="button" data-google>登入</button><button class="btn member-pass-login" type="button" data-pass-login>用 FOODJUN 密碼登入</button>'+(C.providers && C.providers.indexOf('email') >= 0 ? '<details class="member-email"><summary>使用電子郵件與密碼</summary><form data-email><label>電子郵件<input name="email" type="email" autocomplete="email" required maxlength="200"></label><label>密碼<input name="password" type="password" autocomplete="current-password" minlength="8" required maxlength="128"></label><div class="actions"><button class="btn primary" type="submit">登入</button><button class="btn" type="button" data-signup>註冊帳戶</button></div></form><button class="member-link" type="button" data-reset>忘記密碼</button></details>' : '') )+messageBox()+'</div></section>');
    // 2026-11-18 使用者要求：「會員登入」標題移進卡片，頁面上方那組標題拿掉
    var loginHead = root.querySelector('.member-heading'); if (loginHead) loginHead.parentNode.removeChild(loginHead);
    if (!ready) return;
    if (startupError) notify(root, startupError);
    function run(fn,login) { if (!authReady || !auth) { notify(root, startupError || '登入服務載入中，請稍後再試。'); return; } if(login&&window.LunchMascot)window.LunchMascot.show('Hi！要來點什麼');Array.from(root.querySelectorAll('button')).forEach(function(b) { b.disabled = true; }); Promise.resolve().then(fn).catch(function(e) { if(login&&window.LunchMascot)window.LunchMascot.hide();notify(root, errorText(e)); }).finally(function() { Array.from(root.querySelectorAll('button')).forEach(function(b) { b.disabled = false; }); }); }
    root.querySelector('[data-google]').onclick = function() { pendingNext = safeNext(query.next || pendingNext); run(function() { return auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()); },true); };
    root.querySelector('[data-pass-login]').onclick = function() {
      pendingNext = safeNext(query.next || pendingNext);
      if (!authReady || !auth) { notify(root, startupError || '登入服務載入中，請稍後再試。'); return; }
      var all = Array.from(root.querySelectorAll('button'));
      all.forEach(function(b) { b.disabled = true; });
      var st = root.querySelector('[data-member-status]'); if (st) st.hidden = true;
      passPickAndLogin().then(function(r) {
        if (r && r.mustChange) { try { sessionStorage.setItem(PASS_MUST, r.uid); } catch (ignore) {} }
        return r;
      }).catch(function(e) { notify(root, (e && e.message) || '登入沒有成功，請稍後再試。'); return null; }).then(function(r) {
        all.forEach(function(b) { b.disabled = false; });
        if (r) run(function() { return auth.signInWithCustomToken(r.token); }, true);
      });
    };
    var f = root.querySelector('[data-email]');
    if (f) {
      f.onsubmit = function(e) { e.preventDefault(); pendingNext = safeNext(query.next || pendingNext); run(function() { return auth.signInWithEmailAndPassword(f.email.value.trim(), f.password.value); },true); };
      root.querySelector('[data-signup]').onclick = function() { if (!f.reportValidity()) return; pendingNext = safeNext(query.next || pendingNext); run(function() { return auth.createUserWithEmailAndPassword(f.email.value.trim(), f.password.value).then(function(r) { return r.user.sendEmailVerification(); }); },true); };
      root.querySelector('[data-reset]').onclick = function() { if (!f.email.value.trim()) { notify(root, '請先填寫電子郵件。'); return; } run(function() { return auth.sendPasswordResetEmail(f.email.value.trim()).then(function() { notify(root, '若此電子郵件可重設密碼，你將收到重設信。'); }); }); };
    }
  }
  function demoView(root,query) {
    root.innerHTML=shell('會員登入', '<section class="member-login"><div class="member-art" aria-hidden="true"><span>一起</span><span>吃飯</span><i>午餐有人作伴</i><div class="member-art-orb">✦</div></div><form class="member-login-form member-editor" data-demo><p class="member-kicker">本機示範</p><h2>選擇個人頭像</h2><div class="member-notice"><strong>本機示範會員，不是真實登入</strong><p>資料只存在這個瀏覽器，無法跨裝置同步。正式網站必須完成帳戶身分驗證。</p></div><fieldset class="member-avatars"><legend>選擇頭像</legend>'+avatars.map(function(a,i){return '<label><input type="radio" name="avatar" value="'+i+'" '+(!i?'checked':'')+'><span class="member-avatar tone-'+i+'" aria-label="頭像 '+(i+1)+'">'+a+'</span></label>';}).join('')+'</fieldset><label>顯示名字<input name="displayName" required maxlength="30" autocomplete="name" placeholder="怎麼稱呼你？"></label><label>部門'+departmentInput('')+'</label><button class="btn primary" type="submit">進入本機示範 →</button></form></section>');
    root.querySelector('[data-demo]').onsubmit=function(e){e.preventDefault();var f=e.currentTarget,identity=window.LunchIdentity.fields(f.displayName.value,f.department.value);if(!identity)return;var uid='demo-member';try{uid=localStorage.getItem('lunch_demo_member_uid') || ('demo-'+Date.now().toString(36));localStorage.setItem('lunch_demo_member_uid',uid);}catch(ignore){}verified={uid:uid,id:uid,name:identity.name,department:identity.department,avatar:Number(f.avatar.value),demo:true,authenticated:false,admin:true};var demoUser=verified;verified=null;f.querySelector('button[type=submit]').disabled=true;finishSignIn(function(){verified=demoUser;A.setUser(verified);go(safeNext(query.next || pendingNext));pendingNext='';});};
  }
  function compressAvatar(file) {
    return new Promise(function(resolve,reject) {
      if(!file || file.size>12*1024*1024){reject(new Error('請選擇小於 12MB 的照片'));return;}
      var url=URL.createObjectURL(file),img=new Image();
      img.onload=function(){
        URL.revokeObjectURL(url);
        try{
          var scale=Math.min(1,192/Math.max(img.naturalWidth,img.naturalHeight));
          var cv=document.createElement('canvas');
          cv.width=Math.max(1,Math.round(img.naturalWidth*scale));
          cv.height=Math.max(1,Math.round(img.naturalHeight*scale));
          var ctx=cv.getContext('2d');
          ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);
          ctx.drawImage(img,0,0,cv.width,cv.height);
          var result='';
          for(var quality=.85;quality>=.3;quality-=.1){
            var data=cv.toDataURL('image/jpeg',quality);
            if(data.length<=39000){result=data;break;}
          }
          if(!result)throw new Error('照片無法壓縮，請換一張照片');
          resolve(result);
        }catch(e){reject(e);}
      };
      img.onerror=function(){URL.revokeObjectURL(url);reject(new Error('無法讀取圖片，請改用 JPG 或 PNG'))};
      img.src=url;
    });
  }
  // 內建頭貼＋專屬頭貼的選項格：自己的「修改頭貼與姓名」和會員管理「更換會員頭貼」共用
  function avatarChoices(u,ownLabel) {
    return avatars.map(function(a,i){return '<label><input type="radio" name="avatar" value="'+i+'" '+(!u.avatarImage&&Number(u.avatar || 0)===i ? 'checked' : '')+'><span class="member-avatar tone-'+i+'" aria-label="'+esc(departments[i] || ('頭貼 '+(i+1)))+'頭貼" title="'+esc(departments[i] || '')+'">'+a+'</span></label>';}).join('')+
      '<label data-own-choice hidden><input type="radio" name="avatar" value="own" disabled><span class="member-avatar member-avatar-photo" aria-label="'+esc(ownLabel)+'" title="'+esc(ownLabel)+'"><img alt=""></span></label>';
  }
  // 2026-12-24 使用者：管理者在會員管理點頭貼，可以更換別人的頭貼（管理者、最高管理者都可以；資料庫規則原本就允許）。
  // 只寫 avatar／avatarImage／updatedAt，不碰姓名部門。memberAvatars 的規則要跟「已存好的」members 比對，所以一定要先寫 members 再寫 memberAvatars。
  // asOwn（最高管理者上傳的圖）＝同一次寫入也存成這位會員的專屬頭貼，兩邊一起成功或一起失敗。
  function saveMemberAvatar(id,index,image,asOwn) {
    var record={avatar:index};if(image)record.avatarImage=image;
    var copy={};copy[id]=record;
    function sync(){return A.DB.update('memberAvatars',copy);}
    var patch={},at='members/'+id+'/';patch[at+'avatar']=index;patch[at+'avatarImage']=image||'';patch[at+'updatedAt']=A.now();
    if(asOwn&&image)patch['memberOwnAvatars/'+id]=image;
    return A.DB.update('',patch).then(function(){
      if(A.setMemberAv)A.setMemberAv(id,{avatar:index,avatarImage:image||''});
      return sync().catch(sync).then(function(){return true;},function(){return false;});
    });
  }
  // done(index,image)＝存好後更新畫面；allowed()＝目前仍是管理者、還在同一頁
  function memberAvatarDialog(host,id,member,allowed,done) {
    var name=member.name||'這位會員',ownUrl='',image=member.avatarImage||'',saving=false,job=0,uploaded=false,touched=false;
    function asOwner(){return !!(verified&&verified.roleOwner);}
    var base=Number(member.avatar);base=Number.isInteger(base)&&base>=0&&base<avatars.length?base:0;var index=base;
    var dialog=document.createElement('dialog');
    dialog.className='profile-dialog member-avatar-dialog';dialog.setAttribute('aria-labelledby','memberAvatarTitle');
    dialog.innerHTML='<button type="button" class="profile-close" data-ma-close aria-label="關閉">×</button><form class="member-editor" novalidate><h2 id="memberAvatarTitle">更換「'+esc(name)+'」的頭貼</h2><div class="profile-body">'+
      '<div class="profile-draft" data-ma-draft>'+avatar(member,'member-avatar-large')+'</div>'+
      '<label class="member-upload-label" for="memberAvatarUpload">'+(asOwner()?'上傳專屬頭貼':'上傳照片')+'</label><input id="memberAvatarUpload" type="file" accept="image/*" data-avatar-upload><p class="member-muted" data-avatar-status role="status">'+(asOwner()?'儲存後會放進「'+esc(name)+'」的頭貼選單最後一格，只有本人能選用':'選擇後先預覽，按儲存才會更換')+'</p>'+
      '<fieldset class="member-avatars"><legend>或選內建頭貼</legend>'+avatarChoices(member,name+'的專屬頭貼')+'</fieldset></div>'+
      '<div class="profile-foot"><p class="member-status" data-ma-error role="alert" hidden></p><button class="btn primary" type="submit" disabled>儲存頭貼</button></div></form>';
    host.appendChild(dialog);
    var form=dialog.querySelector('form'),upload=dialog.querySelector('[data-avatar-upload]'),status=dialog.querySelector('[data-avatar-status]'),submit=dialog.querySelector('button[type="submit"]'),err=dialog.querySelector('[data-ma-error]');
    var radios=Array.from(dialog.querySelectorAll('input[name="avatar"]'));
    function showError(t){err.textContent=t;err.hidden=!t;}
    function preview(text){status.textContent=text;dialog.querySelector('[data-ma-draft]').innerHTML=avatar({avatar:index,avatarImage:image},'member-avatar-large');submit.disabled=false;}
    function close(){if(!saving)dialog.close();}
    dialog.querySelector('[data-ma-close]').onclick=close;
    dialog.addEventListener('cancel',function(e){if(e.target===dialog&&saving)e.preventDefault();});
    dialog.addEventListener('click',function(e){if(e.target!==dialog)return;var r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();});
    dialog.addEventListener('close',function(){job++;dialog.remove();});
    showOwnChoice(dialog,{uid:id},member.avatarImage,function(){return touched;}).then(function(url){ownUrl=url;});
    upload.addEventListener('change',function(){
      var file=upload.files&&upload.files[0];if(!file)return;
      var mine=++job;touched=true;submit.disabled=true;showError('');status.textContent='正在壓縮照片…';
      compressAvatar(file).then(function(data){
        if(!dialog.open||mine!==job)return;
        image=data;index=base;uploaded=true;radios.forEach(function(r){r.checked=false;});
        preview(asOwner()?'預覽完成，按儲存後'+(ownUrl?'會取代「'+name+'」原本的專屬頭貼':'就是「'+name+'」的專屬頭貼'):'預覽完成（約 '+Math.ceil(data.length*.75/1024)+' KB），請按儲存頭貼');
      }).catch(function(e){
        if(!dialog.open||mine!==job)return;
        // 這張不能用：退回原本的頭貼，避免按儲存時存到別的東西
        upload.value='';uploaded=false;image=member.avatarImage||'';index=base;radios.forEach(function(r){r.checked=r.defaultChecked;});
        preview(e.message);submit.disabled=true;
      });
    });
    radios.forEach(function(radio){radio.addEventListener('change',function(){
      if(!radio.checked)return;
      job++;touched=true;uploaded=false;upload.value='';showError('');
      if(radio.value!=='own'){index=Number(radio.value);image='';preview('已選內建頭貼，按儲存才會更換');return;}
      index=base;image=ownUrl;preview('已選專屬頭貼，按儲存才會更換');
    });});
    form.onsubmit=function(e){
      e.preventDefault();if(saving||submit.disabled)return;
      if(!allowed()){showError('你的管理權限已變更，請重新整理後再試。');return;}
      saving=true;submit.disabled=true;upload.disabled=true;radios.forEach(function(r){r.disabled=true;});showError('');submit.textContent='儲存中…';
      saveMemberAvatar(id,index,image,uploaded&&asOwner()).then(function(synced){
        saving=false;dialog.close();
        A.toast(synced?'已更換「'+name+'」的頭貼':'已更換「'+name+'」的頭貼，其他人的畫面可能晚一點才更新');
        done(index,image);
      },function(){
        saving=false;submit.disabled=false;upload.disabled=false;radios.forEach(function(r){r.disabled=false;});submit.textContent='儲存頭貼';
        showError('沒有儲存成功，請重新整理後再試。');
      });
    };
    dialog.showModal();
    return dialog;
  }
  function profileView(root) {
    var u = verified, firstSetup = !!u.needsProfile, avatarImage=u.avatarImage||'', imageBusy=false,imageJob=0,savingProfile=false,ownUrl='',avatarTouched=false;
    root.innerHTML = shell('我的帳號',
      '<div class="member-dashboard"><section class="member-profile">'+
      '<button type="button" class="member-avatar-edit" data-edit-avatar aria-label="修改自己的頭貼"><span data-profile-avatar>'+avatar(u, 'member-avatar-large')+'</span><span class="member-avatar-edit-caption">更換頭貼 ✎</span></button><hr class="member-sep" aria-hidden="true">'+
      '<p class="member-kicker">個人資料</p><h2 data-profile-name>'+esc(u.name || '午餐夥伴')+'</h2>'+
      '<button type="button" class="member-edit-name" data-edit-name>修改姓名 ✎</button>'+
      '<p>'+esc(u.department || '尚未設定部門')+'</p><span class="member-verified">'+(u.demo ? '本機示範會員，不是真實登入' : (u.roleOwner ? '✓ 最高管理者' : u.admin ? '✓ 管理者' : '✓ 帳號已驗證'))+'</span><hr class="member-sep" aria-hidden="true">'+
      '<p class="member-fine">'+esc(auth && auth.currentUser && auth.currentUser.email || '')+'</p><hr class="member-sep" aria-hidden="true">'+
      '<div class="actions"><button class="btn" type="button" data-logout>登出</button></div></section>'+
      '<dialog class="profile-dialog" aria-labelledby="profileTitle"><button type="button" class="profile-close" data-profile-close aria-label="關閉">×</button><form class="member-editor" data-profile id="profileEdit" novalidate><h2 id="profileTitle">'+(firstSetup?'歡迎！先完成你的資料':'修改頭貼與姓名')+'</h2>'+(firstSetup?'<p class="member-muted profile-first-lead">填好姓名和部門就可以開始點餐</p>':'')+'<div class="profile-body" data-profile-body><div class="profile-draft" data-draft-avatar>'+avatar(u,'member-avatar-large')+'</div>'+
      '<label class="member-upload-label" for="avatarUpload">上傳自己的頭貼</label><input id="avatarUpload" type="file" accept="image/*" data-avatar-upload><p class="member-muted" data-avatar-status>選擇照片後先預覽，儲存才會更換</p>'+ '<fieldset class="member-avatars" data-avatar-choices><legend>或選內建頭貼</legend>'+
      avatarChoices(u,'我的專屬頭貼')+
      '</fieldset><label>顯示姓名'+(firstSetup?'<em class="req-tag">必填</em>':'')+'<input name="displayName" required maxlength="30" autocomplete="name" value="'+A.esc(u.name,true)+'"></label>'+
      '<label>部門'+(firstSetup?'<em class="req-tag">必填</em>':'')+departmentInput(u.department)+'</label>'+
      '<p class="member-muted member-unsaved" data-unsaved hidden>上方為預覽，尚未儲存</p></div>'+
      // 2026-12-03 健檢 A-01：按鈕與錯誤訊息放在視窗底部固定列，上面的欄位區自己捲動
      '<div class="profile-foot">'+messageBox()+'<button class="btn primary" type="submit">儲存修改</button></div></form></dialog>'+
      // 2026-11-18 收款資料：當負責人時，參加的人按「付款」會看到（pay.js）
      // 2026-11-29 改成多筆付款方式（銀行、其他，每筆可附 QR Code；既有街口資料保留；LINE Pay 已移除），最多 5 種
      '<form class="member-editor member-payinfo pm-v2" data-payinfo novalidate><h2>收款資料</h2>'+
      '<p class="member-muted">你當團購負責人或收款人時，參加的人按「付款」會看到這裡的付款方式。登入本站的會員都看得到，請只填可以給同事看的資料；最多 5 種。</p>'+
      '<div class="pm-list" data-pm-list><p class="pm-empty">正在讀取收款資料…</p></div>'+
      '<div class="pm-editor" data-pm-editor hidden><h3 data-pm-title>新增付款方式</h3>'+
      '<fieldset class="pm-types"><legend>種類</legend>'+
      [['bank','銀行轉帳'],['other','其他']].map(function(t){return '<label><input type="radio" name="pmType" value="'+t[0]+'"><span>'+t[1]+'</span></label>';}).join('')+
      '</fieldset><div class="pm-fields">'+
      '<label data-pm-name-wrap><span data-pm-name-label>銀行（代碼和名稱）</span><input name="pmName" maxlength="40" autocomplete="off"></label>'+
      '<label><span data-pm-acct-label>帳號</span><input name="pmAccount" maxlength="40" autocomplete="off"></label></div>'+
      '<div class="pm-qr-field"><span class="pm-label">QR Code（選填）</span><div class="pm-qr-row"><span class="pm-qr-preview" data-pm-qr-preview>未上傳</span>'+
      '<div class="pm-qr-tools"><label class="btn sm pm-qr-pick"><span data-pm-qr-pick-text>上傳圖片</span><input type="file" accept="image/*" class="pm-file" data-pm-qr-file></label>'+
      '<button type="button" class="btn sm" data-pm-qr-remove hidden>移除圖片</button></div></div>'+
      '<p class="pm-hint" data-pm-qr-status></p></div>'+
      '<div class="pm-editor-actions"><button type="submit" class="btn primary">儲存</button><button type="button" class="btn" data-pm-cancel>取消</button></div></div>'+
      '<button type="button" class="btn pm-add" data-pm-add hidden>＋ 新增付款方式</button>'+
      '<p class="payinfo-status" data-pay-status role="status" aria-live="polite" hidden></p></form>'+
      (u.demo?'':'<form class="member-editor member-password" data-password novalidate><h2>登入密碼</h2><p class="member-muted" data-pass-state>正在確認密碼狀態…</p>'+
      '<label>新密碼<input type="password" name="pw1" autocomplete="new-password" maxlength="64" aria-describedby="passHint"></label><p class="pass-hint" id="passHint">'+PASS_HINT+'</p><label>再輸入一次<input type="password" name="pw2" autocomplete="new-password" maxlength="64"></label>'+
      '<p class="member-status" data-pass-err role="alert" hidden></p><div class="actions"><button class="btn primary" type="submit">儲存密碼</button></div></form>')+'</div>');
    var form = root.querySelector('[data-profile]');
    root.querySelector('[data-logout]').onclick = function() { A.ask({title:'確定要登出嗎？',okText:'登出',cancelText:'取消'}).then(function(ok){ if(ok!==true)return; doLogout(); }); };
    function doLogout() { if(demo()){verified=null;A.setUser(null);go('#/members/login');}else auth.signOut().catch(function(e){notify(root,errorText(e));}); };
    var dialog=root.querySelector('.profile-dialog');
    dialog.addEventListener('close',function(){imageJob++;imageBusy=false;form.querySelector('button[type="submit"]').disabled=savingProfile;form.querySelector('[data-avatar-status]').textContent='選擇照片後先預覽，儲存才會更換';form.reset();avatarImage=u.avatarImage||'';form.querySelector('[data-avatar-upload]').value='';form.querySelector('[data-unsaved]').hidden=true;form.querySelector('[data-draft-avatar]').innerHTML=avatar(u,'member-avatar-large');});
    // 2026-12-03 健檢 A-04：第一次登入還沒存資料時，× 、Esc、點外面都不關視窗，改提示「要先完成資料才能使用」
    function tryClose(){if(firstSetup){showFootMsg('要先完成資料才能使用');return;}dialog.close();}
    root.querySelector('[data-profile-close]').onclick=tryClose;
    dialog.addEventListener('cancel',function(e){if(firstSetup){e.preventDefault();showFootMsg('要先完成資料才能使用');}});
    dialog.addEventListener('click',function(e){if(e.target===dialog){var r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)tryClose();}});
    function showFootMsg(t){var el=form.querySelector('[data-member-status]');if(el){el.textContent=t;el.hidden=!t;}}
    function profileErr(el,msg){if(A.fieldErr)A.fieldErr(el,msg,el.closest('label')||el);else notify(root,msg);}
    function profileClear(el){if(A.clearFieldErr)A.clearFieldErr(el);}
    function openProfile(focusName){dialog.showModal();form.scrollTop=0;if(focusName){form.elements.displayName.focus();form.elements.displayName.select();}}
    root.querySelector('[data-edit-avatar]').onclick=function(){openProfile(false);};
    root.querySelector('[data-edit-name]').onclick=function(){openProfile(true);};
    if(firstSetup)openProfile(true);
    // 專屬頭貼：目前存的就是這張時，選單預設勾它（不是勾內建編號）
    showOwnChoice(form,u,u.avatarImage,function(){return avatarTouched;}).then(function(url){ownUrl=url;});
    function previewChanges(){
      var selected=form.querySelector('input[name="avatar"]:checked');
      var index=selected&&selected.value!=='own' ? Number(selected.value) : 0;
      form.querySelector('[data-draft-avatar]').innerHTML=avatar({avatar:index,avatarImage:avatarImage},'member-avatar-large');
      root.querySelector('[data-unsaved]').hidden=false;
    }
    form.querySelector('[data-avatar-upload]').addEventListener('change',function() {
      var file=this.files&&this.files[0],status=form.querySelector('[data-avatar-status]');
      if(!file)return;
      imageBusy=true;var job=++imageJob;
      var submit=form.querySelector('button[type="submit"]');submit.disabled=true;
      status.textContent='正在壓縮照片…';
      compressAvatar(file).then(function(data){
        if(!form.isConnected||!dialog.open||job!==imageJob)return;
        avatarImage=data;
        form.querySelectorAll('input[name="avatar"]').forEach(function(radio){radio.checked=false;});
        status.textContent='預覽完成（約 '+Math.ceil(data.length*.75/1024)+' KB），請按儲存修改';
        previewChanges();
      }).catch(function(e){if(form.isConnected&&job===imageJob)status.textContent=e.message;}).finally(function(){if(job!==imageJob)return;imageBusy=false;if(form.isConnected)submit.disabled=savingProfile;});
    });
    form.querySelectorAll('input[name="avatar"]').forEach(function(radio){
      radio.addEventListener('change',function(){if(!radio.checked)return;avatarTouched=true;var status=form.querySelector('[data-avatar-status]');form.querySelector('[data-avatar-upload]').value='';
        if(radio.value==='own'){avatarImage=ownUrl;status.textContent='已選專屬頭貼，按儲存才會更換';previewChanges();return;}
        avatarImage='';status.textContent='已選內建頭貼，儲存後移除舊照片';previewChanges();});
    });
    form.elements.displayName.addEventListener('input',function(){profileClear(form.elements.displayName);previewChanges();});
    form.elements.department.addEventListener('input',function(){profileClear(form.elements.department);previewChanges();});
    form.onsubmit = function(e) {
      e.preventDefault();
      var submit=form.querySelector('button[type="submit"]');
      if(savingProfile||imageBusy)return;
      // 2026-12-03 健檢 A-01：錯誤顯示在出錯欄位正下方並標紅，自動捲到第一個錯誤
      var nameEl=form.elements.displayName,deptEl=form.elements.department,firstBad=null;
      showFootMsg('');profileClear(nameEl);profileClear(deptEl);
      var identity=window.LunchIdentity.fields(nameEl.value,deptEl.value);
      if(!nameEl.value.trim()){profileErr(nameEl,'請填寫姓名');firstBad=nameEl;}
      if(!deptEl.value.trim()){profileErr(deptEl,'請填寫部門');firstBad=firstBad||deptEl;}
      if(!firstBad&&!identity){profileErr(nameEl,'姓名和部門不能換行，也不能有特殊控制字元');firstBad=nameEl;}
      if(firstBad){var lb=firstBad.closest('label')||firstBad;if(lb.scrollIntoView)lb.scrollIntoView({block:'center'});firstBad.focus({preventScroll:true});return;}
      var selected=form.querySelector('input[name="avatar"]:checked');
      if(!selected&&!avatarImage){notify(root,'請選一個內建頭貼，或上傳自己的照片。');return;}
      var own=!!selected&&selected.value==='own';
      if(own&&(!ownUrl||avatarImage!==ownUrl)){notify(root,'專屬頭貼還在載入，請稍候再按儲存。');return;}
      var oldAvatar=Number(u.avatar);oldAvatar=Number.isInteger(oldAvatar)&&oldAvatar>=0&&oldAvatar<avatars.length?oldAvatar:0;
      var p=Object.assign({},identity,{avatar:selected&&!own?Number(selected.value):oldAvatar,avatarImage:avatarImage||'',updatedAt:A.now()});
      savingProfile=true;submit.disabled=true;
      var saving=u.demo?A.DB.update('members/'+u.uid,p):window.LunchIdentity.save(A.DB,u.uid,p,u);
      saving.then(function(){
        if(!verified||verified.uid!==u.uid)return;
        Object.assign(verified,p,{needsProfile:false});var wasFirst=firstSetup;firstSetup=false;
        A.setUser(verified);
        // 關視窗會 form.reset()，先把「預設勾選」改成剛存的那個，下次打開才不會勾回舊的
        form.querySelectorAll('input[name="avatar"]').forEach(function(r){r.defaultChecked=r===selected;});
        if(dialog.open)dialog.close();A.toast('頭貼與姓名已更新');
        if(wasFirst){var next=pendingNext;pendingNext='';go(next||'#/');}checkMustChange();
      }).catch(function(er){
        if(!form.isConnected)return;
        if(er&&er.code==='member/name-taken'){profileErr(form.elements.displayName,er.message);var l2=form.elements.displayName.closest('label');if(l2&&l2.scrollIntoView)l2.scrollIntoView({block:'center'});form.elements.displayName.focus({preventScroll:true});}
        else if(er&&er.code==='member/identity-registry-updating'){notify(root,er.message);}
        else if(/permission[_-]denied/i.test(String(er&&er.code||'')))notify(root,'無法儲存會員資料。請重新整理確認目前資料再試。');
        else notify(root,errorText(er));
      }).finally(function(){savingProfile=false;submit.disabled=imageBusy;});
    };
    wirePayInfo(root,u);wirePassword(root);if(u.roleManager)wireRoles(root);if(window.LunchAccount)window.LunchAccount.mount(root,u);
  }
  // 2026-11-18 收款資料表單：讀不到舊資料時不給存，免得用空白蓋掉原本的帳號。
  // 2026-11-29 改成多筆：清單＋一個編輯區（新增／編輯共用）；每次儲存把整筆 payInfo/<uid> 換成新格式（舊的 bank／account／linePayQr 一起換掉）。
  function wirePayInfo(root,u) {
    var f=root.querySelector('[data-payinfo]'),LP=window.LunchPay;if(!f)return;
    var status=f.querySelector('[data-pay-status]'),listEl=f.querySelector('[data-pm-list]'),editor=f.querySelector('[data-pm-editor]'),addBtn=f.querySelector('[data-pm-add]');
    var fileIn=f.querySelector('[data-pm-qr-file]'),qrPrev=f.querySelector('[data-pm-qr-preview]'),qrRemove=f.querySelector('[data-pm-qr-remove]'),qrStatus=f.querySelector('[data-pm-qr-status]');
    var busy=false,ready=false,list=[],editing=null,draftQr='',qrJob=0,qrBusy=false;
    var ICON={bank:'<path d="M4 9.5 12 5l8 4.5M5.5 10v7m4.3-7v7m4.4-7v7m4.3-7v7M4 19h16"/>',other:'<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18"/>'};
    function say(t,bad){status.textContent=t;status.classList.toggle('is-bad',!!bad);status.hidden=!t;if(t&&status.scrollIntoView)status.scrollIntoView({block:'nearest'});}
    // 2026-12-03 健檢 A-09／A-10：欄位錯誤顯示在欄位正下方、框標紅；改內容、取消、重開都會清掉
    function pmFields(){return [f.elements.pmName,f.elements.pmAccount,f.querySelector('.pm-qr-field'),f.querySelector('.pm-types')];}
    function clearPmErr(){pmFields().forEach(function(x){if(!x)return;if(A.clearFieldErr)A.clearFieldErr(x);});}
    function pmErr(el,msg){var after=el.closest&&el.closest('label')||el;if(A.fieldErr){A.fieldErr(el,msg,after);}else say(msg,true);if(after.scrollIntoView)after.scrollIntoView({block:'center'});if(el.focus&&el.tagName==='INPUT')el.focus({preventScroll:true});}
    if(!LP||!LP.pack){say('收款功能沒有載入，請重新整理頁面。',true);listEl.innerHTML='';return;}
    function summary(m){
      var parts=[];if(m.type==='bank'&&m.name)parts.push(m.name);if(m.account)parts.push(m.account);if(m.qr)parts.push('有 QR Code');
      return parts.join(' · ');
    }
    function draw(){
      if(!list.length)listEl.innerHTML='<p class="pm-empty">還沒有付款方式；參加的人按「付款」時，會請他們直接找你付款。</p>';
      else listEl.innerHTML=list.map(function(m){
        var thumb=m.qr?'<img src="'+A.esc(m.qr,true)+'" alt="">':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+(ICON[m.type]||ICON.other)+'</svg>';
        return '<div class="pm-item'+(editing===m.id?' is-editing':'')+'" data-pm-id="'+m.id+'"><span class="pm-thumb" aria-hidden="true">'+thumb+'</span>'+
          '<div class="pm-info"><b>'+esc(LP.title(m))+'</b><span>'+esc(summary(m))+'</span></div>'+
          '<div class="pm-item-actions"><button type="button" class="pm-link" data-pm-edit="'+m.id+'" aria-label="編輯 '+esc(LP.title(m))+'">編輯</button><button type="button" class="pm-link" data-pm-del="'+m.id+'" aria-label="刪除 '+esc(LP.title(m))+'">刪除</button></div></div>';
      }).join('');
      addBtn.hidden=!ready||editing!==null||list.length>=LP.MAX_METHODS;
      listEl.querySelectorAll('button').forEach(function(b){b.disabled=busy||editing!==null;});
    }
    function setQr(v){
      draftQr=v||'';
      qrPrev.innerHTML=draftQr?'<img src="'+A.esc(draftQr,true)+'" alt="QR Code 預覽">':'未上傳';
      qrRemove.hidden=!draftQr;
      f.querySelector('[data-pm-qr-pick-text]').textContent=draftQr?'換一張':'上傳圖片';
    }
    function typeChanged(){
      var t=(f.querySelector('input[name="pmType"]:checked')||{}).value||'bank',nameWrap=f.querySelector('[data-pm-name-wrap]'),acct=f.elements.pmAccount;
      nameWrap.hidden=!(t==='bank'||t==='other');
      f.querySelector('[data-pm-name-label]').textContent=t==='bank'?'銀行（代碼和名稱）':'名稱';
      f.elements.pmName.placeholder=t==='bank'?'例：812 台新銀行':'例如：全支付';
      f.querySelector('[data-pm-acct-label]').textContent=t==='bank'?'帳號':'帳號或 ID（選填）';
      acct.placeholder=t==='bank'?'例如：1234-5678-9012':'不填就只顯示 QR Code';
      acct.inputMode=t==='bank'?'numeric':'text';
      qrStatus.textContent=t==='bank'?'選填：銀行 App 的收款碼截圖':'建議上傳 App 裡的收款碼截圖，參加的人可以直接掃';
    }
    function openEditor(m){
      editing=m?m.id:'';qrJob++;qrBusy=false;fileIn.value='';
      f.querySelector('[data-pm-title]').textContent=m?'編輯付款方式':'新增付款方式';
      var legacy=f.querySelector('[data-pm-legacy]');if(legacy)legacy.remove();
      if(m&&m.type==='jkopay'){
        legacy=document.createElement('label');legacy.setAttribute('data-pm-legacy','');
        legacy.innerHTML='<input type="radio" name="pmType" value="jkopay"><span>街口支付（既有資料）</span>';
        legacy.querySelector('input').addEventListener('change',typeChanged);
        f.querySelector('.pm-types').appendChild(legacy);
      }
      var t=m?m.type:'bank';
      f.querySelectorAll('input[name="pmType"]').forEach(function(r){r.checked=r.value===t;});
      f.elements.pmName.value=m?m.name:'';f.elements.pmAccount.value=m?m.account:'';
      setQr(m?m.qr:'');typeChanged();say('');clearPmErr();
      editor.hidden=false;draw();
      var first=f.querySelector('input[name="pmType"]:checked');if(first)first.focus();
      if(editor.scrollIntoView)editor.scrollIntoView({block:'nearest'});
    }
    function closeEditor(){clearPmErr();say('');var back=editing;editing=null;qrJob++;qrBusy=false;editor.hidden=true;draw();var b=back&&listEl.querySelector('[data-pm-edit="'+back+'"]');(b||addBtn).focus&&(b||addBtn).focus();}
    function save(next,ok){
      busy=true;draw();say('儲存中…');
      var payload={updatedAt:A.now()},packed=LP.pack(next);if(Object.keys(packed).length)payload.methods=packed;
      return A.DB.set('payInfo/'+u.uid,payload).then(function(){
        LP.forget(u.uid);if(!f.isConnected)return;
        list=LP.clean(payload).methods;editing=null;editor.hidden=true;
        say(ok);A.toast('收款資料已儲存');
      }).catch(function(er){if(f.isConnected)say(errorText(er),true);}).finally(function(){busy=false;if(f.isConnected)draw();});
    }
    A.DB.get('payInfo/'+u.uid).then(function(v){if(!f.isConnected)return;list=LP.clean(v).methods;ready=true;draw();}).catch(function(){if(!f.isConnected)return;listEl.innerHTML='';say('暫時讀不到收款資料，請重新整理後再試。',true);});
    addBtn.onclick=function(){if(ready&&!busy&&list.length<LP.MAX_METHODS)openEditor(null);};
    listEl.addEventListener('click',function(e){
      var ed=e.target.closest('[data-pm-edit]'),del=e.target.closest('[data-pm-del]');
      if(busy||!ready||editing!==null)return;
      if(ed){openEditor(list.filter(function(m){return m.id===ed.getAttribute('data-pm-edit');})[0]);return;}
      if(del){
        var m=list.filter(function(x){return x.id===del.getAttribute('data-pm-del');})[0];if(!m)return;
        // 2026-12-03 健檢 A-15：用網站自己的確認視窗，寫清楚是哪一筆（銀行＋帳號末四碼）
        var d=LP.digits(m.account||''),last4=d?d.slice(-4):'',label=m.type==='bank'?'銀行轉帳｜'+(m.name||'')+(last4?'・帳號末四碼 '+last4:(m.qr?'（QR）':'')):(m.type==='other'?LP.title(m)+'｜':LP.title(m)+'｜')+(last4?'末四碼 '+last4:'（QR）');
        if(m.type!=='bank'&&!last4&&!m.qr)label=LP.title(m);
        A.ask({title:'刪除「'+label+'」？',body:'刪除後同事付款時就看不到這個方式。',okText:'刪除',danger:true}).then(function(ok){
          if(ok!==true||busy||!f.isConnected)return;
          save(list.filter(function(x){return x!==m;}),'已刪除「'+LP.title(m)+'」。');
        });
      }
    });
    f.querySelectorAll('input[name="pmType"]').forEach(function(r){r.addEventListener('change',typeChanged);});
    f.querySelector('[data-pm-cancel]').onclick=function(){if(!busy)closeEditor();};
    [f.elements.pmName,f.elements.pmAccount].forEach(function(x){x.addEventListener('input',function(){if(A.clearFieldErr)A.clearFieldErr(x);});});
    f.querySelectorAll('input[name="pmType"]').forEach(function(r){r.addEventListener('change',clearPmErr);});
    qrRemove.onclick=function(){qrJob++;qrBusy=false;fileIn.value='';setQr('');qrStatus.textContent='已移除圖片，按儲存才會生效';};
    fileIn.addEventListener('change',function(){
      var file=fileIn.files&&fileIn.files[0];if(!file)return;
      var job=++qrJob;qrBusy=true;qrStatus.textContent='正在處理圖片…';
      LP.compressQr(file).then(function(d){if(job!==qrJob||!f.isConnected)return;setQr(d);qrStatus.textContent='已放上預覽（約 '+Math.ceil(d.length*.75/1024)+' KB），按儲存才會生效';})
        .catch(function(er){if(job===qrJob&&f.isConnected)qrStatus.textContent=er.message;})
        .finally(function(){if(job===qrJob){qrBusy=false;fileIn.value='';}});
    });
    f.onsubmit=function(e){
      e.preventDefault();if(busy||!ready||editing===null)return;
      if(qrBusy){say('圖片還在處理，請稍候再按儲存',true);return;}
      var t=(f.querySelector('input[name="pmType"]:checked')||{}).value;
      var name=f.elements.pmName.value.trim().replace(/\s+/g,' '),account=f.elements.pmAccount.value.trim().replace(/\s+/g,' ');
      var original=editing&&list.filter(function(m){return m.id===editing;})[0];
      clearPmErr();
      if(!LP.canSelectType(t,original&&original.type)){pmErr(f.querySelector('.pm-types'),'請選付款方式的種類');return;}
      if(t!=='bank'&&t!=='other')name='';
      if(name&&!LP.textOk(name,40)){pmErr(f.elements.pmName,'名稱最多 40 個字，不能換行');return;}
      if(account&&!LP.textOk(account,40)){pmErr(f.elements.pmAccount,'帳號最多 40 個字，不能換行');return;}
      if(t==='bank'){
        // 2026-12-03 健檢 A-14：銀行要有 3 碼代碼；帳號去掉空白與「-」後必須是 8–16 碼數字
        if(!name){pmErr(f.elements.pmName,'請填銀行代碼和名稱，例：812 台新銀行');return;}
        if(!/(^|\D)\d{3}(\D|$)/.test(name)){pmErr(f.elements.pmName,'銀行要包含 3 碼銀行代碼，例：812 台新銀行');return;}
        if(account){
          var plain=account.replace(/[\s-]/g,'');
          if(!/^\d+$/.test(plain)){pmErr(f.elements.pmAccount,'帳號只能填數字，可以用空格或 - 分段');return;}
          if(plain.length<8||plain.length>16){pmErr(f.elements.pmAccount,'帳號要 8 到 16 碼數字，請再確認');return;}
          account=plain;
        }
        if(!account&&!draftQr){pmErr(f.elements.pmAccount,'請填帳號，或上傳銀行 App 的收款碼');return;}
      }else{
        if(t==='other'&&!name){pmErr(f.elements.pmName,'請填這個付款方式的名稱，例如：全支付');return;}
        if(!account&&!draftQr){pmErr(f.elements.pmAccount,'請上傳收款碼，或填帳號／ID');return;}
      }
      var id=editing||LP.SLOTS.filter(function(s){return !list.some(function(m){return m.id===s;});})[0];
      if(!id){say('最多 '+LP.MAX_METHODS+' 種付款方式',true);return;}
      var item={id:id,type:t,name:name,account:account,qr:draftQr};
      var next=editing?list.map(function(m){return m.id===editing?item:m;}):list.concat([item]);
      save(next,'已儲存，參加的人按「付款」就看得到。');
    };
  }
  function wireRoles(root){
    if(!verified || !verified.roleManager)return;
    var managerUid=verified.uid,route=location.hash,loadedOwner='',revision=0,members={},roles={};
    var rosterMarkup=null,loadSequence=0,eyeWrites=Object.create(null);
    // 2026-12-14 使用者：頭像前面的眼睛——開眼＝正常會員，閉眼＝不能開團、訂餐，開團名單也不出現（仍可登入查看）
    var EYE_OPEN='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>';
    var EYE_SHUT='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 9.5c2.2 3.4 5.5 5.2 9.5 5.2s7.3-1.8 9.5-5.2"/><path d="M4.9 12.6l-1.8 2.6M9.4 14.5l-.8 3.1M14.6 14.5l.8 3.1M19.1 12.6l1.8 2.6"/></svg>';
    var PENCIL='<span class="member-avatar-pen" aria-hidden="true"><svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19 4 20z"/></svg></span>';
    var TRASH='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5"/></svg>';
    function shut(id){return !!(window.LunchParticipants&&window.LunchParticipants.isBlocked(id));}
    var panel=document.createElement('section');panel.className='card member-role-admin';
    panel.innerHTML='<div class="member-management-heading"><h2>會員管理</h2><span class="member-total" data-member-total></span></div><p class="member-muted">眼睛打開＝可以開團、訂餐；眼睛閉上＝只能登入查看，開團的名單也不會出現他。點頭貼可以幫會員更換頭貼。</p><div class="member-management-filters"><label>搜尋會員<input type="search" data-member-search placeholder="姓名或部門" autocomplete="off"></label><label>部門<select data-member-department><option value="">全部部門</option></select></label></div><p data-role-status role="status">讀取會員中…</p><p class="member-result-count" data-member-results role="status"></p><div class="member-list-heading'+(verified.roleOwner?' has-remove':'')+'" aria-hidden="true"><span>會員</span><span>部門</span><span>權限</span></div><div data-role-list></div>';
    root.querySelector('.member-dashboard').appendChild(panel);
    var status=panel.querySelector('[data-role-status]'),list=panel.querySelector('[data-role-list]');
    function active(){return panel.isConnected&&location.hash===route&&verified&&verified.uid===managerUid&&verified.roleManager;}
    var search=panel.querySelector('[data-member-search]'),department=panel.querySelector('[data-member-department]');
    function normalize(value){return String(value||'').normalize('NFKC').trim().toLocaleLowerCase('zh-TW');}
    search.disabled=department.disabled=true;
    search.oninput=draw;department.onchange=draw;
    list.addEventListener('click',function(ev){var b=ev.target.closest('[data-pass-reset]');if(!b||!active()||!verified.roleOwner)return;var id=b.getAttribute('data-pass-reset');if(id===managerUid||!members[id])return;b.disabled=true;passResetFlow(id,members[id].name||'這位會員').finally(function(){b.disabled=false;});});
    // 2026-12-24 點頭貼＝更換這位會員的頭貼
    function avatarButton(id){return Array.from(list.querySelectorAll('[data-member-avatar]')).find(function(el){return el.getAttribute('data-member-avatar')===id;});}
    list.addEventListener('click',function(ev){
      var b=ev.target.closest('[data-member-avatar]');if(!b||!active())return;
      var id=b.getAttribute('data-member-avatar');if(!members[id])return;
      memberAvatarDialog(panel,id,members[id],active,function(index,image){
        if(id===managerUid&&verified&&verified.uid===id){
          // 換的是自己：登入資料、右上角一起更新；setUser 會重畫整頁，畫完切回會員管理
          Object.assign(verified,{avatar:index,avatarImage:image});
          var y=window.scrollY;A.setUser(verified);
          var tab=document.getElementById('account-tab-members');if(tab)tab.click();
          window.scrollTo(0,y);return;
        }
        if(!active()||!members[id])return;
        Object.assign(members[id],{avatar:index,avatarImage:image});draw();
        var again=avatarButton(id);if(again)again.focus({preventScroll:true});
      });
    });
    // 閉眼／開眼：直接切換，不另外跳確認（再按一次就恢復）
    list.addEventListener('click',function(ev){
      var b=ev.target.closest('[data-member-eye]');
      if(!b||b.disabled||!active())return;
      var id=b.getAttribute('data-member-eye'),member=members[id];
      if(!member||id===managerUid||id===loadedOwner||eyeWrites[id])return;
      var next=!shut(id),name=member.name||'這位會員';
      eyeWrites[id]=true;b.disabled=true;
      A.DB.set('memberBlocks/'+id,next).then(function(){A.toast(next?'已關閉「'+name+'」的開團、訂餐資格':'已恢復「'+name+'」的開團、訂餐資格');},function(){A.toast('沒有改成功，請重新整理後再試。',true);}).then(function(){
        delete eyeWrites[id];if(!active())return;
        draw();
        var again=Array.from(list.querySelectorAll('[data-member-eye]')).find(function(el){return el.getAttribute('data-member-eye')===id;});
        if(again){again.disabled=false;if(document.activeElement===document.body||!document.activeElement)again.focus({preventScroll:true});}
      });
    });
    list.addEventListener('click',function(ev){
      var b=ev.target.closest('[data-member-remove]');
      if(!b||b.disabled||!active()||!verified.roleOwner)return;
      var id=b.getAttribute('data-member-remove');
      if(id===managerUid||id===loadedOwner||!members[id])return;
      b.disabled=true;
      memberRemoveFlow(id,members[id].name||'這位會員').then(function(done){
        if(b.isConnected)b.disabled=false;
        if(!done||!active())return;
        delete members[id];delete roles[id];draw();load().catch(error);
      });
    });
    window.addEventListener('lunch:blockschange',function onBlocks(){
      if(!panel.isConnected){window.removeEventListener('lunch:blockschange',onBlocks);return;}
      if(loadedOwner)draw();
    });
    function draw(){
      if(!active())return;
      var focusedEye=list.contains(document.activeElement)&&document.activeElement.getAttribute('data-member-eye');
      var focusedRole=list.contains(document.activeElement)&&document.activeElement.dataset.roleUser;
      var all=Object.keys(members).filter(path),query=normalize(search.value);
      var filtered=all.filter(function(id){var m=members[id];return (!department.value||(m.department||'')===department.value)&&(!query||normalize((m.name||'')+' '+(m.department||'')).includes(query));});
      var closedCount=all.filter(shut).length;
      panel.querySelector('[data-member-total]').textContent=all.length+' 位會員'+(closedCount?'，'+closedCount+' 位閉眼':'');
      panel.querySelector('[data-member-results]').textContent=(query||department.value)?'顯示 '+filtered.length+' / '+all.length+' 位會員':'';
      var markup=filtered.map(function(id){
        var member=members[id],isOwner=id===loadedOwner,name=esc(member.name||'午餐夥伴');
        var choices=verified.roleOwner?['member','admin','owner']:['member','admin'];
        var control=isOwner?'<span class="role-owner-badge">最高管理者</span>':'<select class="member-role-select" data-role-user="'+esc(id)+'" aria-label="'+name+'的權限">'+choices.map(function(choice){var label={member:'會員',admin:'管理者',owner:'最高管理者'}[choice];return '<option value="'+choice+'">'+label+'</option>';}).join('')+'</select>';
        if(verified.roleOwner&&id!==managerUid)control='<div class="pass-role-ctl">'+control+'<button type="button" class="btn sm pass-reset" data-pass-reset="'+esc(id)+'">重設密碼</button></div>';
        // 自己和最高管理者不能閉眼、不能刪；刪除只有最高管理者看得到
        var locked=isOwner||id===managerUid,closed=!isOwner&&shut(id);
        var eye=locked?'<span class="member-eye is-fixed" title="'+(isOwner?'最高管理者不能關閉資格':'不能更改自己的資格')+'">'+(closed?EYE_SHUT:EYE_OPEN)+'</span>':'<button type="button" class="member-eye" data-member-eye="'+esc(id)+'" aria-pressed="'+(!closed)+'" aria-label="'+name+'的開團、訂餐資格：'+(closed?'已關閉，按一下恢復':'開啟中，按一下關閉')+'" title="'+(closed?'已關閉，按一下恢復開團、訂餐資格':'按一下關閉開團、訂餐資格')+'">'+(closed?EYE_SHUT:EYE_OPEN)+'</button>';
        var remove=verified.roleOwner&&!locked?'<button type="button" class="member-remove" data-member-remove="'+esc(id)+'" aria-label="刪除會員'+name+'" title="刪除會員">'+TRASH+'</button>':'';
        return '<div class="role-row'+(verified.roleOwner?' has-remove':'')+(closed?' is-shut':'')+'">'+eye+'<button type="button" class="member-avatar-change" data-member-avatar="'+esc(id)+'" aria-label="更換'+name+'的頭貼" title="更換頭貼">'+avatar(member)+PENCIL+'</button><div class="member-list-name"><b>'+name+'</b>'+(closed?'<small class="member-shut-note">只能查看</small>':'')+'</div><span class="member-list-department">'+esc(member.department||'未設定部門')+'</span>'+control+remove+'</div>';
      }).join('') || '<p class="member-list-empty">沒有符合條件的會員，試試其他姓名或部門。</p>';
      if(markup!==rosterMarkup){list.innerHTML=markup;rosterMarkup=markup;}
      list.querySelectorAll('[data-role-user]').forEach(function(segment){
        var id=segment.dataset.roleUser,pending=roleWrites.get(id),isOwner=id===loadedOwner;
        var role=isOwner?'owner':pending?pending.previous:roles[id]==='admin'?'admin':'member';
        var row=segment.closest('.role-row');
        if(pending)row.setAttribute('aria-busy','true');else row.removeAttribute('aria-busy');
        segment.dataset.role=role;
        segment.disabled=isOwner||Boolean(pending);
        segment.value=role;
      });
      if(focusedRole)restoreFocus(focusedRole);
      if(focusedEye&&!list.contains(document.activeElement)){var eyeAgain=Array.from(list.querySelectorAll('[data-member-eye]')).find(function(el){return el.getAttribute('data-member-eye')===focusedEye;});if(eyeAgain)eyeAgain.focus({preventScroll:true});}
    }
    function load(){
      var sequence=++loadSequence;
      return Promise.all([A.DB.get('members'),A.DB.get('roles'),A.DB.get('administration')]).then(function(values){
        if(!active()||sequence!==loadSequence)return;
        members=values[0]||{};roles=values[1]||{};loadedOwner=values[2]&&values[2].ownerUid;revision=values[2]&&values[2].revision;
        if(!loadedOwner||!Number.isInteger(revision))throw new Error('權限設定尚未完成');
        status.textContent='';status.hidden=true;search.disabled=department.disabled=false;
        var previousDepartment=department.value;
        var departments=Array.from(new Set(Object.keys(members).filter(path).map(function(id){return members[id].department||'';}).filter(Boolean))).sort(function(a,b){return a.localeCompare(b,'zh-TW');});
        department.innerHTML='<option value="">全部部門</option>'+departments.map(function(d){return '<option value="'+esc(d)+'">'+esc(d)+'</option>';}).join('');
        department.value=departments.includes(previousDepartment)?previousDepartment:'';
        draw();
      });
    }
    function restoreFocus(id){if(!active())return;var control=Array.from(list.querySelectorAll('[data-role-user]')).find(function(el){return el.dataset.roleUser===id;});if(control&&!control.disabled&&control.getClientRects().length)control.focus({preventScroll:true});}
    function error(){if(!active())return;status.hidden=false;status.textContent='權限未更新，請重新整理後再試。';}
    load().catch(error);
    list.onchange=function(event){
      var segment=event.target.closest('select[data-role-user]');if(!segment||segment.disabled||!active())return;
      var id=segment.dataset.roleUser,next=segment.value,previous=segment.dataset.role;
      segment.value=previous;
      if(next===previous||id===loadedOwner||roleWrites.has(id)||!['member','admin','owner'].includes(next))return;
      if(next==='owner'&&!verified.roleOwner)return;
      var write={next:next,previous:previous};roleWrites.set(id,write);segment.closest('.role-row').setAttribute('aria-busy','true');segment.disabled=true;
      var confirmation=next==='owner'?A.ask({title:'轉讓最高管理者？',body:'將最高管理者轉讓給「'+(members[id].name||'午餐夥伴')+'」'+(members[id].department?'（'+members[id].department+'）':'')+'。轉讓後，你會成為一般管理者，無法自行取回最高管理者權限。',okText:'確認轉讓',cancelText:'取消'}):A.ask({title:'確認變更會員權限？',body:'將「'+(members[id].name||'午餐夥伴')+'」的權限由「'+({member:'會員',admin:'管理者'}[previous])+'」改為「'+({member:'會員',admin:'管理者'}[next])+'」。',okText:'確認變更',cancelText:'取消'});
      write.done=confirmation.then(function(ok){
        if(!ok)return false;
        if(!active()||!verified.roleManager)throw new Error('權限已變更');
        if(next==='owner'){
          if(!verified.roleOwner||loadedOwner!==managerUid)throw new Error('最高管理者已變更');
          var update={administration:{ownerUid:id,revision:revision+1}};update['roles/'+id]='admin';
          if(shut(id))update['memberBlocks/'+id]=false; // 最高管理者不會是閉眼的
          return A.DB.update('',update).then(function(){A.toast('已轉讓最高管理者，你現在是管理者');return true;});
        }
        return A.DB.set('roles/'+id,next).then(function(){A.toast('會員權限已更新');return true;});
      }).then(function(saved){
        roleWrites.delete(id);
        if(!active())return;
        if(saved&&next!=='owner')roles[id]=next;
        draw();
        restoreFocus(id);
        load().catch(error);
      },function(){
        roleWrites.delete(id);
        if(!active())return;
        draw();
        restoreFocus(id);
        error();
        load().catch(error);
      });
    };
  }
  function orderView(root) {
    var alive = true, uid = verified.uid, entries = Object.create(null), groupWatches = Object.create(null);
    var pending = 0, started = false, paymentGroup = '', paymentOrder = '';
    var access = window.LunchGroupAccess;
    var orderFilter = 'unpaid';
    var orderFilters = [
      {key:'all',label:'全部'},
      {key:'unpaid',label:'未付',empty:'目前沒有未付款訂單'},
      {key:'paid',label:'已付',empty:'目前沒有已付款訂單'}
    ];
    function canPayRow(row) {
      if (!row || !row.group || row.order.cancelled || row.pending <= 0 || !window.LunchPay) return false;
      var receiver = A.collectionReceiver(row.group,row.oid);
      return Boolean(receiver && receiver !== uid && row.bill.due > 0);
    }
    var backTo=/^#\/members(\?.*)?$/.test(prevRouteNow())?['#/members','回個人資料']:['#/','回首頁'];
    root.innerHTML = shell('我的訂單', '<div data-order-content class="member-loading" role="status">正在讀取你的訂單…</div>'+messageBox(), null, backTo);
    var content = root.querySelector('[data-order-content]');
    function closePayment(gid) {
      if (paymentGroup !== gid) return;
      paymentGroup = '';paymentOrder = '';
      var close = document.querySelector('.pay-ov [data-pay-close]');
      if (close) close.click();
    }
    function formatItems(order) {
      return Object.values(order.items || {}).map(function(item) {
        return '<li>'+(typeof A.lineHtml === 'function' ? A.lineHtml(item, ' × '+esc(item.qty || 0)) : esc(typeof A.lineLabel === 'function' ? A.lineLabel(item) : item.name || item.item || '餐點')+' × '+esc(item.qty || 0))+(item.note?'<span class="member-item-note">備註：'+esc(item.note)+'</span>':'')+'</li>';
      }).join('');
    }
    function draw() {
      if (!alive || !started || pending) return;
      content.classList.remove('member-loading');
      var allRows = Object.values(entries).flat().filter(function(row){return row&&row.order&&!row.order.cancelled;});
      // 2026-12-03 健檢 D-13：團與團之間仍是最近的在前；同一個團裡自己的多張訂單「舊的在上、新的在下」，並標「第 N 張」（與團頁一致）
      var newestOf = {}, perGroup = {};
      allRows.forEach(function(row){var t = row.order.createdAt || 0;newestOf[row.gid] = Math.max(newestOf[row.gid] || 0, t);perGroup[row.gid] = (perGroup[row.gid] || 0) + 1;});
      allRows.sort(function(a,b) {
        if (a.gid !== b.gid) return (newestOf[b.gid] - newestOf[a.gid]) || (a.gid < b.gid ? -1 : 1);
        return ((a.order.createdAt || 0) - (b.order.createdAt || 0)) || (a.oid < b.oid ? -1 : a.oid > b.oid ? 1 : 0);
      });
      var seq = {}, seen = {};
      allRows.forEach(function(row){seen[row.gid] = (seen[row.gid] || 0) + 1;seq[row.gid + '/' + row.oid] = seen[row.gid];});
      if (!allRows.length) {
        content.innerHTML = '<div class="member-empty"><span data-lunch-kaomoji="noHistory" data-kaomoji-size="block"></span><h2>目前沒有訂單</h2><p>此會員帳號尚無訂單。</p><a class="btn primary" href="#/">去看看開放中的團購</a></div>';
        content.onclick = null;
        return;
      }
      var buckets = {all:allRows,unpaid:[],paid:[]};
      allRows.forEach(function(row) {
        if (!row.group || !row.bill) return;
        if (row.pending > 0) buckets.unpaid.push(row);
        else if (row.pending === 0) buckets.paid.push(row);
      });
      var filters = content.querySelector('.member-order-filters');
      if (!filters) {
        content.innerHTML = '<div class="member-order-filters" role="group" aria-label="依付款狀態篩選">'+orderFilters.map(function(filter) {
          return '<button type="button" data-order-filter="'+filter.key+'" aria-pressed="false" aria-controls="member-order-results">'+filter.label+' <span class="member-order-filter-count"></span></button>';
        }).join('')+'</div><div id="member-order-results"></div>';
        filters = content.querySelector('.member-order-filters');
      }
      filters.dataset.active = orderFilter;
      filters.querySelectorAll('[data-order-filter]').forEach(function(button) {
        var key = button.dataset.orderFilter;
        button.setAttribute('aria-pressed',String(orderFilter === key));
        button.querySelector('.member-order-filter-count').textContent = buckets[key].length;
      });
      var rows = buckets[orderFilter];
      var results = content.querySelector('#member-order-results');
      results.innerHTML = rows.length ? '<div class="member-orders">'+rows.map(function(row, index) {
        var order = row.order;
        var date = '<p>'+esc(new Date(order.createdAt || 0).toLocaleString('zh-TW'))+'</p>';
        var identity = order.department ? '<small class="order-department">'+esc(order.name)+' · '+esc(order.department)+'</small>' : '';
        var items = '<div class="member-order-items"><ul>'+formatItems(order)+'</ul></div>';
        if (!row.group) {
          return '<article class="member-order '+'is-pending'+'"><div><span class="member-kicker">'+'團購已不可查看'+'</span><h2>我的餐點</h2>'+date+identity+'</div><strong>餐點原價 '+money(total(order))+'</strong>'+items+
            '<p class="member-fine">收款及分攤金額請向團主確認。</p><div class="member-order-actions"><button type="button" class="btn sm member-pay" data-cancel-row="'+index+'">刪除訂單（截止前）</button></div>'+'</article>';
        }
        var bill = row.bill;
        var self=A.isCollectionPayer(row.group,order,row.oid);
        var state = self ? '付款人' : row.pending === 0 ? '已收齊' : row.received > 0 ? '部分收款' : '待付款';
        var nth = perGroup[row.gid] > 1 ? '第 '+seq[row.gid+'/'+row.oid]+' 張・' : '';
        var payButton = self ? '<button type="button" class="btn sm member-pay is-paid" disabled>付款人</button>' : bill.due > 0 && row.pending <= 0 ? '<button type="button" class="btn sm member-pay is-paid" disabled>已收款</button>' : canPayRow(row) ? '<button type="button" class="btn sm primary member-pay" data-pay-row="'+index+'">付款</button>' : '';
        var groupLink = '<a class="member-group-link" href="#/g/'+esc(row.gid)+'" aria-label="查看團購" title="查看團購">'+
          '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l8-8M4 4h8v8"/></svg></a>';
        var charges = '餐點原價 '+money(bill.base);
        if (bill.shipping) charges+=' · 運費 '+money(bill.shipping);
        if (bill.discount) charges+=' · 折扣 '+money(bill.discount);
        return '<article class="member-order is-linked '+(row.pending===0?'is-ok':'is-pending')+'"><div><span class="member-kicker">'+state+'</span><h2>'+esc(row.group.title || '未命名團購')+'</h2>'+date.replace('<p>', '<p>'+nth)+identity+'</div><strong>應付 '+money(bill.due)+'</strong>'+items+'<p class="member-fine">'+charges+'</p><p>已收 '+money(row.received)+' · 待付 '+money(row.pending)+'</p>'+
          '<div class="member-order-actions">'+payButton+groupLink+'</div></article>';
      }).join('')+'</div>' : '<div class="member-empty member-order-filter-empty"><h2>'+orderFilters.find(function(filter) {return filter.key===orderFilter;}).empty+'</h2><button type="button" class="btn" data-order-all>查看全部訂單</button></div>';
      content.onclick = function(event) {
        var filter = event.target.closest('[data-order-filter]');
        var showAll = event.target.closest('[data-order-all]');
        if (filter || showAll) {
          var next = showAll ? 'all' : filter.dataset.orderFilter;
          if (next !== orderFilter) {
            orderFilter = next;
            draw();
            if (showAll) filters.querySelector('[data-order-filter="all"]').focus();
          }
          return;
        }
        var cancel = event.target.closest('[data-cancel-row]');
        var pay = event.target.closest('[data-pay-row]');
        var row = cancel ? rows[Number(cancel.dataset.cancelRow)] : pay && rows[Number(pay.dataset.payRow)];
        if (cancel && row && !row.group && !row.order.cancelled) {
          cancel.disabled = true;
          A.ask({title:'刪除這筆餐點？',body:'刪除後會從訂單清單移除，團主不會幫你叫餐。',okText:'刪除餐點',cancelText:'先不要',danger:true}).then(function(ok) {
            if (!ok || !alive) return;
            var patch = {};
            patch['orders/'+row.gid+'/'+row.oid+'/cancelled'] = true;
            patch['orders/'+row.gid+'/'+row.oid+'/updatedAt'] = A.now();
            patch['userOrders/'+uid+'/'+row.gid+'/'+row.oid] = {cancelled:true};
            patch['paid/'+row.gid+'/'+row.oid] = false;
            return A.DB.update('',patch).then(function(){
              if (!alive) return;
              row.order.cancelled = true;draw();A.toast('餐點已從訂單清單移除');
            });
          }).catch(function() {
            if (alive) notify(root,'無法取消這筆訂單，團購可能已截止。若有疑問請聯絡團主。');
          }).finally(function(){cancel.disabled=false;});
          return;
        }
        if (!canPayRow(row)) return;
        paymentGroup = row.gid;paymentOrder = row.oid;
        window.LunchPay.open({
          groupId:row.gid,orderId:row.oid,payerUid:uid,paidPath:'paid/'+row.gid+'/'+row.oid,
          title:row.group.title,due:row.bill.due,closed:A.groupClosed(row.group),
          paidState:row.pending <= 0 ? 'ok' : (row.received > 0 ? 'part' : 'none')
        });
      };
    }
    function ownRows(gid, ids) {
      return Promise.all(ids.map(function(oid) {
        return A.DB.get('orders/'+gid+'/'+oid).then(function(order){
          return order&&order.userId===uid?{gid:gid,oid:oid,order:order,group:null}:null;
        }).catch(function(error){if (!access.permissionDenied(error)) throw error;return null;});
      })).then(function(rows){return rows.filter(Boolean);});
    }
    function groupRows(gid, ids, group, isCurrent) {
      return A.DB.get('orders/'+gid).then(function(orders){
        if(!isCurrent())return [];
        orders=orders||{};
        var settled=A.settlement(orders,group);
        return Promise.all(ids.map(function(oid) {
          var order=orders[oid];
          if (!isCurrent()||!order||order.userId!==uid) return null;
          var bill=order.cancelled?{base:total(order),shipping:0,discount:0,due:0,lineDues:[]}:settled.orders[oid];
          if (!bill&&!Object.keys(order.items||{}).length) bill={base:0,shipping:0,discount:0,due:0,lineDues:[]};
          if (!bill) throw new Error('SETTLEMENT_MISSING');
          return A.DB.get('paid/'+gid+'/'+oid).then(function(paid){
            if(!isCurrent())return null;
            var received=A.receivedAmount?A.receivedAmount(group,oid,order,bill,paid):(A.isCollectionPayer(group,order,oid)?bill.due:bill.lineDues.reduce(function(sum,n,i){return sum+(paid&&paid[i]?Number(n):0);},0));
            return {gid:gid,oid:oid,order:order,group:group,bill:bill,received:received,pending:bill.due-received};
          });
        })).then(function(rows){return rows.filter(Boolean);});
      });
    }
    function watch(gid, ids) {
      var revision = 0, first = true, watching = true, listeners = [], paidValues = Object.create(null);
      function applyReceipt(row){
        if(!row.group||!row.bill||!Object.prototype.hasOwnProperty.call(paidValues,row.oid))return;
        var p=paidValues[row.oid];
        row.received=A.receivedAmount?A.receivedAmount(row.group,row.oid,row.order,row.bill,p):(A.isCollectionPayer(row.group,row.order,row.oid)?row.bill.due:row.bill.lineDues.reduce(function(sum,n,i){return sum+(p&&p[i]===true?Number(n):0);},0));
        row.pending=row.bill.due-row.received;
        if(paymentGroup===gid&&paymentOrder===row.oid&&row.pending<=0)closePayment(gid);
      }
      function receivePaid(oid,value){
        paidValues[oid]=value||{};
        (entries[gid]||[]).forEach(function(row){if(row.oid===oid)applyReceipt(row);});
        draw();
      }
      function refresh(group, error) {
        if (!alive || !watching) return;
        var job = ++revision;
        if ((!group&&!error)||(group&&group.deleted)) {
          closePayment(gid);entries[gid]=[];if(first){first=false;pending--;}draw();return;
        }
        if (!access.canView(group,verified)) {
          closePayment(gid);delete entries[gid];draw();
        }
        if (error && !access.permissionDenied(error)) notify(root,'有一筆訂單暫時無法確認團購資料。');
        var load = access.canView(group,verified) ? groupRows(gid,ids,group,function(){return alive&&watching&&revision===job;}).catch(function(failure){
          if(!alive||!watching||revision!==job)return [];
          if (!access.permissionDenied(failure)) throw failure;
          if (alive && revision===job) {closePayment(gid);delete entries[gid];draw();}
          return ownRows(gid,ids);
        }) : ownRows(gid,ids);
        load.then(function(rows){
          if (alive && watching && revision===job) {rows.forEach(applyReceipt);entries[gid]=rows;}
        }).catch(function(){
          if (alive && watching && revision===job) {
            closePayment(gid);delete entries[gid];notify(root,'有一筆訂單暫時無法確認金額。');
          }
        }).finally(function(){
          if (!alive || !watching || revision!==job) return;
          if (first) {first=false;pending--;}
          draw();
        });
      }
      listeners.push(A.DB.on('groups/'+gid,refresh,{onError:function(error){refresh(null,error);}}));
      ids.forEach(function(oid){
        listeners.push(A.DB.on('paid/'+gid+'/'+oid,function(value){if(alive&&watching)receivePaid(oid,value);},{onError:function(){if(alive&&watching)receivePaid(oid,null);}}));
      });
      return function(){watching=false;if(first){first=false;pending--;}listeners.forEach(function(off){off();});};
    }
    var stopIndex=A.DB.on('userOrders/'+uid,function(index) {
      if (!alive) return;
      var groups=Object.create(null);
      Object.keys(index||{}).filter(path).forEach(function(gid){
        var ids=Object.keys(index[gid]||{}).filter(function(oid){return path(oid)&&index[gid][oid]&&index[gid][oid].cancelled!==true;}).sort();
        if(ids.length)groups[gid]=ids;
      });
      Object.keys(groupWatches).forEach(function(gid){
        var previous=groupWatches[gid],ids=groups[gid];
        if(ids&&previous.key===JSON.stringify(ids))return;
        if(paymentGroup===gid&&(!ids||ids.indexOf(paymentOrder)<0))closePayment(gid);
        previous.stop();delete groupWatches[gid];delete entries[gid];
      });
      var fresh=Object.keys(groups).filter(function(gid){return !groupWatches[gid];});
      pending+=fresh.length;started=true;
      fresh.forEach(function(gid){groupWatches[gid]={key:JSON.stringify(groups[gid]),stop:watch(gid,groups[gid])};});
      draw();
    },{onError:function(error) {
      if (!alive) return;
      if(paymentGroup)closePayment(paymentGroup);
      content.textContent='目前無法讀取你的訂單。';
      notify(root,errorText(error));
    }});
    return function(){alive=false;stopIndex();Object.keys(groupWatches).forEach(function(gid){groupWatches[gid].stop();});if(paymentGroup)closePayment(paymentGroup);};
  }
  function collectionView(root,gid) {
    var alive=true; if (!path(gid)) { root.innerHTML=shell('找不到這個團購','<p>請從團購管理頁重新開啟。</p>'); return; }
    var back=['#/g/'+gid+'/admin','回團購管理'];
    root.innerHTML=shell('會員收款統計','<p role="status">正在核對團主權限…</p>',null,back);
    A.DB.get('groups/'+gid).then(function(g) { if (!g || g.ownerUserId !== verified.uid && !verified.admin) throw new Error('OWNER'); return Promise.all([Promise.resolve(g), A.DB.get('orders/'+gid), A.DB.get('paid/'+gid)]); }).then(function(v) {
      if (!alive) return; var g=v[0],orders=v[1] || {},paid=v[2] || {},members={},sum=0,received=0,settled=typeof A.settlement === 'function' ? A.settlement(orders,g) : null;
      Object.keys(orders).forEach(function(id) { var o=orders[id]; if (!o || o.cancelled) return; var key=o.userId || 'legacy:'+id; if(!members[key])members[key]={name:o.name || '未填名字',uid:o.userId,amount:0,received:0,count:0}; var m=members[key]; m.count++; var hasSnap=!!(g.collected&&typeof g.collected[id]==='number'); /* 2026-12-03 健檢 C-01：有「實收金額」紀錄就以它為準 */ Object.values(o.items || {}).forEach(function(it,i) { var bill=settled && settled.orders && settled.orders[id]; var n = bill && bill.lineDues && bill.lineDues[i] != null ? Number(bill.lineDues[i]) : (typeof A.lineTotal === 'function' ? A.lineTotal(it) : Number(it.price || 0)*Number(it.qty || 0)); m.amount+=n;sum+=n;if(A.isCollectionPayer(g,o,id)||(!hasSnap && paid[id] && paid[id][i])) {m.received+=n;received+=n;} }); if(hasSnap&&!A.isCollectionPayer(g,o,id)){m.received+=g.collected[id];received+=g.collected[id];} });
      root.innerHTML=shell('會員收款統計','<div class="member-toolbar"><span>'+esc(g.title)+'</span></div><div class="member-metrics"><div><span>應收</span><b>'+money(sum)+'</b></div><div><span>已收</span><b>'+money(received)+'</b></div><div><span>待收</span><b>'+money(sum-received)+'</b></div></div><div class="member-table-wrap"><table class="member-table"><thead><tr><th>會員 / 訂購人</th><th>訂單數</th><th>應收</th><th>已收</th><th>待收</th></tr></thead><tbody>'+Object.keys(members).map(function(k) { var m=members[k]; return '<tr><td>'+esc(m.name)+'<small>'+(m.uid ? '會員訂單' : '舊版匿名訂單 · 未認領')+'</small></td><td>'+m.count+'</td><td>'+money(m.amount)+'</td><td>'+money(m.received)+'</td><td>'+money(m.amount-m.received)+'</td></tr>'; }).join('')+'</tbody></table></div><p class="member-fine">依專屬會員識別彙整；同名帳號不會合併。收款狀態請於團購管理更新。</p>',null,back);
    }).catch(function(e) { if(alive) root.innerHTML=shell('無法開啟收款統計','<div class="member-notice">'+(e.message === 'OWNER' ? '僅此團已驗證的團主可以查看。舊團不會自動由同名帳號接管。' : esc(errorText(e)))+'</div>',null,back); });
    return function(){alive=false;};
  }
  function guardRoute(_,parts,query,href) {
    if (!secure() || parts[0] === 'members') return true;
    if (verified && !verified.needsProfile) return true;
    pendingNext=safeNext(href);
    if (verified) { go('#/members'); return false; }
    if (!settled) { waitView(_); return false; }
    go('#/members/login?next='+encodeURIComponent(pendingNext)); return false;
  }
  // 2026-12-03 健檢 A-13：換頁紀錄。畫面可能比這個監聽器先畫好，所以畫的當下自己判斷「上一頁」，不靠誰先執行
  var hashLog=[location.hash];
  window.addEventListener('hashchange',function(){hashLog.push(location.hash);if(hashLog.length>30)hashLog.shift();});
  function prevRouteNow(){if(!hashLog)return '';var n=hashLog.length,last=hashLog[n-1];return (last===location.hash?hashLog[n-2]:last)||'';}
  function render(root,parts,query) {
    // 2026-12-03 健檢 A-13：記住是從哪一頁進「我的訂單」，返回鈕才寫對
    query=query || {}; if (!(query instanceof Object)) query={};
    if (query instanceof URLSearchParams) { var q={}; query.forEach(function(v,k){q[k]=v;});query=q; }
    var page=parts[1] || '';
    if (!verified) { if (!query.next && location.hash.indexOf('/members/login') < 0) pendingNext=safeNext(location.hash); if (!settled) return waitView(root); return loginView(root,query); }
    if (page === 'orders') return orderView(root);
    if (page === 'collection') return collectionView(root,parts[2]);
    return profileView(root);
  }
  function loadScript(src) { return new Promise(function(resolve,reject){var s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=function(){reject(new Error('SDK'));};document.head.appendChild(s);}); }
  function initAuth() {
    if (!configured()) return;
    var SLOW='登入服務回應較慢，可稍候重新整理再試。';
    settleTimer=setTimeout(function(){settleTimer=null;if(settled)return;settled=true;startupError=SLOW;updateNav();A.route();},12000);
    var appReady=typeof A.firebaseReady === 'function' ? A.firebaseReady() : Promise.resolve();
    appReady.then(function(){ if(!window.firebase) return loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js'); }).then(function(){if(!firebase.apps.length)firebase.initializeApp(config());return typeof firebase.auth === 'function' ? null : loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js');}).then(function(){auth=firebase.auth();return auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);}).then(function(){auth.onAuthStateChanged(function(fu){if(roleOff){roleOff();roleOff=null;}authReady=true;var expected=fu&&fu.uid; verified=null;
      if (!fu) { if(window.LunchMascot)window.LunchMascot.hide();settle(); if(startupError===SLOW)startupError=''; A.setUser(null); return; }
      settled=false;if(window.LunchMascot)window.LunchMascot.show('Hi！要來點什麼');
      Promise.all([A.DB.get('members/'+fu.uid),fu.getIdTokenResult(),A.DB.get('roles/'+fu.uid).catch(function(){return null;}),A.DB.get('administration')]).then(function(values){var p=values[0],claims=values[1].claims || {}; if(!auth.currentUser || auth.currentUser.uid!==expected)return;p=p||{};var signedMember={uid:fu.uid,id:fu.uid,name:p.name || fu.displayName || '午餐夥伴',department:p.department || '',departmentKey:p.departmentKey||'',nameKey:p.nameKey||'',avatar:p.avatar || 0,avatarImage:p.avatarImage || '',authenticated:true,needsProfile:!p.updatedAt || !window.LunchIdentity.claimPath(p),ownerUid:values[3]&&values[3].ownerUid,roleOwner:!!(values[3]&&values[3].ownerUid===fu.uid),roleManager:!!(values[3]&&values[3].ownerUid===fu.uid)||values[2]==='admin',admin:!!(values[3]&&values[3].ownerUid===fu.uid)||values[2]==='admin'};var next=pendingNext;if(!signedMember.needsProfile)pendingNext='';return finishSignIn(function(){if(!auth.currentUser||auth.currentUser.uid!==expected)return;verified=signedMember;settle();if(startupError===SLOW)startupError='';if(verified.needsProfile){if(location.hash!=='#/members')go('#/members');}else if(next&&location.hash.indexOf('#/members')===0)go(next);A.setUser(verified);checkMustChange();var liveRole=values[2],liveOwner=values[3]&&values[3].ownerUid;
            function syncAuthority(){if(!verified||verified.uid!==fu.uid)return;var owner=liveOwner===fu.uid,admin=owner||liveRole==='admin';if(verified.ownerUid!==liveOwner||verified.roleOwner!==owner||verified.admin!==admin||verified.roleManager!==admin){verified.ownerUid=liveOwner;verified.roleOwner=owner;verified.admin=verified.roleManager=admin;A.setUser(verified);}}
            var roleUnsub=A.DB.on('roles/'+fu.uid,function(role){liveRole=role;syncAuthority();}),ownerUnsub=A.DB.on('administration',function(state){liveOwner=state&&state.ownerUid;syncAuthority();});roleOff=function(){roleUnsub();ownerUnsub();};});}).catch(function(){if(!auth.currentUser||auth.currentUser.uid!==expected)return;if(window.LunchMascot)window.LunchMascot.hide();startupError='無法確認帳號權限，請重新登入。';verified=null;settle();A.setUser(null);});
    });}).catch(function(){if(window.LunchMascot)window.LunchMascot.hide();startupError='會員登入載入失敗，請聯絡站長檢查登入設定與授權網域。';settle();updateNav();A.route();});
  }
  function updateNav() {
    // 2026-11-28 使用者：登入畫面不該出現「店家」——沒登入時標記在 <html>，由 mobile-nav.css 藏起上方與手機底部的「店家」
    document.documentElement.classList.toggle('lunch-signed-in',!!verified);
    var nav=document.querySelector('header .nav');if(!nav)return;
    var el=nav.querySelector('[data-members-nav]');if(!el){el=document.createElement('span');el.setAttribute('data-members-nav','');el.className='member-nav';nav.appendChild(el);}
    el.innerHTML=!verified && !settled ? '' : verified ?'<a class="btn sm" href="#/members/orders">我的訂單</a><a class="member-nav-profile" href="#/members" aria-label="我的會員資料">'+avatar(verified)+'<span>'+esc(verified.name)+'</span></a><button type="button" class="member-nav-logout" data-member-nav-logout>登出</button>' : '<a class="btn sm primary" href="#/members/login">會員登入</a>';
    var b=el.querySelector('[data-member-nav-logout]');if(b)b.onclick=function(){if(demo()){verified=null;A.setUser(null);go('#/members/login');}else if(auth)auth.signOut().catch(function(){A.toast('登出未成功，請稍後重試');});};
  }
  function start() {
    A=window.LunchApp; if(!A)return;
    A.registerRoute('members',render);
    if(typeof A.setRouteGuard==='function')A.setRouteGuard(guardRoute);
    window.LunchMembers={guardRoute:guardRoute,getUser:user,isConfigured:configured,isSecure:secure,avatarHtml:avatar,recolorIfGreen:recolorIfGreen};
    window.addEventListener('lunch:userchange',updateNav);
    settled = !configured();
    updateNav();
    A.route();
    initAuth();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();

