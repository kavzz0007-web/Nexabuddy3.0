'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const today=()=>new Date().toLocaleDateString('en-CA'),hms=()=>new Date().toLocaleTimeString('en-GB');
const fm=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
/* ---------- state ---------- */
const KEY='nexa_v1';
const def={xp:0,seeds:0,sessions:0,tasks:0,visits:0,last:0,streak:0,lastDay:'',notes:[],rem:[],hist:[],moods:[],days:{},plants:[],own:[],mile:[],rare:[],boxes:0,cfg:{focus:25,short:5,long:15,msgs:true},room:{wall:'#ffe3ee',night:false,decor:[]}};
let S;try{S=Object.assign({},def,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{S={...def}}
S.cfg={...def.cfg,...S.cfg};S.room={...def.room,...S.room};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
const day=()=>S.days[today()]||(S.days[today()]={s:0,t:0});
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),3500)}
let bt;function bubble(m){const b=$('#bubble');b.textContent=m;b.classList.add('on');clearTimeout(bt);bt=setTimeout(()=>b.classList.remove('on'),6000)}
/* ---------- BLE ---------- */
const SVC='6e6e0001-b5a3-f393-e0a9-e50e24dcca9e',CHR='6e6e0002-b5a3-f393-e0a9-e50e24dcca9e';
let dev,chr,q=[],busy=false,oledMode='PET';
const clean=t=>String(t).replace(/[|\r\n]/g,' ').replace(/[^\x20-\x7e]/g,'').trim().slice(0,120);
function send(line){if(!chr)return;const b=new TextEncoder().encode(line+'\n');for(let i=0;i<b.length;i+=20)q.push(b.slice(i,i+20));pump()}
async function pump(){if(busy)return;busy=true;while(q.length&&chr){try{await chr.writeValueWithoutResponse(q.shift())}catch{q=[];break}}busy=false}
function setBle(on){$('#ble').classList.toggle('on',on);$('#bst').textContent=on?'Connected to '+(dev&&dev.name||'NEXA'):'Not connected'}
async function link(){const s=await dev.gatt.connect(),sv=await s.getPrimaryService(SVC);chr=await sv.getCharacteristic(CHR);setBle(true);setExpr(expr);oled(oledMode)}
async function connect(){if(!navigator.bluetooth)return toast('Web Bluetooth needs Chrome on Android (HTTPS)');
 try{dev=await navigator.bluetooth.requestDevice({filters:[{services:[SVC]}]});dev.addEventListener('gattserverdisconnected',()=>{chr=null;q=[];setBle(false);relink(0)});await link();toast('ESP32 connected 💕')}catch(e){toast(e.name==='NotFoundError'?'No device chosen':'Connect failed: '+e.message)}}
