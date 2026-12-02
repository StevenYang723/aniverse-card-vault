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
let player=initialState(),view='home',selected='base',busy=false,rolls=[],rollAt=0,resultOrigin='home',bookMode='all',bookPage=0,bookQuery='',grade='',marketQuery='',marketKind='全部',noticeTimer,audioCtx;
let enabled=false;
function tell(msg){clearTimeout(noticeTimer);$('#toast').textContent=msg;noticeTimer=setTimeout(()=>$('#toast').textContent='',2500)}
function dialog(title,body){$('#dialog-body').innerHTML='<button class="x" data-close aria-label="关闭">×</button><h2>'+text(title)+'</h2>'+body;if(!overlay.open)overlay.showModal()}
function errorMsg(e){dialog(t('操作未完成','Unable to finish'),'<p>'+text(e.message||t('请确认浏览器允许保存收藏。','Please allow local storage.'))+'</p>')}
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('nexus-cards-profile'):null;
if(channel)channel.onmessage=async()=>{try{player=await readState();if(!busy)render()}catch{}};
async function update(fn){const result=await change(fn);player=result.state;channel?.postMessage('sync');return result.value}
function nameOf(k){
 if(k==='base')return t('次元基础包','Basic Pack');
 if(k.startsWith('ip:'))return k.slice(3);
 return {'动漫':t('动漫卡包','Anime Pack'),'游戏':t('游戏卡包','Game Pack'),'轻小说':t('轻小说卡包','Novel Pack')}[k]||k
}
function tex(k){return ({base:'base','动漫':'anime','游戏':'game','轻小说':'novel'})[k]||'ip'}
function pack(k,large=false){
 const p=pools.get(k),type=tex(k),emblem={'动漫':'映','轻小说':'文','游戏':'遊'};
 const art=k==='base'?'<img src="assets/earth.webp" alt="">':k.startsWith('ip:')&&p?portrait(p[0],'pack-face'):'<span class="emblem">'+emblem[k]+'</span>';
 const tag=large?'button':'div';
 return '<'+tag+' class="pouch '+(large?'big-pouch':'')+'" '+(large?'data-open aria-label="'+text(t('点击开包，或向右滑动封口','Open pack, or drag seal right'))+'"':'')+' style="--foil:url(assets/foil-'+type+'.webp)"><span class="ticket">'+t('1 张','1 card')+'</span><span class="art">'+art+'</span><span class="packname"><b>'+text(nameOf(k))+'</b></span><span class="mini-tiers">'+tiers.map(g=>'<i class="'+g+'">'+g+'</i>').join('')+'</span></'+tag+'>'
}
function portrait(c,cls=''){return '<img class="'+cls+'" src="'+text(c.img)+'" alt="'+text(c.name)+'" loading="lazy">'}
const pageLinks=[['home','home','主页','Home'],['atlas','book','图鉴','Binder'],['trophy','cup','奖杯','Trophies'],['market','market','市场','Market']];
function renderDock(){
 dock.innerHTML='<nav class="docknav">'+pageLinks.map(([id,ic,zh,en])=>'<button data-nav="'+id+'" '+((view===id||view==='result'&&resultOrigin===id)?'class="on" aria-current="page"':'')+'>'+icon(ic)+t(zh,en)+'</button>').join('')+'</nav><div class="foot"><button class="symbol" data-about aria-label="规则">ⓘ</button><button data-language>◎ '+t('简中','EN')+'</button><span class="total">'+t('已收录 ','Owned ')+Object.keys(player.cards).length.toLocaleString()+' / '+roster.length.toLocaleString()+'</span><button data-gift>🎁 '+t('礼物','Gift')+'</button></div>'
}
function home(){
 const inStock=Object.keys(player.packs).filter(k=>player.packs[k]>0&&pools.has(k));
 if(!inStock.includes(selected))selected=inStock[0]||'base';
 const level=levelOf(player),balance=player.packs[selected]||0;
 screen.innerHTML='<div class="intro"><h1><span>1 in</span> '+roster.length.toLocaleString('en-US')+'</h1><p>'+t('抽到每个次元里，独一无二的角色。','Collect a character from every world.')+'</p></div>'+
 '<div class="lv"><b>Lv. '+level+'</b><button data-rules aria-label="评级规则">ⓘ</button><span class="meter"><i style="width:'+player.opens%10*10+'%"></i></span><button data-chest aria-label="等级宝箱">🧰</button></div>'+
 '<div class="stage">'+(balance?'<div class="floating"><span class="pullmark"></span>'+pack(selected,true)+'<span class="count">×'+balance+'</span></div>':'<div class="empty">'+t('卡包已开完','All packs opened')+'<p><button class="claim" data-nav="market">'+t('去市场领卡包','Visit the market')+'</button></p></div>')+'</div>'+
 '<div class="home-actions">'+(balance>1?'<button class="quiet" data-batch>'+t('卡包连抽','Batch open')+' ×'+Math.min(5,balance)+'</button>':'')+'</div>'+
 '<div class="tray">'+inStock.map(k=>'<button class="slot '+(k===selected?'active':'')+'" data-select="'+text(k)+'" aria-label="'+text(nameOf(k))+'">'+pack(k)+'<sup>'+player.packs[k]+'</sup><label>'+text(nameOf(k))+'</label></button>').join('')+'</div>'
}
function playTone(rank){if(!sound)return;try{audioCtx??=new AudioContext();audioCtx.resume().catch(()=>{});[390,490,620+tiers.indexOf(rank)*38].forEach((f,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain(),a=audioCtx.currentTime+i*.07;o.connect(g);g.connect(audioCtx.destination);o.frequency.value=f;g.gain.setValueAtTime(.035,a);g.gain.exponentialRampToValueAtTime(.001,a+.2);o.start(a);o.stop(a+.21)})}catch{}}
async function openPacks(n){
 if(busy||!enabled)return;
 const k=selected,p=pools.get(k);
 if(!p||!(player.packs[k]>0)){view='market';render();return}
 busy=true;
 const el=$('.big-pouch');if(el)el.classList.add('tearing');
 try{
  const ids=Array.from({length:n},()=>p[randomInt(p.length)].id);
  const [results]=await Promise.all([update(s=>settle(s,k,ids)),new Promise(r=>setTimeout(r,260))]);
  rolls=results;rollAt=0;resultOrigin='home';view='result';playTone(charactersById.get(ids[0]).rank);render()
 }catch(e){errorMsg(e);render()}finally{busy=false}
}
function axes(c){
 return [
  [t('叙事地位','Role'),c.importance],
  [t('主役条目','Lead credits'),Math.min(100,(c.leads||0)*16)],
  [t('登场条目','Credits'),Math.min(100,(c.works||1)*10)],
  [t('跨媒介','Media'),Math.min(100,(c.media||1)*33)],
  [t('角色收藏','Followers'),Math.min(100,Math.round(Math.log2(1+(c.fans||0))*8))]
 ]
}
function radar(c){
 const a=axes(c),point=(i,r)=>[110+Math.sin(i*2*Math.PI/5)*r,63-Math.cos(i*2*Math.PI/5)*r];
 const points=r=>a.map((_,i)=>point(i,r).join(',')).join(' ');
 const grid=[12,24,36,46].map(r=>'<polygon points="'+points(r)+'" fill="none" stroke="#a49a8b" stroke-opacity=".4" stroke-width=".7"/>').join('');
 const data=a.map((x,i)=>point(i,Math.max(2,x[1]*.46)));
 return '<svg viewBox="0 0 220 130" role="img" aria-label="'+text(t('档案指标图','Character profile chart'))+'">'+grid+a.map((_,i)=>'<line x1="110" y1="63" x2="'+point(i,46)[0]+'" y2="'+point(i,46)[1]+'" stroke="#bcb4a3" stroke-width=".6"/>').join('')+'<polygon points="'+data.map(p=>p.join(',')).join(' ')+'" fill="#b589473b" stroke="#877047"/>'+data.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="2.3" stroke="#fff9e6" fill="#856c46"/>').join('')+a.map(([label,val],i)=>{const [x,y]=point(i,61);return '<text x="'+x+'" y="'+Math.max(8,y)+'" text-anchor="'+(['middle','start','start','end','end'][i])+'">'+text(label)+' '+val+'</text>'}).join('')+'</svg>'
}
function charCard(c){
 const hasData=c.fans!=null,num=t('条目','titles'),score=c.importance;
 return '<article class="paper-card tier-'+c.rank+' reveal"><div class="picture" style="--pic:url('+text(c.img)+')"><i class="back"></i>'+portrait(c)+'<small class="serial">NO. '+text(c.id.toUpperCase())+'</small></div><div class="file"><div class="identity"><b class="badge '+c.rank+'">'+c.rank+'</b><h2>'+text(c.name)+'</h2><button class="score score-btn" data-rank="'+c.id+'" aria-label="查看评级排名">'+score+'</button></div><div class="meta">'+text(c.work)+' · '+text(c.kind)+' · '+text(c.role)+'</div><div class="numbers"><div><span>'+t('登场记录','Appearances')+'</span><b>'+c.works+' '+num+'</b></div><div><span>'+t('叙事定位','Story role')+'</span><b>'+text(c.role)+'</b></div><div><span>'+t('持有记录','Times found')+'</span><b>×'+(player.cards[c.id]?.times||0)+'</b></div></div><div class="story"><label>'+t('登场档案','Character file')+'</label>'+text(c.first||c.work)+'<br>'+text(c.reason||t('按该系列的登场关系评定为','Story credit: ')+c.role+'。')+'</div><div class="radar">'+(hasData?radar(c):'<div class="legacy-seal"><b>'+c.rank+'</b><span>'+text(c.role)+'</span></div>')+'</div><div class="tags"><label>'+t('档案标签','Tags')+'</label><span class="'+c.rank+'">'+c.rank+'　'+text(c.role)+'</span><span class="R">'+text(c.kind)+'</span></div></div></article>'
}
function result(){
 const r=rolls[rollAt];if(!r){view='home';home();return}
 const c=charactersById.get(r.id),fromPack=resultOrigin==='home',more=rollAt<rolls.length-1;
 screen.innerHTML='<div class="resultview"><div class="resulttop"><button data-back>‹ '+t('返回','Back')+'</button><span class="'+(r.duplicate?'receipt':'')+'">'+(fromPack?(r.duplicate?t('旧角色 · 基础包 +1','Duplicate · +1 basic pack'):t('首次获得','New character')):'')+(rolls.length>1?'　'+(rollAt+1)+' / '+rolls.length:'')+'</span><button class="heart" data-favorite="'+c.id+'" aria-label="收藏" aria-pressed="'+!!player.favorites[c.id]+'">'+(player.favorites[c.id]?'♥':'♡')+'</button></div>'+charCard(c)+'<div class="shareline"><button data-source="'+c.id+'">'+t('资料来源','Source')+'</button>'+(player.cards[c.id]?'<button data-share="'+c.id+'">'+t('分享卡片','Share card')+'</button>':'')+'</div><button class="next" data-next>'+(fromPack?(more?t('下一张','Next card'):t('下一包','Next pack')):t('返回图鉴','Back to binder'))+'</button></div>'
}
function atlas(){
 screen.innerHTML='<section class="scroller"><h2>'+t('图鉴','Binder')+'</h2><p class="sub">'+franchises.length+' '+t('部作品系列','franchises')+' · '+roster.length.toLocaleString()+' '+t('位角色','characters')+'</p><div class="switch">'+[['all','全部','All'],['owned','已获得','Owned'],['fav','已收藏','Favorites']].map(([k,zh,en])=>'<button data-mode="'+k+'" class="'+(bookMode===k?'on':'')+'">'+t(zh,en)+'</button>').join('')+'</div><div class="toolbar"><input data-booksearch value="'+text(bookQuery)+'" placeholder="'+t('搜索角色或作品','Search characters or series')+'"></div><div class="filters">'+tiers.map(k=>'<button class="badge '+k+(grade===k?' active':'')+'" data-grade="'+k+'">'+k+'</button>').join('')+'</div><div id="booklist"></div></section>';
 fillBinder()
}
function fillBinder(){
 const items=roster.filter(c=>(bookMode==='all'||(bookMode==='fav'?player.favorites[c.id]:player.cards[c.id]))&&(!grade||c.rank===grade)&&(c.work+c.name+(c.alias||'')).toLowerCase().includes(bookQuery.trim().toLowerCase()));
 const pages=Math.max(1,Math.ceil(items.length/18));bookPage=Math.min(bookPage,pages-1);
 $('#booklist').innerHTML=(items.length?items.slice(bookPage*18,bookPage*18+18).map(c=>'<div class="binderRow"><button class="rowopen" data-inspect="'+c.id+'"><span class="smallart">'+portrait(c)+'</span><span><b>'+text(c.name)+'</b> <span class="badge '+c.rank+'">'+c.rank+'</span><small>'+text(c.work)+' · '+text(c.role)+'</small></span></button>'+(player.cards[c.id]?'<span class="mark">'+t('已获得','Owned')+'</span><button class="heart" data-favorite="'+c.id+'" aria-label="收藏">'+(player.favorites[c.id]?'♥':'♡')+'</button>':'')+'</div>').join(''):'<p class="empty">'+t('这里还没有角色。','No characters here yet.')+'</p>')+
 '<div class="paging"><button data-pg="-1" '+(bookPage===0?'disabled':'')+'>‹</button><b>'+(bookPage+1)+' / '+pages+'</b><button data-pg="1" '+(bookPage+1>=pages?'disabled':'')+'>›</button></div>'
}
const period=6*60*60*1000;
function canClaim(k,s=player){return Date.now()-(s.claims[k]||0)>=period}
function offer(k){
 const ready=canClaim(k);return '<div class="offer">'+pack(k)+'<strong>'+text(nameOf(k))+'</strong><small class="bookmeta">'+pools.get(k).length+' '+t('位角色','characters')+'</small><button class="claim" data-claim="'+text(k)+'" '+(!ready?'disabled':'')+'>'+(!ready?t('已领取','Claimed'):t('领取','Claim'))+'</button></div>'
}
function market(){
 screen.innerHTML='<section class="scroller"><h2>'+t('市场','Market')+'</h2><div class="freebox"><span><b>'+t('基础卡包 ×10','Basic packs ×10')+'</b><small>'+t('每 6 小时可免费领取一次','Refills every 6 hours')+'</small></span><button class="claim" data-claim="base" '+(canClaim('base')?'':'disabled')+'>'+t(canClaim('base')?'免费领取':'已领取',canClaim('base')?'Free claim':'Claimed')+'</button></div><h3>'+t('分类卡包','Category packs')+'</h3><div class="marketgrid">'+['动漫','游戏','轻小说'].map(offer).join('')+'</div><h3>'+t('作品专属包','Series packs')+'</h3><p class="sub">'+t('每包 1 位该作品的角色，重复角色返 1 个基础包。','One character from the series. Each duplicate returns one basic pack.')+'</p><div class="toolbar"><input data-marketsearch value="'+text(marketQuery)+'" placeholder="'+t('搜索作品…','Search a series…')+'"><select data-marketkind aria-label="作品分类">'+['全部','动漫','游戏','轻小说'].map(k=>'<option '+(marketKind===k?'selected':'')+'>'+k+'</option>').join('')+'</select></div><div class="marketgrid" id="offers"></div></section>';fillOffers()
}
function fillOffers(){$('#offers').innerHTML=franchises.filter(w=>w.toLowerCase().includes(marketQuery.trim().toLowerCase())&&(marketKind==='全部'||pools.get('ip:'+w)[0].kind===marketKind)).map(w=>offer('ip:'+w)).join('')||'<p class="empty">'+t('未找到作品','No matching series')+'</p>'}
const awards=[
 ['first','初次相遇','First meeting',1,s=>Object.keys(s.cards).length,1],['ten','小小典藏家','First collection',10,s=>Object.keys(s.cards).length,2],['world','穿越次元','World traveler',5,s=>new Set(Object.keys(s.cards).map(id=>charactersById.get(id)?.work)).size,3],['dup','似曾相识','Familiar face',1,s=>s.duplicates,1],['hundred','百人图鉴','Hundred faces',100,s=>Object.keys(s.cards).length,10],['open','开包达人','Pack expert',200,s=>s.opens,10],['all','群星荟萃','Complete binder',roster.length,s=>Object.keys(s.cards).length,100]
];
function trophy(){
 screen.innerHTML='<section class="scroller"><h2>'+t('奖杯','Trophies')+'</h2><p class="sub">'+t('达成收藏目标，领取基础包奖励。','Reach collection milestones to earn packs.')+'</p>'+awards.map(([k,zh,en,goal,fn,n])=>{const done=player.trophies[k],v=fn(player);return '<div class="award"><span class="medal">'+(v>=goal?'🏆':'◇')+'</span><div><b>'+t(zh,en)+'</b><small>'+Math.min(v,goal)+' / '+goal+' · '+t('基础包','Basic packs')+' ×'+n+'</small></div><button class="claim" data-award="'+k+'" '+(done||v<goal?'disabled':'')+'>'+t(done?'已领取':v>=goal?'领取':'未达成',done?'Claimed':v>=goal?'Claim':'Locked')+'</button></div>'}).join('')+'</section>'
}
function render(){document.querySelector('.world').classList.toggle('fresh',view==='home'&&!player.opens&&!Object.keys(player.cards).length);renderDock();({home,atlas,trophy,market,result}[view]||home)()}
function go(v){if(!pageLinks.some(l=>l[0]===v))return;view=v;location.hash=v;render()}
function favorite(id){
 if(!player.cards[id]){tell(t('获得后可加入收藏','Collect this card first'));return}
 return update(s=>{if(s.favorites[id])delete s.favorites[id];else s.favorites[id]=true}).then(()=>{if(view==='atlas')fillBinder();else result()})
}
function about(){dialog(t('关于次元卡藏','About'),'<p>'+t('每位原作角色只有一张固定卡。卡池共有 ','One fixed card per original character. The pool contains ')+roster.length+' '+t('位角色，来自 ','characters from ')+franchises.length+' '+t('个作品系列。','franchises.')+'</p><p>'+t('每包一张，旧角色自动返还一个基础包。旧版已获得的同角色卡已合并，多余张数已折成基础包。数据保存在当前浏览器。','Each pack holds one card. Each duplicate awards one basic pack. Previous editions have been merged and compensated. Progress stays in this browser.')+'</p><p><a href="https://github.com/bangumi/Archive" target="_blank" rel="noopener">Bangumi Archive</a> · <a href="https://github.com/czy0729/Bangumi-OSS" target="_blank" rel="noopener">Bangumi-OSS</a> · <a href="https://github.com/Mar-7th/StarRailRes" target="_blank" rel="noopener">StarRailRes</a></p><p class="helptext">角色资料来自 Bangumi 公共档案及作品官网。插图归原权利人所有。地球贴图来自 WebGL Earth 示例。<a href="https://100bcards.com/" target="_blank" rel="noopener">玩法参考</a></p><button class="claim" data-sound>'+t(sound?'关闭音效':'开启音效',sound?'Mute audio':'Enable audio')+'</button>')}
function rules(){dialog(t('评级与抽取','Grades & odds'),'<p>'+t('同一角色的评级始终固定。UR 为多部作品的核心主角，SSR 为主角，SR 为反复登场的重要配角，R 为配角，N 为客串。官网角色池按剧情定位人工评级。','Grades are fixed. UR marks recurring leads, SSR leads, SR recurring supporting roles, R supporting roles and N cameos. Official-site entries are graded editorially.')+'</p><p>'+t('卡包内所有角色等概率。当前卡包各级占比','Every character in a pack has equal odds. Current pack distribution')+'</p><p>'+tiers.map(k=>k+' '+(100*pools.get(selected).filter(c=>c.rank===k).length/pools.get(selected).length).toFixed(1)+'%').join(' · ')+'</p>')}
function share(id){dialog(t('分享角色','Share card'),'<p>'+text(charactersById.get(id).name)+' · '+t('将代码交给好友，可在「礼物」中领取。','Give this code to a friend to redeem under Gifts.')+'</p><input readonly id="code" value="NEXUS-'+text(id)+'"><p><button class="claim" data-copy>'+t('复制代码','Copy code')+'</button></p><button class="claim" data-saveimage="'+id+'">'+t('保存卡片图片','Save card image')+'</button>')}
function gift(){dialog(t('礼物','Gift'),'<p>'+t('粘贴好友分享的角色代码，每个角色可领取一次。','Paste a shared character code. Each character can be redeemed once.')+'</p><p><label class="quiet">'+t('从卡片图片导入','Import a card image')+'<input type="file" id="gift-image" accept="image/png" style="width:1px;opacity:.01"></label></p><textarea id="giftcode" placeholder="NEXUS-…"></textarea><button class="claim" data-redeem>'+t('领取角色','Redeem character')+'</button>')}
async function dispatch(b){
 const d=b.dataset;
 if('close' in d){overlay.close();return}
 if('language' in d){lang=lang==='en'?'zh':'en';setPref('nexus-lang',lang);render();return}
 if('about' in d){about();return}
 if('rules' in d){rules();return}
 if('sound' in d){sound=!sound;setPref('nexus-sound',sound?'on':'off');if(sound)playTone('R');about();return}
 if(!enabled||busy)return;
 if(d.nav){go(d.nav);return}
 if(d.select){selected=d.select;home();return}
 if('open' in d||'batch' in d){await openPacks('batch' in d?Math.min(5,player.packs[selected]):1);return}
 if('next' in d){
  if(resultOrigin==='atlas'){go('atlas');return}
  if(rollAt+1<rolls.length){rollAt++;playTone(charactersById.get(rolls[rollAt].id).rank);result();return}
  if(!player.packs[selected]){go('home');return}await openPacks(1);return
 }
 if('back' in d){go(resultOrigin);return}
 if(d.favorite){await favorite(d.favorite);return}
 if(d.inspect){resultOrigin='atlas';rolls=[{id:d.inspect}];rollAt=0;view='result';render();return}
 if(d.mode){bookMode=d.mode;bookPage=0;atlas();return}
 if(d.grade){grade=grade===d.grade?'':d.grade;bookPage=0;atlas();return}
 if(d.pg){bookPage+=Number(d.pg);fillBinder();$('.scroller').scrollTop=0;return}
 if(d.claim){
  const k=d.claim,n=k==='base'?10:1;
  await update(s=>{if(!canClaim(k,s))throw Error(t('本轮已领取','Already claimed'));s.claims[k]=Date.now();addPack(s,k,n)});
  selected=k;go('home');tell(t('已领取 ','Received ')+nameOf(k)+' ×'+n);return
 }
 if(d.award){
  const [k,,,goal,fn,n]=awards.find(a=>a[0]===d.award);
  await update(s=>{if(s.trophies[k]||fn(s)<goal)throw Error('奖励不可领取');s.trophies[k]=true;addPack(s,'base',n)});render();tell(t('基础包 +','Basic packs +')+n);return
 }
 if('chest' in d){
  const pending=levelOf(player)-1-(player.chestLevel||0);
  dialog(t('等级宝箱','Level chest'),'<p>'+t('每开 10 包升一级，每级获得一个基础包。','Every 10 packs earns a level and one basic pack.')+'</p><p>Lv. '+levelOf(player)+' · '+player.opens%10+' / 10</p><button class="claim" data-chestclaim '+(!pending?'disabled':'')+'>'+t('领取','Claim')+' ×'+pending+'</button>');return
 }
 if('chestclaim' in d){const n=await update(s=>{const earned=levelOf(s)-1,count=earned-(s.chestLevel||0);if(count<=0)throw Error('尚无奖励');addPack(s,'base',count);s.chestLevel=earned;return count});overlay.close();render();tell(t('基础包 +','Basic packs +')+n);return}
 if(d.rank){const c=charactersById.get(d.rank),all=pools.get('ip:'+c.work),order=[...all].sort((a,b)=>b.importance-a.importance||a.name.localeCompare(b.name,'zh')),pos=1+all.filter(o=>o.importance>c.importance).length;dialog(t('作品评级排名','Series ranking'),'<p>'+text(c.name)+' · '+text(c.work)+' · '+t('并列第 ','Rank ')+pos+' / '+all.length+'</p><ol class="ranklist">'+order.slice(0,10).map(o=>'<li><span>'+String(1+all.filter(x=>x.importance>o.importance).length)+'</span>'+text(o.name)+'<b>'+o.rank+' '+o.importance+'</b></li>').join('')+'</ol>');return}
 if(d.source){const c=charactersById.get(d.source);dialog(t('角色资料','Character source'),'<p>'+text(c.name)+' · '+text(c.work)+'</p><p><a href="'+text(c.source)+'" target="_blank" rel="noopener">'+t('查看角色资料来源 ↗','Open character source ↗')+'</a></p>');return}
 if(d.share){share(d.share);return}
 if(d.saveimage){await saveImage(charactersById.get(d.saveimage));return}
 if('copy' in d){try{await navigator.clipboard.writeText($('#code').value);tell(t('已复制','Copied'))}catch{$('#code').select()}return}
 if('gift' in d){gift();return}
 if('redeem' in d){
  const key=$('#giftcode').value.trim().replace(/^NEXUS-/i,'');if(!charactersById.has(key))throw Error(t('未找到这个角色代码','Unknown character code'));
  await update(s=>{if(s.gifts[key]||s.cards[key])throw Error(t('已经拥有这位角色','Already owned'));s.gifts[key]=true;s.cards[key]={at:Date.now(),times:1}});
  overlay.close();rolls=[{id:key}];rollAt=0;resultOrigin='atlas';view='result';render()
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(b)dispatch(b).catch(errorMsg)});
let touchX=0;
screen.addEventListener('pointerdown',e=>{if(e.target.closest('[data-open]')){touchX=e.clientX;e.target.setPointerCapture?.(e.pointerId)}});
screen.addEventListener('pointerup',e=>{if(e.target.closest('[data-open]')&&e.clientX-touchX>35){openPacks(1)}});
screen.addEventListener('input',e=>{if(e.target.hasAttribute('data-booksearch')){bookQuery=e.target.value;bookPage=0;fillBinder()}if(e.target.hasAttribute('data-marketsearch')){marketQuery=e.target.value;fillOffers()}});
screen.addEventListener('change',e=>{if(e.target.hasAttribute('data-marketkind')){marketKind=e.target.value;fillOffers()}});
function hashView(){const h=location.hash.slice(1);return pageLinks.some(l=>l[0]===h)?h:h==='collection'?'atlas':'home'}
window.addEventListener('hashchange',()=>{view=hashView();render()});
view=hashView();render();readState().then(s=>{player=s;enabled=true;render()}).catch(errorMsg);
async function saveImage(c){
 const img=new Image();img.src=c.img;await img.decode();
 const canvas=document.createElement('canvas');canvas.width=600;canvas.height=900;
 const g=canvas.getContext('2d'),color={N:'#b9ad91',R:'#84a7c7',SR:'#b6a2c5',SSR:'#dec07c',UR:'#c8bbdf'}[c.rank];
 g.fillStyle=color;g.fillRect(0,0,600,900);
 g.fillStyle='#f5f0e3';g.fillRect(18,18,564,864);
 g.fillStyle='#393540';g.fillRect(32,32,536,330);
 const scale=Math.min(536/img.width,330/img.height);
 g.drawImage(img,300-img.width*scale/2,197-img.height*scale/2,img.width*scale,img.height*scale);
 g.fillStyle='#241d27';g.font='bold 45px sans-serif';g.fillText(c.name,36,430,528);
 g.font='bold 30px sans-serif';g.fillText(c.rank+' · '+c.importance+'   '+c.role,36,485,528);
 g.font='25px sans-serif';g.fillText(c.work,36,536,528);g.fillText(c.kind+' · '+c.works+' 条登场记录',36,576,528);
 g.strokeStyle='#b6a78c';g.beginPath();g.moveTo(36,610);g.lineTo(564,610);g.stroke();
 g.fillText('角色档案',36,658);g.font='23px sans-serif';g.fillText(c.first||c.work,36,708,528);
 g.font='19px monospace';g.fillText('NO. '+c.id.toUpperCase(),36,805);
 g.fillText('NEXUS-'+c.id,36,845);g.textAlign='right';g.fillText('次元卡藏',560,845);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve));if(!blob)throw Error('图片生成失败');
 const stamped=await embedCardId(blob,c.id);
 const url=URL.createObjectURL(stamped),link=document.createElement('a');link.href=url;link.download=c.name+'.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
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
   if(k==='NexusCard'&&charactersById.has(id))return id
  }
  p+=12+len
 }
 throw Error(t('未找到角色代码，请导入本站保存的原始卡图。','No code found. Use the original exported PNG.'))
}
overlay.addEventListener('change',async e=>{
 if(e.target.id!=='gift-image')return;
 try{const id=await readCardImage(e.target.files[0]);$('#giftcode').value='NEXUS-'+id;tell(t('已识别角色','Character recognized'))}catch(err){tell(err.message)}
});
