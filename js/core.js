// État, langue, audio, synchronisation
const ACC='\u0301';
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const bare=s=>s.replaceAll(ACC,'');
export const norm=s=>bare(s).toLowerCase().replaceAll('ё','е').replace(/[^a-zа-я0-9\s-]/gi,'').replace(/\s-+\s|^-+\s*/g,' ').replace(/\s+/g,' ').trim();
export const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
export const $=(s,r=document)=>r.querySelector(s);
export const wait=ms=>new Promise(r=>setTimeout(r,ms));
export const day=(o=0,from)=>{const d=from?new Date(from+'T12:00'):new Date();if(!from)d.setHours(12,0,0,0);d.setDate(d.getDate()+o);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}},del(k){try{localStorage.removeItem(k)}catch{}}};
export {store};

/* ---------- état ---------- */
const dev=store.get('r.dev')||(()=>{const d=Math.random().toString(36).slice(2,8);store.set('r.dev',d);return d})();
const fresh=()=>({v:1,days:{},les:{},srs:{},my:{},fav:{},bad:{},set:{t:0,goal:30,theme:'auto',en:true,acc:true,auto:true,speak:true,rate:1,ava:'🦊'}});
export let S=fresh();
export let me=JSON.parse(store.get('r.me')||'null');         // {uid,nick} ou {guest:true}
const key=()=>'r.s.'+(me?.uid||'guest');
export const L=(fr,ru)=>document.documentElement.lang==='ru'?ru:fr;
export const setLang=l=>{document.documentElement.lang=l;store.set('r.lang',l)};
document.documentElement.lang=store.get('r.lang')||((navigator.language||'').startsWith('ru')?'ru':'fr');
export const RU=s=>`<span class="ru" lang="ru">${esc(S.set.acc?s:bare(s))}</span>`;
export const rt=s=>S.set.acc?s:bare(s);

export function merge(a,b){ // fusion sans perte entre appareils
  if(!b||typeof b!=='object') return a;
  for(const d in b.days||{}) for(const v in b.days[d]){const x=(a.days[d]??={})[v]??={};for(const k in b.days[d][v]) x[k]=Math.max(x[k]||0,b.days[d][v][k])}
  for(const k in b.les||{}) a.les[k]=Math.max(a.les[k]??0,b.les[k]);
  for(const m of ['srs','my','fav']) for(const k in b[m]||{}) if(!a[m][k]||(b[m][k].t||0)>(a[m][k].t||0)) a[m][k]=b[m][k];
  for(const k in b.bad||{}) a.bad[k]=1;
  if(b.set&&(b.set.t||0)>(a.set.t||0)) a.set={...a.set,...b.set};
  return a;
}
const read=k=>{try{return merge(fresh(),JSON.parse(store.get(k)||'null'))}catch{return fresh()}};
export function loadLocal(){S=read(key())}
let cloud=null,dirty=false,timer=0,busy=null;
export const getCloud=()=>cloud;
export async function initCloud(cb){ try{cloud=await import('./cloud.js');cloud.onUser(cb)}catch(e){cloud=null;cb(undefined)} }
export function setMe(u,adoptGuest){
  if(adoptGuest&&u?.uid){const g=store.get('r.s.guest');me=u;S=read(key());if(g){merge(S,JSON.parse(g));store.del('r.s.guest');dirty=true}}
  else{me=u;S=u?read(key()):fresh()}
  u?store.set('r.me',JSON.stringify(u)):store.del('r.me');
  if(u) store.set(key(),JSON.stringify(S));
}
export function forget(){store.del(key())}
export function save(touchSet){ if(touchSet) S.set.t=Date.now(); store.set(key(),JSON.stringify(S)); dirty=true; clearTimeout(timer); timer=setTimeout(sync,2500) }
export let syncState='idle';
export async function sync(){
  if(!cloud||!me?.uid) return; if(busy) return busy;
  const uid=me.uid;
  busy=(async()=>{try{
    const s=await cloud.loadState(); if(me?.uid!==uid) return;
    const before=JSON.stringify(S); const remote=s?JSON.parse(s):null; merge(S,remote); const now=JSON.stringify(S);
    store.set(key(),now); dirty=false;
    if(now!==s) await cloud.saveState(now);
    await cloud.saveProfile(profile());
    syncState='ok'; if(before!==now) document.dispatchEvent(new Event('state'));
  }catch(e){dirty=true;syncState='off'}finally{busy=null}})();
  return busy;
}
addEventListener('online',()=>sync());
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden'?dirty:true) sync() });

