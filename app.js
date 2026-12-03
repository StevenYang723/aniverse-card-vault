'use strict';
const $=selector=>document.querySelector(selector);
const screen=$('#screen'),dock=$('#dock'),overlay=$('#overlay');
const text=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={home:'<path d="m3 11 9-8 9 8M5 10v11h5v-6h4v6h5V10"/>',book:'<path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14"/>',cup:'<path d="M7 3h10v5q0 7-5 8-5-1-5-8zM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 4v4m-5 1h10"/>',market:'<path d="M3 11l2-7h14l2 7q-2 3-5 0-2 3-4 0-2 3-4 0-3 3-5 0zM5 13v8h14v-8M9 21v-6h5v6"/>'};
function icon(k){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[k]+'</svg>'}
function getPref(k,defaultValue){try{return localStorage.getItem(k)??defaultValue}catch{return defaultValue}}
function setPref(k,value){try{localStorage.setItem(k,value)}catch{}}
let lang=getPref('nexus-lang','zh'),sound=getPref('nexus-sound','off')==='on';
const t=(zh,en)=>lang==='en'?en:zh;
let player=initialState(),view='home',selected='base',busy=false,rolls=[],rollAt=0,resultOrigin='home',bookMode='all',bookPage=0,bookQuery='',grade='',marketQuery='',marketKind='全部',bookSeries='',noticeTimer,audioCtx;
let enabled=false;
let seriesPackType='ip';
const tenPackCount=10;
function tell(msg){clearTimeout(noticeTimer);$('#toast').textContent=msg;noticeTimer=setTimeout(()=>$('#toast').textContent='',2500)}
function dialog(title,body){$('#dialog-body').innerHTML='<button class="x" data-close aria-label="关闭">×</button><h2>'+text(title)+'</h2>'+body;if(!overlay.hasAttribute('open')){if(overlay.showModal)overlay.showModal();else{overlay.classList.add('dialog-fallback');overlay.setAttribute('open','')}}}
function closeDialog(){if(overlay.close)overlay.close();else{overlay.removeAttribute('open');overlay.dispatchEvent(new Event('close'))}}
function errorMsg(e){dialog(t('操作未完成','Unable to finish'),'<p>'+text(e.message||t('请确认浏览器允许保存收藏。','Please allow local storage.'))+'</p>')}
let channel=null;
try{if(typeof BroadcastChannel==='function')channel=new BroadcastChannel('nexus-cards-profile')}catch{}
if(channel)channel.onmessage=async()=>{if(!enabled||temporaryProfile)return;try{player=await readState();if(!busy){render();syncPackExchange()}}catch{}};
async function update(fn){
 await playerReady;
 const result=await change(fn);player=result.state;
 if(!temporaryProfile){try{channel?.postMessage('sync')}catch{}}
 return result.value;
}
function nameOf(k){
 if(k==='base')return t('标准卡包','Basic Pack');
 if(k.startsWith('ip:'))return k.slice(3);
 if(isSpPack(k))return k.slice(3)+t(' · SP 必出包',' · Guaranteed SP');
 return {'动漫':t('动漫卡包','Anime Pack'),'游戏':t('游戏卡包','Game Pack'),'轻小说':t('轻小说卡包','Novel Pack')}[k]||k
}
function tex(k){return ({base:'base','动漫':'anime','游戏':'game','轻小说':'novel'})[k]||'ip'}
function pack(k,large=false){
 const p=packPool(k),type=tex(k),guaranteed=isSpPack(k),emblem={'动漫':'映','轻小说':'文','游戏':'游'};
 const art=k==='base'?'<img src="assets/earth.webp" alt="">':(k.startsWith('ip:')||guaranteed)&&p?portrait(p[0],'pack-face'):'<span class="emblem">'+emblem[k]+'</span>';
 const tag=large?'button':'div';
 return '<'+tag+' class="pouch '+(large?'big-pouch ':'')+(guaranteed?'sp-pouch':'')+'" '+(large?'data-open aria-label="'+text(t('点击开包，或向右滑动封口','Open pack, or drag seal right'))+'"':'')+' style="--foil:url(assets/foil-'+type+'.webp)"><span class="ticket">'+(guaranteed?'SP':t('1 张','1 card'))+'</span><span class="art">'+art+'</span><span class="packname"><b>'+text(nameOf(k))+'</b></span><span class="mini-tiers">'+(guaranteed?['SP']:tiers).map(g=>'<i class="'+g+'">'+g+'</i>').join('')+'</span></'+tag+'>'
}
function portrait(c,cls=''){return '<span class="pixel-mount '+cls+'" role="img" aria-label="'+text(c.name)+'">'+NexusPixel.figure(c)+'</span>'}
const pageLinks=[['home','home','主页','Home'],['atlas','book','图鉴','Binder'],['trophy','cup','奖杯','Trophies'],['market','market','商店','Shop']];
function renderDock(){
 dock.innerHTML='<nav class="docknav">'+pageLinks.map(([id,ic,zh,en])=>'<button data-nav="'+id+'" '+((view===id||view==='result'&&resultOrigin===id)?'class="on" aria-current="page"':'')+'>'+icon(ic)+t(zh,en)+'</button>').join('')+'</nav><div class="foot"><button class="symbol" data-about aria-label="规则">ⓘ</button><button data-language>◎ '+t('简中','EN')+'</button><span class="total">'+t('已收录 ','Owned ')+Object.keys(player.cards).length.toLocaleString()+' / '+charactersById.size.toLocaleString()+'</span><button data-gift>🎁 '+t('礼包','Gifts')+'</button></div>'
}
function displayedCount(n){return n===Infinity?'∞':n}
function home(){
 const inStock=Array.from(new Set([...Object.keys(player.packs),selected])).filter(k=>packPool(k)&&packCount(player,k)>0);
 if(!inStock.includes(selected))selected=inStock[0]||'base';
 const level=levelOf(player),balance=packCount(player,selected);
 screen.innerHTML='<div class="intro"><h1><span>1 in</span> '+roster.length.toLocaleString('en-US')+'</h1><p>'+t('每位角色各有一张原始卡和一张 SP。','Every character has a base card and an SP.')+'</p></div>'+
 '<div class="progress-strip"><button class="level-readout" data-chest><strong>'+t('等级 ','Lv. ')+level+'</strong><span class="meter"><i style="width:'+player.xp%10*10+'%"></i></span><span>'+player.xp%10+' / 10 '+t('经验','XP')+'</span></button><button class="odds-link" data-rules>'+t('抽卡几率','Odds')+'</button></div>'+
 '<div class="stage">'+(balance?'<div class="floating"><span class="pullmark"></span>'+pack(selected,true)+'<span class="count">×'+displayedCount(balance)+'</span></div>':'<div class="empty">'+t('卡包已开完','All packs opened')+'<p><button class="claim" data-nav="market">'+t('去商店领卡包','Visit the market')+'</button></p></div>')+'</div>'+
 '<div class="home-actions">'+(balance>1?'<button class="quiet" data-batch>'+t('卡包连抽','Batch open')+' ×'+Math.min(5,balance)+'</button>':'')+
 (balance?'<button class="ten-open" data-ten '+(balance<tenPackCount?'disabled':'')+'>'+t('十连抽','Open ten')+(balance<tenPackCount?'<small>'+t('还差 ','Need ')+(tenPackCount-balance)+t(' 包',' more')+'</small>':'')+'</button>':'')+'</div>'+
 '<div class="tray">'+inStock.map(k=>'<button class="slot '+(k===selected?'active':'')+'" data-select="'+text(k)+'" aria-label="'+text(nameOf(k))+'">'+pack(k)+'<sup>'+displayedCount(packCount(player,k))+'</sup><label>'+text(nameOf(k))+'</label></button>').join('')+'</div>'
}
function prepareSound(){
 if(!sound)return;
 try{audioCtx??=new AudioContext();audioCtx.resume().catch(()=>{})}catch{}
}
function playTone(rank){
 if(!sound||!audioCtx)return;
 const motifs={N:[392],R:[392,587],SR:[392,466,698],SSR:[392,494,587,784],UR:[392,494,659,784,988],SP:[494,740,988,1245,1480,1976]};
 const notes=motifs[rank]||motifs.N;
 for(const [i,hz] of notes.entries()){
  const start=audioCtx.currentTime+i*.074,span=.15+notes.length*.065;
  const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();
  osc.type=i===0?'triangle':'sine';osc.frequency.value=hz;
  osc.connect(gain);gain.connect(audioCtx.destination);
  gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.042,start+.009);
  gain.gain.exponentialRampToValueAtTime(.0001,start+span);osc.start(start);osc.stop(start+span+.015);
 }
}
function nextAvailablePack(){
 if(packCount(player,selected)>0)return selected;
 return Object.keys(player.packs).find(k=>packPool(k)&&packCount(player,k)>0);
}
function enterOpening(){
 view='opening';
 render();
}
async function openPacks(n,k=selected){
 if(!enabled)await playerReady;
 if(busy)return;
 const previousView=view;
 busy=true;prepareSound();
 enterOpening();
 try{
  const results=await update(s=>packCount(s,k)>=n?drawPacks(s,k,n):null);
  if(view!=='opening')return;
  if(!results){view=previousView;render();return}
  selected=k;
  rolls=results;rollAt=0;resultOrigin='home';
  if(n===tenPackCount)await showTen(results,k);
  else await showDraw(charactersById.get(results[0].id),k);
 }catch(e){if(view==='opening'){view=previousView;render()}errorMsg(e)}finally{busy=false}
}
async function animateDraw(c,k,skip,stillHere,feature=false){
 const base=charactersById.get(characterKey(c.id));
 const featuredCard=feature&&c.rank!=='SP'?NexusCard.render(c):null;
 const skipped=await NexusFX.open(pack(k),base.rank,{open:t('正在拆开卡包','Opening pack'),skip},featuredCard);
 if(c.rank==='SP'&&!skipped&&view==='opening'&&stillHere()){
  return NexusFX.upgrade(NexusCard.render(base),NexusCard.render(c),{open:t('角色登场','Card reveal'),base:base.rank+' · '+base.name,sp:t('升罕 · SP 钻石切面','Upgraded · SP diamond'),skip});
 }
 return skipped;
}
async function showDraw(c,k,stillHere=()=>true){
 if(view!=='opening')enterOpening();
 try{
  await animateDraw(c,k,t('跳过演出','Skip'),stillHere);
 }finally{
  if(view==='opening'&&stillHere()){
   view='result';render();presentDraw(c);
   screen.querySelector('.resulttop>span')?.focus({preventScroll:true});
  }
 }
}
async function showTen(results,k){
 const editions=results.map(r=>charactersById.get(r.id));
 const featured=editions.filter(c=>tierValue[c.rank]>=tierValue.SR);
 const skip=t('查看十张结果','Show all ten'),stillHere=()=>view==='opening';
 try{
  if(!featured.length){
   const rank=editions.some(c=>c.rank==='R')?'R':'N';
   await NexusFX.open(pack(k),rank,{open:t('十连开包','Opening ten packs'),skip});
  }
  for(const card of featured){
   if(!stillHere())break;
   playTone(card.rank==='SP'?card.originalRank:card.rank);
   if(await animateDraw(card,k,skip,stillHere,true))break;
  }
 }finally{
  if(stillHere()){
   view='tenResult';render();
   screen.querySelector('.ten-results h2').focus({preventScroll:true});
  }
 }
}
function presentDraw(c){
 playTone(c.rank);
 const card=screen.querySelector('.paper-card');
 if(!card)return;
 NexusFX.arrival(card,c.rank);
 card.addEventListener('animationend',function ended(e){
  if(e.target!==card)return;
  card.classList.remove('drawn','reveal');card.removeEventListener('animationend',ended);
 });
}
function inspectEdition(id){
 const c=charactersById.get(id);if(!c)return;
 resultOrigin='atlas';rolls=[{id}];rollAt=0;view='result';render();
}
function enlarge(c){
 dialog(c.name+' · '+c.rank,'<div class="enlarged">'+NexusCard.render(c)+'</div><p class="tilt-help">'+t('按住拖动查看反光，双击复位','Drag to tilt. Double tap to reset.')+'</p>');
 const enlarged=overlay.querySelector('.card');
 NexusCard.inheritAngle(screen.querySelector('.card'),enlarged);NexusCard.connect(enlarged,null);
}
function editionLink(id,caption){
 return '<button class="edition-link" data-inspect="'+text(id)+'">'+text(caption)+'</button>';
}
function drawActions(more,repeatTen=false){
 const next=nextAvailablePack();
 const alternate=!more&&next&&next!==selected;
 let forward='';
 if(more||next){
  forward='<button class="next" '+(more?'data-next':'data-next data-pack="'+text(next)+'"')+'>'+
   (more?t('下一张','Next card'):t('开启下一包','Open next pack'))+
   (alternate?'<small>'+text(nameOf(next))+'</small>':'')+'</button>';
 }
 const repeat=repeatTen&&packCount(player,selected)>=tenPackCount?'<button class="ten-open" data-ten>'+t('再来十连','Open ten more')+'</button>':'';
 return '<div class="draw-actions">'+repeat+forward+'<button class="draw-home" data-back>'+t('返回主页','Return home')+'</button></div>';
}
function tenResult(){
 const totals=rolls.reduce((sum,r)=>({xp:sum.xp+r.xp,stones:sum.stones+r.stones,packs:sum.packs+r.packsAwarded}),{xp:0,stones:0,packs:0});
 const rewards=[t('经验 +','XP +')+totals.xp];
 if(totals.stones)rewards.push(t('祈愿石 +','Wish stones +')+totals.stones);
 if(totals.packs)rewards.push(t('升级奖励 · 标准包 +','Level reward · Packs +')+totals.packs);
 const cards=rolls.map(r=>{
  const c=charactersById.get(r.id);
  return '<li><button class="ten-card" data-detail="'+text(c.id)+'" data-grade="'+c.rank+'">'+
   '<span class="ten-art">'+NexusPixel.scene(c)+'<b class="badge '+c.rank+'">'+c.rank+'</b></span>'+
   '<strong>'+text(c.name)+'</strong><span class="ten-series">'+text(c.work)+'</span><small>'+
   (r.duplicate?t('重复 · 祈愿石 +','Duplicate · Stones +')+r.stones:t('新卡入册','New card'))+'</small></button></li>';
 }).join('');
 screen.innerHTML='<section class="ten-results"><header><h2 tabindex="-1">'+t('十连结果','Ten-pack results')+'</h2><p>'+text(nameOf(selected))+' × '+tenPackCount+'</p></header>'+
  '<ol class="ten-grid">'+cards+'</ol><p class="ten-rewards">'+rewards.join('　·　')+'</p></section>'+drawActions(false,true);
}
function result(){
 const r=rolls[rollAt];if(!r){view='home';home();return}
 const c=charactersById.get(r.id),base=charactersById.get(characterKey(c.id)),fromPack=resultOrigin==='home',more=rollAt<rolls.length-1;
 const other=c.rank==='SP'?base:charactersById.get(specialId(base.id));
 const receipt=fromPack?[r.duplicate?t('重复卡','Duplicate'):t('新卡入册','New card'),t('经验 +','XP +')+r.xp]:[];
 if(r.stones)receipt.push(t('祈愿石 +','Stones +')+r.stones);
 if(r.packsAwarded)receipt.push(t('升至 ','Reached Lv. ')+r.level+t(' 级 · 标准卡包 +',' · Packs +')+r.packsAwarded);
 const status=receipt.map(text).join(' · ');
 screen.innerHTML='<div class="resultview" data-finish="'+c.rank+'"><div class="resulttop">'+(fromPack?'':'<button data-back>‹ '+t('返回','Back')+'</button>')+'<span tabindex="-1" class="'+(r.duplicate?'receipt':'')+'">'+status+(rolls.length>1?'　'+(rollAt+1)+' / '+rolls.length:'')+'</span><button class="heart" data-favorite="'+c.id+'" aria-label="收藏" aria-pressed="'+!!player.favorites[c.id]+'">'+(player.favorites[c.id]?'♥':'♡')+'</button></div>'+NexusCard.render(c)+
 '<div class="shareline">'+(!fromPack?editionLink(other.id,other.rank==='SP'?t('查看 SP','View SP'):t('查看原始卡','View base card')):'')+'<button data-replay="'+c.id+'">'+t('重播开包','Replay')+'</button><button data-saveimage="'+c.id+'">'+t('保存卡图','Save PNG')+'</button></div>'+
 '<div class="shareline secondary"><button data-pixel="'+c.id+'">'+t('放大小人','Zoom sprite')+'</button><button data-rank="'+c.id+'">'+t('作品排名','Series ranking')+'</button><button data-source="'+c.id+'">'+t('资料来源','Source')+'</button>'+(player.cards[c.id]?'<button data-share="'+c.id+'">'+t('分享卡片','Share card')+'</button>':'')+'</div>'+
 (fromPack?'</div>'+drawActions(more):'<button class="next" data-next>'+t('返回图鉴','Back to binder')+'</button></div>');
 NexusCard.connect(screen.querySelector('.card'),()=>enlarge(c));
}
function atlas(){
 screen.innerHTML='<section class="scroller"><h2>'+t('图鉴','Binder')+'</h2><p class="sub">'+franchises.length+' '+t('部作品系列','franchises')+' · '+roster.length.toLocaleString()+' '+t('位角色','characters')+' · '+charactersById.size.toLocaleString()+' '+t('张卡','cards')+'</p><div class="switch">'+[['all','全部','All'],['owned','已获得','Owned'],['fav','已收藏','Favorites']].map(([k,zh,en])=>'<button data-mode="'+k+'" class="'+(bookMode===k?'on':'')+'">'+t(zh,en)+'</button>').join('')+'</div><div class="toolbar"><input data-booksearch value="'+text(bookQuery)+'" placeholder="'+t('角色、作品、乐队或艺名','Character, series, band or alias')+'"><select data-bookseries aria-label="按作品筛选"><option value="">'+t('全部作品','All series')+'</option>'+franchises.map(w=>'<option value="'+text(w)+'" '+(w===bookSeries?'selected':'')+'>'+text(w)+'</option>').join('')+'</select></div><div class="filters">'+tiers.map(k=>'<button class="badge '+k+(grade===k?' active':'')+'" data-grade="'+k+'">'+k+'</button>').join('')+'</div><div id="booklist"></div></section>';
 fillBinder()
}
function normalized(value){
 return String(value||'').normalize('NFKC').toLocaleLowerCase().replace(/[\s!！・·：:／/.,，。_–—’'-]/gu,'')
}
const searchLabels=new Map(roster.map(c=>[c.id,normalized([c.name,c.work,...(c.series||[]),c.alias,c.searchAlias,c.jp,c.band,c.instrument].filter(Boolean).join('|'))]));
function fillBinder(){
 const pool=bookSeries?pools.get('ip:'+bookSeries):roster;
 const search=normalized(bookQuery);
 function matches(id,level){
  if(grade&&level!==grade)return false;
  if(bookMode==='owned')return Boolean(player.cards[id]);
  if(bookMode==='fav')return Boolean(player.favorites[id]);
  return true;
 }
 const items=pool.filter(c=>(!search||searchLabels.get(c.id).includes(search))&&(matches(c.id,c.rank)||matches(specialId(c.id),'SP')));
 const pages=Math.max(1,Math.ceil(items.length/18));bookPage=Math.max(0,Math.min(bookPage,pages-1));
 const rows=items.slice(bookPage*18,bookPage*18+18).map(c=>{
  const editions=[c,charactersById.get(specialId(c.id))].filter(v=>matches(v.id,v.rank));
  const buttons=editions.map(v=>'<button class="edition-pick" data-inspect="'+v.id+'" aria-label="'+text(c.name+' '+v.rank)+'"><b class="badge '+v.rank+'">'+v.rank+'</b><small>'+(player.cards[v.id]?t('已获得','Owned'):t('查看','View'))+'</small></button>').join('');
  return '<div class="binderRow"><button class="rowopen" data-inspect="'+editions[0].id+'"><span class="smallart">'+portrait(c)+'</span><span><b>'+text(c.name)+'</b><small>'+text(c.work)+(c.band?' · '+text(c.band):'')+'</small></span></button><div class="edition-picks">'+buttons+'</div></div>';
 }).join('');
 $('#booklist').innerHTML=(rows||'<p class="empty">'+t('这里还没有角色。','No characters here yet.')+'</p>')+
 '<div class="paging"><button data-pg="-1" '+(bookPage===0?'disabled':'')+'>‹</button><b>'+(bookPage+1)+' / '+pages+'</b><button data-pg="1" '+(bookPage+1>=pages?'disabled':'')+'>›</button></div>'
}
function standardPackButton(){
 if(player.unlimitedPacks)return '<button class="claim" data-usepack="base">'+t('选用 ∞','Select ∞')+'</button>';
 const ready=Date.now()>=nextPackClaim(player,'base');
 return '<button class="claim" data-claim="base" '+(ready?'':'disabled')+'>'+t(ready?'免费领取':'已领取',ready?'Free claim':'Claimed')+'</button>';
}
function offer(k){
 return '<button type="button" class="offer" data-exchange="'+text(k)+'" aria-haspopup="dialog">'+pack(k)+'<strong>'+text(nameOf(k))+'</strong><small class="bookmeta">'+packPool(k).length+' '+t('位角色','characters')+'</small><span class="claim">'+t('兑换','Exchange')+'</span></button>';
}
function openPackExchange(k){
 if(k==='base'||!packPool(k))return;
 const sp=isSpPack(k);
 const terms=sp?spPackPrice+t(' 祈愿石 / 包，每包必出本作品 1 张 SP。',' stones per pack. Always one SP from this series.'):t('1 个标准包兑 1 个主题包','1 standard pack per theme pack');
 dialog(sp?t('兑换 SP 必出包','Redeem guaranteed SP packs'):t('兑换主题卡包','Exchange theme packs'),'<form class="pack-exchange" data-pack-exchange="'+text(k)+'"><div class="exchange-item"><strong>'+text(nameOf(k))+'</strong><span>'+terms+'</span></div><label>'+t('兑换数量','Quantity')+'<input name="quantity" type="number" inputmode="numeric" min="1" step="1" required value="1"></label><p class="exchange-cost" aria-live="polite"></p><div class="exchange-actions"><button type="button" data-close>'+t('取消','Cancel')+'</button><button class="claim" type="submit">'+t('确认兑换','Exchange')+'</button></div></form>');
 syncPackExchange();
}
function syncPackExchange(){
 const form=overlay.querySelector('[data-pack-exchange]');
 if(!form||!overlay.hasAttribute('open'))return;
 const quantity=form.elements.quantity.valueAsNumber,sp=isSpPack(form.dataset.packExchange);
 const balance=sp?stoneBalance(player):packCount(player,'base'),cost=quantity*(sp?spPackPrice:1);
 const valid=Number.isSafeInteger(quantity)&&quantity>0&&Number.isSafeInteger(cost);
 const lines=[(sp?t('可用祈愿石 ','Wish stones available: '):t('可用标准卡包 ','Standard packs available: '))+displayedCount(balance)];
 if(valid){
  lines.push(t('消耗 ','Spend ')+cost+(sp?t(' 祈愿石，获得 ',' wish stones for '):t(' 个标准包，获得 ',' standard packs for '))+quantity+(sp?t(' 个 SP 必出包。',' guaranteed SP packs.'):t(' 个主题包。',' theme packs.')));
  if(cost>balance)lines.push(sp?t('祈愿石不足','Not enough wish stones'):t('标准卡包不足','Not enough standard packs'));
 }else{lines.push(t('请输入正整数','Enter a positive whole number'))}
 form.querySelector('.exchange-cost').textContent=lines.join('　');
 form.querySelector('[type="submit"]').disabled=!valid||cost>balance||form.dataset.pending==='true';
}
async function submitPackExchange(form){
 if(form.dataset.pending==='true')return;
 const quantity=form.elements.quantity.valueAsNumber,k=form.dataset.packExchange;
 form.dataset.pending='true';syncPackExchange();
 try{
  await update(s=>isSpPack(k)?exchangeSpPacks(s,k,quantity):exchangeThemePacks(s,k,quantity));
  closeDialog();selected=k;go('home');
  tell(t('已兑换 ','Received ')+nameOf(k)+' ×'+quantity);
 }finally{
  delete form.dataset.pending;syncPackExchange();
 }
}
function shopShelf(){
 const day=shopDay();
 const balance=stoneBalance(player);
 const rows=dailyStock(day).map(({id,rank,price})=>{
  const c=charactersById.get(id),owned=Boolean(player.cards[id]);
  const caption=owned?t('已收录','Owned'):balance<price?t('余额不足','Need stones'):t('兑换','Redeem');
  return '<article class="wish-offer"><button class="wish-preview" data-preview="'+text(id)+'" aria-label="'+text(c.name+' '+rank)+'"><span class="wish-icon">'+portrait(c)+'</span><span class="wish-caption"><b class="badge '+rank+'">'+rank+'</b><strong>'+text(c.name)+'</strong><small>'+text(c.work)+'</small></span></button><div class="wish-buy"><span>◇ '+price+' '+t('祈愿石','stones')+'</span><button class="claim" data-buy="'+text(id)+'" data-day="'+day+'" '+(owned||balance<price?'disabled':'')+'>'+caption+'</button></div></article>';
 }).join('');
 return '<div class="shop-heading"><div><h2>'+t('祈愿商店','Wish shop')+'</h2><small>'+t('每日 00:00 按本地时间刷新','Refreshes at local midnight')+'</small></div><span class="stone-balance">◇ '+displayedCount(balance)+' '+t('祈愿石','stones')+'</span></div>'+
 '<div class="freebox sp-shop-offer"><i class="sp-seal" aria-hidden="true">SP</i><span><b>'+t('作品 SP 必出包','Guaranteed series SP')+'</b><small>'+spPackPrice+t(' 祈愿石 / 包',' wish stones per pack')+'</small></span><button class="claim" data-sp-shortcut>'+t('选择作品','Choose series')+'</button></div>'+
 '<div class="wish-grid">'+rows+'</div>';
}
let shopTimer;
function refreshShopTimes(){
 if(view!=='market')return;
 if(Number(screen.querySelector('[data-buy]')?.dataset.day)!==shopDay()){market();return}
 for(const button of screen.querySelectorAll('button[data-claim]:disabled')){
  const k=button.dataset.claim;
  if(Date.now()>=nextPackClaim(player,k)){
   button.disabled=false;button.textContent=k==='base'?t('免费领取','Free claim'):t('领取','Claim');
  }
 }
 scheduleShopRefresh();
}
function scheduleShopRefresh(){
 clearTimeout(shopTimer);
 const now=new Date(),midnight=new Date(now);
 midnight.setHours(24,0,0,0);
 let next=midnight.getTime();
 const ready=nextPackClaim(player,'base');
 if(ready>now&&ready<next)next=ready;
 shopTimer=setTimeout(refreshShopTimes,Math.max(0,next-Date.now())+40);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshShopTimes()});
function market(){
 screen.innerHTML='<section class="scroller market-view">'+shopShelf()+'<h3>'+t('领取卡包','Free packs')+'</h3><div class="freebox"><span><b>'+t('标准卡包 ×10','Basic packs ×10')+'</b><small>'+t('每小时可免费领取一次','Refills every hour')+'</small></span>'+standardPackButton()+'</div><h3>'+t('分类卡包兑换','Category pack exchange')+'</h3><div class="marketgrid">'+['动漫','游戏','轻小说'].map(offer).join('')+'</div><h3 id="series-pack-heading" tabindex="-1">'+t('作品专属包兑换','Series pack exchange')+'</h3><div class="switch"><button data-series-pack="ip">'+t('普通作品包','Series packs')+'</button><button data-series-pack="sp">'+t('SP 必出包','Guaranteed SP')+'</button></div><p class="sub" id="series-pack-terms"></p><div class="toolbar"><input data-marketsearch value="'+text(marketQuery)+'" placeholder="'+t('搜索作品…','Search a series…')+'"><select data-marketkind aria-label="作品分类">'+['全部','动漫','游戏','轻小说'].map(k=>'<option '+(marketKind===k?'selected':'')+'>'+k+'</option>').join('')+'</select></div><div class="marketgrid" id="offers"></div></section>';fillOffers();scheduleShopRefresh()
}
const franchiseSearch=new Map(franchises.map(w=>[w,normalized([w,...Object.keys(seriesRenames).filter(k=>seriesRenames[k]===w)].join('|'))]));
function fillOffers(){
 for(const button of screen.querySelectorAll('[data-series-pack]')){
  const active=button.dataset.seriesPack===seriesPackType;
  button.classList.toggle('on',active);button.setAttribute('aria-pressed',String(active));
 }
 $('#series-pack-terms').textContent=seriesPackType==='sp'?spPackPrice+t(' 祈愿石兑换 1 包，必出所选作品的 1 张 SP 角色卡。',' wish stones per pack. Draw one guaranteed SP from the selected series.'):t('1 个标准包兑换 1 包，抽取该作品的 1 位角色。','Exchange one standard pack for one character from the series.');
 $('#offers').innerHTML=franchises.filter(w=>franchiseSearch.get(w).includes(normalized(marketQuery))&&(marketKind==='全部'||seriesKind.get(w)===marketKind)).map(w=>offer(seriesPackType+':'+w)).join('')||'<p class="empty">'+t('未找到作品','No matching series')+'</p>'}
const awards=[
 ['first','初次相遇','First meeting',1,s=>Object.keys(s.cards).length,1],['ten','小小典藏家','First collection',10,s=>collectedCharacters(s),2],['world','穿越次元','World traveler',5,s=>new Set(Object.keys(s.cards).map(id=>charactersById.get(id)?.work)).size,3],['dup','似曾相识','Familiar face',1,s=>s.duplicates,1],['hundred','百人图鉴','Hundred faces',100,s=>collectedCharacters(s),10],['open','开包达人','Pack expert',200,s=>s.opens,10],['all','群星荟萃','Complete binder',charactersById.size,s=>Object.keys(s.cards).length,100]
];
function trophy(){
 screen.innerHTML='<section class="scroller"><h2>'+t('奖杯','Trophies')+'</h2><p class="sub">'+t('达成收藏目标，领取标准卡包奖励。','Reach collection milestones to earn packs.')+'</p>'+awards.map(([k,zh,en,goal,fn,n])=>{const done=player.trophies[k],v=fn(player);return '<div class="award"><span class="medal">'+(v>=goal?'🏆':'◇')+'</span><div><b>'+t(zh,en)+'</b><small>'+Math.min(v,goal)+' / '+goal+' · '+t('标准卡包','Basic packs')+' ×'+n+'</small></div><button class="claim" data-award="'+k+'" '+(done||v<goal?'disabled':'')+'>'+t(done?'已领取':v>=goal?'领取':'未达成',done?'Claimed':v>=goal?'Claim':'Locked')+'</button></div>'}).join('')+'</section>'
}
function render(){
 const opening=view==='opening',drawing=view==='tenResult'||view==='result'&&resultOrigin==='home';
 document.body.classList.toggle('ten-summary',view==='tenResult');
 document.body.classList.toggle('in-draw',opening||drawing);
 dock.hidden=opening||drawing;
 const note=$('#session-status');
 if(note){
  note.hidden=!temporaryProfile||opening||drawing;
  if(temporaryProfile)note.textContent=t('临时收藏模式 · 可正常开包，关闭页面后本次收藏会清空。','Temporary collection · You can open packs. Progress lasts for this session.');
 }
 document.querySelector('.world').classList.toggle('fresh',view==='home'&&!player.unlimitedPacks&&!player.opens&&!Object.keys(player.cards).length);
 if(opening){screen.replaceChildren();return}
 if(!dock.hidden)renderDock();
 ({home,atlas,trophy,market,result,tenResult}[view]||home)();
}
function go(v){if(!pageLinks.some(l=>l[0]===v))return;view=v;location.hash=v;render()}
function favorite(id){
 if(!player.cards[id]){tell(t('获得后可加入收藏','Collect this card first'));return}
 return update(s=>{if(s.favorites[id])delete s.favorites[id];else s.favorites[id]=true}).then(()=>{if(view==='atlas')fillBinder();else result()})
}
function about(){dialog(t('关于次元卡藏','About'),'<p>'+t('每位角色都有一张原始卡和一张专属 SP。当前共有 ','Each character has one base card and a dedicated SP. The pool contains ')+roster.length+' '+t('位角色，来自 ','characters from ')+franchises.length+' '+t('个作品系列。','franchises.')+'</p><p>'+t('每包一张。两种版本分别入册，重复抽到同一版本会获得 1 至 6 枚祈愿石，可在商店兑换卡牌。收藏保存在当前浏览器。','One card per pack. Editions are collected separately. Duplicate editions grant 1–6 wish stones for the shop. Progress stays in this browser.')+'</p><p><a href="https://github.com/bangumi/Archive" target="_blank" rel="noopener">Bangumi Archive</a> · <a href="https://github.com/czy0729/Bangumi-OSS" target="_blank" rel="noopener">Bangumi-OSS</a> · <a href="https://github.com/Mar-7th/StarRailRes" target="_blank" rel="noopener">StarRailRes</a></p><p class="helptext">角色资料来自 Bangumi 及作品官网。像素参考来自 <a href="https://github.com/PokeAPI/sprites" target="_blank" rel="noopener">PokéAPI Sprites</a> 和 <a href="https://github.com/zigeyuansheng/digital-world" target="_blank" rel="noopener">Digital World</a>。地球贴图来自 WebGL Earth 示例。<a href="https://100bcards.com/" target="_blank" rel="noopener">玩法参考</a></p><button class="claim" data-sound>'+t(sound?'关闭音效':'开启音效',sound?'Mute audio':'Enable audio')+'</button>')}
function rules(){
 const level=levelOf(player),guaranteed=isSpPack(selected);
 const odds=guaranteed?tiers.map(rank=>Number(rank==='SP')):tierChances(packPool(selected)||roster,level);
 const rows=tiers.map((rank,i)=>{
  const percent=odds[i]*100,precision=percent>0&&percent<.0001?6:4;
  return '<div class="odds-row"><b class="badge '+rank+'">'+rank+'</b><strong>'+percent.toFixed(precision)+'%</strong></div>';
 }).join('');
 dialog(t('抽卡几率','Draw odds'),'<p>'+text(nameOf(selected))+' · '+t('等级 ','Level ')+level+'</p><div class="odds-list">'+rows+'</div><p>'+(guaranteed?t('本包必出所选作品的 SP 角色卡。','Every pack contains one SP from the selected series.'):t('升级后稀有卡的几率提高。专属包只在本包收录的稀有度中抽取。','Higher levels improve rare drops. Series packs draw only from available tiers.'))+'</p>');
}
function share(id){dialog(t('分享角色','Share card'),'<p>'+text(charactersById.get(id).name)+' · '+t('将代码交给好友，可在「礼包」中领取。','Give this code to a friend to redeem under Gifts.')+'</p><input readonly id="code" value="NEXUS-'+text(id)+'"><p><button class="claim" data-copy>'+t('复制代码','Copy code')+'</button></p><button class="claim" data-saveimage="'+id+'">'+t('保存卡片图片','Save card image')+'</button>')}
function gift(){dialog(t('兑换礼包','Redeem a gift'),'<p>'+t('输入礼包码，或粘贴好友分享的角色代码。','Enter a gift code or a shared character code.')+'</p><p><label class="quiet">'+t('从卡片图片导入','Import a card image')+'<input type="file" id="gift-image" accept="image/png" style="width:1px;opacity:.01"></label></p><textarea id="giftcode" placeholder="'+t('礼包码或角色代码','Gift or character code')+'"></textarea><button class="claim" data-redeem>'+t('兑换','Redeem')+'</button>')}
async function dispatch(b){
 const d=b.dataset;
 if('retryart' in d){
  const img=b.parentElement.querySelector('img');
  if(img){b.hidden=true;const url=new URL(img.src);if(/^https?:$/.test(url.protocol))url.searchParams.set('retry',Date.now());img.src=url.href}
  return;
 }
 if('close' in d){closeDialog();return}
 if('language' in d){lang=lang==='en'?'zh':'en';setPref('nexus-lang',lang);render();return}
 if('about' in d){about();return}
 if('rules' in d){rules();return}
 if('sound' in d){sound=!sound;setPref('nexus-sound',sound?'on':'off');if(sound){prepareSound();playTone('R')}about();return}
 if(busy)return;
 if(d.nav){go(d.nav);return}
 if(d.select){selected=d.select;home();return}
 if('ten' in d){await openPacks(tenPackCount);return}
 if(d.detail){enlarge(charactersById.get(d.detail));return}
 if('open' in d||'batch' in d){await openPacks('batch' in d?Math.min(5,packCount(player,selected)):1);return}
 if('next' in d){
  if(resultOrigin==='atlas'){go('atlas');return}
  if(d.pack){await openPacks(1,d.pack);return}
  if(rollAt+1<rolls.length){busy=true;rollAt++;try{await showDraw(charactersById.get(rolls[rollAt].id),selected)}finally{busy=false}return}
  return
 }
 if('back' in d){go(resultOrigin);return}
 if(d.replay){
  const c=charactersById.get(d.replay);
  if(!c)return;
  busy=true;prepareSound();
  try{
   await showDraw(c,'ip:'+c.work);
  }finally{busy=false}
  return
 }
 if(d.favorite){await favorite(d.favorite);return}
 if(d.inspect){location.hash='card/'+encodeURIComponent(d.inspect);inspectEdition(d.inspect);return}
 if(d.mode){bookMode=d.mode;bookPage=0;atlas();return}
 if(d.grade){grade=grade===d.grade?'':d.grade;bookPage=0;atlas();return}
 if(d.pg){bookPage+=Number(d.pg);fillBinder();$('.scroller').scrollTop=0;return}
 if('spShortcut' in d){
  seriesPackType='sp';marketKind='全部';marketQuery='';market();
  const heading=$('#series-pack-heading');heading.focus({preventScroll:true});heading.scrollIntoView?.({block:'start'});return;
 }
 if(d.seriesPack){seriesPackType=d.seriesPack;fillOffers();return}
 if(d.exchange){await playerReady;openPackExchange(d.exchange);return}
 if(d.usepack==='base'&&player.unlimitedPacks){selected=d.usepack;go('home');return}
 if(d.claim){
  const k=d.claim,n=await update(s=>claimPack(s,k));
  selected=k;go('home');tell(t('已领取 ','Received ')+nameOf(k)+' ×'+n);return
 }
 if(d.award){
  const [k,,,goal,fn,n]=awards.find(a=>a[0]===d.award);
  await update(s=>{if(s.trophies[k]||fn(s)<goal)throw Error('奖励不可领取');s.trophies[k]=true;addPack(s,'base',n)});render();tell(t('标准卡包 +','Basic packs +')+n);return
 }
 if('chest' in d){
  dialog(t('等级进度','Level progress'),'<p class="xp-summary">'+t('等级 ','Level ')+levelOf(player)+' · '+player.xp%10+' / 10 '+t('经验','XP')+'</p><p>'+t('抽到 N、R、SR、SSR、UR、SP 依次获得 1、2、3、4、5、6 经验。每满 10 经验自动升一级，5 包标准卡包直接入账。','Draw N through SP to earn 1 to 6 XP. Every 10 XP grants a level and five standard packs.')+'</p>');
  return;
 }
 if(d.preview){
  const c=charactersById.get(d.preview);
  if(c){dialog(c.name+' · '+c.rank,'<div class="enlarged">'+NexusCard.render(c)+'</div>');NexusCard.connect(overlay.querySelector('.card'),null)}
  return;
 }
 if(d.buy){
  try{await update(s=>buyDaily(s,d.buy,Number(d.day)))}finally{market()}
  tell(t('已收入图鉴 · ','Added to binder · ')+charactersById.get(d.buy).name);
  return;
 }
 if(d.pixel){
  const c=charactersById.get(d.pixel);
  if(c)dialog(c.name+' · '+t('像素小人','Pixel character'),NexusPixel.closeup(c));
  return;
 }
 if(d.rank){const c=charactersById.get(d.rank),all=pools.get('ip:'+c.work),order=[...all].sort((a,b)=>b.importance-a.importance||a.name.localeCompare(b.name,'zh')),pos=1+all.filter(o=>o.importance>c.importance).length;dialog(t('作品评级排名','Series ranking'),'<p>'+text(c.name)+' · '+text(c.work)+' · '+t('并列第 ','Rank ')+pos+' / '+all.length+'</p><ol class="ranklist">'+order.slice(0,10).map(o=>'<li><span>'+String(1+all.filter(x=>x.importance>o.importance).length)+'</span>'+text(o.name)+'<b>'+o.rank+' '+o.importance+'</b></li>').join('')+'</ol>');return}
 if(d.source){const c=charactersById.get(d.source);dialog(t('角色资料','Character source'),'<p>'+text(c.name)+' · '+text(c.work)+'</p>'+(c.alias?'<p>'+t('别名　','Aliases　')+text(c.alias)+'</p>':'')+(c.series?.length?'<p>'+t('亦收录于　','Also appears in　')+text(c.series.join('、'))+'</p>':'')+(c.fans!=null&&c.media!=null&&!['bg43162','demon-tanjiro','bg3453','bg2010'].includes(characterKey(c.id))?'<p>'+t('雷达图标注档案原值。计数按对数刻度与全库最高值比较，评级分按百分制显示。','Radar labels show the recorded values. Counts use a logarithmic scale relative to the catalog maximum. Scores use a 100-point scale.')+'</p>':'')+'<p><a href="'+text(c.source)+'" target="_blank" rel="noopener">'+t('查看角色资料来源 ↗','Open character source ↗')+'</a></p>');return}
 if(d.share){share(d.share);return}
 if(d.saveimage){await saveImage(charactersById.get(d.saveimage));return}
 if('copy' in d){try{await navigator.clipboard.writeText($('#code').value);tell(t('已复制','Copied'))}catch{$('#code').select()}return}
 if('gift' in d){gift();return}
 if('redeem' in d){
  const input=$('#giftcode').value,reward=await update(s=>redeemGift(s,input));
  closeDialog();
  if(reward.unlimited){
   selected='base';go('home');
   tell(reward.already?t('无限卡包和无限祈愿石已启用','Unlimited packs and wish stones are active'):t('已解锁无限卡包和无限祈愿石','Unlimited packs and wish stones unlocked'));return;
  }
  rolls=[{id:reward.id}];rollAt=0;resultOrigin='atlas';view='result';render()
 }
}
function onPictureLoad(event){
 const img=event.target;
 if(img.tagName!=='IMG')return;
 const retry=img.closest('.picture')?.querySelector('[data-retryart]');
 if(retry)retry.hidden=event.type==='load';
}
document.addEventListener('error',onPictureLoad,true);
document.addEventListener('load',onPictureLoad,true);
document.addEventListener('click',e=>{const b=e.target.closest('button');if(b)dispatch(b).catch(errorMsg)});
let touchX=0;
screen.addEventListener('pointerdown',e=>{if(e.target.closest('[data-open]')){touchX=e.clientX;e.target.setPointerCapture?.(e.pointerId)}});
screen.addEventListener('pointerup',e=>{if(e.target.closest('[data-open]')&&e.clientX-touchX>35){openPacks(1)}});
screen.addEventListener('input',e=>{if(e.target.hasAttribute('data-booksearch')){bookQuery=e.target.value;bookPage=0;fillBinder()}if(e.target.hasAttribute('data-marketsearch')){marketQuery=e.target.value;fillOffers()}});
screen.addEventListener('change',e=>{if(e.target.hasAttribute('data-bookseries')){bookSeries=e.target.value;bookPage=0;fillBinder()}if(e.target.hasAttribute('data-marketkind')){marketKind=e.target.value;fillOffers()}});
function hashView(){const h=location.hash.slice(1);return pageLinks.some(l=>l[0]===h)?h:h==='collection'?'atlas':'home'}
async function replayFromLink(c,hash){
 await playerReady;
 if(location.hash!==hash||busy)return;
 busy=true;rolls=[{id:c.id}];rollAt=0;resultOrigin='atlas';
 try{await showDraw(c,'ip:'+c.work,()=>location.hash===hash)}finally{busy=false}
}
function followLocation(){
 if(view==='opening')NexusFX.stop();
 const hash=location.hash.slice(1);
 if(hash.startsWith('replay/')){
  let id;try{id=canonicalId(decodeURIComponent(hash.slice(7)))}catch{id=''}
  const edition=charactersById.get(id);
  if(edition){
   inspectEdition(characterKey(id));
   replayFromLink(edition,location.hash).catch(errorMsg);return;
  }
 }
 if(hash.startsWith('card/')){
  let id;try{id=canonicalId(decodeURIComponent(hash.slice(5)))}catch{id=''}
  if(charactersById.has(id)){inspectEdition(id);return}
 }
 view=hashView();render();
}
window.addEventListener('hashchange',followLocation);
const playerReady=readState().catch(()=>{
 useSessionProfile();return copyProfile(temporaryProfile);
}).then(s=>{player=s;enabled=true;render()});
followLocation();
async function saveImage(c){

 const canvas=await NexusPrint.paint(c,{profile:NexusCard.profile(c),finish:NexusFX.stock[c.rank].accent,brand:t('次元卡藏','Nexus Cards')});
 const blob=await new Promise(resolve=>canvas.toBlob(resolve));if(!blob)throw Error('图片生成失败');
 const stamped=player.cards[c.id]?await embedCardId(blob,c.id):blob;
 const url=URL.createObjectURL(stamped),link=document.createElement('a');link.href=url;link.download=c.name+'-'+c.rank+'.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
// Embed the same public gift code in a standard PNG text chunk.
async function embedCardId(blob,id){
 const bytes=new Uint8Array(await blob.arrayBuffer()),encoder=new TextEncoder();
 const data=encoder.encode('NexusCard\0'+id),chunk=new Uint8Array(data.length+12),view=new DataView(chunk.buffer);
 view.setUint32(0,data.length);chunk.set(encoder.encode('tEXt'),4);chunk.set(data,8);
 let crc=0xffffffff;
 for(const b of chunk.subarray(4,-4)){crc^=b;for(let n=0;n<8;n++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 view.setUint32(chunk.length-4,(crc^0xffffffff)>>>0);
 return new Blob([bytes.subarray(0,-12),chunk,bytes.subarray(-12)],{type:'image/png'})
}
async function readCardImage(file){
 if(!file||file.size>4*1024*1024)throw Error(t('请选择本站保存的卡图','Select a saved card image'));
 const buf=await file.arrayBuffer(),v=new DataView(buf),b=new Uint8Array(buf),dec=new TextDecoder();
 if(v.byteLength<24||v.getUint32(0)!==0x89504e47)throw Error(t('需要 PNG 卡图','A PNG card image is required'));
 for(let p=8;p+12<=b.length;){
  const len=v.getUint32(p);
  if(p+len+12>b.length)break;
  if(len<120&&dec.decode(b.subarray(p+4,p+8))==='tEXt'){
   const [k,id]=dec.decode(b.subarray(p+8,p+8+len)).split('\0');
   if(k==='NexusCard'&&charactersById.has(canonicalId(id)))return canonicalId(id)
  }
  p+=12+len
 }
 throw Error(t('未找到角色代码，请导入本站保存的原始卡图。','No code found. Use the original exported PNG.'))
}
overlay.addEventListener('input',e=>{if(e.target.closest('[data-pack-exchange]'))syncPackExchange()});
overlay.addEventListener('submit',e=>{
 const form=e.target.closest('[data-pack-exchange]');if(!form)return;
 e.preventDefault();submitPackExchange(form).catch(errorMsg);
});
overlay.addEventListener('close',()=>{if(!overlay.open&&overlay.querySelector('.enlarged'))$('#dialog-body').replaceChildren()});
overlay.addEventListener('change',async e=>{
 if(e.target.id!=='gift-image')return;
 try{const id=await readCardImage(e.target.files[0]);$('#giftcode').value='NEXUS-'+id;tell(t('已识别角色','Character recognized'))}catch(err){tell(err.message)}
});
