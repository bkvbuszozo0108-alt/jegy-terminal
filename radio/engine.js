// Mondatok, kiejtés és felismerés. A felület az index.html-ben van.
const DIG = ['zero','one','two','three','four','five','six','seven','eight','nine'];
const say = s => String(s).split('').map(c => c === '.' ? 'decimal' : DIG[c]).join(' ');

if (typeof require !== 'undefined' && typeof NATO === 'undefined') Object.assign(globalThis, require('./live-words.js'));
// Állandó pilóták: mindegyikhez kész hangfájl tartozik (voice/<kód>.mp3, voice/index.json)
// [hívónév, radarkód, szám, nem, jellemzés, sebesség, utasszám, vészhelyzet, stílus]
const E1=['engine failure','hajtóműhiba'],E2=['smoke in the cabin','füst az utastérben'],E3=['hydraulic failure','hidraulikahiba'];
const ROSTER=[
['Wizzair','WZZ','2374','f','fiatal, pörgős',180,'164',E1,''],['Wizzair','WZZ','618','m','mély, nyugodt kapitány',190,'171',E3,''],
['Ryanair','RYR','5147','m','siető, brit',200,'148',E1,''],['Ryanair','RYR','72','f','határozott, brit',180,'156',E2,''],
['Lufthansa','DLH','1346','m','higgadt, mély',180,'132',E3,''],['Lufthansa','DLH','1678','f','nyugodt, pontos',190,'119',E1,''],
['Speedbird','BAW','870','m','idős brit kapitány',180,'141',E2,'t'],['Speedbird','BAW','86','f','elegáns brit',190,'127',E3,''],
['Emirates','UAE','111','m','öblös, lassú',180,'178',E1,''],['Emirates','UAE','112','f','lágy, udvarias',190,'169',E2,'t'],
['Turkish','THY','1037','m','erős akcentus, zajos rádió',200,'153',E3,''],['Turkish','THY','1035','f','akcentusos, gyors',180,'147',E1,''],
['KLM','KLM','1975','m','barátságos',180,'122',E2,'t'],['KLM','KLM','1981','f','vidám, magas',190,'118',E1,''],
['Airfrans','AFR','1194','f','francia akcentus',180,'134',E3,''],['Airfrans','AFR','1895','m','laza, akcentusos',190,'139',E1,'u'],
['Qatari','QTR','199','m','rekedtes, recsegő rádió',180,'176',E2,''],['Qatari','QTR','201','f','halk, mélyebb',190,'162',E3,''],
['Swiss','SWR','2254','f','pontos, gyors',190,'113',E1,''],['Swiss','SWR','2250','m','fiatal másodpilóta',180,'121',E3,'u'],
['Finnair','FIN','752','m','szűkszavú, mély',190,'109',E1,''],['Finnair','FIN','751','f','nyugodt, lágy',180,'117',E2,''],
['Austrian','AUA','719','m','derűs',180,'98',E3,'t'],['Austrian','AUA','723','f','akcentusos, kedves',190,'104',E1,'t']
].map(([n,c,num,g,desc,spd,pob,cause,st],i)=>({id:c+num,n,code:c+num,num,g,desc:(g==='f'?'Női hang, ':'Férfi hang, ')+desc,spd,pob,cause,st,v:i,cs:n+' '+say(num)}));
const QNHS=[1009,1013,1018,1024];

