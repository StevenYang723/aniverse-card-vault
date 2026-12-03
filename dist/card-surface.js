'use strict';
const NexusCard = (() => {
const sampleProfiles={
 kasumi:{name:'户山香澄',series:'梦想协奏曲！',group:"Poppin’Party",number:'0000043162',score:95,stats:[['生日','7月14日'],['乐器','吉他'],['声优','爱美']],story:'红色的星形吉他，陪她站上乐队的舞台。',tags:['吉他弹唱','乐队合奏'],axes:['演奏','默契','节奏','活力','灵感'],values:[88,94,82,98,93]},
 tanjiro:{name:'灶门炭治郎',series:'鬼灭之刃',group:'鬼杀队',number:'0000002019',score:95,stats:[['生日','7月14日'],['刀色','黑色'],['服饰','格纹羽织']],story:'沿山路前行时，风会替他捎来远处的气味。',tags:['水之呼吸','敏锐嗅觉'],axes:['剑技','专注','速度','毅力','感知'],values:[91,93,84,98,96]},
 conan:{name:'江户川柯南',series:'名侦探柯南',group:'少年侦探团',number:'0000003453',score:95,stats:[['学校','帝丹小学'],['道具','变声器'],['爱好','足球']],story:'藏在日常细节里的线索，常常先落进他的眼里。',tags:['现场推理','观察线索'],axes:['推理','观察','速度','应变','专注'],values:[99,96,80,93,90]},
 pikachu:{name:'皮卡丘',series:'宝可梦',group:'皮卡丘',number:'0000000025',score:95,stats:[['图鉴','No. 025'],['属性','电'],['分类','鼠宝可梦']],story:'脸颊中的电气袋会在它紧张时放出电流。',tags:['十万伏特','电光一闪'],axes:['电力','速度','防御','默契','灵活'],values:[95,97,58,90,96]}
};
const sampleIds={bg43162:'kasumi','demon-tanjiro':'tanjiro',bg3453:'conan',bg2010:'pikachu'};

const html=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function rawCounts(c){
 return [c.works,c.media,new Set([c.work,...(c.series||[])]).size,c.fans,c.importance];
}
const maxima=[1,1,1,1,100];
for(const c of roster){
 if(c.media==null||c.fans==null)continue;
 rawCounts(c).forEach((n,i)=>{if(n>maxima[i])maxima[i]=n});
}
function profile(c){
 const id=c.characterId||c.id,sample=sampleProfiles[sampleIds[id]];
 if(sample)return {...sample,sample:true,number:id,name:c.name,series:c.work,score:c.importance};
 const data={number:id,name:c.name,score:c.importance,series:c.work,group:c.band||c.kind,
  stats:[[t('原始评级','Base grade'),c.originalRank||c.rank],[t('关联条目','Appearances'),String(c.works)],[t('分类','Media'),c.kind]],
  story:t('收录于《','Appears in “')+(c.first||c.work)+t('》。','”.'),
  tags:[c.band||c.kind,c.instrument||t('角色典藏','Character collection')],work:c.work};
 if(c.fans!=null&&c.media!=null){
  data.axes=[t('收录条目','Titles'),t('媒介数','Media'),t('系列数','Series'),t('资料收藏','Favorites'),t('评级分','Score')];
  data.values=rawCounts(c);
  data.sizes=data.values.map((n,i)=>i===4?n:100*Math.log1p(n)/Math.log1p(maxima[i]));
 }
 return data;
}
function engraving(id){
 if(id==='bg43162')return '☆';
 if(id==='bg3453')return '◎';
 if(id==='bg2010')return 'ϟ';
 if(id==='demon-tanjiro')return '≋';
 return ['✦','◇','✧','❖','✴','✥','✷','✧'][seedFor(id)%8];
}
function seedFor(id){
 let h=2166136261;
 for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619);
 return h>>>0;
}
const reduced=()=>Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

function radar(a){
 const pts=(i,r)=>[100+Math.sin(2*Math.PI*i/5)*r,60-Math.cos(2*Math.PI*i/5)*r];
 const polygon=r=>a.axes.map((_,i)=>pts(i,r).join(',')).join(' ');
 const pos=(a.sizes||a.values).map((v,i)=>pts(i,v*.365));
 const labels=[[100,9],[167,44],[148,99],[52,99],[33,44]];
 return '<svg viewBox="0 0 200 116" aria-label="角色属性图" role="img">'+
   [10,20,29,38].map(r=>'<polygon points="'+polygon(r)+'" fill="none" stroke="#a89b85" stroke-opacity=".48" stroke-width=".65"/>').join('')+
   a.axes.map((_,i)=>'<path d="M100 60 L'+pts(i,38).join(' ')+'" stroke="#aa9e89" stroke-width=".6"/>').join('')+
   '<polygon points="'+pos.map(p=>p.join(',')).join(' ')+'" fill="#bca27336" stroke="#8c734e" stroke-width="1.3"/>'+
   pos.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2" fill="#8b714d" stroke="#faf7e8" stroke-width=".8"/>').join('')+
   a.axes.map((s,i)=>'<text x="'+labels[i][0]+'" y="'+labels[i][1]+'" text-anchor="middle">'+s+'<tspan class="val" x="'+labels[i][0]+'" dy="11">'+a.values[i]+'</tspan></text>').join('')+'</svg>';
}
function facets(id){
 // Jitter the intersections of a shared lattice. Adjacent facets meet edge
 // to edge, while different normals catch the light at different angles.
 const nx=5,ny=9,points=[];
 let seed=seedFor(id);
 function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 for(let y=0;y<=ny;y++){points[y]=[];for(let x=0;x<=nx;x++)
   points[y][x]=[(x===0||x===nx?x:x+(rnd()-.5)*.65)*100/nx,(y===0||y===ny?y:y+(rnd()-.5)*.7)*100/ny];}
 const out=[];
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
   const [a,b,c,d]=[points[y][x],points[y][x+1],points[y+1][x+1],points[y+1][x]];
   const tris=rnd()>.5?[[a,b,c],[a,c,d]]:[[a,b,d],[b,c,d]];
   for(const tri of tris){
     const sx=tri.reduce((n,p)=>n+p[0],0)/3,sy=tri.reduce((n,p)=>n+p[1],0)/3;
     out.push({tri,x:sx,y:sy,angle:Math.round(rnd()*360),glow:.16+rnd()*.34});
   }
 }
 return out;
}
function shardMarkup(id){
 return facets(id).map(f=>{
  const points=f.tri.map(([u,v])=>u.toFixed(2)+'% '+v.toFixed(2)+'%').join(',');
  const edge=f.x<19||f.x>81||f.y<4||f.y>94;
  return '<i class="shard'+(edge?' cut-edge':'')+'" data-x="'+f.x.toFixed(2)+'" data-y="'+f.y.toFixed(2)+'" style="--facet-angle:'+f.angle+'deg;--facet-light:var(--cut-'+(Math.floor(f.angle/45)%8)+',.13);clip-path:polygon('+points+')"></i>';
 }).join('');
}

