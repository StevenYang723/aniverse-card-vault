'use strict';
const baseTiers = ['N','R','SR','SSR','UR'];
const tiers = [...baseTiers,'SP'];
const charactersById = new Map();
const formerIds = new Map();
function specialId(id){return id+':sp'}
function characterKey(id){return id.endsWith(':sp')?id.slice(0,-3):id}
function canonicalId(id){
 if(typeof id!=='string')return '';
 const key=characterKey(id),base=formerIds.get(key)||key;
 return key===id?base:specialId(base);
}
for(const c of roster){
 charactersById.set(c.id,c);
 charactersById.set(specialId(c.id),{...c,id:specialId(c.id),characterId:c.id,originalRank:c.rank,rank:'SP'});
 for(const alias of c.legacyIds||[])formerIds.set(alias,c.id);
}
function collectedCharacters(s){return new Set(Object.keys(s.cards).map(characterKey)).size}
const tierValue = Object.fromEntries(tiers.map((tier,index)=>[tier,index+1]));
// The five displayed percentages at level 58 leave one part per million for SP.
const level58Weights = [635932,303733,54619,5217,498,1];
const growthByRank = [0,.44,.85,1.22,1.52,1.95];
const rankedPools = new WeakMap();
function membersByRank(pool){
 if(!rankedPools.has(pool)){
  const groups=Object.fromEntries(baseTiers.map(tier=>[tier,[]]));
  for(const character of pool)groups[character.rank].push(character);
  groups.SP=pool;
  rankedPools.set(pool,groups);
 }
 return rankedPools.get(pool);
}
function tierChances(pool,level){
 const groups=membersByRank(pool);
 const growth=(level-58)/(level+56);
 const weights=tiers.map((tier,i)=>groups[tier].length?level58Weights[i]*Math.exp(growthByRank[i]*growth):0);
 const total=weights.reduce((sum,w)=>sum+w,0);
 return weights.map(w=>w/total);
}
function drawEdition(pool,level){
 const chances=tierChances(pool,level),pick=randomInt(1000000000)/1000000000;
 let sum=0;
 const tier=tiers.find((rank,i)=>{sum+=chances[i];return pick<sum})||'SP';
 const candidates=membersByRank(pool)[tier],character=candidates[randomInt(candidates.length)];
 return tier==='SP'?specialId(character.id):character.id;
}
const franchises = [...new Set(roster.flatMap(c=>[c.work,...(c.series||[])]))].sort((a,b)=>a.localeCompare(b,'zh'));
const seriesKind=new Map(roster.map(c=>[c.work,c.kind]));
const pools = new Map([['base',roster]]);
for(const c of roster){
 for(const k of new Set([c.kind,'ip:'+c.work,...(c.series||[]).map(w=>'ip:'+w)])){
  if(!pools.has(k))pools.set(k,[]);
  pools.get(k).push(c);
 }
}
function initialState(){
 return {key:'player',cards:{},packs:{base:10,'动漫':1,'游戏':1,'轻小说':1},favorites:{},claims:{},gifts:{},trophies:{},opens:0,duplicates:0,xp:0,stones:0,shop:null,unlimitedPacks:false};
}
function levelOf(s){return 1+Math.floor(s.xp/10)}
function addPack(s,k,n=1){s.packs[k]=(s.packs[k]||0)+n}
const packClaimInterval=60*60*1000;
const unlimitedPackCode='1145141919810';
const spPackPrice=1000;
function isSpPack(k){return typeof k==='string'&&k.startsWith('sp:')}
function packPool(k){return pools.get(isSpPack(k)?'ip:'+k.slice(3):k)}
function packCount(s,k){return s.unlimitedPacks&&packPool(k)?Infinity:(s.packs[k]||0)}
function stoneBalance(s){return s.unlimitedPacks?Infinity:s.stones}
function spendStones(s,cost){
 if(stoneBalance(s)<cost)throw Error('祈愿石不足');
 if(!s.unlimitedPacks)s.stones-=cost;
}
function nextPackClaim(s,k){return k in s.claims?s.claims[k]+packClaimInterval:0}
function claimPack(s,k,now=Date.now()){
 if(k!=='base')throw Error('主题卡包需使用标准卡包兑换');
 if(now<nextPackClaim(s,k))throw Error('距离上次领取还未满一小时');
 s.claims[k]=now;addPack(s,k,10);return 10;
}
function exchangeThemePacks(s,k,quantity){
 if(k==='base'||!pools.has(k))throw Error('请选择有效的主题卡包');
 if(!Number.isSafeInteger(quantity)||quantity<1)throw Error('兑换数量须为正整数');
 if(quantity>packCount(s,'base'))throw Error('标准卡包不足');
 if(!s.unlimitedPacks){
  const total=packCount(s,k)+quantity;
  if(!Number.isSafeInteger(total))throw Error('超出库存上限');
  s.packs.base-=quantity;s.packs[k]=total;
 }
 return quantity;
}
function exchangeSpPacks(s,k,quantity){
 if(!isSpPack(k)||!packPool(k))throw Error('请选择有效的作品 SP 必出包');
 const cost=quantity*spPackPrice;
 if(!Number.isSafeInteger(quantity)||quantity<1||!Number.isSafeInteger(cost))throw Error('兑换数量无效');
 const total=(s.packs[k]||0)+quantity;
 if(!Number.isSafeInteger(total))throw Error('超出库存上限');
 spendStones(s,cost);
 s.packs[k]=total;
 return quantity;
}
function redeemGift(s,input){
 const code=input.trim();
 if(code===unlimitedPackCode){
  const already=Boolean(s.unlimitedPacks);
  s.unlimitedPacks=true;
  return {unlimited:true,already};
 }
 const id=canonicalId(code.replace(/^NEXUS-/i,''));
 if(!charactersById.has(id))throw Error('未找到这个礼包码或角色代码');
 if(s.gifts[id]||s.cards[id])throw Error('已经拥有这张卡');
 s.gifts[id]=true;s.cards[id]={at:Date.now(),times:1};
 return {id};
}
function recordDraw(s,kind,id){
 const card=charactersById.get(id),value=tierValue[card.rank],priorLevel=levelOf(s);
 const duplicate=Boolean(s.cards[id]);
 if(!s.unlimitedPacks)s.packs[kind]--;
 s.opens++;s.xp+=value;
 if(duplicate){s.duplicates++;s.stones+=value}
 else{s.cards[id]={at:Date.now(),times:0}}
 s.cards[id].times++;
 const packsAwarded=(levelOf(s)-priorLevel)*5;
 if(packsAwarded)addPack(s,'base',packsAwarded);
 return {id,duplicate,xp:value,stones:duplicate?value:0,packsAwarded,level:levelOf(s)};
}
function drawPacks(s,kind,count){
 const pool=packPool(kind);
 if(!pool||!Number.isSafeInteger(count)||count<1||count>packCount(s,kind))throw Error('卡包库存不足');
 return Array.from({length:count},()=>{
  const id=isSpPack(kind)?specialId(pool[randomInt(pool.length)].id):drawEdition(pool,levelOf(s));
  return recordDraw(s,kind,id);
 });
}
// Each local date advances to another member of every rarity's list. Use a
// coprime stride to visit every edition before repeating in that slot.
const shopCycles=tiers.map((tier,i)=>{
 const cards=membersByRank(roster)[tier].slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 function gcd(a,b){return b?gcd(b,a%b):a}
 let step=137+i*38;
 while(gcd(step,cards.length)!==1)step++;
 return {cards,step};
});
function shopDay(now=new Date()){
 return Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
}
function dailyStock(day){
 return shopCycles.map(({cards,step},i)=>{
  const slot=((day*step+271*i)%cards.length+cards.length)%cards.length,c=cards[slot];
  return {id:tiers[i]==='SP'?specialId(c.id):c.id,rank:tiers[i],price:i+1};
 });
}
function buyDaily(s,id,shownDay){
 const day=shopDay();
 if(shownDay!==day)throw Error('商店已刷新，请查看今天的卡牌。');
 const offer=dailyStock(day).find(c=>c.id===id);
 if(!offer)throw Error('今日没有这张卡');
 if(s.cards[id]||(s.shop?.day===day&&s.shop.sold.includes(id)))throw Error('已收录这张卡');
 spendStones(s,offer.price);
 if(s.shop?.day!==day)s.shop={day,sold:[]};
 s.shop.sold.push(id);s.cards[id]={at:Date.now(),times:1};
 return offer;
}
function migrateEconomy(s){
 if(Number.isFinite(s.xp))return s;
 for(const [oldName,newName] of Object.entries(seriesRenames)){
  const from='ip:'+oldName,to='ip:'+newName;
  if(from in s.packs){addPack(s,to,s.packs[from]);delete s.packs[from]}
  if(from in s.claims){s.claims[to]=Math.max(s.claims[to]||0,s.claims[from]);delete s.claims[from]}
 }
 const historical=Object.entries(s.cards).reduce((sum,[id,record])=>{
  const rank=charactersById.get(id)?.rank;
  return sum+Math.max(0,(record.times||1)-(s.gifts[id]?1:0))*(tierValue[rank]||1);
 },0);
 s.xp=Math.max(s.opens||0,historical);
 s.stones=0;s.shop=null;
 const priorBonus=s.chestLevel||0;
 const additional=(levelOf(s)-1)*5-priorBonus;
 if(additional>0)addPack(s,'base',additional);
 delete s.chestLevel;
 return s;
}
function migrateOld(s,rows){
 for(const r of rows){
  const id=canonicalId(r.id);
  if(!charactersById.has(id))continue;
  if(!s.cards[id])s.cards[id]={at:r.at||Date.now(),times:0};
  else {addPack(s,'base');s.duplicates++}
  s.cards[id].times++;s.opens++;
 }
}
function reconcileIdentities(s){
 for(const [oldId,id] of formerIds){
  if(oldId===id)continue;
  const old=s.cards[oldId];
  if(old){
   if(s.cards[id]){
    s.cards[id].times+=old.times;
    s.cards[id].at=Math.min(s.cards[id].at,old.at);
    s.duplicates++;addPack(s,'base');
   }else{s.cards[id]=old}
   delete s.cards[oldId];
  }
  for(const flags of [s.gifts,s.favorites]){
   if(flags[oldId]){flags[id]=true;delete flags[oldId]}
  }
 }
 return s;
}
let temporaryProfile=null;
function useSessionProfile(){
 if(!temporaryProfile)temporaryProfile=initialState();
}
function copyProfile(s){return JSON.parse(JSON.stringify(s))}
const dbPromise=new Promise((resolve,reject)=>{
 const r=indexedDB.open('nexus-card-vault',5);
 let blocked=false;
 r.onblocked=()=>{blocked=true;resolve(null)};
 r.onupgradeneeded=()=>{
  if(blocked){r.transaction.abort();return}
  const db=r.result;
  if(db.objectStoreNames.contains('profile')){
   const profile=r.transaction.objectStore('profile'),request=profile.get('player');
   request.onsuccess=()=>profile.put(migrateEconomy(reconcileIdentities(request.result||initialState())));
   return;
  }
  const profile=db.createObjectStore('profile',{keyPath:'key'}),s=initialState();
  if(!db.objectStoreNames.contains('cards')){profile.put(s);return}
  const legacy=r.transaction.objectStore('cards').getAll();
  legacy.onsuccess=()=>{migrateOld(s,legacy.result);delete s.xp;profile.put(migrateEconomy(s))};
 };
 r.onerror=()=>reject(r.error);
 r.onsuccess=()=>{
  if(blocked){r.result.close();return}
  r.result.onversionchange=()=>r.result.close();resolve(r.result);
 };
}).catch(()=>null).then(db=>{
 if(!db)useSessionProfile();
 return db;
});
async function change(fn){
 const db=await dbPromise;
 if(temporaryProfile){
  const next=copyProfile(temporaryProfile),value=fn(next);
  temporaryProfile=next;
  return {state:copyProfile(next),value};
 }
 return new Promise((resolve,reject)=>{
  let next,value,reason;
  const tx=db.transaction('profile','readwrite'),store=tx.objectStore('profile'),r=store.get('player');
  r.onsuccess=()=>{try{next=r.result||initialState();value=fn(next);store.put(next)}catch(e){reason=e;tx.abort()}};
  tx.oncomplete=()=>resolve({state:next,value});
  tx.onabort=()=>reject(reason||tx.error||Error('保存失败'));
 });
}
async function readState(){
 const db=await dbPromise;
 if(temporaryProfile)return copyProfile(temporaryProfile);
 return new Promise((resolve,reject)=>{
  const r=db.transaction('profile').objectStore('profile').get('player');
  r.onsuccess=()=>resolve(r.result||initialState());r.onerror=()=>reject(r.error)
 })
}
function randomInt(n){
 const a=new Uint32Array(1),end=2**32-2**32%n;
 do{crypto.getRandomValues(a)}while(a[0]>=end);return a[0]%n
}