const PH = {zero:'zíró',one:'van',two:'tú',three:'trí',four:'fóer',five:'fájf',six:'sziksz',seven:'szeven',eight:'éjt',nine:'nájner',decimal:'deszimöl',thousand:'tauzend',
wizzair:'vizer',ryanair:'rájener',lufthansa:'lufthanza',speedbird:'szpídbörd',emirates:'emirec',turkish:'törkis',klm:'kéj-el-em',airfrans:'erfransz',qatari:'katári',swiss:'szvisz',finnair:'finner',austrian:'ósztrien',
budapest:'budapest',approach:'öprócs',tower:'tauer',ground:'graund',radar:'rédár',contact:'kontakt',good:'gud',morning:'mórning',afternoon:'áfternún',evening:'ívning',goodbye:'gudbáj',flight:'flájt',level:'level',
descend:'diszend',climb:'klájm',to:'tu',altitude:'eltitúd',feet:'fít',qnh:'kjú-en-éjcs',expect:'ikszpekt',ils:'áj-el-esz',runway:'ránvéj',right:'rájt',left:'left',reduce:'ridjúsz',speed:'szpíd',knots:'nac',
turn:'törn',heading:'heding',cleared:'klírd',report:'ripórt',established:'iszteblist',continue:'kontinyú',number:'nambör',wind:'vind',degrees:'digríz',land:'lend',vacate:'vökéjt',line:'lájn',up:'ap',and:'end',wait:'vét',
for:'for','take-off':'ték-of',roger:'rodzsör',mayday:'médé',persons:'pörszönz',on:'on',board:'bórd',fuel:'fjúel',remaining:'riméning',emergency:'imördzsenszi',services:'szörviszíz',are:'ár',ready:'redi',traffic:'trefik',in:'in',progress:'prógresz',the:'dö',stop:'sztop'};
const key = w => w.toLowerCase().replace(/[.,]/g, '');
const phon = t => t.split(' ').map(w => { const p = PH[key(w)] || w, e = (w.match(/[.,]$/) || [''])[0]; return (/^[A-Z]/.test(w) && !/^(KLM|QNH|ILS)/.test(w) ? p[0].toUpperCase() + p.slice(1) : p) + e; }).join(' ');

// Beszédfelismerő szövegének egységesítése
const SAME = {to:'two',too:'two',for:'four',fore:'four',won:'one',tree:'three',niner:'nine',fife:'five',oh:'zero',o:'zero',point:'decimal',dot:'decimal',write:'right',nots:'knots',not:'knots',knot:'knots',clear:'cleared',fit:'feet',feed:'feet',when:'wind',win:'wind',degree:'degrees',lined:'line',weight:'wait',descent:'descend',approached:'approach',levels:'level',bye:'goodbye',establish:'established',service:'services'};
function norm(t) {
  t = ' ' + t.toLowerCase().replace(/(\d),(\d{3})/g, '$1$2').replace(/take[- ]?off/g, 'takeoff').replace(/x-ray/g, 'xray') + ' ';
  [[/wh?iz+ ?air|vizz? ?air|wizard/g,'wizzair'],[/ryan ?air|brian air/g,'ryanair'],[/air ?fran(ce|s)/g,'airfrans'],[/speed ?bird/g,'speedbird'],[/fin+ ?air/g,'finnair'],[/k\.? ?l\.? ?m\b\.?/g,'klm'],[/q\.? ?n\.? ?h\b\.?/g,'qnh'],[/\bi\.? ?l\.? ?s\b\.?/g,'ils'],[/run ?way/g,'runway'],[/good ?bye/g,'goodbye'],[/may ?day/g,'mayday'],[/°/g,' degrees ']].forEach(([a, b]) => t = t.replace(a, b));
  t = t.replace(/\balpha\b/g, 'alfa').replace(/\bjuliet\b/g, 'juliett').replace(/\bx[- ]?ray\b/g, 'xray').replace(/(\d) ?([a-z]{1,2})(?= )/g, (m, d, l) => /^(to|at|an|am|is|up|in|on|ft|kt|or|of)$/.test(l) ? m : d + ' ' + l.split('').map(c => NATO[c.toUpperCase()].toLowerCase().replace('-', '')).join(' '));
  t = t.replace(/(\d+)000\b/g, (m, a) => ' ' + a.split('').map(c => DIG[c]).join(' ') + ' thousand ').replace(/(\d)\.(?=\d)/g, '$1 decimal ').replace(/\d/g, c => ' ' + DIG[c] + ' ');
  return t.replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean).map(w => SAME[w] || w);
}
// Leghosszabb közös részsorozat: melyik kiírt szó hangzott el
function match(expected, heard) {
  const a = expected.split(' ').map(w => norm(w)[0] || ''), b = norm(heard), n = a.length, m = b.length;
  const T = Array.from({length: n + 1}, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? T[i+1][j+1] + 1 : Math.max(T[i+1][j], T[i][j+1]);
  const marks = Array(n).fill(false); let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) { marks[i++] = true; j++; } else if (T[i+1][j] >= T[i][j+1]) i++; else j++; }
  return { marks, score: T[0][0] / n };
}

