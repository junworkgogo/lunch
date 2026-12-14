/* 每團參加名單：以會員 UID 判斷資格與送單進度，不以同名合併。 */
(function(){
  'use strict';
  var A=window.LunchApp;if(!A)return;
  var own=Object.prototype.hasOwnProperty;
  function uid(u){return String(u&&(u.uid||u.id)||'');}
  // 2026-12-14 會員管理的「眼睛」：memberBlocks/<uid>＝true 就是閉眼——不能開團、不能訂餐，各種選人名單也不列出他；仍可登入查看。
  // 登入後監聽一份，全站共用 isBlocked(uid)；名單有變會發 lunch:blockschange。真正擋寫入的是資料庫規則。
  var blocks={},blocksOff=null,blocksFor='';
  function isBlocked(id){return !!(id&&own.call(blocks,id)&&blocks[id]===true);}
  function watchBlocks(u){
    var id=uid(u);
    if(id===blocksFor)return;
    if(blocksOff){blocksOff();blocksOff=null;}
    blocksFor=id;blocks={};
    if(!id)return;
    blocksOff=A.DB.on('memberBlocks',function(v){
      if(blocksFor!==id)return;
      var before=JSON.stringify(blocks),mine=isBlocked(id);
      blocks=v&&typeof v==='object'?v:{};
      if(JSON.stringify(blocks)===before)return;
      window.dispatchEvent(new CustomEvent('lunch:blockschange'));
      // 自己的資格剛被打開或關閉：重畫目前這一頁
      if(isBlocked(id)!==mine)A.route();
    },{onError:function(){blocks={};}});
  }
  function canJoin(g,u){return !!g&&!isBlocked(uid(u))&&(g.audience!=='selected'||!!(uid(u)&&g.participants&&own.call(g.participants,uid(u))&&g.participants[uid(u)]));}
  function validProfile(p){return !!(p&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=30&&typeof p.department==='string'&&p.department.length<=40);}
  function clean(p){return {name:p.name,department:p.department||''};}
  function progress(g,orders){
    var roster=g&&g.participants||{},joined={},outside=[],done=[],waiting=[];
    Object.keys(orders||{}).forEach(function(id){var o=orders[id];if(!o||o.cancelled)return;var items=Array.isArray(o.items)?o.items:Object.values(o.items||{});if(!items.some(function(it){return it&&Number(it.qty)>0;}))return;var key=String(o.userId||'');if(key)joined[key]=true;if(!key||!own.call(roster,key))outside.push({id:id,name:o.name||'舊版訂單',userId:key});});
    // 已關閉資格又沒點餐的人不算「未訂餐」
    Object.keys(roster).forEach(function(id){if(!joined[id]&&isBlocked(id))return;var entry={uid:id,name:String((roster[id]||{}).name||'會員'),department:String((roster[id]||{}).department||'')};(joined[id]?done:waiting).push(entry);});
    function sort(a,b){return (a.department+a.name).localeCompare(b.department+b.name,'zh-Hant');}done.sort(sort);waiting.sort(sort);
    return {done:done,waiting:waiting,outside:outside,total:done.length+waiting.length};
  }
  function esc(s){return A.esc(s);}
  function el(tag,cls,text){var n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
  // 2026-12-14 使用者：直接列出各部門，勾起來才出現那個部門的成員，每個部門有「全選／取消」。開新團和團管理「設定」共用這一份。
  var NO_DEPT='未設定部門';
  function attr(v){return A.esc(v,true);}
  function picker(mount,initial){
    var alive=true,directory={},chosen=Object.assign({},initial&&initial.participants||{}),mode=initial&&initial.audience==='selected'?'selected':'all',loaded=false,error='',dirty=false;
    var opened=Object.create(null),existing=!!(initial&&initial.createdAt),shape=null,deptShape=null;
    // 團主一定在指定名單內、不能取消（使用者 2026-11-18：「自己開團就一定是指定會員之一」）。開新團＝目前登入者；既有團＝該團 ownerUserId（舊團沒有就不自動加）。
    function ownerId(){return existing?String(initial.ownerUserId||''):uid(A.getUser());}
    function ownerProfile(id){if(!id)return null;if(validProfile(directory[id]))return clean(directory[id]);if(validProfile(chosen[id]))return clean(chosen[id]);var u=A.getUser();return uid(u)===id&&validProfile(u)?clean(u):null;}
    function keepOwner(){var id=ownerId(),p=ownerProfile(id);if(p)chosen[id]=p;}
    mount.innerHTML='<fieldset class="audience-picker"><legend>誰可以參加這一團？</legend><div class="audience-modes"><label><input type="radio" name="audience-'+mount.id+'" value="all" '+(mode==='all'?'checked':'')+'>所有會員<span>登入後即可訂餐</span></label><label><input type="radio" name="audience-'+mount.id+'" value="selected" '+(mode==='selected'?'checked':'')+'>指定會員<span>只有名單內的會員可訂餐，管理員可查看</span></label></div>'+
      '<div class="audience-options"'+(mode==='selected'?'':' hidden')+'><div class="audience-depts" role="group" aria-label="選擇部門"></div>'+
      '<div class="audience-tools"><span data-chosen-count role="status"></span><button type="button" class="text-button" data-audience-clear>全部取消</button><input type="search" placeholder="搜尋姓名或部門" aria-label="搜尋參加會員" autocomplete="off"></div>'+
      '<div class="audience-groups"></div><p class="hint audience-load" role="status">載入會員名單中…</p></div></fieldset>';
    var options=mount.querySelector('.audience-options'),deptBox=mount.querySelector('.audience-depts'),groupBox=mount.querySelector('.audience-groups'),search=mount.querySelector('input[type=search]'),status=mount.querySelector('.audience-load'),counter=mount.querySelector('[data-chosen-count]');
    function usable(id){return validProfile(directory[id])&&!isBlocked(id);}
    function deptOf(id){return String(directory[id].department||'').trim();}
    function has(id){return own.call(chosen,id)||id===ownerId();}
    function departments(){
      var map=Object.create(null);
      Object.keys(directory).filter(usable).forEach(function(id){var d=deptOf(id);(map[d]=map[d]||[]).push(id);});
      return Object.keys(map).sort(function(a,b){return !a?1:!b?-1:a.localeCompare(b,'zh-Hant');}).map(function(d){
        return {key:d,name:d||NO_DEPT,ids:map[d].sort(function(a,b){return directory[a].name.localeCompare(directory[b].name,'zh-Hant');})};
      });
    }
    function picked(ids){return ids.filter(has).length;}
    // 名單裡已經有人的部門一律打開，不會有「選了卻看不到」的人；開新團時團主自己的部門不自動打開
    function openChosen(first){Object.keys(chosen).forEach(function(id){if(usable(id)&&(id!==ownerId()||(first&&existing)))opened[deptOf(id)]=true;});}
    function personHtml(id){
      var p=directory[id],isOwner=id===ownerId();
      return '<label class="audience-person'+(isOwner?' is-owner':'')+'"><input type="checkbox" value="'+attr(id)+'"'+(isOwner?' disabled':'')+'><span class="audience-avatar" aria-hidden="true">'+esc(Array.from(p.name)[0])+'</span><span class="audience-name"><b>'+esc(p.name)+'</b>'+(isOwner?'<small>團主・自動加入</small>':'')+'</span></label>';
    }
    function draw(){
      if(!alive)return;
      keepOwner();
      var all=departments(),term=search.value.trim().toLocaleLowerCase();
      var shown=all.filter(function(d){return term||opened[d.key];}).map(function(d){
        return {key:d.key,name:d.name,ids:term?d.ids.filter(function(id){return (directory[id].name+' '+d.name).toLocaleLowerCase().includes(term);}):d.ids};
      }).filter(function(d){return d.ids.length;});
      // 部門或名單真的不一樣才重畫，勾選時不重畫（捲動位置和鍵盤焦點才不會跑掉）
      var nextDepts=JSON.stringify(all.map(function(d){return d.key;}));
      if(nextDepts!==deptShape){
        deptShape=nextDepts;
        deptBox.innerHTML=all.map(function(d){return '<label class="audience-dept"><input type="checkbox" data-dept="'+attr(d.key)+'"><span>'+esc(d.name)+'</span><small></small></label>';}).join('');
      }
      var nextShape=JSON.stringify([ownerId(),shown.map(function(d){return [d.key,d.ids.map(function(id){return [id,directory[id].name];})];})]);
      if(nextShape!==shape){
        shape=nextShape;
        groupBox.innerHTML=shown.map(function(d){
          return '<section class="audience-group" data-group="'+attr(d.key)+'" aria-label="'+attr(d.name)+'"><div class="audience-group-head"><b>'+esc(d.name)+'</b><small></small><button type="button" class="text-button" data-group-all aria-label="全選'+attr(d.name)+'">全選</button><button type="button" class="text-button" data-group-none aria-label="取消'+attr(d.name)+'的選取">取消</button></div><div class="audience-members">'+d.ids.map(personHtml).join('')+'</div></section>';
        }).join('');
      }
      Array.prototype.forEach.call(deptBox.querySelectorAll('input'),function(input){
        var d=all.find(function(x){return x.key===input.getAttribute('data-dept');}),n=picked(d.ids);
        input.checked=!!opened[d.key];
        input.parentNode.querySelector('small').textContent=opened[d.key]?n+'／'+d.ids.length:d.ids.length+' 人';
      });
      Array.prototype.forEach.call(groupBox.querySelectorAll('.audience-group'),function(box,i){box.querySelector('small').textContent='已選 '+picked(shown[i].ids)+'／'+shown[i].ids.length;});
      Array.prototype.forEach.call(groupBox.querySelectorAll('.audience-person>input'),function(input){input.checked=has(input.value);});
      var total=Object.keys(directory).filter(function(id){return usable(id)&&has(id);});
      counter.textContent='已選 '+total.length+' 人'+(total.length===1&&total[0]===ownerId()?'（團主自動加入）':'');
      status.textContent=error||(!loaded?'載入會員名單中…':term&&!shown.length?'沒有符合的會員。':!shown.length?'勾選部門，就會列出那個部門的成員。':'尚未出現的會員，請對方先登入一次。');
    }
    var off=A.DB.on('memberDirectory',function(v){
      if(!alive)return;
      var first=!loaded,u=A.getUser();
      directory=Object.assign({},v||{});
      if(uid(u)&&validProfile(u)&&!directory[uid(u)])directory[uid(u)]=clean(u);
      Object.keys(chosen).forEach(function(id){if(!directory[id])directory[id]=chosen[id];});
      loaded=true;openChosen(first);draw();
    });
    // get() surfaces permission/network errors; on() remains the live source.
    A.DB.get('memberDirectory').catch(function(){if(alive){error='會員名單暫時無法載入，請重新整理後重試。';draw();}});
    function pick(id,on){if(on){if(usable(id))chosen[id]=clean(directory[id]);}else if(id!==ownerId())delete chosen[id];}
    function changeHandler(e){
      if(!alive)return;
      var t=e.target;
      if(t.type==='radio'){mode=t.value;options.hidden=mode!=='selected';}
      else if(t.hasAttribute('data-dept')){
        var key=t.getAttribute('data-dept');
        if(t.checked)opened[key]=true;
        else{delete opened[key];departments().forEach(function(d){if(d.key===key)d.ids.forEach(function(id){pick(id,false);});});}
      }
      else if(t.type==='checkbox'){pick(t.value,t.checked);if(t.checked&&usable(t.value))opened[deptOf(t.value)]=true;}
      else return;
      dirty=true;draw();
    }
    function clickHandler(e){
      if(!alive||!e.target.closest)return;
      var b=e.target.closest('[data-group-all],[data-group-none],[data-audience-clear]');
      if(!b)return;
      dirty=true;
      if(b.hasAttribute('data-audience-clear')){chosen={};keepOwner();draw();return;}
      var on=b.hasAttribute('data-group-all'),box=b.closest('.audience-group');
      Array.prototype.forEach.call(box.querySelectorAll('.audience-person>input'),function(input){pick(input.value,on);});
      if(on)opened[box.getAttribute('data-group')]=true;
      draw();
    }
    mount.addEventListener('change',changeHandler);
    mount.addEventListener('click',clickHandler);
    window.addEventListener('lunch:blockschange',draw);
    search.addEventListener('input',draw);
    // 搜尋框按 Enter 不要把整張開團表單送出去
    search.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229)e.preventDefault();});
    draw();
    return {value:function(){keepOwner();if(mode==='selected'&&!loaded)throw new Error('會員名單載入中，請稍後再試。');if(mode==='selected'&&error)throw new Error(error);if(mode==='selected'&&Object.keys(chosen).length>500)throw new Error('單一團購最多選擇 500 位會員。');if(mode==='selected'&&!Object.keys(chosen).length)throw new Error('請至少選擇一位可參加的會員。');return {audience:mode,participants:mode==='selected'?Object.assign({},chosen):false};},dirty:function(){return dirty;},destroy:function(){alive=false;mount.removeEventListener('change',changeHandler);mount.removeEventListener('click',clickHandler);window.removeEventListener('lunch:blockschange',draw);if(off)off();}};
  }
  function summaryHtml(g,orders,compact){
    var title='<section class="card participation-summary'+(compact?' collection-compact-progress':'')+'"><div><h2>訂餐進度</h2>';
    if(g.audience!=='selected'){
      if(compact)return '<h2>訂餐進度</h2><strong class="collection-card-value">開放中</strong><p class="collection-card-note">所有會員</p><div class="collection-card-footer"></div>';
      return title+'<p>本團開放所有會員；指定參加名單後，就能追蹤誰還沒訂餐。</p></div></section>';
    }
    var s=progress(g,orders);lastWaiting=s.waiting;
    // 資料重畫時維持「未訂餐」名單的開關狀態。
    var n=s.waiting.length,list=n?'<ul>'+s.waiting.map(function(p){
      return '<li><b>'+esc(p.name)+'</b>'+(p.department?'<small>'+esc(p.department)+'</small>':'')+'</li>';
    }).join('')+'</ul>':'<p class="wp-empty">所有參加會員都已訂餐。</p>';
    var waiting='<span class="wp-wrap"><button type="button" class="wp-btn" data-waiting-pop aria-haspopup="dialog" aria-controls="waitingPop" aria-expanded="'+waitPopOpen+'"><b>'+n+'</b><span class="wp-label">未訂餐<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></span></button><div class="waiting-pop" id="waitingPop" role="dialog" aria-label="誰還沒點"'+(waitPopOpen?'':' hidden')+'><div class="wp-head"><strong>誰還沒點</strong><span>'+n+' 人</span><button type="button" class="wp-close" data-waiting-close aria-label="關閉">×</button></div>'+list+(n?'<button type="button" class="text-button wp-copy" data-waiting-copy>複製名單</button>':'')+'</div></span>';
    if(compact){
      return '<h2>訂餐進度</h2><strong class="collection-progress-count collection-card-value" aria-label="已訂餐 '+s.done.length+' 人，共 '+s.total+' 人">'+
        s.done.length+' / '+s.total+' 人</strong><div class="collection-progress-meta collection-card-note">'+waiting+'</div>'+
        '<div class="collection-card-footer"><progress max="'+Math.max(1,s.total)+'" value="'+s.done.length+'" aria-label="訂餐進度"></progress></div>';
    }
    return title+'<p>依有效訂單即時更新，取消後會回到未訂餐。</p></div><div class="participation-numbers">'+
      '<span><b>'+s.done.length+'</b>已訂餐</span>'+waiting+'<span><b>'+s.total+'</b>參加人數</span></div></section>';
  }
  var waitPopOpen=false,lastWaiting=[];
  function syncWaitPop(focusButton){var b=document.querySelector('[data-waiting-pop]'),p=document.getElementById('waitingPop');if(b)b.setAttribute('aria-expanded',String(waitPopOpen));if(p)p.hidden=!waitPopOpen;if(focusButton&&b)b.focus();}
  document.addEventListener('click',function(e){
    var t=e.target;if(!t||!t.closest)return;
    if(t.closest('[data-waiting-pop]')){waitPopOpen=!waitPopOpen;syncWaitPop();return;}
    if(t.closest('[data-waiting-close]')){waitPopOpen=false;syncWaitPop(true);return;}
    if(t.closest('[data-waiting-copy]')){
      var text=lastWaiting.map(function(p){return p.name+(p.department?'（'+p.department+'）':'');}).join('\n');
      function selectForCopy(){
        var pop=document.getElementById('waitingPop');
        if(!pop||pop.hidden)return;
        var field=pop.querySelector('.copyfallback');
        if(!field){
          field=el('textarea','copyfallback');field.readOnly=true;
          field.setAttribute('aria-label','未訂餐名單');pop.appendChild(field);
        }
        field.value=text;field.focus();field.select();
        A.toast('已選取名單，請直接複製');
      }
      if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(function(){A.toast('已複製未訂餐名單');}).catch(selectForCopy);
      else selectForCopy();
      return;
    }
    if(waitPopOpen&&!t.closest('.waiting-pop')){waitPopOpen=false;syncWaitPop();}
  });
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&waitPopOpen){waitPopOpen=false;syncWaitPop(true);}});
  window.addEventListener('hashchange',function(){waitPopOpen=false;});
  function rosterSignature(g){return JSON.stringify({audience:g&&g.audience==='selected'?'selected':'all',participants:g&&g.audience==='selected'?Object.keys(g.participants||{}).sort().map(function(id){return [id,g.participants[id]];}):false});}
  function management(mount,g,orders,gid,initiallyOpen,options){
    options=options||{};
    var alive=true,current=g,currentOrders=orders,baseline=rosterSignature(g),saving=false,conflict=false;
    mount.innerHTML=(options.hideProgress?'':'<div data-roster-status></div>')+'<details class="card roster-edit roster-settings-details"'+(initiallyOpen?' open':'')+'><summary>'+esc(options.label||'設定參加名單')+'</summary><div class="roster-settings-body"><p class="muted">更改名單不會刪除任何既有訂單。移出名單的會員無法再新增或修改餐點，仍可在「我的訂單」於截止前取消自己的訂單。</p><div id="adminAudience"></div><div class="actions"><button type="button" class="btn primary" data-save-audience>儲存參加名單</button><button type="button" class="btn" data-reload-audience>重新載入名單</button></div><p data-audience-status role="status" hidden></p></div></details>';
    var choose=picker(mount.querySelector('#adminAudience'),g),message=mount.querySelector('[data-audience-status]');
    function draw(){
      if(!alive)return;
      var target=mount.querySelector('[data-roster-status]');
      if(!target)return;
      target.innerHTML=summaryHtml(current,currentOrders);
      if(current.audience!=='selected')return;
      var s=progress(current,currentOrders);
      if(s.outside.length)target.insertAdjacentHTML('beforeend','<p class="roster-outside">另有 '+s.outside.length+' 筆名單外既有訂單，仍保留在收錢與叫餐彙整，不計入名單完成數。</p>');
    }
    var saveButton=mount.querySelector('[data-save-audience]');
    function resetPicker(group){choose.destroy();choose=picker(mount.querySelector('#adminAudience'),group);baseline=rosterSignature(group);conflict=false;saveButton.disabled=saving;}
    mount.querySelector('[data-reload-audience]').onclick=function(){if(saving)return;resetPicker(current);message.hidden=true;};
    saveButton.onclick=function(){var value;if(saving)return;if(conflict){message.hidden=false;message.textContent='其他人已更新參加名單，請按「重新載入名單」後再修改。';return;}try{value=choose.value();}catch(e){message.hidden=false;message.textContent=e.message;return;}saving=true;saveButton.disabled=true;var expected=baseline;
      Promise.resolve().then(function(){if(!current||current.deleted||rosterSignature(current)!==expected)throw new Error('名單已由其他人更新，請重新載入後再試。');return A.DB.updateGroupAccess(gid,current,value);}).then(function(saved){if(alive){current=saved;resetPicker(saved);message.hidden=false;message.textContent='參加名單已儲存。';}}).catch(function(e){if(alive){message.hidden=false;message.textContent=e&&e.message&&e.message.indexOf('名單已')>=0?e.message:'儲存未成功，請重新確認權限及網路後再試。';}}).finally(function(){saving=false;if(alive){conflict=rosterSignature(current)!==baseline;saveButton.disabled=conflict;}});
    };
    draw();return {update:function(group,os){var changed=rosterSignature(group)!==baseline;current=group;currentOrders=os;if(changed&&!saving){if(!choose.dirty())resetPicker(group);else{conflict=true;saveButton.disabled=true;message.hidden=false;message.textContent='其他人已更新參加名單，請按「重新載入名單」後再修改。';}}draw();},destroy:function(){alive=false;choose.destroy();}};
  }

  function syncDirectory(u){
    if(!uid(u)||!validProfile(u))return;
    var profiles={};profiles[uid(u)]=clean(u);
    var load=u.admin?A.DB.get('members').then(function(m){Object.keys(m||{}).forEach(function(id){if(validProfile(m[id]))profiles[id]=clean(m[id]);});}):Promise.resolve();
    return load.then(function(){return A.DB.get('memberDirectory');}).then(function(existing){var patch={};Object.keys(profiles).forEach(function(id){if(JSON.stringify(existing&&existing[id])!==JSON.stringify(profiles[id]))patch[id]=profiles[id];});return Object.keys(patch).length?A.DB.update('memberDirectory',patch):null;}).catch(function(){/* Profile/Auth remains usable; the picker reports unavailable directory reads. */});
  }
  // 2026-11-18：收錢頁要顯示會員自己的頭貼，但 members/ 只有本人與管理員讀得到。
  // 另開 memberAvatars/<uid>（登入者可讀，內容須與 members/<uid> 的 avatar／avatarImage 相同），本人登入或改頭貼時同步自己那筆，管理員登入時補齊全部。
  // 規則還沒發布時寫入會被拒，這裡靜默略過，不影響登入與個人資料。
  var AV_IMG=/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;
  function avatarRecord(p){var a=Number(p&&p.avatar);if(!Number.isInteger(a)||a<0||a>6)return null;var r={avatar:a},img=p&&typeof p.avatarImage==='string'?p.avatarImage:'';if(img&&img.length<=40000&&AV_IMG.test(img))r.avatarImage=img;return r;}
  function syncAvatars(u){
    var id=uid(u);if(!id||!validProfile(u))return;
    var recs={},own=avatarRecord(u);if(own)recs[id]=own;
    var load=u.admin?A.DB.get('members').then(function(m){Object.keys(m||{}).forEach(function(k){var r=avatarRecord(m[k]);if(r&&validProfile(m[k]))recs[k]=r;});}):Promise.resolve();
    return load.then(function(){return u.admin?A.DB.get('memberAvatars'):A.DB.get('memberAvatars/'+id).then(function(v){var o={};if(v)o[id]=v;return o;});}).then(function(existing){var patch={};Object.keys(recs).forEach(function(k){if(JSON.stringify(existing&&existing[k])!==JSON.stringify(recs[k]))patch[k]=recs[k];});return Object.keys(patch).length?A.DB.update('memberAvatars',patch):null;}).catch(function(){});
  }
  window.LunchParticipants={isBlocked:isBlocked,canJoin:canJoin,progress:progress,picker:picker,summaryHtml:summaryHtml,management:management,syncDirectory:syncDirectory,syncAvatars:syncAvatars};
  window.addEventListener('lunch:userchange',function(e){watchBlocks(e.detail);syncDirectory(e.detail);syncAvatars(e.detail);});
})();
