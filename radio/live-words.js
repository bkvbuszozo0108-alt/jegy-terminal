// Az élő mód szókincse: légitársaságok rádiós hívóneve, betűk, és a pilóták kész mondatdarabjai.
const AIR = {WZZ:'Wizzair',WUK:'Wizz Go',WMT:'Wizz Malta',WAZ:'Wizz Sky',RYR:'Ryanair',RUK:'Bluemax',MAY:'Blue Med',LDA:'Lauda',DLH:'Lufthansa',CLH:'Hansaline',EWG:'Eurowings',SWR:'Swiss',AUA:'Austrian',BEL:'Beeline',KLM:'KLM',AFR:'Airfrans',TRA:'Transavia',BAW:'Speedbird',EZY:'Easy',EJU:'Alpine',EXS:'Channex',THY:'Turkish',PGT:'Sunturk',SXS:'Sunexpress',UAE:'Emirates',QTR:'Qatari',FDB:'Skydubai',ETD:'Etihad',ELY:'El Al',LOT:'Lot',FIN:'Finnair',SAS:'Scandinavian',NOZ:'Nordic',NSZ:'Red Nose',IBE:'Iberia',IBS:'Iberexpress',VLG:'Vueling',TAP:'Air Portugal',ITY:'Itarrow',AEE:'Aegean',ROT:'Tarom',ASL:'Air Serbia',CCA:'Air China',CES:'China Eastern',CSN:'China Southern',KAL:'Korean Air',MSR:'Egyptair',DHK:'World Express',BCS:'Eurotrans',FDX:'Fedex',UPS:'UPS',CFG:'Condor',BTI:'Air Baltic',LGL:'Luxair',NJE:'Fraction',RJA:'Jordanian',CTN:'Croatia',TVS:'Skytravel'};
const NATO = {A:'Alfa',B:'Bravo',C:'Charlie',D:'Delta',E:'Echo',F:'Foxtrot',G:'Golf',H:'Hotel',I:'India',J:'Juliett',K:'Kilo',L:'Lima',M:'Mike',N:'November',O:'Oscar',P:'Papa',Q:'Quebec',R:'Romeo',S:'Sierra',T:'Tango',U:'Uniform',V:'Victor',W:'Whiskey',X:'X-ray',Y:'Yankee',Z:'Zulu'};
const RWS = ['three one right','three one left','one three left','one three right'];
const PIECE = [...RWS,'Budapest Approach, good day,','Budapest Tower, good day,','Budapest Radar, good day,','passing','passing flight level','maintaining flight level','maintain flight level','thousand feet,','thousand feet, climbing','inbound','established ILS runway','short final runway','descend to altitude four thousand feet,','QNH','expecting ILS runway','left heading','right heading','cleared ILS approach runway','wilco,','cleared to land runway','cleared for take-off runway','holding point runway','ready for departure','climbing flight level','one one eight decimal one, goodbye,','one three three decimal two, goodbye,','vacating the runway, one two one decimal nine, goodbye,','say again','thank you'];
const GD = ['good morning','good afternoon','good evening'];
// Az irányító hangja (szünetben és a Mondd elő gombnál)
const CTLP = [...RWS,...GD.flatMap(g => [`Budapest Approach, ${g}, radar contact,`,`Budapest Tower, ${g},`,`Budapest Radar, ${g}, radar contact,`]),'Budapest Approach, radar contact,','descend to altitude four thousand feet,','QNH','expect ILS approach runway','reduce speed','knots','turn left heading','turn right heading','cleared ILS approach runway','report established','contact Budapest Tower, one one eight decimal one, goodbye','climb to flight level','contact Budapest Radar, one three three decimal two, goodbye','continue approach,','wind','degrees,','cleared to land','vacate left,','vacate right,','contact Budapest Ground, one two one decimal nine, goodbye','runway','line up and wait','cleared for take-off','contact Budapest Approach, one two nine decimal seven, goodbye','roger mayday,','report persons on board and fuel remaining','emergency services are ready','roger, stop on the runway,','emergency services are on the runway','climb to altitude five thousand feet,','emergency traffic in progress','number one,','maintain flight level','say again'];
const wkey = t => t.toLowerCase().replace(/[.,]/g, '').trim();
// szöveg -> [hangkulcs, szünet utána]; a leghosszabb ismert darabot veszi
function plan(text, has) {
  const w = text.split(/\s+/).filter(Boolean), k = w.map(wkey), out = [];
  for (let i = 0; i < w.length;) {
    let n = Math.min(12, w.length - i), hit = '';
    for (; n > 0; n--) { const s = k.slice(i, i + n).join(' '); hit = (i + n === w.length && has('.' + s)) ? '.' + s : has(s) ? s : ''; if (hit) break; }
    if (!hit) return null;
    i += n; out.push([hit, /[.,]$/.test(w[i-1]) ? .07 : .012]);
  }
  return out;
}
if (typeof module !== 'undefined') module.exports = { AIR, NATO, PIECE, CTLP, wkey, plan };
