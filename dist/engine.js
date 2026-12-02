'use strict';
const tiers = ['N','R','SR','SSR','UR'];
const charactersById = new Map(roster.map(c=>[c.id,c]));
const franchises = [...new Set(roster.map(c=>c.work))].sort((a,b)=>a.localeCompare(b,'zh'));
const pools = new Map([['base',roster]]);
for(const c of roster){
 for(const k of [c.kind,'ip:'+c.work]){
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
 if(!allowed||!ids.every(id=>allowed.includes(charactersById.get(id))))throw Error('无效卡池');
 s.packs[kind]-=ids.length;
 return ids.map(id=>{
  const duplicate=Boolean(s.cards[id]);
  if(duplicate){s.duplicates++;addPack(s,'base')}
  if(!duplicate)s.cards[id]={at:Date.now(),times:0};
  s.cards[id].times++;s.opens++;
  return {id,duplicate};
 })
}
function migrateOld(s,rows){
 for(const r of rows){
  if(!charactersById.has(r.id))continue;
  if(!s.cards[r.id])s.cards[r.id]={at:r.at||Date.now(),times:0};
  else {addPack(s,'base');s.duplicates++}
  s.cards[r.id].times++;s.opens++;
 }
}
const dbPromise=new Promise((resolve,reject)=>{
 const r=indexedDB.open('nexus-card-vault',2);
 r.onupgradeneeded=()=>{
  const db=r.result;
  const profile=db.createObjectStore('profile',{keyPath:'key'});
  const s=initialState();
  if(!db.objectStoreNames.contains('cards')){profile.put(s);return}
  const legacy=r.transaction.objectStore('cards').getAll();
  legacy.onsuccess=()=>{migrateOld(s,legacy.result);profile.put(s)};
 };
 r.onerror=()=>reject(r.error);
 r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)};
});
async function change(fn){
 const db=await dbPromise;
 return new Promise((resolve,reject)=>{
  let next,value,reason;
  const tx=db.transaction('profile','readwrite'),store=tx.objectStore('profile'),r=store.get('player');
  r.onsuccess=()=>{try{next=r.result||initialState();value=fn(next);store.put(next)}catch(e){reason=e;tx.abort()}};
  tx.oncomplete=()=>resolve({state:next,value});
  tx.onabort=()=>reject(reason||tx.error||Error('保存失败'));
 });
}
async function readState(){
 const db=await dbPromise;return new Promise((resolve,reject)=>{
  const r=db.transaction('profile').objectStore('profile').get('player');
  r.onsuccess=()=>resolve(r.result||initialState());r.onerror=()=>reject(r.error)
 })
}
function randomInt(n){
 const a=new Uint32Array(1),end=2**32-2**32%n;
 do{crypto.getRandomValues(a)}while(a[0]>=end);return a[0]%n
}