function archiveMark(id,a){
 return '<div class="archive-mark"><span aria-hidden="true">'+engraving(id)+'</span><b>'+html(a.work)+'</b></div>';
}
function render(c){
 const a=profile(c),key=c.characterId||c.id,level=c.rank;
 return '<article class="card paper-card tier-'+level+'" data-grade="'+level+'" data-edition-id="'+html(c.id)+'" tabindex="0" role="group" aria-label="'+html(a.name)+' '+level+'">'+
 '<div class="picture">'+NexusPixel.scene(c)+'<button type="button" class="art-retry" data-retryart hidden>'+t('插图未载入 · 点击重试','Illustration unavailable · Retry')+'</button><span class="serial">'+html(a.number.toUpperCase())+(level==='SP'?' / SP':'')+'</span></div>'+
 '<div class="dossier"><div class="id-line"><span class="badge">'+level+'</span><h3>'+html(a.name)+'</h3><span class="score">'+a.score+'</span></div>'+
 '<p class="meta">'+html(a.series)+(a.group===a.name?'':'　·　'+html(a.group))+'</p><div class="profile">'+a.stats.map(([label,value])=>'<div><small>'+html(label)+'</small><b>'+html(value)+'</b></div>').join('')+'</div>'+
 '<div class="rule"></div><div class="lore"><small>'+t('角色手记','Character notes')+'</small><p>'+html(a.story)+'</p></div><div class="radar">'+(a.axes?radar(a):archiveMark(key,a))+'</div>'+
 '<div class="talent"><small>'+(a.sample?t('特长','Talents'):t('档案标签','Tags'))+'</small>'+a.tags.map(tag=>'<b>'+html(tag)+'</b>').join('')+'</div><i class="seal" aria-hidden="true">'+engraving(key)+'</i></div>'+
 '<div class="surf" aria-hidden="true"><i class="inlay"></i><i class="engraved"></i>'+(level==='SP'?'<span class="shard-layer">'+shardMarkup(key)+'</span>':'')+'<i class="oil"></i><i class="gloss"></i><i class="sweep"></i><span class="twinkle-layer"></span></div></article>';
}
const angles=new WeakMap();
function setAngle(card,x=0,y=0){
 if(!card)return;
 x=clamp(x,-24,24);y=clamp(y,-32,32);
 angles.set(card,{x,y});card.classList.toggle('tilted',Math.abs(x)+Math.abs(y)>.3);
 const style=card.style;
 style.setProperty('--rx',x.toFixed(2)+'deg');style.setProperty('--ry',y.toFixed(2)+'deg');
 style.setProperty('--px',(50+y*1.48)+'%');style.setProperty('--py',(51-x*1.86)+'%');
 style.setProperty('--scan',(53-y*1.7)+'%');style.setProperty('--turn',(y*5+x*2)+'deg');
 style.setProperty('--shadow-x',(-y*.24)+'px');
 if(card.dataset.grade==='SP'){
   for(let n=0;n<8;n++){
     const face=n*Math.PI/4;
     const reflection=Math.cos(face)*(y/32)+Math.sin(face)*(x/24);
     style.setProperty('--cut-'+n,(.1+.75*Math.max(0,reflection)).toFixed(2));
   }
 }
}
function wireCard(card,onInspect){
 let gesture=null;
 card.addEventListener('pointerdown',e=>{
   if(e.button!==0||!e.isPrimary||e.target.closest('[data-retryart]'))return;
   const start=angles.get(card)||{x:0,y:0};
   gesture={id:e.pointerId,px:e.clientX,py:e.clientY,x:start.x,y:start.y,moved:false};
   card.setPointerCapture?.(e.pointerId);
   card.classList.add('dragging');card.focus({preventScroll:true});
 });
 card.addEventListener('pointermove',e=>{
   if(!gesture||gesture.id!==e.pointerId)return;
   const dx=e.clientX-gesture.px,dy=e.clientY-gesture.py;
   if(Math.hypot(dx,dy)>4)gesture.moved=true;
   if(gesture.moved)setAngle(card,gesture.x-dy*.17,gesture.y+dx*.22);
 });
 function release(e,cancel=false){
   if(!gesture||gesture.id!==e.pointerId)return;
   const tap=!gesture.moved;gesture=null;
   card.classList.remove('dragging');
   if(card.hasPointerCapture?.(e.pointerId))card.releasePointerCapture(e.pointerId);
   if(tap&&!cancel&&onInspect)onInspect();
 }
 card.addEventListener('pointerup',e=>release(e));
 card.addEventListener('pointercancel',e=>release(e,true));
 card.addEventListener('lostpointercapture',e=>release(e,true));
 card.addEventListener('dblclick',()=>setAngle(card));
 card.addEventListener('keydown',e=>{
   if(e.target!==card)return;
   const a=angles.get(card)||{x:0,y:0};
   const moves={ArrowLeft:[0,-4],ArrowRight:[0,4],ArrowUp:[4,0],ArrowDown:[-4,0]};
   if(e.key in moves){e.preventDefault();setAngle(card,a.x+moves[e.key][0],a.y+moves[e.key][1])}
   if(e.key==='Home'){e.preventDefault();setAngle(card)}
   if((e.key==='Enter'||e.key===' ')&&onInspect){e.preventDefault();onInspect()}
 });
}
function glimmer(card){
 if(!card.isConnected)return;
 const level=card.dataset.grade;
 if(!['SR','SSR','SP'].includes(level))return;
 const layer=card.querySelector('.twinkle-layer');let x=5+Math.random()*90,y=4+Math.random()*91;
 if(level==='SP'){
   const pieces=card.querySelectorAll('.cut-edge'),piece=pieces[Math.floor(Math.random()*pieces.length)];
   x=Number(piece.dataset.x);y=Number(piece.dataset.y);
   piece.classList.add('sparked');setTimeout(()=>piece.classList.remove('sparked'),970);
 }else if(level==='SSR'){
   if(Math.random()>.5)x=Math.random()>.5?2:98;else y=Math.random()>.5?2:98;
 }
 const star=document.createElement('i');star.className='twinkle';
 star.style.setProperty('--tx',x+'%');star.style.setProperty('--ty',y+'%');
 star.style.setProperty('--tw',(level==='SP'?8+Math.random()*16:5+Math.random()*9)+'px');
 star.style.setProperty('--star-color',level==='SP'?['#fff','#f5fdff','#c0fbff','#e8dbff'][Math.floor(Math.random()*4)] :'#ffe69a');layer.append(star);
 setTimeout(()=>star.remove(),1150);
}

function connect(card,onInspect){
 wireCard(card,onInspect);
 const level=card.dataset.grade;
 if(!['SP','SR','SSR'].includes(level))return;
 function tick(){
   if(!card.isConnected)return;
   if(!document.hidden&&!reduced()){glimmer(card);if(level==='SP'&&Math.random()>.55)glimmer(card)}
   setTimeout(tick,380+Math.random()*510);
 }
 tick();
}
function inheritAngle(from,to){
 const pose=angles.get(from);
 if(pose)setAngle(to,pose.x,pose.y);
}
return {render,profile,connect,engraving,facets,inheritAngle};
})();
