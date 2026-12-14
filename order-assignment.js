(function () {
  'use strict';

  var A = window.LunchApp;
  var busy = false;
  var own = Object.prototype.hasOwnProperty;

  function validId(id) {
    return typeof id === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(id);
  }

  function validMember(profile) {
    return profile && typeof profile.name === 'string' && profile.name.trim() && profile.name.length <= 30 &&
      typeof profile.department === 'string' && profile.department.trim() && profile.department.length <= 40;
  }

  function eligible(group, uid) {
    return group.audience !== 'selected' || (group.participants && own.call(group.participants, uid));
  }

  function memberBlocked(uid) { return !!(window.LunchParticipants && window.LunchParticipants.isBlocked(uid)); }

  function displayName(profile) {
    return profile.name + (profile.department ? '（' + profile.department + '）' : '');
  }

  // 2026-12-07 收款人也能接單；不在參加名單的會員仍不可接單
  function blockReason(group, oid, uid) {
    if (!group) return '';
    if (!eligible(group, uid)) return '不在參加名單';
    return '';
  }

  function memberCard(entry, opts) {
    var uid = entry[0], profile = entry[1], reason = entry[2] || '';
    var memberAvatars = window.LunchMembers;
    var custom = opts && typeof opts.avatar === 'function' ? opts.avatar(entry) : '';
    var fallback = custom ? '' : memberAvatars && memberAvatars.avatarHtml ?
      '<span class="order-transfer-avatar-default">' + memberAvatars.avatarHtml({ name: profile.name }) + '</span>' : '';
    return '<button type="button" class="order-transfer-person' + (reason ? ' is-blocked' : '') + '" value="' + A.esc(uid) + '" aria-pressed="false"' +
      (reason ? ' disabled' : '') + '>' +
      '<span class="order-transfer-avatar" aria-hidden="true">' + (custom ? '<span class="order-transfer-avatar-default">' + custom + '</span>' : A.memberAvSlot(uid, profile.name, 'order-transfer-avatar-slot') +
      fallback) + '<span class="order-transfer-check">✓</span></span>' +
      '<span class="order-transfer-name">' + A.esc(profile.name) + '</span>' +
      '<span class="order-transfer-department">' + A.esc(profile.department) + '</span>' +
      (reason ? '<span class="order-transfer-blocked">' + A.esc(reason) + '</span>' : '') + '</button>';
  }

  // 2026-12-09 頭貼選人視窗共用：轉讓訂單與團管理「交給」（收款人）都走這一份（LunchPersonPicker.choose）。
  // opts：title／intro／heading／okText；current＝目前那位的 uid（先選好；選回同一位時確認鈕不能按）
  function choose(members, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var overlay = document.createElement('div');
      var previous = document.activeElement;
      overlay.className = 'modal-ov';
      overlay.innerHTML = '<form class="modal order-transfer-dialog" role="dialog" aria-modal="true" aria-labelledby="orderTransferTitle">' +
        '<h2 id="orderTransferTitle">' + A.esc(opts.title || '選擇會員') + '</h2>' + (opts.intro ? '<p>' + A.esc(opts.intro) + '</p>' : '') +
        '<h3 id="orderTransferChoices">' + A.esc(opts.heading || '選擇會員') + '</h3><div class="order-transfer-options" role="group" aria-labelledby="orderTransferChoices">' +
        members.map(function (entry) { return memberCard(entry, opts); }).join('') + '</div><div class="modal-actions">' +
        '<button type="button" class="btn" data-transfer-cancel>取消</button>' +
        '<button type="submit" class="btn primary" disabled>' + A.esc(opts.okText || '下一步') + '</button></div></form>';
      var form = overlay.querySelector('form'), next = form.querySelector('button[type="submit"]');
      var choices = form.querySelector('.order-transfer-options');
      var first = choices.querySelector('.order-transfer-person:not(:disabled)');
      var cancel = form.querySelector('[data-transfer-cancel]');
      var selected = null;
      if (opts.current) {
        selected = Array.prototype.filter.call(choices.querySelectorAll('.order-transfer-person:not(:disabled)'), function (card) { return card.value === opts.current; })[0] || null;
        if (selected) selected.setAttribute('aria-pressed', 'true');
      }
      var overflow = document.body.style.overflow;
      document.body.appendChild(overlay);
      document.body.style.overflow = 'hidden';

      function finish(uid) {
        document.removeEventListener('keydown', key);
        window.removeEventListener('hashchange', cancelChoice);
        window.removeEventListener('lunch:userchange', cancelChoice);
        overlay.remove();
        document.body.style.overflow = overflow;
        if (previous && previous.isConnected) previous.focus();
        resolve(uid);
      }
      function cancelChoice() { finish(''); }
      function key(event) {
        if (event.key === 'Escape') { event.preventDefault(); cancelChoice(); }
        if (event.key !== 'Tab') return;
        var last = next.disabled ? cancel : next;
        if (!form.contains(document.activeElement) || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
      document.addEventListener('keydown', key);
      window.addEventListener('hashchange', cancelChoice);
      window.addEventListener('lunch:userchange', cancelChoice);
      choices.addEventListener('click', function (event) {
        var card = event.target.closest('.order-transfer-person');
        if (!card || card.disabled || card === selected) return;
        if (selected) selected.setAttribute('aria-pressed', 'false');
        selected = card;
        selected.setAttribute('aria-pressed', 'true');
        next.disabled = !!opts.current && card.value === opts.current;
      });
      form.addEventListener('submit', function (event) { event.preventDefault(); if (selected && !next.disabled) finish(selected.value); });
      cancel.addEventListener('click', cancelChoice);
      (selected || first).focus();
      if (selected && selected.scrollIntoView) selected.scrollIntoView({ block: 'nearest' });
    });
  }

  function check(group, order, recipient) {
    if (!group || group.deleted || !order || order.cancelled || !validId(order.userId) || order.userId === recipient ||
        typeof order.updatedAt !== 'number' || !Object.keys(order.items || {}).length) {
      throw new Error('這筆訂單已變更，請重新開啟後再試。');
    }
    if (!eligible(group, recipient)) throw new Error('這位會員尚未列入本團參加名單，請先將他加入名單。');
  }

  function orderSignature(order) {
    return JSON.stringify([order.userId, order.name, order.department, order.updatedAt, order.cancelled, order.items, order.lastTransfer]);
  }

  async function open(options) {
    if (busy || !options.active() || !validId(options.gid) || !validId(options.oid)) return;
    if (!options.ready) { A.toast('會員名單載入中，請稍後再試。', true); return; }
    var choices = Object.entries(options.members).filter(function (entry) {
      // 2026-12-14 會員管理閉眼（關閉資格）的人不列出來
      return entry[0] !== options.order.userId && validId(entry[0]) && validMember(entry[1]) && !memberBlocked(entry[0]);
    }).map(function (entry) {
      return [entry[0], entry[1], blockReason(options.group, options.oid, entry[0])];
    }).sort(function (a, b) {
      return (a[2] ? 1 : 0) - (b[2] ? 1 : 0) ||
        (a[1].department + a[1].name).localeCompare(b[1].department + b[1].name, 'zh-Hant');
    });
    if (!choices.length) { A.toast('目前沒有其他可選會員。', true); return; }
    if (!choices.some(function (entry) { return !entry[2]; })) {
      A.toast('目前沒有可以接這筆訂單的會員（不在參加名單的會員不能接）。', true);
      return;
    }
    busy = true;
    try {
      var recipient = await choose(choices, { title: '轉讓訂單', intro: '目前訂購人為 ' + displayName(options.order) + '。', heading: '選擇新訂購人', okText: '下一步' });
      if (!recipient || !options.active()) return;
      var groupPath = 'groups/' + options.gid, orderPath = 'orders/' + options.gid + '/' + options.oid;
      var selection = await Promise.all([A.DB.get(groupPath), A.DB.get(orderPath), A.DB.get('members/' + recipient)]);
      var group = selection[0], order = selection[1], profile = selection[2];
      if (!options.active()) return;
      if (!order || orderSignature(order) !== orderSignature(options.order)) throw new Error('這筆訂單已變更，請重新開啟後再試。');
      if (!validMember(profile)) throw new Error('讀不到這位會員的有效資料，請重新選擇。');
      order.id = options.oid;
      check(group, order, recipient);
      var items = Object.values(order.items).map(function (item) {
        return A.lineLabel(item) + ' × ' + item.qty + (item.note ? '（備註 ' + item.note + '）' : '');
      }).join('、');
      // 2026-12-03 健檢 C-08：對方在這團已有訂單時，先問要合併成一張還是仍分開兩張
      var allOrders = (await A.DB.get('orders/' + options.gid)) || {};
      if (!options.active()) return;
      var existing = Object.keys(allOrders).filter(function (id) {
        var o = allOrders[id];
        return id !== options.oid && o && !o.cancelled && o.userId === recipient && A.arr(o.items).length;
      }).sort(function (a, b) { return (allOrders[a].createdAt || 0) - (allOrders[b].createdAt || 0); });
      if (existing.length) {
        var held = existing.reduce(function (s, id) { return s + A.orderTotal(allOrders[id]); }, 0);
        var pick = await A.ask({
          title: profile.name + ' 在這團已經有' + (existing.length > 1 ? ' ' + existing.length + ' ' : '一') + '張訂單（' + A.money(held) + '）。',
          body: '要把轉來的 ' + items + ' 合併進他原本' + (existing.length > 1 ? '最早' : '') + '那張，還是仍分開成兩張？合併後他只會有一張，已收的錢會一起算。',
          okText: '合併成一張',
          altText: '仍分開兩張',
          cancelText: '取消'
        });
        if (pick === false || !options.active()) return;
        if (pick === true) {
          var result = await A.mergeOrdersInto(options.gid, options.oid, existing[0], JSON.stringify([order.userId, order.updatedAt, order.items]));
          if (result && options.active()) A.toast('已把訂單合併給 ' + profile.name + '，他現在是一張 ' + A.money(result.total) + '。');
          return;
        }
        await A.DB.transferOrder(options.gid, options.oid, order, recipient, profile);
        if (options.active()) A.toast('已將訂單轉給 ' + profile.name + '（分開兩張）。');
        return;
      }
      var ok = await A.ask({
        title: '確認轉讓這筆訂單？',
        body: '原訂購人 ' + displayName(order) + ' → 新訂購人 ' + displayName(profile) + '。餐點為 ' + items +
          '。訂單與應付款轉給新會員，金額與已收款狀態保留。',
        okText: '確認轉讓',
        cancelText: '取消'
      });
      if (!ok || !options.active()) return;
      await A.DB.transferOrder(options.gid, options.oid, order, recipient, profile);
      if (options.active()) A.toast('已將訂單轉給 ' + profile.name + '。');
    } catch (error) {
      if (options.active()) {
        if (/permission.denied/i.test(String(error.code || error.message))) {
          A.toast('無法轉讓。訂單、會員資料或權限可能已更新，請重新整理後再試。', true);
        } else A.fail(error);
      }
    } finally {
      busy = false;
    }
  }

  window.LunchOrderTransfer = { open: open };
  window.LunchPersonPicker = { choose: choose, card: memberCard };
})();
