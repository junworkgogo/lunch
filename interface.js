(function(){
  'use strict';
  var app=document.getElementById('app');if(!app)return;
  // 2026-11-18 每次刪除都先跳確認視窗（共用 index.html 的 ask，同一個橘色卡片樣式）
  function confirmDel(o,fn){var A=window.LunchApp;if(A&&typeof A.ask==='function'){A.ask({title:o.title,body:o.body,okText:o.okText||'刪除',cancelText:'先不要',danger:true}).then(function(ok){if(ok)fn();});}else if(window.confirm(o.title))fn();}
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
  function button(text,fn){var b=el('button','btn sm',text);b.type='button';if(fn)b.addEventListener('click',fn);return b;}
  function numericDisplay(value){return String(value).replace(/[０-９]/g,function(c){return String.fromCharCode(c.charCodeAt(0)-0xfee0);});}
  function parse(text){var api=window.LunchApp||window.__lunch;return api&&api.parseMenu?api.parseMenu(text):null;}
  function padTime(n){return String(n).padStart(2,'0');}
  // The original input remains the source read by existing save handlers.
  function timeSelect(source){
    if(window.LunchDateTime){window.LunchDateTime.mount(source);return;}
    if(source.dataset.timeSelect)return;source.dataset.timeSelect='true';
    var label=app.querySelector('label[for="'+source.id+'"]'),name=label?label.textContent.trim():(source.getAttribute('aria-label')||'時間');
    var group=el('div','time-select'),hour=el('select'),minute=el('select'),committing=false;
    group.setAttribute('role','group');group.setAttribute('aria-label',name);
    hour.id=source.id+'-hour';minute.id=source.id+'-minute';
    hour.setAttribute('aria-label',name+'：時');minute.setAttribute('aria-label',name+'：分');
    function options(select,count,unit){var blank=el('option',null,unit);blank.value='';select.append(blank);for(var i=0;i<count;i++){var o=el('option',null,padTime(i)+' '+unit);o.value=padTime(i);select.append(o);}}
    options(hour,24,'時');options(minute,60,'分');
    function sync(){if(committing)return;var parts=/^(\d{2}):(\d{2})$/.exec(source.value);hour.value=parts?parts[1]:'';minute.value=parts?parts[2]:'';hour.disabled=minute.disabled=source.disabled;}
    function change(){committing=true;source.value=hour.value!==''&&minute.value!==''?hour.value+':'+minute.value:'';source.dispatchEvent(new Event('input',{bubbles:true}));source.dispatchEvent(new Event('change',{bubbles:true}));committing=false;}
    hour.addEventListener('change',change);minute.addEventListener('change',change);
    source.addEventListener('input',sync);source.addEventListener('change',sync);
    // Programmatic .value changes do not emit DOM events; keep both selects in sync.
    var value=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
    if(value&&value.get&&value.set)Object.defineProperty(source,'value',{configurable:true,get:function(){return value.get.call(this);},set:function(v){value.set.call(this,v);sync();}});
    group.append(hour,el('span','time-colon','：'),minute);source.after(group);source.hidden=true;
    if(label)label.htmlFor=hour.id;sync();
    if(source.form)source.form.addEventListener('reset',function(){setTimeout(sync,0);});
  }
  function businessHours(){
    var source=app.querySelector('#sh');
    if(source&&window.LunchHours)window.LunchHours.mount(source);
  }
  function times(){businessHours();app.querySelectorAll('input[type="time"]:not([data-hours-native])').forEach(timeSelect);}
  function home(){
    var hero=app.querySelector('.hero');if(!hero||hero.dataset.interfaceHome)return;hero.dataset.interfaceHome='true';
    var h=hero.querySelector('h1'),actions=hero.querySelector('.hero-actions');if(h)h.textContent='今天吃什麼？';
    // 2026-11-28 使用者指定：副標那句拿掉，只留一行小語錄（.home-greeting），這裡不再改寫 p。
    // 拿掉「查看今日團購」（就在本頁，使用者 2026-11-18 指定），只留「開新團」並改成主按鈕。
    if(actions){var create=el('a','btn primary','＋開新團');create.href='#/new';actions.replaceChildren(create);}
  }
  var homeSwitchController=null;
  function homeSwitch(){
    var nav=app.querySelector('.home-switch');
    if(homeSwitchController&&homeSwitchController.nav===nav)return;
    if(homeSwitchController)homeSwitchController.destroy();
    homeSwitchController=null;
    if(!nav)return;

    var drop=el('span','home-switch-drop');
    if(typeof drop.animate!=='function')return;
    drop.setAttribute('aria-hidden','true');
    var selected=nav.querySelector('a[aria-current="page"]');
    if(!selected)return;
    var animation=null,targetBox=null;
    var reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');

    function box(element){
      var frame=nav.getBoundingClientRect(),rect=element.getBoundingClientRect();
      return {x:rect.left-frame.left-nav.clientLeft,y:rect.top-frame.top-nav.clientTop,w:rect.width,h:rect.height};
    }
    function move(animate){
      var next=nav.querySelector('a[aria-current="page"]');
      if(!next)return;
      var to=box(next),from=animate?box(drop):null;
      selected=next;
      targetBox=to;
      if(animation){animation.cancel();animation=null;}
      drop.style.width=to.w+'px';
      drop.style.height=to.h+'px';
      function transform(x,y,sx,sy){return 'translate('+x+'px,'+y+'px) scale('+sx+','+sy+')';}
      drop.style.transform=transform(to.x,to.y,1,1);
      if(!from||reducedMotion.matches||!from.w||!from.h||!to.w||!to.h)return;

      var fromCenter=from.x+from.w/2,toCenter=to.x+to.w/2;
      var travel=toCenter-fromCenter,stretch=Math.min(1,Math.abs(travel)/to.w);
      if(!stretch)return;
      function shape(progress,width,height){
        var w=to.w*width,h=to.h*height;
        return transform(fromCenter+travel*progress-w/2,to.y+(to.h-h)/2,width,height);
      }
      // Starting at the current rendered shape lets a second tap turn the same drop around.
      animation=drop.animate([
        {transform:transform(from.x,from.y,from.w/to.w,from.h/to.h),offset:0,easing:'cubic-bezier(.32,0,.22,1)'},
        {transform:shape(.38,1+.23*stretch,1-.07*stretch),offset:.34,easing:'cubic-bezier(.15,.76,.3,1)'},
        {transform:shape(.96,1+.04*stretch,1-.015*stretch),offset:.73,easing:'ease-out'},
        {transform:shape(1,1-.045*stretch,1+.025*stretch),offset:.87,easing:'ease-out'},
        {transform:drop.style.transform,offset:1}
      ],{duration:Math.round(290+190*stretch)});
    }

    nav.prepend(drop);
    nav.classList.add('home-switch-liquid');
    move(false);
    var selectionObserver=new MutationObserver(function(){
      if(nav.querySelector('a[aria-current="page"]')!==selected)move(true);
    });
    selectionObserver.observe(nav,{subtree:true,attributes:true,attributeFilter:['aria-current']});
    var sizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(function(){
      // The first size notification is only a baseline, so it must not interrupt a tap.
      var current=box(selected);
      if(current.x!==targetBox.x||current.y!==targetBox.y||current.w!==targetBox.w||current.h!==targetBox.h)move(false);
    }):null;
    if(sizeObserver)nav.querySelectorAll('a').forEach(function(link){sizeObserver.observe(link);});
    function motionChanged(){if(reducedMotion.matches)move(false);}
    if(reducedMotion.addEventListener)reducedMotion.addEventListener('change',motionChanged);
    homeSwitchController={nav:nav,destroy:function(){
      selectionObserver.disconnect();
      if(sizeObserver)sizeObserver.disconnect();
      if(animation)animation.cancel();
      if(reducedMotion.removeEventListener)reducedMotion.removeEventListener('change',motionChanged);
    }};
  }
  function simplify(name,shop){if(!shop)return name;var escaped=shop.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');return name.replace(new RegExp('^'+escaped+'\\s*[-－—–:：/／]\\s*'),'')||name;}
  function ordering(){
    var shop=app.querySelector('.shop');
    // 店家資訊一律展開、不提供收合（使用者 2026-11-17 指定）。
    if(shop&&!shop.classList.contains('shop-open')){
      var details=el('section','shop shop-open'),summary=el('h2','shop-head','店家資訊'),body=el('div','shop-details');
      while(shop.firstChild)body.appendChild(shop.firstChild);
      var heading=body.querySelector('h2');if(heading)heading.remove();details.append(summary,body);shop.replaceWith(details);shop=details;
    }
    var menu=app.querySelector('.menu'),menuList=app.querySelector('#menu');if(!menu||!menuList)return;
    var promos=app.querySelector('.promos');if(promos&&!promos.querySelector('.promo-price-note')){var note=el('p','promo-price-note editor-note','優惠僅供參考，尚未折抵金額');promos.append(note);}
    var sum=app.querySelector('#cart .sum');if(promos&&sum&&!app.querySelector('#cart .promo-price-note'))sum.after(el('p','promo-price-note editor-note','優惠僅供參考，尚未折抵金額'));
    var shopName=shop&&shop.querySelector('.sname');shopName=shopName?shopName.textContent.trim():'';
    app.querySelectorAll('#tabs .tab').forEach(function(tab){var text=simplify(tab.textContent,shopName);if(tab.textContent!==text)tab.textContent=text;});
    menuList.querySelectorAll('.cat h2').forEach(function(h){var first=h.firstChild;if(first&&first.nodeType===3){var text=simplify(first.nodeValue,shopName);if(first.nodeValue!==text)first.nodeValue=text;}});
    if(!menu.querySelector('.menu-search')){
      var search=el('div','menu-search'),input=el('input'),clear=button('清除'),empty=el('p','search-empty','找不到符合的餐點，試試其他關鍵字。');empty.setAttribute('data-kaomoji-search-empty','');input.type='search';input.placeholder='搜尋餐點';input.setAttribute('aria-label','搜尋餐點');empty.hidden=true;empty.setAttribute('role','status');
      function filter(){var q=input.value.trim().toLocaleLowerCase(),count=0;menuList.querySelectorAll('.cat').forEach(function(cat){var visible=0;cat.querySelectorAll('.item').forEach(function(item){var name=item.querySelector('.iname');var match=!q||(name?name.textContent:item.textContent).toLocaleLowerCase().includes(q);item.hidden=!match;if(match)visible++;});cat.hidden=!visible;count+=visible;});empty.hidden=count>0;clear.hidden=!input.value;}
      input.addEventListener('input',filter);clear.addEventListener('click',function(){input.value='';filter();input.focus();});
      var tabs=app.querySelector('#tabs');if(tabs)tabs.addEventListener('click',function(e){if(e.target.closest('.tab')&&input.value){input.value='';filter();}},true);
      clear.hidden=true;search.append(input,clear);menu.prepend(search);menuList.after(empty);var face=el('span');face.setAttribute('data-lunch-kaomoji','noResults');empty.appendChild(face);
    }
  }
  var soldOpen=false;
  function settings(){
    var solds=app.querySelector('#solds'),share=app.querySelector('#body .share');
    if(solds&&share&&!share.closest('.admin-settings')){var card=solds.closest('.card');
      // 分享連結搬到供應狀態前面，連同原本的 16px 間隔一起搬，兩張卡不再黏在一起（2026-11-18）。
      if(card&&!share.dataset.moved){var gap=share.previousElementSibling;card.before(share);if(gap&&gap.getAttribute('style')==='height:16px')share.after(gap);share.dataset.moved='1';}
      var p=card&&card.querySelector('p');if(p&&p.textContent!=='切換為已售完後，同事將無法再加入這項餐點。')p.textContent='切換為已售完後，同事將無法再加入這項餐點。';
      // 供應狀態平時收起，點標題才展開（使用者 2026-11-18 指定）；同一頁內記住開關，重畫時不會自己收回去。
      var h=card&&card.querySelector('h2');
      if(h&&!card.dataset.fold){card.dataset.fold='1';card.classList.add('sold-card');
        var head=el('button','sold-toggle'),body=el('div','sold-body'),chev=el('span','sold-chev');head.type='button';head.setAttribute('aria-controls','soldsBody');body.id='soldsBody';
        chev.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
        head.append(el('span','sold-title','餐點供應狀態'),el('span','sold-count'),chev);h.replaceChildren(head);
        if(p)body.append(p);body.append(solds);h.after(body);
        head.addEventListener('click',function(){soldOpen=!soldOpen;settings();});
      }
      var tog=card&&card.querySelector('.sold-toggle'),sb=card&&card.querySelector('.sold-body');
      if(tog&&sb){var open=String(soldOpen);if(tog.getAttribute('aria-expanded')!==open)tog.setAttribute('aria-expanded',open);if(sb.hidden===soldOpen)sb.hidden=!soldOpen;
        var n=card.querySelectorAll('[data-sold][aria-checked="true"]').length,c=tog.querySelector('.sold-count'),txt=n?'已售完 '+n+' 項':'全部供應中';if(c.textContent!==txt)c.textContent=txt;c.classList.toggle('has',n>0);}
    }
    app.querySelectorAll('[data-sold]').forEach(function(b){var lab=b.querySelector('.lab'),text=b.getAttribute('aria-checked')==='true'?'已售完':'供應中';if(lab&&lab.textContent!==text)lab.textContent=text;});
    app.querySelectorAll('.soldtag').forEach(function(t){if(t.textContent!=='已售完')t.textContent='已售完';});
  }
  // Keep the original source lines. Only fields explicitly changed by the user are rewritten.
  // Category option lines and item option lines are never reserialized or dropped.
  function isOptionLine(raw){return /^(?:[ \t　]{2,}|[ \t　]*[\t　]|[ \t　]*-[ \t　]+)/.test(raw);}
  // 2026-11-25 「※ 說明」行：縮排行去掉開頭的「- 」與空白後以 ※ 開頭
  // 同樣規則另有「✎ 備註提示」行（點餐視窗備註框的提示字）：回傳 {k:'note'|'hint',text} 或 null
  function noteTextOf(raw){var t=String(raw).replace(/^[ \t　]*-[ \t　]+/,'').replace(/^[ \t　]+/,''),c=t.charAt(0);if(c!=='※'&&c!=='✎')return null;return {k:c==='※'?'note':'hint',text:t.slice(1).replace(/^[ \t　]*/,'').replace(/　/g,' ').trim()};}
  function sourceModel(text,errors){
    var invalid=new Set((errors||[]).map(function(e){return e.line-1;}));
    var lines=text.split(/\r?\n/),cats=[],cat=null,item=null;
    lines.forEach(function(raw,i){var s=raw.trim();if(!s)return;
      if(isOptionLine(raw)){
        var nt=noteTextOf(raw),owner=item||cat;
        if(nt&&owner&&!owner[nt.k]){owner[nt.k]={line:i,text:nt.text};return;}
        if(item){item.options.push(raw);item.optionLines.push(i);}else if(cat)cat.options.push(raw);return;
      }
      if(invalid.has(i))return;
      var m=/^[{｛](.*?)[}｝]$/.exec(s);if(m){cat={name:m[1].trim(),line:i,items:[],options:[]};cats.push(cat);item=null;return;}
      var parts=s.split(/[,，﹐､]/);if(parts.length<2)return;var sold=parts[parts.length-1].trim()==='停售';if(sold)parts.pop();if(parts.length<2)return;
      if(!cat){cat={name:'其他',line:-1,items:[],options:[]};cats.push(cat);}var base=parts[1].trim(),normal=parts.length===2&&/^[$＄]?[0-9０-９]+元?$/.test(base);
      item={line:i,name:parts[0].trim(),parts:parts,normal:normal,price:base.replace(/[^0-9０-９]/g,''),sold:sold,options:[],optionLines:[]};cat.items.push(item);
    });return {lines:lines,cats:cats};
  }
  // 2026-12-03 健檢 B-01／B-02／B-03／B-16／A-09：菜單編輯器重寫
  //  - 打字與離開欄位只更新資料與右邊預覽，不重畫正在編輯的那一塊（B-03）；新增、刪除這類結構變動才重畫
  //  - 每個動作都用「第幾個分類、第幾個品項」向最新的菜單文字查位置，不再拿畫出來時的行號（文字被別處改過行號就錯了）
  //  - 品項下可加選項（B-01）；飲品店的品項多一個溫度設定；新增店家是空白，欄位只有淡灰提示字（B-02）
  var activeEditor=null;
  function editor(){
    var ta=app.querySelector('#sm');if(!ta||ta.dataset.visualEditor)return;ta.dataset.visualEditor='true';
    var field=ta.closest('.fld'),details=el('details','menu-editor-details'),summary=el('summary','menu-editor-summary'),toolbar=el('div','editor-toolbar'),panel=el('div','menu-editor'),undo=button('復原上一步');
    var history=[],lastValue=ta.value,syncing=false,openExtras=new Set(),firstDraw=true,ghost=null;
    // 2026-12-03 健檢 B-09：分類可收合、可搜尋品項；菜單很長（超過 25 項）時預設只展開第一個分類
    var collapsed=new Set(),autoFold=true,search=el('input','editor-search'),searchInfo=el('span','editor-search-info'),searchEmpty=el('p','editor-note editor-search-empty','沒有符合的品項');
    search.type='search';search.placeholder='搜尋品項';search.setAttribute('aria-label','搜尋品項');search.autocomplete='off';searchEmpty.hidden=true;
    field.querySelectorAll('label[for="sm"], .hint, .insrow').forEach(function(e){e.hidden=true;});
    toolbar.append(search,searchInfo,undo);details.append(summary,toolbar,searchEmpty,panel);ta.before(details);ta.hidden=true;

    function A(){return window.LunchApp||{};}
    function showErr(x,msg,after){var a=A();if(a.fieldErr)a.fieldErr(x,msg,after);else x.classList.add('has-err');x.dataset.bad='1';}
    function clearErr(x){var a=A();if(a.clearFieldErr)a.clearFieldErr(x);else x.classList.remove('has-err');delete x.dataset.bad;}
    function isDrink(){var r=app.querySelector('input[name="shopCategory"]:checked');return !!r&&r.value==='drink';}
    function fresh(){var v=parse(ta.value);return sourceModel(ta.value,v?v.errors:[]);}
    // ref＝{ci 第幾個分類, ii 第幾個品項（null＝還沒寫進菜單的空白列）}
    function look(ref){var m=fresh(),c=m.cats[ref.ci];if(!c)return null;var it=ref.ii==null?null:c.items[ref.ii];if(ref.ii!=null&&!it)return null;return {m:m,c:c,it:it};}
    function pgroup(raw){var a=A();return a.parseGroup?a.parseGroup(a.normLine(String(raw).replace(a.BULLET,''))):{err:'x'};}
    function blockEnd(it){var e=it.line;it.optionLines.forEach(function(n){if(n>e)e=n;});if(it.note&&it.note.line>e)e=it.note.line;if(it.hint&&it.hint.line>e)e=it.hint.line;return e;}
    function focusIn(root,sel){var t=root.querySelector(sel);if(t){t.focus();if(t.tagName==='INPUT'&&t.type==='text')t.select();}}

    function remember(value){history.push(value);if(history.length>30)history.shift();}
    function writeText(value){
      syncing=true;
      try{ta.value=value;lastValue=ta.value;ta.dispatchEvent(new Event('input',{bubbles:true}));}
      finally{syncing=false;}
    }
    // 整塊重畫：只有新增／刪除／還原這類結構變動才用
    function setSource(value){writeText(value);draw();}
    function commit(value,focusSel){if(value===ta.value)return;remember(ta.value);setSource(value);if(focusSel)focusIn(panel,focusSel);}
    // 只更新資料與預覽、不重畫；sess＝同一次編輯（游標在同一格裡）只記一步可復原
    function soft(lines,sess){
      var v=lines.join('\n');if(v===ta.value)return;
      if(!sess||!sess.done){remember(ta.value);if(sess)sess.done=true;}
      writeText(v);undo.disabled=!history.length;refreshSummary();
    }
    function refreshSummary(){
      var validation=parse(ta.value),m=fresh();
      summary.textContent='菜單內容 · '+m.cats.length+' 個分類、'+(validation?validation.count:m.cats.reduce(function(t,c){return t+c.items.length;},0))+' 個品項';
    }
    undo.addEventListener('click',function(){if(history.length)setSource(history.pop());});

    // opts：live＝打字時就更新（否則離開欄位才更新）、placeholder、key（data-k，給重畫後找回游標用）、max
    // apply(v,sess) 回傳錯誤文字＝不寫入並在欄位下方顯示；回傳空＝已寫入
    function input(value,label,apply,type,allowEmpty,opts){
      opts=opts||{};
      var wrap=el('label',null,label),x=el('input'),sess={done:false};
      x.type=type||'text';x.value=type==='number'?numericDisplay(value):value;x.setAttribute('aria-label',label);
      if(opts.placeholder)x.placeholder=opts.placeholder;
      if(opts.key)x.dataset.k=opts.key;
      if(opts.max)x.maxLength=opts.max;
      if(type==='number'){x.min='0';x.step='1';x.inputMode='numeric';}
      function run(e){
        if(e&&e.isComposing)return;
        var v=x.value,msg='';
        if(type==='number'){if(!/^\d+$/.test(v.trim()))msg=opts.errBlank||('「'+label+'」要填數字');}
        else if(!allowEmpty&&!v.trim())msg=opts.errBlank||('請填'+label);
        if(!msg)msg=apply(v,sess)||'';
        if(msg)showErr(x,msg);else clearErr(x);
      }
      x.addEventListener('focus',function(){sess.done=false;});
      if(opts.live){x.addEventListener('input',run);x.addEventListener('compositionend',run);}
      x.addEventListener('change',run);
      wrap.append(x);wrap._input=x;return wrap;
    }

    function updateItem(ref,key,value,sess){
      var L=look(ref);if(!L||!L.it)return;
      var m=L.m,it=L.it,line=m.lines[it.line],parts=line.split(/([,，﹐､])/);
      if(key==='name')parts[0]=parts[0].replace(/\S(?:.*\S)?/,function(){return value;});
      else if(key==='sold'){
        if(value&&!it.sold){m.lines[it.line]=line.replace(/\s*$/,function(space){return ', 停售'+space;});}
        if(!value&&it.sold){
          var suffix=/\s*$/.exec(parts.pop())[0];
          parts.pop();
          m.lines[it.line]=parts.join('')+suffix;
        }
        soft(m.lines,sess);return;
      }else parts[key]=parts[key].replace(/[0-9０-９]+(?=元?\s*$)/,value);
      m.lines[it.line]=parts.join('');
      soft(m.lines,sess);
    }
    // 說明行：已有就整行換成「  ※ 新文字」、清空就刪掉那行；原本沒有就插在品項那行的下一行
    // kind 預設 'note'（※ 說明）；'hint' 是 ✎ 備註提示，新插入時若已有 ※ 行就放在 ※ 行之後
    function setNote(m,owner,anchor,value,kind,sess){
      var mark=kind==='hint'?'✎':'※',cur=owner[kind];
      var text=String(value).replace(/[\r\n]+/g,' ').trim();
      if(cur){if(text)m.lines[cur.line]='  '+mark+' '+text;else m.lines.splice(cur.line,1);}
      else if(text)m.lines.splice((kind==='hint'&&owner.note?owner.note.line:anchor)+1,0,'  '+mark+' '+text);
      else return;
      soft(m.lines,sess);
    }
    function noteInput(ref,label,kind){
      var L=look(ref),cur=L&&L.it&&L.it[kind]?L.it[kind].text:'';
      return input(cur,label,function(v,sess){var L2=look(ref);if(!L2||!L2.it)return;setNote(L2.m,L2.it,L2.it.line,v,kind,sess);},undefined,true,{live:true,max:kind==='hint'?40:120});
    }

    // ---------- 空白菜單：先給一列只有淡灰提示字的空白品項，填好品名和價格才真的寫進菜單 ----------
    function ghostText(){return ghost&&!ghost.done?[ghost.catIn.value,ghost.nameIn.value,ghost.priceIn.value].join('').trim():'';}
    function materialize(){
      var nm=ghost.nameIn.value.trim(),pr=ghost.priceIn.value.trim(),cn=ghost.catIn.value.trim();
      if(!nm||!/^\d+$/.test(pr))return '';
      if(/[,，﹐､{}｛｝\r\n]/.test(nm))return '品名不能有逗號、大括號';
      if(/[{}｛｝\r\n]/.test(cn))return '分類名稱不能有大括號';
      var base=ta.value.replace(/\s+$/,''),lines=base?base.split(/\r?\n/):[];
      if(cn)lines.push('{'+cn+'}');
      lines.push(nm+', '+pr);
      soft(lines,null);
      ghost.done=true;ghost.ref.ii=0;ghost.ref.ci=0;
      ghost.row.dataset.ref='0:0';
      ghost.del.disabled=false;ghost.sold.disabled=false;
      fillTail(ghost.tail,ghost.ref);
      return '';
    }

    // ---------- 選項（B-01） ----------
    function chosenLabel(g){return g.n+(g.req?'（必選）':'（選填）')+'：'+g.o.map(function(o){return o.n+(o.add?' +$'+o.add:'');}).join('／');}
    function labelWrap(text,ctl){var w=el('label',null,text);w.append(ctl);return w;}
    function groupWidget(ref,k,g){
      var st={k:k},sess={done:false},box=el('div','opt-group'),head=el('div','opt-head'),chs=el('div','opt-choices');
      var nameIn=el('input');nameIn.type='text';nameIn.maxLength=20;nameIn.placeholder='例如：飯量';nameIn.value=g.n;nameIn.setAttribute('aria-label','選項名稱');nameIn.dataset.k='gname';
      var typeSel=el('select');typeSel.setAttribute('aria-label','怎麼選');
      [['req','必選，客人要選一個'],['opt','選填，可以不選、可複選']].forEach(function(p){var o=el('option',null,p[1]);o.value=p[0];typeSel.append(o);});typeSel.value=g.req?'req':'opt';
      var del=button('刪除這組',function(){
        if(st.k==null){box.remove();return;}
        var snap=ta.value;
        confirmDel({title:'刪除選項「'+(nameIn.value.trim()||'這組')+'」？',body:'這組選項會從這個餐點移除；按「儲存店家」才會正式存檔。'},function(){
          if(ta.value!==snap)return;
          var L=look(ref);if(!L||!L.it)return;var idx=L.it.optionLines[st.k];if(idx==null)return;
          L.m.lines.splice(idx,1);soft(L.m.lines,null);redrawRow(ref,null);
        });
      });
      del.classList.add('opt-del');
      head.append(labelWrap('選項名稱',nameIn),labelWrap('怎麼選',typeSel),del);
      function choiceRow(c){
        var r=el('div','opt-row'),n=el('input'),a=el('input'),plus=el('span','opt-plus','+$');
        n.type='text';n.maxLength=30;n.placeholder='例如：正常';n.value=c.n;n.setAttribute('aria-label','選項內容');n.dataset.k='cname';
        a.type='number';a.min='0';a.step='1';a.inputMode='numeric';a.placeholder='0';a.value=c.add?c.add:'';a.setAttribute('aria-label','加價（沒有加價就空白）');
        var rm=button('✕',function(){r.remove();write(true);});rm.classList.add('opt-rm');rm.setAttribute('aria-label','移除這個選項內容');
        var nc=el('div','opt-cell'),ac=el('div','opt-cell opt-cell-add');nc.append(n);ac.append(plus,a);r._n=n;r._a=a;r.append(nc,ac,rm);return r;
      }
      (g.o.length?g.o:[{n:'',add:0},{n:'',add:0}]).forEach(function(c){chs.append(choiceRow(c));});
      var addC=button('＋ 加一個內容',function(){var r=choiceRow({n:'',add:0});chs.append(r);r._n.focus();});
      addC.classList.add('opt-add-choice');
      function othersNames(){var L=look(ref),names=[];if(L&&L.it)L.it.optionLines.forEach(function(idx,i){if(i===st.k)return;var pg=pgroup(L.m.lines[idx]);if(pg.g)names.push(pg.g.n);});return names;}
      // final＝離開欄位／按儲存時；還沒寫進菜單的新組，打字中不提早喊「還沒填完」
      function write(final){
        var quiet=final!==true&&st.k==null;
        box.querySelectorAll('[data-bad]').forEach(clearErr);
        var rows=[].slice.call(chs.children),ch=[],ok=true,seen={},nm=nameIn.value.trim();
        rows.forEach(function(r){
          var n=r._n.value.trim(),a=r._a.value.trim();
          if(!n&&!a)return;
          if(!n){if(!quiet)showErr(r._n,'請填選項內容');ok=false;return;}
          if(/[,，﹐､]/.test(n)){showErr(r._n,'內容不能有逗號');ok=false;return;}
          if(/[+＋]\s*[$＄]?\s*[0-9０-９]+\s*元?$/.test(n)){showErr(r._n,'結尾不能是「+數字」，加價請填在右邊');ok=false;return;}
          if(seen[n]){showErr(r._n,'「'+n+'」重複了');ok=false;return;}
          if(a&&!/^\d+$/.test(a)){showErr(r._a,'加價要填整數');ok=false;return;}
          seen[n]=1;ch.push({n:n,add:a?parseInt(a,10):0});
        });
        if(!nm){if(ch.length||st.k!=null){if(!quiet)showErr(nameIn,'請填選項名稱，例如：飯量');ok=false;}}
        else if(/[:：*＊,，{}｛｝]/.test(nm)){showErr(nameIn,'名稱不能有 : * , { }');ok=false;}
        else if(othersNames().indexOf(nm)>=0){showErr(nameIn,'這個餐點已經有叫「'+nm+'」的選項了');ok=false;}
        if(nm&&!ch.length&&ok){if(!quiet)showErr(rows.length?rows[0]._n:addC,'至少要有一個選項內容');ok=false;}
        if(!ok||!nm||!ch.length)return;
        var line='  '+nm+(typeSel.value==='req'?'*':'')+': '+ch.map(function(c){return c.n+(c.add?'+'+c.add:'');}).join(', ');
        var L=look(ref);if(!L||!L.it)return;
        if(st.k==null||L.it.optionLines[st.k]==null){L.m.lines.splice(blockEnd(L.it)+1,0,line);st.k=L.it.optionLines.length;}
        else L.m.lines[L.it.optionLines[st.k]]=line;
        soft(L.m.lines,sess);
      }
      box.addEventListener('focusin',function(){sess.done=false;});
      box.addEventListener('input',function(e){if(!e.isComposing)write(false);});
      box.addEventListener('compositionend',function(){write(false);});
      box.addEventListener('change',function(){write(true);});
      box._check=function(){write(true);};box._pending=function(){return st.k==null;};
      box.append(head,chs,addC);return box;
    }
    function tempBlock(ref,it,groups){
      var tempOnly=null,other=null;
      groups.forEach(function(x){
        if(A().optionGroupKey&&A().optionGroupKey(x.g.n)==='溫度'){
          if(!tempOnly&&x.g.req&&x.g.o.length===1&&!x.g.o[0].add&&/^(冷|熱)$/.test(x.g.o[0].n))tempOnly=x;else other=x;
        }
      });
      var w=el('div','opt-temp'),sel=el('select');sel.setAttribute('aria-label','這個品項的冷熱');sel.dataset.k='temp';
      [['both','冷熱皆可'],['冷','只有冷'],['熱','只有熱']].forEach(function(p){var o=el('option',null,p[1]);o.value=p[0];sel.append(o);});
      sel.value=tempOnly?tempOnly.g.o[0].n:'both';
      w.append(labelWrap('冷熱',sel));
      if(other){sel.disabled=true;w.append(el('p','editor-note','這個餐點已經有自訂的溫度選項，請在下面修改。'));return {el:w,hide:null};}
      sel.addEventListener('change',function(){
        var sess={done:false},L=look(ref);if(!L||!L.it)return;
        var ord=-1;L.it.optionLines.forEach(function(idx,i){var pg=pgroup(L.m.lines[idx]);if(pg.g&&A().optionGroupKey(pg.g.n)==='溫度'&&pg.g.req&&pg.g.o.length===1&&!pg.g.o[0].add&&/^(冷|熱)$/.test(pg.g.o[0].n))ord=i;});
        if(ord>=0){L.m.lines.splice(L.it.optionLines[ord],1);soft(L.m.lines,sess);L=look(ref);if(!L||!L.it)return;}
        if(sel.value!=='both'){L.m.lines.splice(blockEnd(L.it)+1,0,'  溫度*: '+sel.value);soft(L.m.lines,sess);}
        redrawRow(ref,'[data-k="temp"]');
      });
      return {el:w,hide:tempOnly};
    }
    function optionsBlock(ref,it,m){
      var wrap=el('div','editor-opts'),groups=[];
      it.optionLines.forEach(function(idx,k){var pg=pgroup(m.lines[idx]);if(pg.g)groups.push({k:k,g:pg.g});else wrap.append(el('p','editor-note','有一行選項看不懂：'+m.lines[idx].trim()));});
      var list=el('div','opt-list');
      wrap.append(el('p','opt-title','選項（飯量、加料、大小杯…，客人點餐時會看到）'));
      var t=null;
      if(isDrink()){t=tempBlock(ref,it,groups);wrap.append(t.el);}
      groups.forEach(function(x){if(t&&t.hide===x)return;list.append(groupWidget(ref,x.k,x.g));});
      wrap.append(list);
      var add=button('＋ 加一組選項',function(){var w=groupWidget(ref,null,{n:'',req:true,o:[]});list.append(w);focusIn(w,'[data-k="gname"]');});
      add.classList.add('opt-add');wrap.append(add);
      return wrap;
    }

    // ---------- 品項列 ----------
    function fillTail(tail,ref){
      tail.replaceChildren();
      var L=look(ref);
      if(!L||!L.it){tail.append(el('p','editor-note','填好品名和價格，這裡就能加說明和選項。'));return;}
      var it=L.it,key=ref.ci+':'+ref.ii,extras=el('details','editor-item-extras'),extraSummary=el('summary',null,'補充內容'+(it.note||it.hint?'（已填）':'')),nrow=el('div','editor-item-notes');
      extras.open=openExtras.has(key);extras.append(extraSummary,nrow);
      extras.addEventListener('toggle',function(){if(!extras.isConnected)return;if(extras.open)openExtras.add(key);else openExtras.delete(key);});
      [noteInput(ref,'餐點說明','note'),noteInput(ref,'備註欄提示','hint')].forEach(function(w){nrow.append(w);});
      nrow.addEventListener('input',function(){var any=[].some.call(nrow.querySelectorAll('input'),function(i){return i.value.trim();});extraSummary.textContent='補充內容'+(any?'（已填）':'');});
      tail.append(extras,optionsBlock(ref,it,L.m));
    }
    function itemRow(ref,g){
      var L=g?null:look(ref),it=L&&L.it,row=el('div','editor-item'),tail=el('div','editor-item-tail');
      row.dataset.ref=g?'ghost':ref.ci+':'+ref.ii;row.dataset.name=it?it.name:'';
      var nameW=input(it?it.name:'','餐點名稱',function(v,sess){
        var t=v.trim();
        if(/[,，﹐､{}｛｝\r\n]/.test(t))return '品名不能有逗號、大括號';
        if(g&&!g.done)return materialize();
        updateItem(ref,'name',t,sess);row.dataset.name=t;
      },'text',false,{live:true,placeholder:'例如：雞腿飯',key:'name',errBlank:'請填品名'});
      row.append(nameW);
      var priceW=null;
      if(!it||it.normal){
        priceW=input(it?it.price:'','價格',function(v,sess){
          if(g&&!g.done)return materialize();
          updateItem(ref,2,String(parseInt(v,10)),sess);
        },'number',false,{live:true,placeholder:'例如：100',key:'price',errBlank:'請填價格（數字）'});
        row.append(priceW);
      }else{
        var variants=el('div','editor-variants');
        it.parts.slice(1).forEach(function(part,vi){
          var match=/^(.*?)\s+[$＄]?([0-9０-９]+)元?$/.exec(part.trim());
          if(!match){variants.append(el('p','editor-note',part));return;}
          variants.append(input(match[2],match[1]+'價格',function(v,sess){updateItem(ref,(vi+1)*2,String(parseInt(v,10)),sess);},'number',false,{live:true,errBlank:'請填價格（數字）'}));
        });
        row.append(variants);
      }
      var status=el('label','editor-status'),check=el('input');check.type='checkbox';check.checked=!!(it&&it.sold);check.setAttribute('aria-label','停售：'+(it?it.name:''));status.append(check,document.createTextNode('停售'));
      check.addEventListener('change',function(){if(ref.ii==null)return;updateItem(ref,'sold',check.checked,null);});
      var delBtn=button('刪除',function(){
        if(ref.ii==null)return;
        var snap=ta.value,L2=look(ref);if(!L2||!L2.it)return;
        confirmDel({title:'刪除「'+(L2.it.name||'這道餐點')+'」？',body:'這道餐點會從菜單移除；按「儲存店家」才會正式存檔。'},function(){
          if(ta.value!==snap)return;
          var L3=look(ref);if(!L3||!L3.it)return;var x=L3.it;
          var remove=new Set([x.line].concat(x.optionLines,x.note?[x.note.line]:[],x.hint?[x.hint.line]:[]));
          commit(L3.m.lines.filter(function(_,line){return !remove.has(line);}).join('\n'));
        });
      });
      row.append(status,delBtn,tail);
      if(g){g.row=row;g.tail=tail;g.del=delBtn;g.sold=check;g.nameIn=nameW._input;g.priceIn=priceW._input;delBtn.disabled=true;check.disabled=true;fillTail(tail,ref);}
      else fillTail(tail,ref);
      return row;
    }
    function redrawRow(ref,focusSel){
      var old=panel.querySelector('.editor-item[data-ref="'+ref.ci+':'+ref.ii+'"]');if(!old)return;
      var nr=itemRow(ref,null);old.replaceWith(nr);if(focusSel)focusIn(nr,focusSel);
    }

    // ---------- 收合與搜尋（B-09） ----------
    function nkey(x){return String(x||'').toLowerCase().replace(/臺/g,'台').replace(/\s+/g,'');}
    function applyFilter(){
      var term=nkey(search.value),shown=0,any=false;
      panel.querySelectorAll('.editor-cat').forEach(function(sec){
        var ci=+sec.dataset.ci,rows=sec.querySelectorAll('.editor-item'),vis=0;
        rows.forEach(function(r){
          var hit=!term||r.dataset.ref==='ghost'||nkey(r.dataset.name).indexOf(term)>=0;
          r.classList.toggle('is-filtered',!hit);if(hit)vis++;
        });
        var fold=sec.querySelector('.cat-fold');
        var folded=!term&&collapsed.has(ci);
        sec.classList.toggle('is-folded',folded);
        if(fold)fold.setAttribute('aria-expanded',String(!folded));
        var hide=!!term&&rows.length>0&&vis===0;
        sec.classList.toggle('is-filtered',hide);
        if(term){shown+=vis;if(!hide)any=true;}
      });
      searchInfo.textContent=term?'找到 '+shown+' 項':'';
      searchEmpty.hidden=!(term&&panel.querySelector('.editor-cat')&&!any);
    }
    search.addEventListener('input',applyFilter);
    search.addEventListener('keydown',function(e){if(e.key==='Enter')e.preventDefault();}); // 不要觸發「儲存店家」
    // 送出前遇到有問題的欄位：它在收合的分類或被搜尋濾掉時，先攤開
    function reveal(x){
      var sec=x&&x.closest&&x.closest('.editor-cat');if(!sec)return;
      var changed=false;
      if(search.value&&x.closest('.editor-item.is-filtered')){search.value='';changed=true;}
      var ci=+sec.dataset.ci;if(collapsed.has(ci)){collapsed.delete(ci);changed=true;}
      if(changed)applyFilter();
    }
    // ---------- 整塊畫面 ----------
    function draw(){
      var source=ta.value,validation=parse(source),errors=validation?validation.errors:[],model=sourceModel(source,errors);
      refreshSummary();
      undo.disabled=!history.length;
      if(autoFold){
        autoFold=false;collapsed.clear();
        var totalItems=model.cats.reduce(function(t,c){return t+c.items.length;},0);
        if(totalItems>25)model.cats.forEach(function(c,i){if(i>0)collapsed.add(i);});
      }
      panel.replaceChildren();ghost=null;
      if(errors.length){
        details.open=true;
        panel.append(el('p','editor-error','有 '+errors.length+' 行需要修正。可直接修改下方標示的行，原因列在菜單內容下方。'));
        errors.forEach(function(error){
          var line=error.line-1;
          panel.append(input(model.lines[line],'修正第 '+error.line+' 行',function(v){var m2=fresh();m2.lines[line]=v;commit(m2.lines.join('\n'));},undefined,true));
        });
      }
      if(!model.cats.length){
        if(firstDraw)details.open=true;
        var empty=el('div','editor-empty'),exBtn=button('看範例',function(){
          var sample=(A().exampleMenu||{})[isDrink()?'drink':'meal'];if(!sample)return;
          function go(){commit(A().keepSharedLines?A().keepSharedLines(ta.value,sample):sample);}
          if(ghostText()&&A().ask)A().ask({title:'用範例取代你剛打的內容？',body:'範例填入後可以直接修改，按「儲存店家」才會存。',okText:'填入範例',cancelText:'先不要'}).then(function(ok){if(ok)go();});else go();
        });
        exBtn.classList.add('editor-example');
        empty.append(el('p','editor-note','還沒有品項。在下面填第一個品項（品名和價格），或按「看範例」看看格式。'),exBtn);
        panel.append(empty);
        ghost={done:false,ref:{ci:0,ii:null}};
        var gs=el('section','editor-cat'),gh=el('div','editor-cat-head');
        var gcat=input('','分類名稱',function(v){if(/[{}｛｝\r\n]/.test(v))return '分類名稱不能有大括號';if(ghost&&!ghost.done)return materialize();return renameCat({ci:0,ii:null},v,null);},undefined,true,{live:true,placeholder:'分類名稱（選填，例如：主食）'});
        gh.append(gcat);gs.append(gh);
        ghost.catIn=gcat._input;
        gs.append(itemRow(ghost.ref,ghost));
        panel.append(gs);
      }
      model.cats.forEach(function(cat,catIndex){
        var section=el('section','editor-cat'),head=el('div','editor-cat-head'),cref={ci:catIndex,ii:null},body=el('div','editor-cat-body');
        section.dataset.ci=catIndex;
        var fold=el('button','cat-fold'),foldText=el('span','cat-fold-text'),chev=el('span','cat-fold-chev','▾');
        fold.type='button';chev.setAttribute('aria-hidden','true');fold.append(chev,foldText);
        function foldLabel(name){foldText.textContent=((name||'').trim()||'不分類')+'・'+cat.items.length+' 項';}
        foldLabel(cat.line<0?'':cat.name);
        fold.addEventListener('click',function(){if(collapsed.has(catIndex))collapsed.delete(catIndex);else collapsed.add(catIndex);applyFilter();});
        head.append(input(cat.line<0?'':cat.name,'分類名稱',function(v,sess){if(/[{}｛｝\r\n]/.test(v))return '分類名稱不能有大括號';var msg=renameCat(cref,v,sess);if(!msg)foldLabel(v);return msg;},undefined,cat.line<0,{live:true,placeholder:'不分類（可以填分類名稱）',errBlank:'請填分類名稱'}));
        head.append(button('刪除分類',function(){
          var snap=ta.value;
          confirmDel({title:'刪除分類「'+(cat.name||'未命名')+'」？',body:'這個分類和裡面 '+cat.items.length+' 道餐點會一起移除；按「儲存店家」才會正式存檔。'},function(){
            if(ta.value!==snap)return;
            var L=look(cref);if(!L)return;var m=L.m,c=L.c,next=m.cats[catIndex+1],start=c.line<0?(c.items.length?c.items[0].line:0):c.line;
            m.lines.splice(start,(next?next.line:m.lines.length)-start);commit(m.lines.join('\n'));
          });
        }));body.append(head);
        if(cat.options.length)body.append(el('p','editor-cat-options','共用選項（這個分類每道餐點都會有）\n'+cat.options.map(function(raw){var pg=pgroup(raw);return pg.g?chosenLabel(pg.g):raw.trim();}).join('\n')));
        cat.items.forEach(function(it,itemIndex){body.append(itemRow({ci:catIndex,ii:itemIndex},null));});
        body.append(button('＋ 新增餐點',function(){
          var L=look(cref);if(!L)return;var m=L.m,next=m.cats[catIndex+1],at=next?next.line:m.lines.length;
          m.lines.splice(at,0,'新餐點, 0');
          collapsed.delete(catIndex);
          commit(m.lines.join('\n'),'.editor-item[data-ref="'+catIndex+':'+L.c.items.length+'"] [data-k="name"]');
        }));
        section.append(fold,body);
        panel.append(section);
      });
      panel.append(button('＋ 新增分類',function(){commit(ta.value+(ta.value?'\n':'')+'{新分類}\n');}));
      firstDraw=false;
      applyFilter();
    }
    function renameCat(cref,v,sess){
      var L=look(cref);if(!L)return '';var m=L.m,cat=L.c,name=v.trim();
      if(cat.line<0){if(!name)return '';m.lines.splice(cat.items.length?cat.items[0].line:0,0,'{'+name+'}');}
      else m.lines[cat.line]=m.lines[cat.line].replace(/^(\s*[{｛]\s*).*?(\s*[}｝]\s*)$/,function(_,before,after){return before+name+after;});
      soft(m.lines,sess);return '';
    }
    function receive(force){
      if(syncing||(!force&&ta.value===lastValue))return;
      if(ta.value!==lastValue){remember(lastValue);lastValue=ta.value;}
      details.open=false;autoFold=true;
      draw();
    }
    ta.addEventListener('input',function(){receive(true);});
    // The linked-menu importer assigns .value and refreshes preview without emitting input.
    var value=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value');
    if(value&&value.get&&value.set)Object.defineProperty(ta,'value',{configurable:true,get:function(){return value.get.call(this);},set:function(v){
      var before=value.get.call(this);
      value.set.call(this,v);
      // 2026-12-03 健檢 B-03：值沒變就不重畫（traditional.js 送出時會把每個欄位原值再指定一次，不能因此把打到一半的欄位清掉）
      if(!syncing&&value.get.call(this)!==before)queueMicrotask(function(){receive(true);});
    }});
    if(ta.form){
      ta.form.addEventListener('submit',function(){
        var validation=parse(ta.value);
        if(validation&&validation.errors.length){details.open=true;summary.focus();}
      },true);
      // 菜單類型（餐點／飲品）換了，品項下的「冷熱」設定要跟著出現或消失
      ta.form.addEventListener('change',function(e){if(e.target&&e.target.name==='shopCategory')draw();});
    }
    // 送出前給 index.html 問：有沒有還沒填好的欄位（回傳第一個有問題的欄位）
    activeEditor={invalid:function(){
      if(!panel.isConnected)return null;
      if(ghost&&!ghost.done){
        var n=ghost.nameIn.value.trim(),p=ghost.priceIn.value.trim();
        if(n||p){
          if(!n)showErr(ghost.nameIn,'請填品名');
          if(!/^\d+$/.test(p))showErr(ghost.priceIn,'請填價格（數字）');
        }
      }
      panel.querySelectorAll('.opt-group').forEach(function(b){if(b._pending&&b._pending())b._check();});
      var bad=panel.querySelector('[data-bad="1"]');if(bad)reveal(bad);
      return bad;
    }};
    draw();
  }
  // 「大家點了什麼」改由團購卡「已有 N 人訂購」旁的按鈕開視窗（使用者 2026-11-18）。
  // 區塊本身留在點餐頁裡、照舊即時更新，平時隱藏；開啟時加 is-open 由 CSS 浮成置中視窗，另放一層半透明背景。
  var allOpener=null;
  function openAll(btn){var s=document.getElementById('all');if(!s)return;closeAll(true);allOpener=btn;var bd=el('div','all-backdrop');bd.setAttribute('data-all-close','');document.body.appendChild(bd);s.classList.add('is-open');s.setAttribute('role','dialog');s.setAttribute('aria-modal','true');s.setAttribute('aria-labelledby','allTitle');document.body.classList.add('all-locked');var c=s.querySelector('.all-close');if(c)c.focus();}
  function closeAll(quiet){var s=document.getElementById('all');if(s){s.classList.remove('is-open');s.removeAttribute('role');s.removeAttribute('aria-modal');}document.querySelectorAll('.all-backdrop').forEach(function(b){b.remove();});document.body.classList.remove('all-locked');if(quiet)return;var back=allOpener&&document.contains(allOpener)?allOpener:document.querySelector('[data-all-open]');if(back)back.focus();allOpener=null;}
  document.addEventListener('click',function(e){var t=e.target;if(!t||!t.closest)return;var o=t.closest('[data-all-open]');if(o){openAll(o);return;}if(t.closest('[data-all-close]'))closeAll();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&document.querySelector('#all.is-open'))closeAll();});
  window.addEventListener('hashchange',function(){closeAll(true);});
  var queued=false,observer=new MutationObserver(function(){if(queued)return;queued=true;setTimeout(function(){queued=false;enhance();},0);});
  function enhance(){observer.disconnect();try{home();homeSwitch();ordering();settings();editor();times();}finally{observer.observe(app,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-checked']});}}
  window.LunchInterface={menuEditorInvalid:function(){return activeEditor?activeEditor.invalid():null;},enhance:enhance,sourceModel:sourceModel,numericDisplay:numericDisplay,timeSelect:timeSelect};enhance();
})();

/* 2026-11-18 文字小動態「逐字跳動」（使用者選 A）：「開新團」按鈕平常每隔幾秒逐字輕跳一次；上方選單滑鼠移過去時逐字跳一次。
   做法：把這些按鈕裡「直接放的文字」拆成一個字一個 <span class="hop-c">，跳動全由 glass.css 控制。
   只拆還沒拆過的文字，拆完就沒有可拆的文字，不會自己一直觸發。 */
(function(){
  'use strict';
  var SEL='a.btn.primary[href="#/new"],.nav a.btn';
  function wrap(a){
    var kids=Array.prototype.slice.call(a.childNodes),i=0;
    kids.forEach(function(n){
      if(n.nodeType!==3||!/\S/.test(n.nodeValue))return;
      // 整段字先包一層 hop-w：按鈕是 flex，字若直接當 flex 子項目，按鈕的 gap 會把每個字拉開
      var f=document.createElement('span');f.className='hop-w';
      Array.from(n.nodeValue).forEach(function(ch){
        if(/\s/.test(ch)){f.appendChild(document.createTextNode(ch));return;}
        var s=document.createElement('span');s.className='hop-c';s.style.setProperty('--i',i++);s.textContent=ch;f.appendChild(s);
      });
      a.replaceChild(f,n);
    });
    // 拆成一字一格後，有些讀屏軟體會一個字一個字唸；補上整段文字當名稱（只蓋自己補的，不動原本就有的 aria-label）
    if(!a.hasAttribute('aria-label')||a.dataset.hopLabel){a.setAttribute('aria-label',a.textContent.replace(/\s+/g,' ').trim());a.dataset.hopLabel='1';}
  }
  function needs(a){return Array.prototype.some.call(a.childNodes,function(n){return n.nodeType===3&&/\S/.test(n.nodeValue);});}
  function run(){try{document.querySelectorAll(SEL).forEach(function(a){if(needs(a))wrap(a);});}catch(e){}}
  // 直接在觀察回呼裡跑（不用 requestAnimationFrame：分頁沒在畫面上時它會停住，按鈕就拆不到字）
  new MutationObserver(run).observe(document.body,{childList:true,subtree:true,characterData:true});
  run();
})();
