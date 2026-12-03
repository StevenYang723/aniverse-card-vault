'use strict';
const baseTiers = ['N','R','SR','SSR','UR'];
const tiers = [...baseTiers,'SP'];
const spDenominator = 20;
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
function drawEdition(pool){
 const c=pool[randomInt(pool.length)];
 return randomInt(spDenominator)===spDenominator-1?specialId(c.id):c.id;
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
 return {key:'player',cards:{},packs:{base:10,'动漫':1,'游戏':1,'轻小说':1},favorites:{},claims:{},gifts:{},trophies:{},opens:0,duplicates:0};
}
function levelOf(s){return 1+Math.floor(s.opens/10)}
function addPack(s,k,n=1){s.packs[k]=(s.packs[k]||0)+n}
function settle(s,kind,ids){
 if(ids.length<1||(s.packs[kind]||0)<ids.length)throw Error('卡包库存不足');
 const allowed=pools.get(kind);
 if(!allowed||!ids.every(id=>charactersById.has(id)&&allowed.includes(charactersById.get(characterKey(id)))))throw Error('无效卡池');
 s.packs[kind]-=ids.length;
 return ids.map(id=>{
  const key=characterKey(id),newEdition=!s.cards[id];
  const duplicate=Boolean(s.cards[key]||s.cards[specialId(key)]);
  if(duplicate){s.duplicates++;addPack(s,'base')}
  if(newEdition)s.cards[id]={at:Date.now(),times:0};
  s.cards[id].times++;s.opens++;
  return {id,duplicate,newEdition};
 })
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
 const r=indexedDB.open('nexus-card-vault',4);
 let blocked=false;
 r.onblocked=()=>{blocked=true;resolve(null)};
 r.onupgradeneeded=()=>{
  if(blocked){r.transaction.abort();return}
  const db=r.result;
  if(db.objectStoreNames.contains('profile')){
   const profile=r.transaction.objectStore('profile'),request=profile.get('player');
   request.onsuccess=()=>profile.put(reconcileIdentities(request.result||initialState()));
   return;
  }
  const profile=db.createObjectStore('profile',{keyPath:'key'}),s=initialState();
  if(!db.objectStoreNames.contains('cards')){profile.put(s);return}
  const legacy=r.transaction.objectStore('cards').getAll();
  legacy.onsuccess=()=>{migrateOld(s,legacy.result);profile.put(s)};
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
