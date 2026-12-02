const icons = {
 pack:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 7h14M5 17h14m-7-8 2.5 3-2.5 3-2.5-3z"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 book:'<path d="M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14"/>',
 sparkle:'<path d="m12 3 2 6 6 2-6 3-2 6-2-6-6-3 6-2zM20 2v4m-2-2h4"/>',
 layer:'<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
 mute:'<path d="m3 9 4 0 5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>',
 sound:'<path d="m3 9 4 0 5-4v14l-5-4H3zM16 8q4 4 0 8m2-11q7 7 0 14"/>'
};
function icon(k){return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">'+icons[k]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const packs=[
 {id:'demon',title:'鬼杀之刃',work:'鬼灭之刃',en:'DEMON SLAYER',type:'动漫',color:'#f09b74',cover:'cover-demon',desc:'与炭治郎一同踏上讨鬼之旅。'},
 {id:'rail',title:'星穹跃迁',work:'崩坏：星穹铁道',en:'STAR RAIL',type:'游戏',color:'#af9bff',cover:'rail-1308',desc:'跨过星轨，邂逅银河中的旅伴。'},
 {id:'sao',title:'浮城剑影',work:'刀剑神域',en:'SWORD ART ONLINE',type:'轻小说',color:'#74c6f1',cover:'cover-sao',desc:'链接虚拟世界，与剑士并肩同行。'},
 {id:'fate',title:'圣杯召唤',work:'Fate/stay night',en:'FATE / STAY NIGHT',type:'游戏',color:'#edba70',cover:'fate-1014',desc:'在冬木市见证御主与英灵的相遇。'}
];
const mixed={id:'mix',title:'万象次元',en:'MULTIVERSE NEXUS',work:'跨作品混合卡包',color:'#83e9d5',desc:'汇聚游戏、动漫与轻小说角色，开启你的跨次元收藏。'};
const packById=Object.fromEntries([...packs,mixed].map(p=>[p.id,p]));
const byId=Object.fromEntries(characters.map(c=>[c.id,c]));
const featured=[
 {p:mixed,ids:['fate-1014','rail-1308','rail-1005'],inks:['#a4e7e7','#ceb3ff','#edaac4']},
 {p:packs[1],ids:['rail-1212','rail-1310','rail-1309'],inks:['#91c6ff','#90e6cf','#eec1f6']},
 {p:packs[0],ids:['demon-giyuu','demon-tanjiro','demon-kyojuro'],inks:['#98d9fa','#9ce6c9','#f4bc82']}
];
const main=document.querySelector('main'),modal=document.querySelector('dialog'),modalBody=document.querySelector('#modal-body');
const PAGE_SIZE=36, VERSIONS=2**30;
let slide=0, category='全部',bookCategory='全部',query='',shown=PAGE_SIZE,owned=[],lastPack='mix',lastDraw=[],soundOn=false,ctx;
const database=new Promise((resolve,reject)=>{
 const request=indexedDB.open('nexus-card-vault',1);
 request.onupgradeneeded=()=>request.result.createObjectStore('cards',{keyPath:'key'});
 request.onsuccess=()=>resolve(request.result);
 request.onerror=()=>reject(request.error);
});
async function sync(){
 const db=await database;
 const rows=await new Promise((resolve,reject)=>{const r=db.transaction('cards').objectStore('cards').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
 owned=rows.filter(r=>byId[r.id]).sort((a,b)=>b.at-a.at);
}
function page(){return ['atlas','collection'].includes(location.hash.slice(1))?location.hash.slice(1):'hall'}
function available(id){return id==='mix'?characters:characters.filter(c=>c.work===id)}
function rarity(v){const roll=v%100;return roll<2?'UR':roll<12?'SSR':roll<40?'SR':'R'}
function stars(v){
 let seed=(v>>18)+1;
 function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
 return '<span class="starfield">'+Array.from({length:13},()=>'<i style="left:'+((rnd()*96+2).toFixed(2))+'%;top:'+((rnd()*96+2).toFixed(2))+'%"></i>').join('')+'</span>'
}
function card(c,{position='',ink,rank='SR',v=null}={}){
 const p=packById[c.work],traits=v===null?null:unpack(v);
 const tone=ink||(traits?'hsl('+traits.palette*11.25+' 77% 78%)':p.color);
 const level={R:2,SR:3,SSR:4,UR:5}[rank];
 return '<div class="trading '+position+'" style="--ink:'+tone+'"><img loading="'+(position?'eager':'lazy')+'" src="'+c.img+'" alt=""><span class="shade"></span>'+(traits?'<div class="edition" style="--shine-angle:'+traits.angle*22.5+'deg"></div>'+stars(v)+'<span class="seal" style="--cut:'+traits.frame*3+'%;--tilt:'+traits.frame*4+'deg">'+sigils[traits.sigil]+'</span>':'')+'<span class="rarity">'+rank+'</span><span class="gem">✧</span><div class="card-caption"><small>'+p.en+'</small><strong>'+c.name+'</strong><em>'+'★'.repeat(level)+'</em></div></div>'
}
const sigils=Array.from('♈♉♊♋♌♍♎♏♐♑♒♓☉☽☄✧✦✴✷✹✺❖◇◈△○□⬡♧♤♡♢');
function unpack(v){return {palette:v%32,sigil:(v>>>5)%32,frame:(v>>>10)%16,angle:(v>>>14)%16,sky:v>>>18}}
function stage(p){
 return '<div class="stage" style="--tone:'+p.color+'"><span class="cat">'+p.type+'</span><div class="wrapper"><span class="crimp top"></span><img src="assets/'+p.cover+'.webp" alt=""><div class="foil-copy"><b>'+p.work.replace('崩坏：','')+'</b><span class="foil-en">'+p.en+'</span></div><span class="crimp bottom"></span></div><span class="stage-mark">✧</span></div>'
}
function filterRow(current,act){
 return '<div class="filters">'+['全部','动漫','游戏','轻小说'].map(t=>'<button data-'+act+'="'+t+'" aria-pressed="'+(t===current)+'" class="'+(t===current?'active':'')+'">'+(act==='cat'&&t==='全部'?'全部卡包':t)+'</button>').join('')+'</div>'
}
function hero(){
 const f=featured[slide],p=f.p;
 return '<section class="hero"><div class="hero-copy"><div class="kicker"><b>✦ 精选卡包</b>FEATURED PACK</div><h1>'+p.title+'</h1><div class="hero-en">'+p.en+'</div><p>'+p.desc+'</p><div class="actions"><button class="primary" data-draw="'+p.id+'">'+icon('sparkle')+'立即开包</button><small>免费 · 每包 5 张</small></div><div class="dots">'+featured.map((f,i)=>'<button data-slide="'+i+'" aria-label="查看'+f.p.title+'" class="'+(i===slide?'sel':'')+'"></button>').join('')+'</div></div><div class="fan" aria-hidden="true">'+f.ids.map((id,i)=>card(byId[id],{position:['left','front','right'][i],rank:['SSR','UR','SSR'][i],ink:f.inks[i]})).join('')+'<span class="spark a">✦</span><span class="spark b">✧</span></div></section>'
}
function hall(){
 const cards=packs.filter(p=>category==='全部'||p.type===category).map(p=>'<button class="pack" data-pack="'+p.id+'" style="--tone:'+p.color+'">'+stage(p)+'<div class="pack-info"><h3>'+p.title+'</h3><p>'+p.work+'</p><div class="packfoot"><span>'+icon('layer')+'5 张 / 包</span><b>免费开启</b></div></div></button>').join('');
 main.innerHTML=hero()+'<div class="statbar"><span>'+icon('sparkle')+'卡面版本 <b>1000 亿+</b></span><span>'+icon('grid')+'原作角色 <b>'+characters.length+'</b></span><span>'+icon('book')+'已收藏 <b>'+owned.length+'</b></span></div><div class="sectionhead"><div class="heading"><h2>主题卡包</h2><span class="small-en">PACK LIBRARY</span></div>'+filterRow(category,'cat')+'</div><section class="packgrid">'+cards+'</section>'
}
function book(){
 const isAtlas=page()==='atlas';
 main.innerHTML='<div class="pagehead"><span class="small-en">'+(isAtlas?'CHARACTER INDEX':'MY COLLECTION')+'</span><h1>'+(isAtlas?'角色图鉴':'我的收藏')+'</h1><p>'+(isAtlas?'已收录 '+characters.length+' 位原作角色，可按作品或姓名查找。':'已获得 '+new Set(owned.map(r=>r.id)).size+' 位角色 · '+owned.length+' 张版本卡 · 保存在当前浏览器')+'</p></div><div class="toolbar">'+filterRow(bookCategory,'bookcat')+'<input class="search" aria-label="搜索角色或作品" placeholder="搜索角色或作品…" maxlength="80"></div><div id="matches"></div>';
 document.querySelector('.search').value=query;bookMatches()
}
function entry(c,r,origin){
 return '<button class="bookitem" data-id="'+c.id+'" data-origin="'+origin+'" '+(r?'data-v="'+r.v+'"':'')+' aria-label="查看'+c.name+'">'+card(c,r?{v:r.v,rank:rarity(r.v)}:{})+'</button>'
}
function bookMatches(){
 const items=page()==='atlas'?characters.map(c=>({c})):owned.map(r=>({c:byId[r.id],r}));
 const matches=items.filter(({c})=>{let p=packById[c.work];return (bookCategory==='全部'||p.type===bookCategory)&&(c.name+p.work+p.en).toLowerCase().includes(query.trim().toLowerCase())});
 document.querySelector('#matches').innerHTML=matches.length?'<div class="bookgrid">'+matches.slice(0,shown).map(({c,r})=>entry(c,r,'book')).join('')+'</div>'+(matches.length>shown?'<button class="ghost more" data-more>显示更多</button>':''):'<div class="empty"><p>'+(page()==='collection'&&!owned.length?'收藏册还是空的。开启第一包，遇见你的第一位角色。':'没有找到符合条件的角色。')+'</p>'+(page()==='collection'&&!owned.length?'<a class="primary" href="#hall">前往卡包大厅</a>':'')+'</div>'
}
function render(){
 const current=page();
 document.querySelectorAll('nav a').forEach(a=>{a.classList.toggle('active',a.dataset.page===current);if(a.dataset.page===current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 if(current==='hall')hall();else book()
}
function show(title,body){
 modalBody.innerHTML='<div class="dialoghead"><h2 id="modal-title">'+title+'</h2><button class="x" data-close aria-label="关闭">×</button></div>'+body;
 if(!modal.open)modal.showModal();modal.scrollTop=0
}
function packInfo(id){
 const p=packById[id];show(p.title,'<div class="pack-intro">'+stage(p)+'<div><b>'+p.work+'</b><p>'+p.desc+'</p><div class="hint">'+available(id).length+' 位角色 · 每包 5 张</div></div></div><div class="dialogactions"><button class="primary" data-draw="'+id+'">'+icon('pack')+'免费开包</button></div>')
}
function randomBelow(n){
 const limit=2**32-(2**32%n);let a=new Uint32Array(1);
 do{crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%n
}
let drawing=false;
async function draw(id){
 if(drawing)return;drawing=true;
 try{
  const pool=available(id),now=Date.now();
  const rows=Array.from({length:5},(_,i)=>{const c=pool[randomBelow(pool.length)],v=randomBelow(VERSIONS);return {id:c.id,v,key:c.id+':'+v,at:now+i}});
  const db=await database;
  await new Promise((resolve,reject)=>{const tx=db.transaction('cards','readwrite');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);for(const r of rows)tx.objectStore('cards').put(r)});
  lastPack=id;lastDraw=rows;await sync();render();tone();results()
 }catch{show('未能保存卡包','<p>当前浏览器无法写入收藏。请检查站点存储权限或剩余空间，再试一次。</p>')}
 finally{drawing=false}
}
function results(){
 show('开包结果','<p class="hint">'+packById[lastPack].title+' · 5 张角色卡已存入收藏。点击卡面查看详情。</p><div class="results">'+lastDraw.map((r,i)=>'<div style="--delay:'+i*65+'ms">'+entry(byId[r.id],r,'result')+'</div>').join('')+'</div><div class="dialogactions"><button class="ghost" data-close>返回大厅</button><button class="primary" data-draw="'+lastPack+'">'+icon('pack')+'再开一包</button></div>')
}
function detail(c,v,origin){
 const p=packById[c.work],t=v===null?null:unpack(v);
 const edition=t?'<dt>收藏版本</dt><dd>'+rarity(v)+' · #'+String(v+1).padStart(10,'0')+'</dd><dt>卡面工艺</dt><dd>色谱 '+(t.palette+1)+' · '+sigils[t.sigil]+' 印记<br>边框 '+(t.frame+1)+' · 光轨 '+(t.angle+1)+'<br>星图 '+(t.sky+1)+'</dd>':'<dt>收藏进度</dt><dd>拥有 '+owned.filter(r=>r.id===c.id).length+' 种版本</dd>';
 show(c.name,'<div class="detail">'+card(c,t?{v,rank:rarity(v)}:{})+'<dl><dt>原作作品</dt><dd>'+p.work+'</dd>'+edition+'<dt>角色资料</dt><dd><a href="'+c.source+'" target="_blank" rel="noopener noreferrer">查看来源 ↗</a></dd></dl></div>'+(origin==='result'?'<div class="dialogactions"><button class="ghost" data-results>返回开包结果</button></div>':''))
}
function credits(){show('作品与素材来源','<div class="sources"><a href="https://demonslayer-anime.com/risshihen/character/" target="_blank" rel="noopener">鬼灭之刃 · 动画官方网站</a><br><a href="https://sao-alicization.com/character/" target="_blank" rel="noopener">刀剑神域 · 动画官方网站</a><br><a href="https://store.steampowered.com/app/1009290/" target="_blank" rel="noopener">刀剑神域 · 游戏封面</a><br><a href="https://github.com/Mar-7th/StarRailRes" target="_blank" rel="noopener">星穹铁道及 Fate 联动立绘 · StarRailRes</a></div><p class="hint">角色与插画权利归各原作权利人所有。本站为同好制作的免费收藏体验。</p><p class="hint">每位角色有 32 种配色、32 款印记、16 款边框、16 个光轨角度及 4096 张星图，共 '+(characters.length*VERSIONS).toLocaleString('en-US')+' 种卡面组合。版本标记和稀有度为本站收藏设计。</p>')}
function tone(){if(!soundOn||!ctx)return;for(const [i,hz] of [440,554,659].entries()){const o=ctx.createOscillator(),g=ctx.createGain(),start=ctx.currentTime+i*.07;o.connect(g);g.connect(ctx.destination);o.frequency.value=hz;g.gain.setValueAtTime(.03,start);g.gain.exponentialRampToValueAtTime(.0001,start+.23);o.start(start);o.stop(start+.24)}}
const sound=document.querySelector('#sound');sound.innerHTML=icon('mute');
sound.onclick=async()=>{try{ctx??=new AudioContext();await ctx.resume();soundOn=!soundOn;sound.setAttribute('aria-label',soundOn?'关闭音效':'开启音效');sound.setAttribute('aria-pressed',String(soundOn));sound.innerHTML=icon(soundOn?'sound':'mute');tone()}catch{show('音效不可用','<p>当前浏览器未提供音频播放功能。</p>')}};
document.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(d.draw)draw(d.draw);else if(d.pack)packInfo(d.pack);else if(d.cat){category=d.cat;hall()}else if(d.slide!==undefined){slide=Number(d.slide);hall()}else if(d.bookcat){bookCategory=d.bookcat;shown=PAGE_SIZE;book()}else if(d.id)detail(byId[d.id],d.v===undefined?null:Number(d.v),d.origin);else if(d.more!==undefined){shown+=PAGE_SIZE;bookMatches()}else if(d.close!==undefined)modal.close();else if(d.results!==undefined)results();else if(b.id==='credits')credits()
};
main.addEventListener('input',e=>{if(e.target.matches('.search')){query=e.target.value;shown=PAGE_SIZE;bookMatches()}});
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
window.addEventListener('hashchange',()=>{bookCategory='全部';query='';shown=PAGE_SIZE;if(modal.open)modal.close();render();window.scrollTo(0,0)});
window.addEventListener('focus',()=>sync().then(render).catch(()=>{}));
render();sync().then(render).catch(()=>{});