const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
function makeRound(mode, who = 'mix', force) {
  const w = { wind: 290 + rnd(6) * 10, kt: 5 + rnd(5), qi: rnd(4) }; w.qnh = QNHS[w.qi];
  const hr = new Date().getHours(), gd = hr < 12 ? 'good morning' : hr < 18 ? 'good afternoon' : 'good evening';
  const sh = a => a.sort(() => Math.random() - .5), F = sh(ROSTER.filter(x => x.g === 'f')), M = sh(ROSTER.filter(x => x.g === 'm'));
  const pool = who === 'f' ? F : who === 'm' ? M : (rnd(2) ? [F, M] : [M, F]).reduce((a, b) => a.flatMap((x, i) => [x, b[i]]));
  const mk = dep => ({ ...(force || pool.shift()), dep });
  const WIND = `wind ${say(w.wind)} degrees, ${say(w.kt)} knots`, WH = `szél ${w.wind} fok, ${w.kt} csomó`;
  const R = 'runway three one right', Lf = 'runway three one left', Q = `QNH ${say(w.qnh)}`;
  // k: a hangfájl kulcsa; +c bejelentkezés, +b visszaolvasás
  const f = (k, fl, call, callHu, sayT, hu, back, at, after, tag, last) => {
    let b = `${back}, ${fl.cs}.`.replace(/^./, c => c.toUpperCase());
    if (fl.st === 'u' && /0$/.test(k)) b = 'Uh, ' + b[0].toLowerCase() + b.slice(1);
    if (fl.st === 't' && !/thank you/.test(b)) b = b.replace(/\.$/, ', thank you.');
    return { cid: k + 'c', bid: k + 'b' + (/QNH/.test(back) ? w.qi : ''), pid: fl.id, desc: fl.desc, g: fl.g, call, callHu, say: `${fl.cs}, ${sayT}.`, hu, back: b, at, after, tag, last, dep: fl.dep, label: fl.code, cs: fl.cs, v: fl.v };
  };

  const arrApp = a => { const spd = a.spd; return [
    f('a0', a, `Budapest Approach, good day, ${a.cs}, descending flight level one two zero, information Bravo.`, `Budapest Approach, jó napot, süllyedünk a 120-as repülési szintre, Bravo információ megvan.`, `Budapest Approach, ${gd}, radar contact, descend to altitude four thousand feet, ${Q}, expect ILS approach ${R}`, `Radaron látom, süllyedjen 4000 lábra, QNH ${w.qnh}, ILS megközelítésre számítson a 31 jobb pályára.`, `Descend to altitude four thousand feet, ${Q}, expecting ILS ${R}`, [-32,90], [-6,90], '120 ↓', 0),
    f('a1', a, null, '', `reduce speed ${say(spd)} knots`, `Csökkentse a sebességet ${spd} csomóra.`, `Reducing speed ${say(spd)} knots`, [14,90], [30,86], `060 ${spd}`, 0),
    f('a2', a, null, '', `turn left heading three four zero, cleared ILS approach ${R}, report established`, 'Forduljon balra 340-es irányra, ILS megközelítés engedélyezve a 31 jobb pályára, jelentse, ha rajta van.', `Left heading three four zero, cleared ILS approach ${R}, wilco`, [56,74], [52,58], '040 ' + spd, 0),
    f('a3', a, `${a.cs}, established ILS ${R}.`, 'Rajta vagyunk az ILS-en, 31 jobb pálya.', 'contact Budapest Tower, one one eight decimal one, goodbye', 'Hívja a budapesti tornyot a 118,1-en, viszhall.', 'One one eight decimal one, goodbye', [46,38.6], [30,25], '030 160', 1)]; };
  const depApp = a => [
    f('d0', a, `Budapest Approach, good day, ${a.cs}, passing two thousand feet, climbing to altitude four thousand feet.`, `Jó napot, 2000 lábon megyünk át, 4000 lábra emelkedünk.`, 'Budapest Approach, radar contact, climb to flight level one six zero', 'Radaron látom, emelkedjen a 160-as repülési szintre.', 'Climbing flight level one six zero', [-34,-29], [-48,-34], '020 ↑', 0),
    f('d1', a, `${a.cs}, passing flight level one four zero.`, 'Átmegyünk a 140-es szinten.', 'contact Budapest Radar, one three three decimal two, goodbye', 'Hívja a Budapest Radart a 133,2-n, viszhall.', 'One three three decimal two, goodbye', [-62,-36], [-95,-40], '140 ↑', 1)];
  const arrTwr = a => [
    f('t0', a, `Budapest Tower, good day, ${a.cs}, ILS ${R}.`, `Budapest torony, jó napot, ILS-en vagyunk a 31 jobb pályára.`, `Budapest Tower, ${gd}, continue approach, ${WIND}`, `Folytassa a megközelítést, ${WH}.`, 'Continue approach', [32,26.9], [22,18.5], '018 150', 0),
    f('t1', a, `${a.cs}, short final ${R}.`, 'Rövid egyenesen vagyunk, 31 jobb pálya.', `${WIND}, ${R}, cleared to land`, `${WH[0].toUpperCase() + WH.slice(1)}, 31 jobb pálya, leszállás engedélyezve.`, `Cleared to land ${R}`, [12,10], [1,.8], '006 140', 0),
    f('t2', a, null, '', 'vacate left, contact Budapest Ground, one two one decimal nine, goodbye', 'Hagyja el balra a pályát, hívja a gurítót a 121,9-en, viszhall.', 'Vacating left, one two one decimal nine, goodbye', [-9,-7.5], [-15,-2], 'földön', 1)];
  const depTwr = a => [
    f('o0', a, `Budapest Tower, good day, ${a.cs}, holding point ${Lf}, ready for departure.`, `Budapest torony, jó napot, a 31 bal pálya várópontján, indulásra készen.`, `Budapest Tower, ${gd}, ${Lf}, line up and wait`, 'Guruljon fel a 31 bal pályára és várjon.', `Line up and wait ${Lf}`, [0,11], [-3.4,5.7], 'várópont', 0),
    f('o1', a, `${a.cs}, lined up ${Lf}.`, 'Felálltunk a 31 bal pályára.', `${WIND}, ${Lf}, cleared for take-off`, `${WH[0].toUpperCase() + WH.slice(1)}, 31 bal pálya, felszállás engedélyezve.`, `Cleared for take-off ${Lf}`, [-3.4,5.7], [-14,-3.2], 'pályán', 0),
    f('o2', a, `${a.cs}, airborne, passing one thousand feet.`, 'A levegőben vagyunk, 1000 lábon megyünk át.', 'contact Budapest Approach, one two nine decimal seven, goodbye', 'Hívja a Budapest Approachot a 129,7-en, viszhall.', 'One two nine decimal seven, goodbye', [-26,-13], [-60,-41], '010 ↑', 1)];

  if (mode === 'ai') { const a = mk(false), t = arrApp(a)[0]; t.fl = 0; return { mode, w, i: 0, sc: [], log: [], hist: [], first: t.call, fl: [a], turns: [t] }; }
  let fl, st, order;
  if (mode === 'twr') { fl = [mk(false), mk(true), mk(false), mk(true)]; st = [arrTwr(fl[0]), depTwr(fl[1]), arrTwr(fl[2]), depTwr(fl[3])]; order = '00 10 01 11 02 20 12 30 21 31 22 32'; }
  else if (mode === 'sos') {
    fl = [mk(false), mk(false)]; const [m, b] = fl, pob = m.pob, cause = m.cause;
    st = [[
      f('s0', m, `Mayday, mayday, mayday, Budapest Approach, ${m.cs}, ${cause[0]}, request immediate landing.`, `Mayday! ${cause[1][0].toUpperCase() + cause[1].slice(1)}, azonnali leszállást kérünk.`, 'roger mayday, descend to altitude four thousand feet, report persons on board and fuel remaining', 'Mayday véve, süllyedjen 4000 lábra, jelentse a fedélzeten lévők számát és a maradék üzemanyagot.', `Descend to altitude four thousand feet, ${say(pob)} persons on board, fuel two hours`, [20,90], [44,86], 'MAYDAY', 0),
      f('s1', m, null, '', `turn left heading three four zero, cleared ILS approach ${R}, emergency services are ready`, 'Forduljon balra 340-es irányra, ILS megközelítés engedélyezve a 31 jobb pályára, a mentőegységek készen állnak.', `Left heading three four zero, cleared ILS approach ${R}, thank you`, [56,74], [46,38.6], 'MAYDAY', 0),
      f('s2', m, `${m.cs}, established ILS ${R}.`, 'Rajta vagyunk az ILS-en, 31 jobb pálya.', `${WIND}, ${R}, cleared to land`, `${WH[0].toUpperCase() + WH.slice(1)}, 31 jobb pálya, leszállás engedélyezve.`, `Cleared to land ${R}`, [30,25], [3,2.5], 'MAYDAY', 0),
      f('s3', m, `${m.cs}, landed safely, stopping on the runway.`, 'Rendben leszálltunk, megállunk a pályán.', 'roger, stop on the runway, emergency services are on the runway', 'Értettem, álljon meg a pályán, a mentőegységek a pályán vannak.', 'Stopping on the runway, thank you for your help', [-8,-6.7], [-11,-9.2], 'földön', 0)
    ], [
      f('r0', b, `Budapest Approach, good day, ${b.cs}, altitude four thousand feet, inbound ILS ${R}.`, `Jó napot, 4000 lábon közeledünk a 31 jobb pályához.`, 'turn right heading one two zero, climb to altitude five thousand feet, emergency traffic in progress', 'Forduljon jobbra 120-as irányra, emelkedjen 5000 lábra, vészhelyzetben lévő gép van előttünk.', 'Right heading one two zero, climbing to altitude five thousand feet', [55,46], [84,60], '040', 0),
      f('r1', b, null, '', 'expect ILS approach runway three one left, number one, reduce speed one eight zero knots', 'ILS megközelítésre számítson a 31 bal pályára, első a sorban, csökkentse a sebességet 180 csomóra.', 'Expecting ILS runway three one left, reducing speed one eight zero knots', [90,68], [78,78], '050 180', 1)]];
    order = '00 10 01 02 03 11';
  } else { mode = 'app'; fl = [mk(false), mk(false), mk(true)]; st = [arrApp(fl[0]), arrApp(fl[1]), depApp(fl[2])]; order = '00 01 10 02 20 03 11 21 12 13'; }
  const turns = order.split(' ').map(o => ({ ...st[o[0]][o[1]], fl: +o[0] }));
  return { mode, w, i: 0, sc: [], log: [], turns, fl };
}
if (typeof module !== 'undefined') module.exports = { DIG, say, ROSTER, QNHS, makeRound, phon, PH, key, match, norm };
