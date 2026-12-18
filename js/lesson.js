// Lecteur de leçons et exercices
import {S,L,RU,rt,esc,bare,norm,shuffle,$,wait,I,say,stop,blip,sayBtn,slowBtn,ask} from './core.js';
let C,W={};export const words=()=>W;
export function setCourse(c){C=c;W={};c.units.forEach(u=>u.w.forEach((w,i)=>{const k=u.id+'.'+i;W[k]={k,ru:w[0],fr:w[1],en:w[2],id:u.id+'/w'+i,u}}))}
export const myWords=()=>Object.entries(S.my).filter(([,v])=>!v.del).map(([i,v])=>({k:'my.'+i,ru:v.ru,fr:v.fr,en:'',id:'my/'+i,mine:1}));
export const word=k=>W[k]||myWords().find(w=>w.k===k);
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
const base=s=>s.replace(/\(.*?\)/g,'').toLowerCase().split(/[,/]/).map(x=>x.trim()).filter(Boolean);
const clash=(a,b)=>a.ru===b.ru||base(a.fr).some(x=>base(b.fr).includes(x));
export function distract(w,n=3){
  const near=W[w.k]?C.units.filter(u=>u.level===w.u.level||u.level<w.u.level):C.units.slice(0,6);
  const pool=shuffle([...(w.u?w.u.w.map((_,i)=>W[w.u.id+'.'+i]):[]),...shuffle(near.flatMap(u=>u.w.map((_,i)=>W[u.id+'.'+i]))).slice(0,30)]);
  const out=[];for(const p of pool){if(out.length===n)break;if(!clash(p,w)&&!out.some(o=>clash(o,p)))out.push(p)}return out;
}
const tok=s=>s.split(/\s+/);
const tilesOf=s=>tok(s).map(x=>x.replace(/[.,!?…:;«»"()]/g,'')).filter(x=>x&&!/^[-—–]+$/.test(x)).map((x,i)=>i===0&&!/^(Росс|Фран|Моск|Пари|Анто|Ка́т|Ле́н|Ма́ш)/.test(x)?x[0].toLowerCase()+x.slice(1):x);

/* ---------- composition des leçons ---------- */
export const steps=u=>['w1','w2','g','s','d',...(u.t?['t']:[]),'q'];
const uw=u=>u.w.map((_,i)=>W[u.id+'.'+i]),us=u=>u.s.map((s,i)=>({ru:s[0],fr:s[1],id:u.id+'/s'+i,u}));
const spellable=w=>{const b=bare(w.ru);return /^[а-яё]{3,9}$/i.test(b)};
export function lessonItems(u,k){
  const ws=uw(u),ss=us(u),half=Math.ceil(ws.length/2);
  if(k==='w1'||k==='w2'){
    const p=k==='w1'?ws.slice(0,half):ws.slice(half),out=[];
    for(let i=0;i<p.length;i+=3){const c=p.slice(i,i+3);c.forEach(w=>out.push({k:'intro',w}));shuffle(c).forEach((w,j)=>out.push({k:'pick',q:['ru','audio','ru'][j],w}))}
    out.push({k:'match',ws:shuffle(p).slice(0,5)});
    shuffle(p).slice(0,4).forEach(w=>out.push({k:'pick',q:'fr',w}));
    shuffle(p.filter(spellable)).slice(0,2).forEach(w=>out.push({k:'spell',w}));
    return out;
  }
  if(k==='g'){return [{k:'gram',g:u.g},...shuffle(u.x.map((x,i)=>({k:'cloze',x,id:u.id+'/x'+i}))),...shuffle(ss).slice(0,3).map(s=>({k:'build',s}))]}
  if(k==='s'){const a=shuffle(ss);return [...a.slice(0,3).map(s=>({k:'tr',s,all:ss})),...a.slice(3,6).map(s=>({k:'build',s})),...a.slice(0,2).map(s=>({k:'build',s,audio:1})),...(SR&&S.set.speak?a.slice(5,7).map(s=>({k:'speak',s})):[]),...a.slice(6,8).map(s=>({k:'build',s}))]}
  if(k==='d') return [{k:'chat',u}];
  if(k==='t') return [{k:'story',u},...u.t.q.map(q=>({k:'quiz',q:q[0],o:q.slice(1)}))];
  if(k==='q') return shuffle([...shuffle(ws).slice(0,5).map((w,i)=>({k:'pick',q:['fr','audio','ru','fr','audio'][i],w})),...shuffle(ws.filter(spellable)).slice(0,1).map(w=>({k:'spell',w})),...shuffle(u.x.map((x,i)=>({k:'cloze',x,id:u.id+'/x'+i}))).slice(0,3),...shuffle(ss).slice(0,3).map((s,i)=>({k:'build',s,audio:i===2}))]);
  return [];
}
export function reviewItems(keys){
  return shuffle(keys).map(word).filter(Boolean).map(w=>{const b=S.srs[w.k]?.b||0;const t=b<=1?['ru','audio']:b<=3?['fr','audio','ru']:['fr','spell','audio'];let m=t[Math.random()*t.length|0];if(m==='spell'&&!spellable(w))m='fr';return m==='spell'?{k:'spell',w}:{k:'pick',q:m,w}});
}

/* ---------- lecteur ---------- */
let kill=null;export const leave=()=>{kill?.();kill=null;stop()};
export function play(host,{items,exam,done,exit}){
  leave();let q=items.map(x=>({...x})),i=0,right=0,scored=0,over=false;const res={};const t0=Date.now();
  host.innerHTML=`<div class="player"><div class="top"><button class="ib" data-x aria-label="${L('Quitter','Выйти')}">${I('x')}</button><div class="bar" role="progressbar" aria-label="${L('Progression','Прогресс')}"><i style="width:0"></i></div></div><div class="body"></div></div><div class="foot"><div></div></div>`;
  const body=$('.body',host),foot=$('.foot',host),fi=foot.firstChild,bar=$('.top .bar i',host);
  $('[data-x]',host).onclick=async()=>{if(i===0&&!scored||await ask(L('Quitter la leçon ?','Выйти из урока?'),L('Tu perdras la progression de cette leçon.','Прогресс этого урока не сохранится.'),L('Quitter','Выйти'),L('Continuer','Продолжить'),1)){over=true;leave();exit()}};
  const onKey=e=>{if(!$('#modal').hidden||e.metaKey||e.ctrlKey)return;if(/^[1-9]$/.test(e.key)){const b=host.querySelectorAll('.opts .opt')[e.key-1];if(b&&!b.disabled){e.preventDefault();b.click()}}else if(e.key==='Enter'){const b=$('[data-go]',foot);if(b&&!b.disabled&&document.activeElement!==b&&!document.activeElement?.closest?.('.opts,.tiles,.answer')){e.preventDefault();b.click()}}};
  document.addEventListener('keydown',onKey);kill=()=>{over=true;document.removeEventListener('keydown',onKey)};
  const setFoot=(html,c='')=>{foot.className='foot '+c;fi.innerHTML=html;foot.hidden=!html};
  const goBtn=(t,fn,dis)=>{setFoot(`<button class="btn wide" data-go ${dis?'disabled':''}>${t}</button>`);$('[data-go]',foot).onclick=fn};
  const next=()=>{if(over)return;stop();i++;bar.style.width=100*i/q.length+'%';i<q.length?show():end()};
  const end=()=>{leave();done({right,scored,acc:scored?right/scored:1,res,secs:(Date.now()-t0)/1000|0})};
  function verdict(ok,{answer,fr,id,note}={}){
    const it=q[i];if(!it.again){scored++;if(ok)right++}
    if(it.w){const k=it.w.k;res[k]=k in res?res[k]&&ok:ok}
    blip(ok);if(!ok&&!exam&&(it.n||0)<2)q.push({...it,again:1,n:(it.n||0)+1});
    const good=[L('Молоде́ц !','Молодец!'),'То́чно !','Отли́чно !','Су́пер !','Здо́рово !'];
    setFoot(`<div class="row"><div class="grow" aria-live="assertive"><b>${ok?`<span class="ru">${good[Math.random()*good.length|0]}</span>`:L('Pas tout à fait','Не совсем')}</b>${answer?`<div>${answer}</div>`:''}${fr?`<div class="small soft">${esc(fr)}</div>`:''}${note?`<div class="small">${esc(note)}</div>`:''}</div>${id?sayBtn(id[0],id[1]):''}</div><button class="btn wide" data-go>${L('Continuer','Дальше')}</button>`,ok?'ok':'ko');
    $('[data-go]',foot).onclick=next;
  }
  const options=(list,good,cb)=>{const o=shuffle(list);const d=document.createElement('div');d.className='opts';d.innerHTML=o.map((x,n)=>`<button class="opt"><span class="k">${n+1}</span><span>${x.html}</span></button>`).join('');
    [...d.children].forEach((b,n)=>b.onclick=()=>{[...d.children].forEach((c,m)=>{c.disabled=true;if(o[m]===good)c.classList.add('good')});const ok=o[n]===good;if(!ok)b.classList.add('bad');cb(ok,o[n])});return d};
  const auto=(id,t)=>{if(S.set.auto)say(id,t,{btn:$('.ib.say',body)})};

  const T={
    intro({w}){body.innerHTML=`<p class="ask">${L('Nouveau mot','Новое слово')}</p><div class="center"><div class="big-ru ru" lang="ru">${esc(w.ru)}</div><div class="row">${sayBtn(w.id,w.ru)}${slowBtn(w.id,w.ru)}</div><div class="big-fr">${esc(w.fr)}</div>${S.set.en&&w.en?`<div class="soft">EN · ${esc(w.en)}</div>`:''}</div>`;auto(w.id,w.ru);goBtn(L('Compris','Понятно'),next)},
    pick({w,q:m}){const ds=distract(w),opt=x=>({w:x,html:m==='fr'?RU(x.ru):esc(x.fr)}),g=opt(w);
      body.innerHTML=m==='fr'?`<p class="ask">${L('Comment dit-on ?','Как это сказать по-русски?')}</p><div class="big-fr">${esc(w.fr)}</div>`:m==='audio'?`<p class="ask">${L('Qu’entends-tu ?','Что ты слышишь?')}</p><div class="center">${sayBtn(w.id,w.ru,1)}${slowBtn(w.id,w.ru)}</div>`:`<p class="ask">${L('Qu’est-ce que ça veut dire ?','Что это значит?')}</p><div class="center"><div class="big-ru">${RU(w.ru)}</div>${sayBtn(w.id,w.ru)}</div>`;
      setFoot('');body.append(options([g,...ds.map(opt)],g,(ok,x)=>{if(m==='fr')say(w.id,w.ru);verdict(ok,{answer:RU(w.ru)+' · '+esc(w.fr),id:[w.id,w.ru],note:ok?'':rt(x.w.ru)+' = '+x.w.fr})}));if(m!=='fr')(m==='audio'?say(w.id,w.ru,{btn:$('.ib.say',body)}):auto(w.id,w.ru))},
    match({ws}){body.innerHTML=`<p class="ask">${L('Relie les paires','Соедини пары')}</p>`;setFoot('');body.append(pairs(ws,()=>{scored++;right++;wait(350).then(()=>!over&&next())}))},
    spell({w}){const b=rt(w.ru),letters=[...b.matchAll(/.\u0301?/gu)].map(m=>m[0]);let a=[];const pool=shuffle(letters.map((c,n)=>({c,n})));
      body.innerHTML=`<p class="ask">${L('Écris en russe','Напиши по-русски')}</p><div class="center"><div class="big-fr">${esc(w.fr)}</div>${sayBtn(w.id,w.ru)}</div><div class="answer" style="justify-content:center"></div><div class="tiles">${pool.map((p,n)=>`<button class="tile" data-n="${n}">${esc(p.c)}</button>`).join('')}</div>`;
      tiles(pool.map(p=>p.c),()=>a,v=>a=v,()=>{const ok=norm(a.map(n=>pool[n].c).join(''))===norm(w.ru);say(w.id,w.ru);verdict(ok,{answer:RU(w.ru),fr:w.fr,id:[w.id,w.ru]})},letters.length)},
    cloze({x,id}){const full=x[0]+x[1][0]+x[2];body.innerHTML=`<p class="ask">${L('Complète la phrase','Заполни пропуск')}</p><div class="center"><div class="mid-ru ru" lang="ru">${esc(rt(x[0]))}<span class="gap">?</span>${esc(rt(x[2]))}</div><div class="soft">${esc(x[3])}</div></div>`;setFoot('');
      const o=x[1].map(t=>({t,html:RU(t)}));body.append(options(o,o[0],ok=>{$('.gap',body).textContent=rt(x[1][0]);say(id,full);verdict(ok,{answer:RU(full),id:[id,full]})}))},
    build({s,audio}){const good=tilesOf(s.ru),extra=shuffle(us(s.u).filter(o=>o.ru!==s.ru).flatMap(o=>tilesOf(o.ru)).filter(t=>!good.some(g=>norm(g)===norm(t)))).filter((t,n,a)=>a.findIndex(y=>norm(y)===norm(t))===n).slice(0,good.length>5?2:3),pool=shuffle([...good,...extra]);let a=[];
      body.innerHTML=`<p class="ask">${audio?L('Écris ce que tu entends','Собери то, что слышишь'):L('Traduis en russe','Переведи на русский')}</p>${audio?`<div class="center">${sayBtn(s.id,s.ru,1)}${slowBtn(s.id,s.ru)}</div>`:`<div class="big-fr">${esc(s.fr)}</div>`}<div class="answer"></div><div class="tiles">${pool.map((t,n)=>`<button class="tile" data-n="${n}" lang="ru">${esc(rt(t))}</button>`).join('')}</div>`;
      if(audio)say(s.id,s.ru,{btn:$('.ib.say',body)});
      tiles(pool,()=>a,v=>a=v,()=>{const me=a.map(n=>norm(pool[n])),g=good.map(norm),exact=me.join(' ')===g.join(' '),same=!audio&&[...me].sort().join()===[...g].sort().join();if(!audio)say(s.id,s.ru);verdict(exact||same,{answer:RU(s.ru),fr:s.fr,id:[s.id,s.ru],note:!exact&&same?L('Compris ! L’ordre ci-dessus est le plus naturel.','Понятно! Порядок выше звучит естественнее.'):''})})},
    tr({s,all}){const ds=shuffle(all.filter(o=>o.ru!==s.ru)).slice(0,3),o=x=>({html:esc(x.fr)}),g=o(s);body.innerHTML=`<p class="ask">${L('Écoute et traduis','Послушай и переведи')}</p><div class="center"><div class="mid-ru">${RU(s.ru)}</div><div class="row">${sayBtn(s.id,s.ru)}${slowBtn(s.id,s.ru)}</div></div>`;setFoot('');body.append(options([g,...ds.map(o)],g,ok=>verdict(ok,{answer:esc(s.fr),id:[s.id,s.ru]})));auto(s.id,s.ru)},
    speak({s}){body.innerHTML=`<p class="ask">${L('Dis-le à voix haute','Скажи вслух')}</p><div class="center"><div class="mid-ru">${RU(s.ru)}</div><div class="soft">${esc(s.fr)}</div><div class="row">${sayBtn(s.id,s.ru)}${slowBtn(s.id,s.ru)}</div><button class="ib say big" data-m aria-label="${L('Parler','Говорить')}">${I('mic')}</button><p class="soft small" data-h>${L('Touche le micro, puis parle','Нажми на микрофон и говори')}</p></div>`;
      const h=$('[data-h]',body),m=$('[data-m]',body);let tries=0,on=false;auto(s.id,s.ru);
      setFoot(`<button class="btn ghost wide" data-go>${L('Passer, je ne peux pas parler','Пропустить')}</button>`);$('[data-go]',foot).onclick=next;
      m.onclick=()=>{if(on)return;stop();let r;try{r=new SR()}catch{return next()}on=true;r.lang='ru-RU';r.maxAlternatives=5;m.classList.add('playing');h.textContent=L('Je t’écoute…','Слушаю…');let got=false;
        r.onresult=e=>{got=true;const alts=[...e.results[0]].map(a=>a.transcript),sc=Math.max(...alts.map(a=>simil(a,s.ru)));if(over||q[i].s!==s)return;if(sc>=.6)verdict(true,{answer:RU(s.ru),fr:L('J’ai entendu : ','Я услышала: ')+alts[0]});else if(++tries>=3)verdict(true,{answer:RU(s.ru),fr:L('Continue à t’entraîner, ça vient !','Продолжай, получится!')});else h.textContent=L('J’ai entendu : « ','Я услышала: «')+alts[0]+L(' ». Réessaie !','». Ещё раз!')};
        r.onerror=e=>{h.textContent=e.error==='not-allowed'||e.error==='service-not-allowed'?L('Micro non autorisé. Tu peux passer cet exercice.','Нет доступа к микрофону. Можно пропустить.'):L('Je n’ai rien entendu. Réessaie ou passe.','Ничего не слышно. Попробуй ещё или пропусти.')};
        r.onend=()=>{on=false;m.classList.remove('playing');if(!got&&h.textContent.includes('…'))h.textContent=L('Je n’ai rien entendu. Réessaie ou passe.','Ничего не слышно. Попробуй ещё или пропусти.')};try{r.start()}catch{on=false}}},
    gram({g}){body.innerHTML=gramHTML(g);goBtn(L('À moi de jouer','Попробую'),next);scrollTo(0,0)},
    quiz({q:t,o}){const l=o.map(x=>({html:esc(x)}));body.innerHTML=`<p class="ask">${L('As-tu bien compris ?','Всё понятно?')}</p><div class="big-fr">${esc(t)}</div>`;setFoot('');body.append(options(l,l[0],ok=>verdict(ok,{answer:esc(o[0])})))},
    story({u}){let shown=false;body.innerHTML=`<div class="center"><h1 class="ru">${esc(rt(u.t.ru))}</h1><p class="soft">${L('Touche un mot pour le comprendre.','Нажми на слово, чтобы увидеть перевод.')}</p></div>${u.t.p.map((p,n)=>`<div class="stack"><div class="row">${sayBtn(u.id+'/t'+n,p.map(c=>c[0]).join(' '))}${slowBtn(u.id+'/t'+n,p.map(c=>c[0]).join(' '))}</div><p class="story ru" lang="ru">${p.map(c=>`<button data-g="${esc(c[1])}">${esc(rt(c[0]))}</button>`).join(' ')}</p></div>`).join('')}<div class="gloss" hidden></div>`;
      const gl=$('.gloss',body);body.onclick=e=>{const b=e.target.closest('[data-g]');if(!b)return;body.querySelectorAll('.story .on').forEach(x=>x.classList.remove('on'));b.classList.add('on');gl.hidden=false;gl.innerHTML=`<span class="ru">${b.innerHTML}</span> · ${esc(b.dataset.g)}`};
      goBtn(L('J’ai lu, pose-moi des questions','Прочитал, давай вопросы'),()=>{body.onclick=null;next()});scrollTo(0,0)},
    async chat({u}){
      body.style.alignContent='end';body.innerHTML=`<div class="center"><h2>${esc(u.d.t)}</h2><p class="soft">${esc(u.d.i)}</p></div><div class="chat" aria-live="polite"></div><div class="slot"></div>`;const chat=$('.chat',body),slot=$('.slot',body);setFoot('');
      const bub=(c,ru,fr,id,n)=>{const b=document.createElement('button');b.className='bub '+c;b.innerHTML=`${n?`<span class="who">${esc(n)}</span>`:''}${RU(ru)}<span class="small soft" hidden>${esc(fr)}</span>`;b.onclick=()=>{$('.soft',b).hidden=false;say(id,ru)};b.title=L('Toucher pour traduire','Нажми для перевода');chat.append(b);b.scrollIntoView({block:'center',behavior:'smooth'})};
      for(let n=0;n<u.d.l.length;n++){const l=u.d.l[n],id=u.id+'/d'+n;if(over)return;
        if(l.ru){const t=document.createElement('div');t.className='bub typing';t.innerHTML='<i></i><i></i><i></i>';chat.append(t);t.scrollIntoView({block:'center'});await wait(650);if(over)return;t.remove();bub('',l.ru,l.fr,id,l.n);if(S.set.auto)await say(id,l.ru);else await wait(400);if(over)return}
        else{await new Promise(r=>{const o=shuffle(l.c),g=l.c[0];let first=true;slot.innerHTML=`<p class="ask" style="margin-bottom:10px">${L('Que réponds-tu ?','Что ответишь?')}</p><div class="opts">${o.map((c,m)=>`<button class="opt"><span class="k">${m+1}</span><span>${RU(c[0])}<span class="small soft" style="display:block" hidden>${esc(c[1])}</span></span></button>`).join('')}</div>`;slot.scrollIntoView({block:'end',behavior:'smooth'});
          [...slot.querySelectorAll('.opt')].forEach((b,m)=>b.onclick=()=>{$('.small',b).hidden=false;if(first){scored++;if(o[m]===g)right++;first=false}blip(o[m]===g);if(o[m]===g){slot.innerHTML='';bub('me',g[0],g[1],id);(S.set.auto?say(id,g[0]):wait(300)).then(r)}else{b.classList.add('bad');b.disabled=true}})})}
      }
      if(over)return;body.style.alignContent='';setFoot(`<p class="small soft" style="text-align:center">${L('Touche une bulle pour la réécouter et la traduire.','Нажми на реплику, чтобы услышать и перевести её.')}</p><button class="btn wide" data-go>${L('Terminer','Готово')}</button>`,'ok');$('[data-go]',foot).onclick=next;
    }
  };
  function tiles(pool,get,set,check,max){const ans=$('.answer',body),src=[...body.querySelectorAll('.tiles .tile')];
    goBtn(L('Vérifier','Проверить'),()=>{src.forEach(b=>b.disabled=true);ans.querySelectorAll('button').forEach(b=>b.disabled=true);check()},1);
    const draw=()=>{const a=get();src.forEach((b,n)=>{b.classList.toggle('used',a.includes(n));b.disabled=a.includes(n)});ans.innerHTML=a.map(n=>`<button class="tile" data-r="${n}" lang="ru">${esc(rt(pool[n]))}</button>`).join('');const g=$('[data-go]',foot);if(g)g.disabled=max?a.length<max:!a.length};
    src.forEach((b,n)=>b.onclick=()=>{set([...get(),n]);draw()});ans.onclick=e=>{const b=e.target.closest('[data-r]');if(b&&!b.disabled){set(get().filter(x=>x!==+b.dataset.r));draw()}}}
  function show(){host.__it=q[i];body.onclick=null;body.style.alignContent='';body.innerHTML='';T[q[i].k](q[i]);if(!['story','gram','chat'].includes(q[i].k))scrollTo(0,0)}
  q.length?show():end();
}
export function gramHTML(g){const b=s=>esc(rt(s)).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');return `<div class="gram"><h1>${esc(rt(g.t))}</h1>${g.b.map(l=>{if(l.startsWith('= ')){const [a,f]=l.slice(2).split('|');return `<div class="ex"><span class="ru">${b(a.trim())}</span>${f?`<span class="soft small">${b(f.trim())}</span>`:''}</div>`}if(l.startsWith('! '))return `<p class="tip">${b(l.slice(2))}</p>`;return `<p>${b(l)}</p>`}).join('')}</div>`}
function simil(a,b){a=norm(a);b=norm(b);const m=a.length,n=b.length;if(!m||!n)return 0;let p=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=c}return 1-p[n]/Math.max(m,n)}

/* ---------- paires & sprint ---------- */
export function pairs(ws,cb,miss){const d=document.createElement('div');d.className='pairs';const l=shuffle(ws),r=shuffle(ws);let sel=null,left=ws.length;
  l.forEach((w,n)=>{for(const [x,s] of [[w,'ru'],[r[n],'fr']]){const b=document.createElement('button');b.className='opt';b.dataset.s=s;b.innerHTML=s==='ru'?RU(x.ru):esc(x.fr);b.onclick=()=>{if(s==='ru')say(x.id,x.ru);if(!sel||sel.s===s){sel?.b.classList.remove('sel');sel={b,s,x};b.classList.add('sel');return}const o=sel;sel=null;o.b.classList.remove('sel');if(o.x===x){[o.b,b].forEach(y=>{y.classList.add('good','gone');y.disabled=true});blip(true);if(!--left)cb()}else{miss?.();blip(false);[o.b,b].forEach(y=>{y.classList.add('bad');setTimeout(()=>y.classList.remove('bad'),350)})}};d.append(b)}});return d}
export function game(host,kind,ws,done,exit){
  leave();let over=false,sc=0,left=60,iv;kill=()=>{over=true;clearInterval(iv);document.removeEventListener('keydown',key)};
  host.innerHTML=`<div class="player"><div class="top"><button class="ib" data-x aria-label="${L('Quitter','Выйти')}">${I('x')}</button><div class="bar"><i style="width:100%"></i></div><span class="chip num" data-c>0</span></div><div class="body" style="padding-bottom:20px"></div></div>`;
  const body=$('.body',host),bar=$('.bar i',host),pt=n=>{sc=Math.max(0,sc+n);$('[data-c]',host).textContent=sc};$('[data-x]',host).onclick=()=>{leave();exit()};
  iv=setInterval(()=>{if(!$('#modal').hidden)return;left--;bar.style.width=left/60*100+'%';if(left<=0){leave();done(sc)}},1000);
  const key=e=>{if(kind==='sprint'&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))body.querySelectorAll('.opt')[e.key==='ArrowLeft'?0:1]?.click()};document.addEventListener('keydown',key);
  const round=()=>{if(over)return;if(kind==='pairs'){body.innerHTML='';const p=[];for(const w of shuffle(ws)){if(p.length===5)break;if(!p.some(o=>clash(o,w)))p.push(w)}body.append(pairs(p,()=>{pt(5);setTimeout(round,300)},()=>pt(-1)))}
    else{const w=ws[Math.random()*ws.length|0],t=Math.random()<.5,d=t?w:distract(w,1)[0]||w;body.innerHTML=`<div class="center" style="gap:24px"><div class="big-ru">${RU(w.ru)}</div><div class="big-fr">${esc(d.fr)}</div></div><div class="pairs"><button class="opt bad-b">${L('Faux','Неверно')}</button><button class="opt">${L('Vrai','Верно')}</button></div>`;
      body.querySelectorAll('.opt').forEach((b,n)=>b.onclick=()=>{const ok=!!n===(d===w);blip(ok);pt(ok?1:-1);b.classList.add(ok?'good':'bad');body.querySelectorAll('.opt').forEach(x=>x.disabled=true);if(!ok)$('.big-fr',body).textContent=w.fr;setTimeout(round,ok?180:900)})}};
  round();
}
