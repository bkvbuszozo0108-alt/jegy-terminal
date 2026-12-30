// Élő forgalom: valós gépek (FlyItalyADSB) és valós budapesti METAR (VATSIM METAR-szolgáltatás)
const LHBP = { lat: 47.437, lon: 19.2655 }, KX = 75.3, KY = 111.2;
const RWY = [
  { id: '31R', w: 'three one right', crs: 312, nom: 310, lat: 47.423, lon: 19.2939, vac: 'left' },
  { id: '31L', w: 'three one left', crs: 312, nom: 310, lat: 47.4305, lon: 19.2502, vac: 'right' },
  { id: '13L', w: 'one three left', crs: 132, nom: 130, lat: 47.4454, lon: 19.2575, vac: 'right' },
  { id: '13R', w: 'one three right', crs: 132, nom: 130, lat: 47.4487, lon: 19.2208, vac: 'left' }];
const xy = (lat, lon) => [(lon - LHBP.lon) * KX, (lat - LHBP.lat) * KY];
const adiff = (a, b) => ((a - b + 540) % 360) - 180;
const three = n => String(Math.round(n)).padStart(3, '0');
const say3 = n => say(three(n));

function parseMetar(m) {
  const w = m.match(/\b(\d{3}|VRB)(\d{2,3})(?:G\d+)?KT/), q = m.match(/\bQ(\d{4})/);
  return { wind: w ? (w[1] === 'VRB' || w[1] === '000' ? 360 : +w[1]) : 310, kt: w ? +w[2] : 0, qnh: q ? +q[1] : 1013, raw: m.trim() };
}
// Rádiós hívónév: légitársaság + számok és NATO betűk; ismeretlennél minden betűzve
function spoken(code) {
  const a = AIR[code.slice(0, 3)], rest = (a && /\d/.test(code) ? code.slice(3) : code).split('').filter(c => /[A-Z0-9]/.test(c)).map(c => NATO[c] || DIG[c]).join(' ');
  return a && /\d/.test(code) ? a + ' ' + rest : rest;
}
// Hol jár a gép a pályához képest: along = km a küszöbig, off = oldalirányú eltérés (jobbra +)
function rel(p, r) {
  const [x, y] = xy(p.lat, p.lon), [tx, ty] = xy(r.lat, r.lon), c = r.crs * Math.PI / 180, ux = Math.sin(c), uy = Math.cos(c), dx = x - tx, dy = y - ty;
  return { along: -(dx * ux + dy * uy), off: dx * uy - dy * ux };
}
function clean(a, now) {
  const lat = +a.lat, lon = +a.lon, code = String(a.flight || a.r || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!isFinite(lat) || !isFinite(lon) || a.lat == null || code.length < 3 || (a.seen_pos || 0) > 40) return null;
  const gnd = a.alt_baro === 'ground', [x, y] = xy(lat, lon);
  return { hex: String(a.hex || code), code, type: String(a.t || ''), lat, lon, gnd, alt: gnd ? 0 : +(a.alt_baro ?? a.alt_geom) || 0, gs: +a.gs || 0, trk: a.track == null ? null : +a.track, vs: +(a.baro_rate ?? a.geom_rate) || 0, dist: Math.hypot(x, y), at: now - (a.seen_pos || 0) * 1000 };
}
function inUse(list, w) {
  let n = 0; for (const p of list) if (!p.gnd && p.alt < 5000 && p.trk != null) { const r = finalOn(p); if (r) n += r.nom === 310 ? 1 : -1; }
  const d31 = n ? n > 0 : w.kt < 3 || Math.cos((w.wind - 310) * Math.PI / 180) >= 0;
  return { arr: RWY[d31 ? 0 : 3], dep: RWY[d31 ? 1 : 2] };
}
function finalOn(p) {
  let best = null; for (const r of RWY) { const q = rel(p, r); if (q.along > .2 && q.along < 26 && Math.abs(q.off) < .7 + q.along * .05 && Math.abs(adiff(p.trk, r.crs)) < 16 && (!best || Math.abs(q.off) < Math.abs(best.q.off))) best = { ...r, q }; }
  return best;
}
// Melyik valós helyzetben van a gép
function phaseOf(p, use) {
  if (p.gnd) {
    for (const r of RWY) { const q = rel(p, r); if (r.nom === use.dep.nom && q.along > -.45 && q.along < .25 && Math.abs(q.off) < .35 && p.gs < 40) return { k: 'gnd', r }; }
    return p.gs > 25 ? { k: 'roll', r: use.arr } : null;
  }
  if (p.trk == null) return null;
  const [x, y] = xy(p.lat, p.lon), toward = Math.abs(adiff(Math.atan2(-x, -y) * 180 / Math.PI, p.trk)) < 70;
  const f = p.alt < 6000 && p.vs < 400 ? finalOn(p) : null;
  if (f) return { k: f.q.along < 11 ? 'twr' : 'fin', r: f };
  if (p.vs > 400 && p.alt < p.dist * 700 + 4000 && p.dist < 90) { if (p.alt < 9000) return { k: 'dep1' }; if (p.alt < 26000 && !toward) return { k: 'dep2' }; }
  if (p.vs < 300 && p.alt <= 7000 && p.alt > 1200 && p.dist < 50) return { k: 'apr', r: use.arr };
  if (p.vs < -400 && toward && p.alt < p.dist * 260 + 8000) return { k: 'arr', r: use.arr };
  if (p.alt > 24000) return { k: 'over' };
  return null;
}
const ORDER = ['twr', 'gnd', 'roll', 'fin', 'apr', 'dep1', 'arr', 'dep2', 'over'];
function liveTurn(p, ph, w) {
  const cs = spoken(p.code), hr = new Date().getHours(), gd = GD[hr < 12 ? 0 : hr < 18 ? 1 : 2], r = ph.r, R = r && r.w, Rh = r && r.id;
  const fl = Math.max(10, Math.round(p.alt / 1000) * 10), FL = say3(fl), th = Math.max(1, Math.min(9, Math.round(p.alt / 1000))), T = say(th), Q = `QNH ${say(w.qnh)}`;
  const kt = say(w.kt), W = `wind ${say3(w.wind || 360)} degrees, ${kt} knots`, Wh = `szél ${three(w.wind || 360)} fok, ${w.kt} csomó`;
  let call, ch, s, hu, back;
  switch (ph.k) {
    case 'over': call = `Budapest Radar, good day, ${cs}, maintaining flight level ${FL}.`; ch = `Jó napot, a ${three(fl)}-as repülési szintet tartjuk.`; s = `Budapest Radar, ${gd}, radar contact, maintain flight level ${FL}`; hu = `Radaron látom, tartsa a ${three(fl)}-as repülési szintet.`; back = `Maintain flight level ${FL}`; break;
    case 'arr': call = `Budapest Approach, good day, ${cs}, passing flight level ${FL}, inbound.`; ch = `Jó napot, a ${three(fl)}-as szinten megyünk át, közeledünk.`; s = `Budapest Approach, ${gd}, radar contact, descend to altitude four thousand feet, ${Q}, expect ILS approach runway ${R}`; hu = `Radaron látom, süllyedjen 4000 lábra, QNH ${w.qnh}, ILS megközelítésre számítson a ${Rh} pályára.`; back = `Descend to altitude four thousand feet, ${Q}, expecting ILS runway ${R}`; break;
    case 'apr': { const q = rel(p, r), h = (r.nom + (q.off > 0 ? -30 : 30) + 360) % 360 || 360, d = adiff(h, p.trk - 6) >= 0 ? 'right' : 'left';
      call = `${cs}, passing ${T} thousand feet, inbound.`; ch = `${th}000 láb körül járunk, közeledünk.`; s = `turn ${d} heading ${say3(h)}, cleared ILS approach runway ${R}, report established`; hu = `Forduljon ${d === 'left' ? 'balra' : 'jobbra'} ${three(h)}-as irányra, ILS megközelítés engedélyezve a ${Rh} pályára, jelentse, ha rajta van.`; back = `${d} heading ${say3(h)}, cleared ILS approach runway ${R}, wilco`; break; }
    case 'fin': call = `${cs}, established ILS runway ${R}.`; ch = `Rajta vagyunk az ILS-en, ${Rh} pálya.`; s = 'contact Budapest Tower, one one eight decimal one, goodbye'; hu = 'Hívja a budapesti tornyot a 118,1-en, viszhall.'; back = 'One one eight decimal one, goodbye'; break;
    case 'twr': call = `Budapest Tower, good day, ${cs}, short final runway ${R}.`; ch = `Jó napot, végső egyenesen vagyunk, ${Rh} pálya.`; s = `${W}, runway ${R}, cleared to land`; hu = `${Wh[0].toUpperCase() + Wh.slice(1)}, ${Rh} pálya, leszállás engedélyezve.`; back = `Cleared to land runway ${R}`; break;
    case 'roll': s = `vacate ${r.vac}, contact Budapest Ground, one two one decimal nine, goodbye`; hu = `Hagyja el ${r.vac === 'left' ? 'balra' : 'jobbra'} a pályát, hívja a gurítót a 121,9-en, viszhall.`; back = 'Vacating the runway, one two one decimal nine, goodbye'; break;
    case 'gnd': call = `Budapest Tower, good day, ${cs}, holding point runway ${R}, ready for departure.`; ch = `Jó napot, a ${Rh} pályánál vagyunk, indulásra készen.`; s = `${W}, runway ${R}, cleared for take-off`; hu = `${Wh[0].toUpperCase() + Wh.slice(1)}, ${Rh} pálya, felszállás engedélyezve.`; back = `Cleared for take-off runway ${R}`; break;
    case 'dep1': call = `Budapest Approach, good day, ${cs}, passing ${T} thousand feet, climbing.`; ch = `Jó napot, ${th}000 láb körül emelkedünk.`; s = `Budapest Approach, ${gd}, radar contact, climb to flight level one nine zero`; hu = 'Radaron látom, emelkedjen a 190-es repülési szintre.'; back = 'Climbing flight level one nine zero'; break;
    case 'dep2': call = `${cs}, passing flight level ${FL}.`; ch = `A ${three(fl)}-as szinten megyünk át.`; s = 'contact Budapest Radar, one three three decimal two, goodbye'; hu = 'Hívja a Budapest Radart a 133,2-n, viszhall.'; back = 'One three three decimal two, goodbye'; break;
  }
  let h = 0; for (const c of p.hex) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { live: true, hex: p.hex, k: ph.k, call: call || null, callHu: ch || '', say: `${cs}, ${s}.`, hu, back: `${back}, ${cs}.`.replace(/^./, c => c.toUpperCase()), label: p.code, cs, v: h, dep: ['gnd', 'dep1', 'dep2'].includes(ph.k) };
}
Object.assign(PH, { alfa:'alfa',bravo:'brávó',charlie:'csárli',delta:'delta',echo:'ekó',foxtrot:'foxtrot',golf:'golf',hotel:'hótel',india:'india',juliett:'dzsúliet',kilo:'kíló',lima:'líma',mike:'májk',november:'novembör',oscar:'oszkár',papa:'papá',quebec:'kebek',romeo:'rómió',sierra:'sziera',tango:'tengó',uniform:'júniform',victor:'viktor',whiskey:'viszki','x-ray':'exréj',yankee:'jenki',zulu:'zúlú',maintain:'méntén',
  wizz:'viz',go:'gó',malta:'málta',sky:'szkáj',bluemax:'blúmeksz',blue:'blú',med:'med',lauda:'lauda',hansaline:'hanzalájn',eurowings:'júrovingz',beeline:'bílájn',transavia:'trenzévia',easy:'ízi',alpine:'elpájn',channex:'csenneksz',sunturk:'szantörk',sunexpress:'szanikszpressz',skydubai:'szkájdubáj',etihad:'etihád',el:'el',al:'al',lot:'lot',scandinavian:'szkendinévien',nordic:'nórdik',red:'red',nose:'nóz',iberia:'ájbíria',iberexpress:'ájbirikszpressz',vueling:'vveling',air:'er',portugal:'pórcsugal',itarrow:'íteró',aegean:'idzsíen',tarom:'tarom',serbia:'szörbia',china:'csájna',eastern:'ísztörn',southern:'szadörn',korean:'koríen',egyptair:'ídzsipter',world:'vörld',express:'ikszpressz',eurotrans:'júrotrensz',fedex:'fedeksz',ups:'jú-pí-esz',condor:'kondor',baltic:'bóltik',luxair:'lakszer',fraction:'freksön',jordanian:'dzsórdénien',croatia:'króésa',skytravel:'szkájtrevöl' });
if (typeof module !== 'undefined') module.exports = { clean, inUse, phaseOf, liveTurn, spoken, parseMetar, RWY, ORDER, rel, xy };