async function relink(n){if(!dev||!$('#auto').checked||n>4)return;try{await link()}catch{setTimeout(()=>relink(n+1),2000*(n+1))}}
function disconnect(){if(dev&&dev.gatt.connected){const d=dev;dev=null;d.gatt.disconnect()}chr=null;setBle(false)}
function oled(m){oledMode=m;if(m==='CLOCK')send('C|'+hms());if(m==='WEATHER'){if(W)send('W|'+W.t+'|'+W.c);else toast('Weather not loaded yet')}if(m==='POMO')send('P|'+fm(rem));send('D|'+m)}
/* ---------- pet ---------- */
const FACE={happy:['^','^','M85 128q15 14 30 0',''],sad:['•','•','M85 138q15-12 30 0','💧'],sleepy:['–','–','M95 132h10','💤'],excited:['★','★','M82 125q18 22 36 0z','✨'],surprised:['◉','◉','M95 130a5 6 0 1 0 10 0a5 6 0 1 0-10 0','❗'],love:['♥','♥','M85 128q15 14 30 0','💕'],focused:['●','●','M92 132h16','📖'],dancing:['^','^','M85 125q15 20 30 0','🎵'],sleeping:['–','–','M95 132h10','💤'],curious:['•','◉','M92 132q8-5 16 0','❓']};
const petSVG=e=>{const f=FACE[e]||FACE.happy;return `<svg viewBox="0 0 200 200"><ellipse cx="68" cy="45" rx="16" ry="38" fill="#fff" stroke="#ffb3d1" stroke-width="3"/><ellipse cx="132" cy="45" rx="16" ry="38" fill="#fff" stroke="#ffb3d1" stroke-width="3"/><ellipse cx="68" cy="50" rx="8" ry="26" fill="#ffc2da"/><ellipse cx="132" cy="50" rx="8" ry="26" fill="#ffc2da"/><circle cx="100" cy="115" r="62" fill="#fff" stroke="#ffb3d1" stroke-width="4"/><circle cx="62" cy="130" r="9" fill="#ffc2da" opacity=".7"/><circle cx="138" cy="130" r="9" fill="#ffc2da" opacity=".7"/><g font-size="22" text-anchor="middle" fill="#7a3b55"><text x="76" y="116">${f[0]}</text><text x="124" y="116">${f[1]}</text></g><path d="${f[2]}" fill="none" stroke="#7a3b55" stroke-width="4" stroke-linecap="round"/><text x="160" y="60" font-size="24">${f[3]}</text></svg>`};
const MOODS={Happy:['happy','Yay! Your smile makes my day 💕'],Sad:['sad',"I'm right here with you. Small steps are okay 🫂"],Tired:['sleepy','Rest is productive too. Take a breather 😴'],Stressed:['sad','Breathe in, breathe out. One thing at a time 🌸'],Excited:['excited',"Ooh, let's use that energy! ✨"],Focused:['focused',"Locked in! I'll cheer quietly 📖"]};
let expr='happy',et;
const base=()=>{const m=S.moods[S.moods.length-1];return m&&Date.now()-m.t<36e5?MOODS[m.m][0]:'happy'};
function setExpr(e,ms){expr=e;const p=$('#pet');p.innerHTML=petSVG(e);p.className=e;$('#rpet').innerHTML=petSVG(e);send('E|'+(e==='curious'?'surprised':e));clearTimeout(et);if(ms)et=setTimeout(()=>setExpr(base()),ms)}
/* ---------- progression ---------- */
const POOL=[{id:'a1',k:'acc',e:'🎀',n:'Pink bow',s:'right:12%;top:14%'},{id:'a2',k:'acc',e:'😎',n:'Cool shades',s:'left:42%;top:44%'},{id:'a3',k:'acc',e:'👑',n:'Tiny crown',s:'left:42%;top:0'},{id:'a4',k:'acc',e:'🧢',n:'Cap',s:'left:40%;top:6%'},{id:'d1',k:'dec',e:'🪴',n:'Plant pot'},{id:'d2',k:'dec',e:'🧸',n:'Teddy'},{id:'d3',k:'dec',e:'🕯️',n:'Candle'},{id:'d4',k:'dec',e:'🖼️',n:'Picture'},{id:'w1',k:'wall',e:'💜',n:'Lavender wallpaper',v:'#e9ddff'},{id:'w2',k:'wall',e:'💚',n:'Mint wallpaper',v:'#d8f5e6'},{id:'x1',k:'expr',e:'💃',n:'Dancing expression'},{id:'x2',k:'expr',e:'💖',n:'Love expression'},{id:'s1',k:'seed',e:'🌷',n:'Rare tulip'}];
const LOCK={dancing:'x1',love:'x2'},LU={2:'a1',4:'a2',6:'a3',8:'a4'},STAGE=['Baby','Teen','Grown','Legend'];
const lvl=()=>Math.floor(S.xp/100)+1,stage=()=>STAGE[Math.min(3,Math.floor((lvl()-1)/3))];
function addXp(n){const o=lvl();S.xp+=n;const l=lvl();if(l>o){for(let i=o+1;i<=l;i++){const id=LU[i];if(id&&!S.own.includes(id))S.own.push(id);if(i%2==0)S.boxes++}toast('Level up! Lv '+l+' 🎉');setExpr('excited',5000)}ui()}
const MS=[['First session',()=>S.sessions>=1],['5 sessions',()=>S.sessions>=5],['3-day streak',()=>S.streak>=3],['First flower',()=>S.plants.length>=1],['5 tasks done',()=>S.tasks>=5],['Level 5',()=>lvl()>=5]];
function bump(){const t=today(),y=new Date(Date.now()-864e5).toLocaleDateString('en-CA');if(S.lastDay!==t){S.streak=S.lastDay===y?S.streak+1:1;S.lastDay=t}}
function addPlant(p){S.plants.push(p);if(S.plants.length%5==0)S.boxes++}
/* ---------- pomodoro ---------- */
let pm='focus',run=false,pt,endAt,lastP='',rem=S.cfg.focus*60;
const full=()=>S.cfg[pm]*60;
function pdraw(){$('#tm').textContent=fm(rem);$('#pgo').textContent=run?'Pause':rem<full()?'Resume':'Start';$$('#pmodes button').forEach(b=>b.classList.toggle('alt',b.dataset.m!==pm));$('#pinfo').textContent=`Today: ${day().s} sessions · Seeds: ${S.seeds}`}
function pmode(m){clearInterval(pt);run=false;pm=m;rem=full();pdraw();if(oledMode==='POMO')send('P|'+fm(rem))}
function pgo(){if(run){clearInterval(pt);run=false;rem=Math.max(0,Math.ceil((endAt-Date.now())/1000))}else{run=true;endAt=Date.now()+rem*1000;pt=setInterval(ptick,250);if(pm==='focus')setExpr('focused');oled('POMO')}pdraw()}
function ptick(){rem=Math.max(0,Math.ceil((endAt-Date.now())/1000));const s=fm(rem);if(s!==lastP){lastP=s;if(oledMode==='POMO')send('P|'+s)}pdraw();if(!rem){clearInterval(pt);run=false;finish()}}
function finish(){if(pm==='focus'){done();pmode(S.sessions%4==0?'long':'short')}else{notify('Break over! Ready to focus?');pmode('focus')}}
function done(){S.sessions++;day().s++;bump();S.seeds++;let bloom=false;
 if(S.sessions%3==0){addPlant('🌸');bloom=true}
 if(S.sessions%5==0){addPlant('🌺');S.boxes++;bloom=true}
 const k=S.streak+'@'+S.lastDay;if([3,7,14,30].includes(S.streak)&&!S.rare.includes(k)){S.rare.push(k);addPlant('🌹');S.boxes++;bloom=true}
 addXp(25);setExpr('excited',6000);
 if(bloom){send('G');toast('A flower bloomed! 🌸')}else notify('Session complete! +25 XP')}