/* ---------- progrès ---------- */
export const dayStat=d=>{const r={x:0,l:0,r:0,p:0,g:0,d:0,q:0};for(const v of Object.values(S.days[d]||{}))for(const k in v)r[k]=(r[k]||0)+v[k];return r};
export const totalXP=()=>Object.keys(S.days).reduce((a,d)=>a+dayStat(d).x,0);
export function add(o){const t=(S.days[day()]??={})[dev]??={};for(const k in o)t[k]=(t[k]||0)+o[k];save()}
export function streak(){ // un jour de pause offert par semaine
  let n=0,since=99,jok=[],i=0; if(!dayStat(day()).x) i=1;
  for(;i<3000;i++){const d=day(-i); if(dayStat(d).x){n++;since++}else if(n&&since>=6&&dayStat(day(-i-1)).x){since=0;jok.push(d)} else if(!n&&i===1&&dayStat(day(-2)).x){since=0;jok.push(d)} else break}
  return {n,jok};
}
export const monday=()=>{const d=new Date();return day(-((d.getDay()+6)%7))};
export const weekXP=()=>{const m=monday();return Object.keys(S.days).filter(d=>d>=m).reduce((a,d)=>a+dayStat(d).x,0)};
export const IV=[0,1,3,7,16,35,90];
export const known=()=>Object.values(S.srs).filter(x=>x.b>=1).length;
export const due=()=>{const t=day();return Object.keys(S.srs).filter(k=>S.srs[k].d<=t&&!(k.startsWith('my.')&&S.my[k.slice(3)]?.del))};
export function grade(k,ok,box){const o=S.srs[k]||{b:0};const b=box??(ok?Math.min(o.b+1,IV.length-1):Math.max(0,Math.min(o.b-2,1)));S.srs[k]={b,d:day(IV[b]),t:Date.now()}}
export const profile=()=>({avatar:S.set.ava,xp:totalXP(),week:weekXP(),weekId:monday(),streak:streak().n,words:known(),last:Object.keys(S.days).sort().pop()||''});

/* ---------- audio : paquets de petits m4a découpés localement ---------- */
let IDX={};export const setAudioIndex=i=>IDX=i;
const packs={},el=new Audio();let url=null,token=0;
el.preload='auto';
const pack=p=>packs[p]??=fetch(`audio/${p}.bin`).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).catch(e=>{delete packs[p];throw e});
export const preload=p=>IDX[p]&&pack(p).catch(()=>{});
// déverrouille le lecteur sur iPhone au premier geste
const SIL='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const unlock=()=>{if(!el.src){el.src=SIL;el.play().catch(()=>{})}};for(const e of ['touchend','click'])addEventListener(e,unlock,{once:true,capture:true});
export function stop(){token++;el.pause();try{speechSynthesis.cancel()}catch{}document.querySelectorAll('.playing').forEach(b=>b.classList.remove('playing'))}
function tts(text,rate){return new Promise(r=>{try{const u=new SpeechSynthesisUtterance(bare(text));u.lang='ru-RU';u.rate=.9*rate;const v=speechSynthesis.getVoices().find(v=>v.lang.startsWith('ru'));if(v)u.voice=v;u.onend=u.onerror=()=>r();speechSynthesis.speak(u);setTimeout(r,9000)}catch{r()}})}
// id = "paquet/clé" ; text = secours par la voix du navigateur
export async function say(id,text,{slow,btn}={}){
  stop();const my=++token;const rate=(slow?.7:1)*(+S.set.rate||1);btn?.classList.add('playing');
  try{const i=id.indexOf('/'),p=id.slice(0,i),r=IDX[p]?.[id.slice(i+1)];if(!r)throw 0;
    const buf=await pack(p);if(my!==token)return;
    if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([buf.slice(r[0],r[0]+r[1])],{type:'audio/mp4'}));
    el.src=url;el.playbackRate=el.defaultPlaybackRate=rate;el.preservesPitch=true;
    await new Promise((ok,ko)=>{el.onended=ok;el.onpause=()=>el.paused&&ok();el.onerror=ko;el.play().catch(e=>e?.name==='NotAllowedError'||e?.name==='AbortError'?ok():ko(e))});
  }catch{if(my===token&&text)await tts(text,rate)}
  btn?.classList.remove('playing');
}
let ctx;export function blip(ok){try{ctx??=new (window.AudioContext||window.webkitAudioContext)();const t=ctx.currentTime;(ok?[660,880]:[220]).forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,t+i*.09);g.gain.exponentialRampToValueAtTime(.07,t+i*.09+.015);g.gain.exponentialRampToValueAtTime(.0001,t+i*.09+.2);o.connect(g).connect(ctx.destination);o.start(t+i*.09);o.stop(t+i*.09+.22)})}catch{}}

