{
const $=i=>document.getElementById(i),K='bud-radio-3',KEY='bud-radio-key',IN_CLAUDE=!!self.claude||/claude/.test(location.hostname);
let S=null,phase='idle',mute=false,sample=null,ac=null,rec=null,stopTalk=null,run=0,micState='new',misses=0,planes=[],metar=null,liveErr='',seenAt={},feed=0;
const SR=self.SpeechRecognition||self.webkitSpeechRecognition;
const store=(k,v)=>{try{v===undefined?0:localStorage.setItem(k,v);return localStorage.getItem(k)}catch{return null}};
const save=()=>{try{sessionStorage.setItem(K,JSON.stringify({...S,turns:S.mode=='live'?[]:S.turns}))}catch{}};
const load=()=>{try{const s=JSON.parse(sessionStorage.getItem(K));return s&&s.turns&&s.log?s:null}catch{return null}};
const turn=()=>S&&S.turns[S.i];
const note=t=>$('note').textContent=t||'';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const avg=()=>S.sc.length?Math.round(S.sc.reduce((a,b)=>a+b,0)/S.sc.length*100)+'%':'–';

/* kijelzés */
function log(me,cs,en){S.log.unshift({me,cs,en});S.log.length=Math.min(S.log.length,40);drawLog();save()}
function drawLog(){$('log').replaceChildren(...S.log.map(l=>{const li=document.createElement('li'),b=document.createElement('b');if(l.me)li.className='me';b.textContent=l.cs;li.append(b,l.en);return li}))}
function words(el,text,marks,seen){el.replaceChildren();text.split(' ').forEach((w,i)=>{const s=document.createElement('span');s.textContent=w;if(marks)s.className=marks[i]?'ok':seen?'miss':'';el.append(s,' ')})}
function showSay(marks,final){const t=turn();$('strip').hidden=!t;if(!t)return;
 $('strip').className=t.dep?'dep':'';$('sCs').textContent=t.label;$('sWho').textContent=mute?'Az irányító mondja':'Most ezt mondd';
 words($('ph'),t.ph||phon(t.say),marks&&!t.ph?marks:null,final);words($('en'),t.say,marks,final);$('sHu').textContent=t.hu}
function showPilot(cs,en,hu,desc){$('pCs').textContent=cs;$('pEn').textContent=en;$('pHu').textContent=hu||'';$('pV').textContent=desc||''}
function info(){const lv=S.mode=='live',w=lv?metar:S.w;$('iW').textContent=w?w.wind+'° / '+w.kt+' csomó':'–';$('iQ').textContent=w?w.qnh:'–';
 $('iN').textContent=S.mode=='ai'||lv?S.sc.length+1:Math.min(S.i+1,S.turns.length)+' / '+S.turns.length;$('iP').textContent=S.mode=='ai'?'–':avg();
 $('liveBox').hidden=!lv;$('fresh').hidden=lv;
 document.querySelectorAll('#modes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m==S.mode))}
function ui(p){if(p)phase=p;const b=$('ptt'),st=$('state');
 b.className=phase=='idle'||micState=='tap'?'go':mute?'mute':'';b.textContent=phase=='idle'?(S.log.length?'Folytatás':'Indítás'):micState=='tap'&&!mute?'Koppints, és beszélj':mute?'Visszaveszem a rádiót':'Szünet, csak hallgatom';
 st.className=phase=='listen'?'on':'';
 st.textContent={idle:'Egy koppintás kell az induláshoz, utána magától megy.',talk:mute?'Szünet: csak hallgatod a forgalmat':'Pilóta beszél…',listen:'Te jössz, beszélj! Magától észreveszi, ha befejezted.',think:'Pillanat…',wait:'Várom a következő gépet…',manual:'Mondd ki hangosan, aztán „Kimondtam, tovább”.'}[phase]||''}

/* hang */
let rin=null,noise=null;
function audio(){try{if(!ac){ac=new (self.AudioContext||self.webkitAudioContext)();
  // rádiólánc az összerakott mondatokhoz: szűk sáv, kiemelés, kompresszor, túlvezérlés
  const f=(t,q,g,k)=>{const n=ac.createBiquadFilter();n.type=t;n.frequency.value=q;if(g!=null)n.gain.value=g;if(k)n.Q.value=k;return n},c=ac.createDynamicsCompressor(),w=ac.createWaveShaper(),o=ac.createGain(),cv=new Float32Array(1025);
  for(let i=0;i<1025;i++)cv[i]=Math.tanh((i/512-1)*2.2)/Math.tanh(2.2);w.curve=cv;c.threshold.value=-30;c.ratio.value=7;c.attack.value=.004;c.release.value=.09;o.gain.value=.5;rin=ac.createGain();rin.gain.value=1.9;
  let n=rin;for(const x of[f('highpass',330,null,.8),f('highpass',330,null,.8),f('lowpass',3000,null,.8),f('lowpass',3200,null,.8),f('peaking',1900,5,.8),c,w,o,ac.destination]){n.connect(x);n=x}
  const N=ac.sampleRate*2,b=ac.createBuffer(1,N,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<N;i++)d[i]=Math.random()*2-1;const s=ac.createBufferSource(),bp=f('bandpass',1700,null,.7);s.buffer=b;s.loop=true;noise=ac.createGain();noise.gain.value=0;s.connect(bp).connect(noise).connect(ac.destination);s.start()}
 ac.resume()}catch{}}
const hiss=v=>{try{noise.gain.setTargetAtTime(v,ac.currentTime,.012)}catch{}};
const file=(u,t)=>file[u]||(file[u]=fetch(u).then(r=>{if(!r.ok)throw 0;return r[t]()}).catch(e=>{delete file[u];throw e}));
// 40/48 kbps CBR mp3: egy keret 24 ms, ezért a fájlból kivágható egy darab
const cut=(b,a,l,fr,pre)=>ac.decodeAudioData(b.slice(Math.max(0,Math.floor(a/.024)-pre)*fr,Math.ceil((a+l)/.024+pre+3)*fr));
function play(buf,to){return new Promise(res=>{const n=ac.createBufferSource(),fin=()=>{clearTimeout(tm);stopTalk=null;try{n.stop()}catch{}res()},tm=setTimeout(fin,buf.duration*1000+1500);n.buffer=buf;n.connect(to);n.onended=fin;stopTalk=fin;n.start()})}
const LV={f:['WZZ2374','RYR72','AFR1194','BAW86','FIN751'],m:['WZZ618','RYR5147','DLH1346','UAE111','KLM1975']},LD={WZZ2374:'fiatal, pörgős',RYR72:'határozott, brit',AFR1194:'francia akcentus',BAW86:'elegáns brit',FIN751:'nyugodt, lágy',WZZ618:'mély, nyugodt kapitány',RYR5147:'siető, brit',DLH1346:'higgadt, mély',UAE111:'öblös, lassú',KLM1975:'barátságos'};
const lvOf=t=>{const w=$('who').value,g=w=='mix'?(t.v%2?'f':'m'):w;return LV[g][(t.v>>1)%5]};
const descOf=t=>t.live?(LV.f.includes(lvOf(t))?'Női hang, ':'Férfi hang, ')+LD[lvOf(t)]:t.desc||'';
const bits={};
async function compose(vid,text){const ix=(await file('voice/live/index.json','json'))[vid],pl=plan(text,k=>k in ix);if(!pl)throw 0;const b=await file('voice/live/'+vid+'.mp3','arrayBuffer');
 const cl=await Promise.all(pl.map(([k])=>bits[vid+k]||(bits[vid+k]=cut(b,ix[k][0],ix[k][1],144,1).then(x=>{const d=x.getChannelData(0);let i=0,j=d.length-1;while(i<j&&Math.abs(d[i])<.012)i++;while(j>i&&Math.abs(d[j])<.008)j--;return d.slice(Math.max(0,i-60),j+120)}))));
 const sr=ac.sampleRate;let n=0;const at=cl.map((c,i)=>{const a=n;n+=c.length+Math.round(pl[i][1]*sr*(.8+Math.random()*.5));return a}),o=ac.createBuffer(1,n+1,sr),d=o.getChannelData(0);cl.forEach((c,i)=>d.set(c,at[i]));return o}
async function speakBits(vid,text){let skip=false;stopTalk=()=>{skip=true};const b=await Promise.race([compose(vid,text),pause(12000).then(()=>{throw 0})]);if(skip)return;
 const n=vid=='CTL'?.008:.02;hiss(n*3);await pause(140);hiss(n);await play(b,rin);hiss(n*3.2);await pause(100);hiss(0)}
const FEM=/female|samantha|karen|moira|tessa|zira|hazel|susan|aria|jenny|sonia|libby|google us english/i;
async function synth(text,g){hiss(.03);await new Promise(res=>{const y=self.speechSynthesis;let tm;const fin=()=>{clearTimeout(tm);stopTalk=null;res()};stopTalk=()=>{try{y.cancel()}catch{}fin()};
 if(!y)return tm=setTimeout(fin,Math.min(6000,text.length*45));tm=setTimeout(fin,text.length*110+4000);
 try{const u=new SpeechSynthesisUtterance(text),l=y.getVoices().filter(x=>/^en/i.test(x.lang)),o=l.filter(x=>FEM.test(x.name)==(g=='f'));u.lang='en-GB';if(o[0]||l[0])u.voice=o[0]||l[0];u.pitch=g=='f'?1.1:.8;u.rate=1.08;u.onend=u.onerror=fin;self._u=u;y.cancel();y.speak(u)}catch{fin()}});hiss(0)}
let ttsC=null;
async function free(text,g){if(ttsC)try{let ok;hiss(.018);const p=ttsC.speak(text,{voice:g=='f'?'airy':'rounded',rate:1.12,language:'en'});await Promise.race([p,new Promise(r=>{stopTalk=()=>{try{ttsC.stop()}catch{}r()}})]);stopTalk=null;hiss(0);return}catch{hiss(0)}await synth(text,g)}
async function pilot(t,k,text){try{if(!ac)throw 0;
  if(t.live)return await speakBits(lvOf(t),text);
  let skip=false;stopTalk=()=>{skip=true};const b=await Promise.race([Promise.all([file('voice/index.json','json'),file('voice/'+t.pid+'.mp3','arrayBuffer')]).then(([ix,m])=>cut(m,...ix[t.pid][k],120,2)),pause(12000).then(()=>{throw 0})]);if(!skip){await play(b,ac.destination);await pause(120)}}
 catch{await free(text,t.g||(t.v%2?'f':'m'))}finally{stopTalk=null}}
async function control(text){try{if(!ac)throw 0;await speakBits('CTL',text)}catch{await free(text,'f')}finally{stopTalk=null}}
const preload=()=>{(S.fl||[]).forEach(f=>file('voice/'+f.id+'.mp3','arrayBuffer').catch(()=>{}));file('voice/index.json','json').catch(()=>{});file('voice/live/index.json','json').catch(()=>{});file('voice/live/CTL.mp3','arrayBuffer').catch(()=>{})};

/* menet: pilóta hív, te beszélsz (szünetben az irányító), pilóta visszaolvas, jön a következő */
async function begin(){const r=++run;killMic();misses=0;
 if(S.mode=='live'&&!await nextLive(r))return;
 let t=turn();
 if(!t){info();showPilot('Kör vége','Jön a következő kör.',S.sc.length?'Átlagos pontosság: '+avg()+', '+S.sc.length+' kimondott mondat.':'');$('strip').hidden=true;ui('wait');await pause(4500);if(r!=run)return;fresh(S.mode);return begin()}
 info();showSay();$('heard').textContent='';if(!t.live)place(t);if(innerWidth<900)$('pilot').scrollIntoView({block:'start',behavior:'smooth'});
 if(t.call){showPilot(t.label,t.call,t.callHu,descOf(t));if(!t.logged){t.logged=1;log(0,t.label,t.call)}ui('talk');await pilot(t,t.cid,t.call);if(r!=run)return}
 else showPilot(t.label,'(csendben repül)','Most te szólsz hozzá először.',descOf(t));
 yourTurn(r)}
async function yourTurn(r){const t=turn();if(r!=run||!t)return;showSay();
 if(!mute)return listen(r);
 await pause(500);if(r!=run)return;ui('talk');log(1,'Irányító',t.say);await control(t.say);if(r!=run)return;if(!mute){S.log.shift();drawLog();return listen(r)}
 await pause(350);if(r==run)reply(r,t)}
async function reply(r,t){showPilot(t.label,t.back,'Visszaolvassa az utasítást.',descOf(t));log(0,t.label,t.back);if(t.after)place(t,true);ui('talk');await pilot(t,t.bid,t.back);if(r!=run)return;
 if(S.mode=='ai')return listen(r);
 if(t.live){S.turns=[]}else S.i++;save();await pause(900);if(r==run)begin()}
async function answer(text,skip){const r=++run,t=turn();killMic();if(!t)return;
 if(S.mode=='ai')return askAI(skip?t.say:text,r);
 if(skip){log(1,'Te',t.say);note('');return reply(r,t)}
 const m=match(t.say,text);log(1,'Te',text);showSay(m.marks,true);
 if(m.score<.5){misses++;if(sample&&text.split(/\s+/).length>2)return aside(text,r,t);
  note('Ez még kevés volt ('+Math.round(m.score*100)+'%). Az aláhúzott szavakat nem értettem, mondd újra.');const a='Say again, '+t.cs+'.';showPilot(t.label,a,'Ismételje meg.',descOf(t));log(0,t.label,a);ui('talk');await pilot(t,'z',a);return yourTurn(r)}
 S.sc.push(m.score);note(m.score>.9?'Tökéletes, '+Math.round(m.score*100)+'%.':'Megértette, '+Math.round(m.score*100)+'%. Az aláhúzott szavakra figyelj.');reply(r,t)}
function fresh(mode){run++;stopTalk?.();killMic();hiss(0);
 if(mode=='live')S={mode,i:0,sc:[],log:[],turns:[],w:null,fl:[]};else S=makeRound(mode,$('who').value);
 clearInterval(feed);feed=0;if(mode=='live')startFeed();note('');drawLog();showSay();info();resetPlanes();preload();save()}

/* AI pilóta */
const ROLE='You play airline pilots in a harmless ATC radio game. The human plays Budapest Approach/Tower controller (runways 31R landing, 31L take-off) and is a Hungarian beginner. Text comes from speech recognition, so forgive misheard words. Answer as the pilot in short realistic ICAO phraseology, numbers spelled as single digit words. ';
async function aside(text,r,t){ui('think');try{const j=await sample.json(ROLE+'You are '+t.cs+'. The expected instruction was: "'+t.say+'". The controller instead said: '+JSON.stringify(text)+'. React to what was really said, in one or two sentences. Return only JSON {"reply":"English","hu":"Hungarian translation"}',{cache:false});
  if(r!=run)return;const a=String(j.reply);showPilot(t.label,a,String(j.hu||''),descOf(t));log(0,t.label,a);note('Mást mondtál, erre válaszolt. A feladat a szalagon maradt.');ui('talk');await free(a,t.g)}
 catch(e){if(r!=run)return;if(e?.code=='not_granted')sample=null;note('A pilóta nem értette. Mondd újra a kiírt mondatot.')}yourTurn(r)}
const vOf=c=>{const m=S.cv||(S.cv={});c=c.toLowerCase();if(!(c in m))m[c]=Object.keys(m).length;return m[c]};
async function askAI(text,r){const t=turn();vOf(t.cs);log(1,'Te',text);S.hist.push({role:'user',content:text});ui('think');note('');
 try{const h=S.hist.slice(-16);while(h[0]?.role!='user')h.shift();
  const j=await sample.json([{role:'user',content:ROLE+'Run an open-ended session with several airlines; the addressed aircraft answers, and after its readback another aircraft may call in the same reply only if you use its own callsign. The first aircraft that called was: "'+S.first+'". Keep traffic safe and consistent. Every answer is only JSON {"callsign":"spoken callsign","reply":"English pilot transmission","hu":"Hungarian translation","next":"the full English sentence the controller should say next, digits as words","phon":"that sentence written as a Hungarian would read it aloud, e.g. ránvéj trí van rájt, klírd tu lend","nextHu":"Hungarian translation"}'},{role:'assistant',content:'{"ok":true}'},...h],{cache:false});
  if(r!=run)return;if(!j||!j.reply||!j.next)throw{code:'bad'};
  S.hist.push({role:'assistant',content:JSON.stringify(j)});S.sc.push(1);const c=String(j.callsign||'Pilóta');
  S.turns[0]={...t,label:c,cs:c,call:null,say:String(j.next),ph:String(j.phon||''),hu:String(j.nextHu||''),v:vOf(c),g:vOf(c)%2?'m':'f',desc:''};
  showPilot(c,String(j.reply),String(j.hu||''));log(0,c,String(j.reply));showSay();info();ui('talk');await free(String(j.reply),S.turns[0].g);save();yourTurnAI(r)}
 catch(e){if(r!=run)return;S.hist.pop();note(e?.code=='not_granted'?'Az AI pilótához engedély kell. A többi mód anélkül is megy.':e?.code=='rate_limited'?'Most túl sok kérés ment, várj egy kicsit.':'Az AI pilóta most nem válaszolt, próbáld újra.');listen(r)}}
async function yourTurnAI(r){if(r!=run)return;if(!mute)return listen(r);const t=turn();ui('talk');await pause(500);await control(t.say);if(r==run)mute?askAI(t.say,r):listen(r)}

/* mikrofon: magától indul, és magától észreveszi a mondat végét */
let quiet=0;
function killMic(){clearTimeout(quiet);const x=rec;rec=null;if(x)try{x.abort()}catch{}}
function listen(r){if(r!=run)return;if(!SR||micState=='off')return ui('manual');if(micState=='tap')return ui('listen');$('heard').textContent='';ui('listen');cycle(r,'',0)}
function cycle(r,buf,n){if(r!=run)return;const x=new SR(),ai=S.mode=='ai';rec=x;let seg='',err='',over=false;
 x.lang='en-US';x.interimResults=true;x.maxAlternatives=5;x.continuous=false;
 const all=()=>(buf+' '+seg).trim(),sc=()=>ai?1:match(turn().say,all()).score;
 const end=()=>{if(over||rec!=x)return;over=true;clearTimeout(quiet);rec=null;
  if(/not-allowed|service-not-allowed|audio-capture/.test(err)){micState=micState=='ok'?'tap':'off';ui(micState=='tap'?'listen':'manual');
   if(micState=='off')note(IN_CLAUDE?'Ha most engedélyezted a mikrofont, töltsd újra a lapot. Telefonon a Chrome böngészőben nyisd meg, a Claude appban nincs mikrofon. Addig a „Kimondtam, tovább” gomb működik.':'A mikrofon le van tiltva. Engedélyezd a böngészőben ennél az oldalnál, aztán töltsd újra.');return}
  const h=all();
  if(!h){if(err=='network')note('A beszédfelismeréshez internet kell.');return void setTimeout(()=>cycle(r,'',0),err=='network'?2500:250)}
  // ha a böngésző túl korán vágott el egy félmondatot, még figyel egy kicsit
  if(sc()<.6&&n<2&&seg)return cycle(r,h,n+1);
  answer(h)};
 const arm=()=>{clearTimeout(quiet);const s=sc();quiet=setTimeout(()=>{n=9;try{x.stop()}catch{}setTimeout(end,900)},ai?1500:s>=.92?450:s>=.6?1200:2100)};
 x.onstart=()=>{if(micState!='ok')micState='ok';if(buf)arm()};
 x.onresult=e=>{if(rec!=x)return;const res=[...e.results];let best=res.map(y=>y[0].transcript).join(' ');
  if(!ai&&res.length==1){let bs=-1;for(const a of res[0]){const s=match(turn().say,buf+' '+a.transcript).score;if(s>bs){bs=s;best=a.transcript}}}
  seg=best;$('heard').textContent=all();if(!ai)showSay(match(turn().say,all()).marks);arm()};
 x.onerror=e=>{err=e.error};x.onend=end;
 try{x.start()}catch{rec=null;micState='tap';ui('listen')}}

/* gombok */
$('ptt').onclick=()=>{audio();
 if(phase=='idle')return begin();
 if(micState=='tap'&&!mute&&phase=='listen'){micState='new';return listen(run)}
 mute=!mute;note(mute?'Szünet: a mikrofon ki van kapcsolva, egy irányító beszél helyetted.':'');showSay();ui();
 if(mute&&(phase=='listen'||phase=='manual')){const r=++run;killMic();S.mode=='ai'?yourTurnAI(r):yourTurn(r)}
 else if(!mute&&$('sWho').textContent&&S.log[0]?.cs=='Irányító')stopTalk?.()};
$('said').onclick=()=>{audio();if(phase=='listen'||phase=='manual')answer('',true);else if(phase=='idle')begin()};
$('listen').onclick=async()=>{audio();if(phase!='listen'&&phase!='manual')return;const r=++run;killMic();ui('talk');await control(turn().say);listen(r)};
$('fresh').onclick=()=>{audio();fresh(S.mode);begin()};
$('f').onsubmit=e=>{e.preventDefault();audio();const v=$('typed').value.trim();if(!v||(phase!='listen'&&phase!='manual'))return;$('typed').value='';answer(v)};
$('modes').onclick=e=>{const m=e.target.dataset.m;if(m){audio();fresh(m);begin()}};
$('who').onchange=()=>{audio();if(S.mode=='live')return;fresh(S.mode);begin()};

/* élő adat */
async function getMetar(){try{const t=await(await fetch('https://metar.vatsim.net/LHBP')).text();if(/^LHBP/.test(t)){metar=parseMetar(t);metar.at=Date.now()}}catch{}}
async function getPlanes(){const k=store(KEY);if(!k){liveErr='kulcs';return}
 try{const r=await fetch('https://api.flyitalyadsb.com/v2/lat/47.437/lon/19.2655/dist/110',{headers:{'X-Api-Key':k}});
  if(!r.ok){liveErr=r.status==401||r.status==403?'rossz':r.status==429?'sok':'hiba';return}
  const j=await r.json(),now=Date.now();planes=(j.ac||[]).map(a=>clean(a,now)).filter(Boolean);liveErr='';planes.at=now}catch{liveErr='halozat'}}
function startFeed(){planes=[];const go=async()=>{if(document.hidden)return;if(!metar||Date.now()-metar.at>6e5)await getMetar();await getPlanes();if(S.mode=='live'){liveInfo();draw()}};S.ready=go();feed=setInterval(go,7000);liveInfo()}
function liveInfo(){const m={kulcs:IN_CLAUDE?'':'Kell hozzá egy ingyenes kulcs.',rossz:'Ezt a kulcsot nem fogadta el a szolgáltató. Másold be újra.',sok:'Túl sok lekérés, pár másodperc múlva újra próbálom.',hiba:'A repülőadat-szolgáltató most hibát ad, újra próbálom.',halozat:'Nem érem el a repülőadatot, újra próbálom.'}[liveErr];
 $('liveMsg').textContent=m!=null?m:planes.length+' valós gép 110 km-en belül, frissítve '+new Date(planes.at||Date.now()).toLocaleTimeString('hu-HU')+'.'+(metar?' '+metar.raw:'');
 $('keyForm').hidden=IN_CLAUDE||!(liveErr=='kulcs'||liveErr=='rossz');$('inClaude').hidden=!IN_CLAUDE;info()}
$('keyForm').onsubmit=async e=>{e.preventDefault();const v=$('key').value.trim();if(!v)return;store(KEY,v);$('key').value='';audio();fresh('live');begin()};
async function nextLive(r){S.turns=[];S.i=0;showSay();info();ui('wait');await S.ready;let said=false;
 for(;;){if(r!=run)return false;
  if(!liveErr&&planes.length&&metar||planes.length){const w=metar||parseMetar(''),use=inUse(planes,w),now=Date.now(),c=[];
   for(const p of planes){const ph=phaseOf(p,use);if(!ph||now-(seenAt[p.hex+ph.k]||0)<(ph.k=='over'?6e5:24e4))continue;c.push([ORDER.indexOf(ph.k)+(seenAt[p.hex]?0:.5)+p.dist/1000,p,ph])}
   if(c.length){c.sort((a,b)=>a[0]-b[0]);const[,p,ph]=c[0];seenAt[p.hex]=seenAt[p.hex+ph.k]=now;S.turns=[liveTurn(p,ph,w)];draw();route(p.code,r);return true}}
  if(!said){said=true;showPilot('Élő forgalom',IN_CLAUDE?'Az élő mód a saját weboldaladon működik.':liveErr=='kulcs'?'Add meg a kulcsot, és jönnek a valódi gépek.':'Most senki sem hív.','Amint egy valós gép olyan helyzetbe ér, bejelentkezik.')}
  await pause(1500)}}
async function route(code,r){$('iR').textContent='';try{const j=await(await fetch('https://vrs-standing-data.adsb.lol/routes/'+code.slice(0,2)+'/'+code+'.json')).json();if(r==run&&j._airport_codes_iata)$('iR').textContent=code+': '+j._airport_codes_iata.replace(/-/g,' → ')}catch{}}

/* radar */
const pos={};
function resetPlanes(){for(const k in pos)delete pos[k];if(S.mode!='live')(S.fl||[]).forEach((f,i)=>{const t=S.turns.slice(0,S.i+1).filter(t=>t.fl==i).pop();if(t)pos[i]={x:t.at[0],y:t.at[1],tx:t.at[0],ty:t.at[1],tag:t.tag}});draw()}
function place(t,after){const a=after?t.after:t.at,p=pos[t.fl];if(p){p.tx=a[0];p.ty=a[1];p.tag=t.tag;p.out=after&&t.last}else pos[t.fl]={x:a[0],y:a[1],tx:a[0],ty:a[1],tag:t.tag};draw()}
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function draw(){const s=$('scope'),W=s.clientWidth,H=s.clientHeight;if(!W||!S)return;let h='';const cur=turn();
 if(S.mode=='live'){const z=Math.min(W,H)/2/62,cx=W/2,cy=H/2,now=Date.now();
  for(const r of[20,40,60,80])h+=`<circle cx="${cx}" cy="${cy}" r="${r*z}" fill="none" stroke="#40565c"/><text x="${cx+3}" y="${cy-r*z+14}" fill="#7f989c">${r} km</text>`;
  for(const[a,b]of[[0,2],[1,3]]){const p=xy(RWY[a].lat,RWY[a].lon),q=xy(RWY[b].lat,RWY[b].lon);h+=`<line x1="${cx+p[0]*z}" y1="${cy-p[1]*z}" x2="${cx+q[0]*z}" y2="${cy-q[1]*z}" stroke="#f1f5f3" stroke-width="3"/>`}
  for(const p of planes){const dt=p.gnd||p.trk==null?0:Math.min(60,(now-p.at)/1000),d=p.gs*1.852/3600*dt,a=(p.trk||0)*Math.PI/180,[x0,y0]=xy(p.lat,p.lon),x=cx+(x0+Math.sin(a)*d)*z,y=cy-(y0+Math.cos(a)*d)*z;if(x<-5||x>W+5||y<-5||y>H+5)continue;
   const on=cur&&cur.hex==p.hex,far=p.alt>24000,c=on?'#fff':far?'#7f989c':p.vs>300?'#a8d4f0':'#f7d865',rt=x>W-90,l=p.gs*z*.018;if(p.gnd&&!on){h+=`<rect x="${x-2}" y="${y-2}" width="4" height="4" fill="${c}"/>`;continue}
   h+=`<line x1="${x}" y1="${y}" x2="${x+Math.sin(a)*l}" y2="${y-Math.cos(a)*l}" stroke="${c}"/><rect x="${x-4}" y="${y-4}" width="8" height="8" fill="${c}"/>${on?`<circle cx="${x}" cy="${y}" r="13" fill="none" stroke="#f0522b" stroke-width="3"/>`:''}`;
   if(!far||on)h+=`<text x="${rt?x-12:x+12}" y="${y-5}" fill="${c}" ${rt?'text-anchor="end"':''}>${esc(p.code)}</text><text x="${rt?x-12:x+12}" y="${y+10}" fill="#dfe8e6" ${rt?'text-anchor="end"':''}>${p.gnd?'földön':three(p.alt/100)+(p.vs>300?'↑':p.vs<-300?'↓':'')+' '+Math.round(p.gs)} ${esc(p.type)}</text>`}
  s.innerHTML=h;return}
 const z=Math.min(W,H)/210*(S.mode=='twr'?2:1),cx=W*.5,cy=S.mode=='twr'?H*.46:H*.4,X=x=>cx+x*z,Y=y=>cy+y*z,L=(a,b,c,d,o)=>`<line x1="${X(a)}" y1="${Y(b)}" x2="${X(c)}" y2="${Y(d)}" ${o}/>`;
 for(const r of[30,60,90,120])h+=`<circle cx="${cx}" cy="${cy}" r="${r*z}" fill="none" stroke="#40565c"/>`;
 h+=L(0,0,76.6,64.3,'stroke="#7f989c" stroke-dasharray="7 6"')+L(0,0,-11,-9.2,'stroke="#f1f5f3" stroke-width="4"')+L(-3,6,-14,-3.2,'stroke="#f1f5f3" stroke-width="4"');
 h+=`<text x="${X(3)}" y="${Y(-3)}" fill="#b4c5c6">31R</text><text x="${X(-4)}" y="${Y(6)+15}" fill="#b4c5c6" text-anchor="end">31L</text>`;
 for(const k in pos){const p=pos[k],f=S.fl[k],on=cur&&cur.fl==k,x=X(p.x),y=Y(p.y),c=f.dep?'#a8d4f0':'#f7d865',rt=x>W-100||f.dep,lx=rt?x-16:x+16;
  h+=`<g>${on?`<circle cx="${x}" cy="${y}" r="13" fill="none" stroke="#f0522b" stroke-width="3"/>`:''}<rect x="${x-5}" y="${y-5}" width="10" height="10" fill="${c}"/><text x="${lx}" y="${y-5}" fill="${c}" ${rt?'text-anchor="end"':''}>${f.code}</text><text x="${lx}" y="${y+10}" fill="#f1f5f3" ${rt?'text-anchor="end"':''}>${p.tag}</text></g>`}
 s.innerHTML=h}
let tick=0;const anim=setInterval(()=>{if(S.mode=='live'){if(++tick%8==0)draw();return}let mv=false;for(const k in pos){const p=pos[k],dx=p.tx-p.x,dy=p.ty-p.y,d=Math.hypot(dx,dy);if(d>.4){const q=Math.min(d,Math.max(.7,d*.08));p.x+=dx/d*q;p.y+=dy/d*q;mv=true}else if(p.out){delete pos[k];mv=true}}if(mv)draw()},120);
const ro=new ResizeObserver(draw);ro.observe($('scope'));

S=load();if(!S||S.mode=='ai'||(S.mode!='live'&&!turn()))fresh('app');else{if(S.mode=='live'){S.turns=[];startFeed()}drawLog();showSay();info();resetPlanes();preload()}
ui('idle');if(!SR)note('Ebben az alkalmazásban nincs beszédfelismerés. Telefonon a Chrome böngészőben nyisd meg.');
const use=n=>{try{return Promise.resolve(self.claude?.use?.(n)).catch(()=>null)}catch{return Promise.resolve(null)}};
use('tts').then(t=>{ttsC=t||null});
use('sample').then(s=>{sample=s||null;document.querySelector('[data-m=ai]').hidden=!s});
}