/* ---------- notifications ---------- */
function notify(title){title=String(title).slice(0,80);S.hist.unshift({t:Date.now(),x:title});S.hist=S.hist.slice(0,50);save();toast('🔔 '+title);
 setExpr('surprised',4000);send('N|'+clean(title));
 try{if('Notification' in window&&Notification.permission==='granted')new Notification('NEXA',{body:title});navigator.vibrate&&navigator.vibrate(150)}catch{}
 rHist()}
window.NEXA={notify,send,setExpr};
function rHist(){$('#hlist').innerHTML=S.hist.map(h=>`<div class="card row1">${esc(h.x)}<br><small>${new Date(h.t).toLocaleString()}</small></div>`).join('')||'<p class="mute">No alerts yet</p>'}
function rRem(){$('#rlist').innerHTML=S.rem.map(r=>`<div class="card row1" style="${r.done?'opacity:.5':''}"><b>${esc(r.x)}</b><br><small>${new Date(r.at).toLocaleString()}</small><br>${r.done?'✅ done':`<button data-a="rdone" data-i="${r.id}">Done</button>`}<button class="alt" data-a="rdel" data-i="${r.id}">Delete</button></div>`).join('')||'<p class="mute">No reminders</p>'}
function remCheck(){let ch=false;S.rem.forEach(r=>{if(!r.fired&&!r.done&&r.at<=Date.now()){r.fired=true;ch=true;notify('Reminder: '+r.x)}});if(ch){save();rRem()}}
/* ---------- notes ---------- */
let editId=null;
function rNotes(){$('#nlist').innerHTML=S.notes.map(n=>`<div class="card"><p>${esc(n.x)}</p><small>${new Date(n.t).toLocaleString()}</small><div class="chips"><button data-a="noled" data-i="${n.id}">Show on OLED</button><button class="alt" data-a="nedit" data-i="${n.id}">Edit</button><button class="alt" data-a="ndel" data-i="${n.id}">Delete</button></div></div>`).join('')||'<p class="mute">No notes yet</p>'}
/* ---------- weather ---------- */
let W=null;
const WC={sun:['☀️','Sunny'],cloud:['☁️','Cloudy'],rain:['🌧️','Rainy']};
async function wload(){$('#wtxt').textContent='Loading...';$('#wico').textContent='⏳';
 try{const p=await new Promise((r,j)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(r,j,{timeout:10000}):j(new Error('no geo')));
  const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.coords.latitude}&longitude=${p.coords.longitude}&current=temperature_2m,weather_code`);if(!r.ok)throw new Error('API '+r.status);
  const c=(await r.json()).current,k=c.weather_code<=1?'sun':c.weather_code<=48?'cloud':'rain';W={t:Math.round(c.temperature_2m),c:k};
  $('#wico').textContent=WC[k][0];$('#wtemp').textContent=W.t+'°C';$('#wtxt').textContent=WC[k][1];if(oledMode==='WEATHER')send('W|'+W.t+'|'+W.c)}
 catch(e){$('#wico').textContent='⚠️';$('#wtemp').textContent='--';$('#wtxt').textContent=e&&e.code===1?'Location permission denied':'Could not load weather. Tap Refresh.'}}
/* ---------- renders ---------- */
function rExpr(){$('#exprs').innerHTML=Object.keys(FACE).filter(e=>e!=='curious').map(e=>`<button class="alt" data-e="${e}">${LOCK[e]&&!S.own.includes(LOCK[e])?'🔒 ':''}${e}</button>`).join('');$('#moods').innerHTML=Object.keys(MOODS).map(m=>`<button class="alt" data-mood="${m}">${m}</button>`).join('')}
function rGarden(){$('#seeds').textContent=S.seeds;$('#gard').innerHTML='<div>'+'🌱'.repeat(Math.min(S.seeds,12))+'</div>'+(S.plants.map((p,i)=>`<span style="animation-delay:${i*.1}s">${p}</span>`).join('')||'<p class="mute">Finish a focus session to grow your garden</p>')}
function rRoom(){const r=S.room,rm=$('#rm');rm.style.background=r.night?'#3b2f5c':r.wall;rm.classList.toggle('night',r.night);$('#rwin').textContent=r.night?'🌙':'☀️';
 $('#rdecor').textContent=r.decor.map(id=>(POOL.find(p=>p.id===id)||{}).e||'').join(' ');
 const W2=[['#ffe3ee',''],['#fff6e5','']].concat(POOL.filter(p=>p.k==='wall').map(p=>[p.v,p.id]));
 $('#rwall').innerHTML=W2.map(([v,id])=>`<button class="sw" style="background:${v};${id&&!S.own.includes(id)?'opacity:.3':''}" data-w="${v}" data-id="${id}"></button>`).join('');
 const d=POOL.filter(p=>p.k==='dec'&&S.own.includes(p.id));$('#rdec').innerHTML=d.map(p=>`<button class="${r.decor.includes(p.id)?'':'alt'}" data-d="${p.id}">${p.e} ${p.n}</button>`).join('')||'<p class="mute">Unlock decorations from mystery boxes</p>'}
function rRewards(){$('#boxn').textContent=S.boxes?`${S.boxes} mystery box${S.boxes>1?'es':''} waiting!`:'Earn boxes: 5 sessions, streaks, tasks, garden';$('#bopen').disabled=!S.boxes||opening;
 $('#ach').innerHTML='<h3>Achievements</h3>'+MS.map(([n])=>`<div class="card row1">${S.mile.includes(n)?'🏆':'🔒'} ${n}</div>`).join('')+'<h3>Collection</h3><div class="chips">'+(POOL.filter(p=>S.own.includes(p.id)).map(p=>`<span class="chip" title="${p.n}">${p.e}</span>`).join('')||'<p class="mute">Empty</p>')+'</div>'}
function rMem(){const d=S.days,k=Object.keys(d).sort().reverse().slice(0,10);$('#mem').innerHTML=`<p>Visits <b>${S.visits}</b> · Sessions <b>${S.sessions}</b> · Tasks <b>${S.tasks}</b> · Streak <b>${S.streak}</b></p><p>Milestones: ${S.mile.join(', ')||'none yet'}</p>`;
 $('#days').innerHTML=k.map(x=>`<div class="card row1">${x}: ${d[x].s} sessions, ${d[x].t} tasks</div>`).join('')||'<p class="mute">Nothing yet</p>';
 $('#mh').innerHTML=S.moods.slice(-10).reverse().map(m=>`<div class="card row1">${m.m} · ${new Date(m.t).toLocaleString()}</div>`).join('')||'<p class="mute">No moods yet</p>'}
function ui(){MS.forEach(([n,f])=>{if(f()&&!S.mile.includes(n)){S.mile.push(n);toast('🏆 '+n)}});
 $('#lvl').textContent=`Lv ${lvl()} · ${stage()}`;$('#xpbar').style.width=S.xp%100+'%';$('#xptxt').textContent=`${S.xp%100}/100 XP`;
 $('#petbox').style.transform=`scale(${1+Math.min(lvl(),10)*.03})`;
 $('#acc').innerHTML=POOL.filter(p=>p.k==='acc'&&S.own.includes(p.id)).map(p=>`<span style="${p.s}">${p.e}</span>`).join('');
 rExpr();rGarden();rRoom();rRewards();rMem();rNotes();rRem();rHist();pdraw();save()}
/* ---------- rewards ---------- */
let opening=false;
function openBox(){if(!S.boxes||opening)return;opening=true;S.boxes--;const b=$('#box');b.className='shake';send('R');rRewards();
 setTimeout(()=>{const free=POOL.filter(p=>p.k==='seed'||!S.own.includes(p.id)),r=free[Math.floor(Math.random()*free.length)];
  if(r.k==='seed')addPlant(r.e);else S.own.push(r.id);b.className='pop';b.textContent=r.e;toast('Unlocked: '+r.n);setExpr('excited',5000);opening=false;addXp(10);
  setTimeout(()=>{b.className='';b.textContent='🎁'},2500)},1300)}
/* ---------- navigation ---------- */
const PAGES=[['home','🏠','Home'],['focus','⏱️','Focus'],['notes','📝','Notes'],['weather','⛅','Weather'],['alerts','🔔','Alerts'],['garden','🌷','Garden'],['room','🛏️','Room'],['rewards','🎁','Rewards'],['memories','💭','Memories'],['settings','⚙️','Settings']];
const PEX={home:'happy',notes:'curious',garden:'love',alerts:'surprised',rewards:'excited',room:'sleepy'};
function go(id){$$('section').forEach(s=>s.classList.toggle('on',s.id===id));$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.p===id));
 if(!run)setExpr(PEX[id]||'happy',id==='home'?0:4000);
 if(id==='weather'){if(!W)wload();else oled('WEATHER')}if(id==='home')oled('PET')}
/* ---------- secret messages ---------- */
let lastMsg=Date.now();
const MSGS={run:['One more task, we got this!','You are doing amazing!'],idle:['Hey bestie, take a little break!',"I'm proud of you!",'Drink some water!','Psst... I have a surprise!']};
function secret(){if(!S.cfg.msgs||document.hidden||Date.now()-lastMsg<24e4||Math.random()<.5)return;lastMsg=Date.now();const a=MSGS[run?'run':'idle'],m=a[Math.floor(Math.random()*a.length)];bubble(m);send('S|'+clean(m))}
/* ---------- init ---------- */
function init(){
 $('#nav').innerHTML=PAGES.map(([id,i,n])=>`<button data-p="${id}"><b>${i}</b>${n}</button>`).join('');
 $('#dmodes').innerHTML=['PET','CLOCK','WEATHER','POMO','NOTES','SLEEP'].map(m=>`<button class="alt" data-o="${m}">${m}</button>`).join('');
 $('#smsg').checked=S.cfg.msgs;$('#cf').value=S.cfg.focus;$('#cs').value=S.cfg.short;$('#cl').value=S.cfg.long;
 document.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset;
  if(d.p)go(d.p);
  else if(d.e){const k=LOCK[d.e];if(k&&!S.own.includes(k))toast('🔒 Unlock it in a mystery box!');else setExpr(d.e,8000)}
  else if(d.mood){S.moods.push({m:d.mood,t:Date.now()});if(S.moods.length>60)S.moods.shift();setExpr(MOODS[d.mood][0]);$('#moodmsg').textContent=MOODS[d.mood][1];ui()}
  else if(d.m)pmode(d.m);
  else if(d.o)oled(d.o);
  else if(d.w){if(d.id&&!S.own.includes(d.id))toast('🔒 Locked');else{S.room.wall=d.w;ui()}}
  else if(d.d){const a=S.room.decor,i=a.indexOf(d.d);i<0?a.push(d.d):a.splice(i,1);ui()}
  else if(d.a){const i=+d.i;
   if(d.a==='noled'){const n=S.notes.find(n=>n.id===i);if(n){send('T|'+clean(n.x));oledMode='NOTES';toast('Sent to OLED')}}
   else if(d.a==='nedit'){const n=S.notes.find(n=>n.id===i);if(n){editId=i;$('#ntxt').value=n.x;$('#nsave').textContent='Save changes';window.scrollTo(0,0)}}
   else if(d.a==='ndel'){S.notes=S.notes.filter(n=>n.id!==i);ui()}
   else if(d.a==='rdel'){S.rem=S.rem.filter(r=>r.id!==i);ui()}
   else if(d.a==='rdone'){const r=S.rem.find(r=>r.id===i);if(r&&!r.done){r.done=true;S.tasks++;day().t++;bump();if(S.tasks%3==0){S.boxes++;toast('Mystery box earned! 🎁')}setExpr('excited',4000);addXp(10)}}}
 });
 $('#clk').onclick=()=>oled('CLOCK');$('#pgo').onclick=pgo;$('#prs').onclick=()=>pmode(pm);
 $('#csave').onclick=()=>{const v=['cf','cs','cl'].map(i=>parseInt($('#'+i).value,10));if(v.some(n=>!(n>=1&&n<=120)))return toast('Enter 1–120 minutes');[S.cfg.focus,S.cfg.short,S.cfg.long]=v;if(!run)pmode(pm);ui();toast('Timer saved')};
 $('#nsave').onclick=()=>{const x=$('#ntxt').value.trim();if(!x)return toast('Write something first');
  if(editId){const n=S.notes.find(n=>n.id===editId);if(n){n.x=x;n.t=Date.now()}editId=null;$('#nsave').textContent='Add note'}else S.notes.unshift({id:Date.now(),x,t:Date.now()});
  $('#ntxt').value='';ui()};
 $('#woled').onclick=()=>oled('WEATHER');$('#wref').onclick=wload;
 $('#nperm').onclick=async()=>{if(!('Notification' in window))return toast('Not supported in this browser');toast('Permission: '+await Notification.requestPermission())};
 $('#ntest').onclick=()=>notify('Hello from NEXA!');
 $('#radd').onclick=()=>{const x=$('#rtxt').value.trim(),at=new Date($('#rwhen').value).getTime();if(!x||isNaN(at))return toast('Add text and a date/time');S.rem.push({id:Date.now(),x,at,done:false,fired:false});$('#rtxt').value='';ui()};
 $('#rnight').onclick=()=>{S.room.night=!S.room.night;ui()};$('#bopen').onclick=openBox;
 $('#bcon').onclick=connect;$('#bdis').onclick=disconnect;
 $('#smsg').onchange=e=>{S.cfg.msgs=e.target.checked;save()};
 $('#reset').onclick=()=>{if(confirm('Erase all NEXA data?')){localStorage.removeItem(KEY);location.reload()}};
 document.addEventListener('visibilitychange',()=>{if(document.hidden){S.last=Date.now();save();setExpr('sleepy');send('Z')}else{setExpr('happy',5000);oled(oledMode)}});
 addEventListener('pagehide',()=>{S.last=Date.now();save()});
 /* welcome back */
 const prev=S.last;S.visits++;S.last=Date.now();
 const ago=prev?(m=>m<60?Math.round(m)+' min':m<1440?Math.round(m/60)+' h':Math.round(m/1440)+' day(s)')((Date.now()-prev)/6e4):'';
 go('home');ui();
 setTimeout(()=>{bubble(prev?`Welcome back! You were away ${ago}. ${S.sessions?`We've finished ${S.sessions} sessions together! 💕`:''}`:"Hi! I'm NEXA. Let's be friends! 🌸");if(S.sessions>=5)setExpr('love',6000)},300);
 setInterval(()=>{$('#clock').textContent=hms();if(oledMode==='CLOCK')send('C|'+hms());remCheck();if(!(Date.now()%7))secret()},1000);
 setInterval(secret,45000);setInterval(()=>{if(W)wload()},9e5);$('#clock').textContent=hms();
}
init();