/* ---------- petits éléments ---------- */
const P={home:'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',path:'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 18h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7',cards:'M4 7h11v13H4zM8 7V4h12v13h-5',book:'M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h8M8 11h5',duo:'M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 20c0-4 3-6 7-6s7 2 7 6M16 4.5a4 4 0 0 1 0 7M18 14.5c2.5.8 4 2.7 4 5.5',user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5',say:'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',slow:'M4 15a7 6 0 0 1 14 0zM18 12c3-2 4 .5 3 3h-3M7 15v3M15 15v3',x:'M6 6l12 12M18 6L6 18',ok:'M5 12.5l4.5 4.5L19 7.5',mic:'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4',star:'M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z',flame:'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.5 2-4.5.3 1.5 1 2.2 2 2.5 0-3 .5-6 2-9z',back:'M15 5l-7 7 7 7',heart:'M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20z',bin:'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',lock:'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',go:'M9 5l7 7-7 7',plus:'M12 5v14M5 12h14',pause:'M9 6v12M15 6v12'};
export const I=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
export const DUO='<svg class="duo" viewBox="0 0 68 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="var(--pine)"/><circle cx="46" cy="22" r="20" fill="var(--berry)" style="mix-blend-mode:normal" opacity=".88"/></svg>';
export const sayBtn=(id,text,big)=>`<button class="ib say ${big?'big':''}" data-a="say" data-id="${esc(id)}" data-t="${esc(text)}" aria-label="${L('Écouter','Слушать')}">${I('say')}</button>`;
export const slowBtn=(id,text)=>`<button class="ib" data-a="say" data-slow="1" data-id="${esc(id)}" data-t="${esc(text)}" aria-label="${L('Écouter lentement','Медленно')}">${I('slow')}</button>`;
export function toast(m){const d=document.createElement('div');d.textContent=m;$('#toast').append(d);setTimeout(()=>d.remove(),3200)}
let back=null;
export function modal(html){const m=$('#modal');back??=document.activeElement;m.innerHTML=`<div role="dialog" aria-modal="true">${html}</div>`;m.hidden=false;$('button,input,textarea',m)?.focus({preventScroll:true});return m.firstChild}
export function closeModal(){const m=$('#modal');if(m.hidden)return;m.hidden=true;m.innerHTML='';back?.focus?.({preventScroll:true});back=null}
export const ask=(title,text,yes,no=L('Annuler','Отмена'),danger)=>new Promise(r=>{const d=modal(`<h2>${esc(title)}</h2><p class="soft">${esc(text)}</p><div class="row wrap"><button class="btn ghost grow" data-n>${esc(no)}</button><button class="btn grow ${danger?'ghost red':''}" data-y>${esc(yes)}</button></div>`);d.addEventListener('click',e=>{const y=e.target.closest('[data-y]'),n=e.target.closest('[data-n]');if(y||n){closeModal();r(!!y)}})});
export function applyTheme(){const r=document.documentElement;S.set.theme==='auto'?r.removeAttribute('data-theme'):r.dataset.theme=S.set.theme}
