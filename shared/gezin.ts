// Gezinsleden: situaties (zwanger, peuter ...) en allergieen, en waar een recept daarmee botst.
// Overgenomen uit de oude Panklaar (app.js v42), zonder AI: vaste regels uit de publieke richtlijnen
// van het Voedingscentrum (aangevuld met RIVM en WHO). Algemene hulp, geen medisch advies.

export const DISCLAIMER = 'Algemene richtlijnen van het Voedingscentrum (aangevuld met RIVM en WHO). Geen persoonlijk medisch advies — overleg bij twijfel met je verloskundige, huisarts, diëtist of het consultatiebureau.';

export const SITUATIES: readonly { id: string; label: string }[] = [
  {id:'pregnant',      label:'Zwanger'},
  {id:'breastfeeding', label:'Borstvoeding'},
  {id:'unborn',        label:'Ongeboren baby'},
  {id:'infant_6_12',   label:'Baby 6–12 mnd'},
  {id:'toddler_1_3',   label:'Peuter 1–3 jaar'},
  {id:'child_4_12',    label:'Kind 4–12 jaar'},
  {id:'none',          label:'Geen bijzonderheden'}
];

/** De veertien wettelijke allergenen, met de woorden waaraan je ze in een recept herkent.
 * Aangevuld t.o.v. de oude app (keuring 5 dec): samenstellingen op -kaas, -pasta, -brood, eier-, mayo, pesto, worcestersaus. */
export const ALLERGENEN: readonly { id: string; label: string; pat: string }[] = [
  {id:'gluten',  label:'Gluten',    pat:'\\p{L}*pasta|\\p{L}*brood|bakmeel|zelfrijzend|volkoren|tarwe|bloem|brood|broodkruim|paneermeel|pasta|spaghetti|penne|macaroni|lasagne|couscous|bulgur|griesmeel|spelt|gerst|rogge|panko|wrap|tortilla|croutons|bier|seitan'},
  {id:'melk',    label:'Melk',      pat:'\\p{L}*kaas|gruy[eè]re|pesto|melk|kaas|boter|roomboter|room|slagroom|yoghurt|kwark|mascarpone|mozzarella|parmezaan|parmezaanse|feta|crème fraîche|creme fraiche|karnemelk|ricotta'},
  {id:'ei',      label:'Ei',        pat:'ei|eier|eieren|mayo|eigeel|eiwit|eidooier|mayonaise|meringue'},
  {id:'pinda',   label:'Pinda',     pat:'pinda|pindas|pindakaas|pindaolie|satésaus|satesaus'},
  {id:'noten',   label:'Noten',     pat:'noot|noten|walnoot|walnoten|amandel|amandelen|hazelnoot|hazelnoten|cashew|cashewnoten|pecan|pistache|macadamia|paranoot|marsepein|notenmix'},
  {id:'soja',    label:'Soja',      pat:'soja|sojasaus|sojamelk|ketjap|tofu|tempeh|edamame|miso'},
  {id:'vis',     label:'Vis',       pat:'worcester\\p{L}*|vis|zalm|tonijn|kabeljauw|forel|haring|makreel|ansjovis|vissaus|surimi|koolvis|pangasius'},
  {id:'schaal',  label:'Schaaldieren', pat:'garnaal|garnalen|kreeft|krab|scampi|langoustine|rivierkreeft'},
  {id:'week',    label:'Weekdieren', pat:'mossel|mosselen|oester|oesters|inktvis|calamari|sint-jakobsschelp|coquille'},
  {id:'sesam',   label:'Sesam',     pat:'sesam|sesamzaad|sesamolie|tahin|tahini|hummus'},
  {id:'selderij',label:'Selderij',  pat:'selderij|bleekselderij|knolselderij|selderijzout'},
  {id:'mosterd', label:'Mosterd',   pat:'mosterd|mosterdzaad|dijon'},
  {id:'lupine',  label:'Lupine',    pat:'lupine|lupinemeel'},
  {id:'sulfiet', label:'Sulfiet',   pat:'sulfiet|sulfieten|gedroogde abrikozen|gedroogde vijgen'}
];

interface Regels {
  src: string;
  avoid: string[];
  limit: string[];
  ok: string[];
  note: string;
}

/** Per situatie: avoid = niet eten, limit = beperken, ok = let op/mag wel. */
export const SITUATIE_REGELS: Record<string, Regels> = {
  pregnant:{ src:'Voedingscentrum — Zwangerschap',
    avoid:[
      'Rauw en niet-doorbakken vlees; rauwe vleeswaren (carpaccio, filet américain, rauwe ham)',
      'Rauwe en gerookte vis, rauwe schaal- en schelpdieren; gerookte/voorverpakte vis alleen goed verhit',
      'Rauwmelkse en zachte schimmelkazen (brie, camembert, blauwaderkaas, feta van rauwe melk)',
      'Rauw ei en gerechten met rauw ei (zelfgemaakte mayonaise, mousse, tiramisu)',
      'Lever en leverproducten (paté, leverworst) — te veel vitamine A',
      'Alcohol' ],
    limit:[
      'Cafeïne: max ± 200 mg per dag (ongeveer 2 koppen koffie)',
      'Roofvis zoals tonijn, zwaardvis en paling — i.v.m. kwik' ],
    ok:[
      'Goed verhit vlees, vis en ei',
      'Gepasteuriseerde en harde kazen',
      'Was rauwe groente en fruit goed (toxoplasmose)' ],
    note:'De bescherming loopt via wat de zwangere eet.' },
  breastfeeding:{ src:'Voedingscentrum — Borstvoeding',
    avoid:[ 'Alcohol (of sterk beperken en timen rond het voeden)' ],
    limit:[
      'Cafeïne: max ± 200–300 mg per dag (kan de baby onrustig maken)',
      'Roofvis (tonijn, zwaardvis, paling) i.v.m. kwik' ],
    ok:[
      'Gevarieerd en volwaardig eten, voldoende vocht',
      'Rauwmelkse kaas en verse vleeswaren mogen weer — minder streng dan tijdens de zwangerschap' ],
    note:'Vitamine D-supplement voor moeder en baby staat los van de recepten.' },
  unborn:{ src:'Voedingscentrum — Zwangerschap',
    avoid:[], limit:[], ok:[],
    note:'Een ongeboren baby eet niet zelf. De bescherming loopt volledig via het dieet van de zwangere — zie de regels bij ‘Zwanger’.' },
  infant_6_12:{ src:'Voedingscentrum — Baby 6–12 maanden',
    avoid:[
      'Honing (pas vanaf 12 maanden i.v.m. botulisme)',
      'Verslikkingsgevaar: hele noten, hele druiven/kersttomaten, harde stukjes — fijnmaken of vermijden',
      'Rauwmelkse kaas en rauw/onvoldoende verhit ei, vlees en vis',
      'Toegevoegd zout en toegevoegde suiker',
      'Rijstdranken als melkvervanger (arseen)' ],
    limit:[
      'Koemelk als drank (kleine hoeveelheden door de pap mag)',
      'Roofvis i.v.m. kwik' ],
    ok:[
      'Zacht, fijngeprakt of in zachte reepjes',
      'Introduceer allergenen (ei, pinda, gluten) juist op tijd en gevarieerd' ],
    note:'' },
  toddler_1_3:{ src:'Voedingscentrum — Peuter 1–3 jaar',
    avoid:[
      'Verslikkingsgevaar: hele noten, hele druiven/kersttomaten, harde snoepjes, stukjes harde rauwe groente — klein snijden of vermijden',
      'Rauwmelkse kaas en rauw/onvoldoende verhit ei, vlees en vis',
      'Zoetstoffen en light-producten' ],
    limit:[
      'Zout: voeg geen zout toe, vermijd sterk gezouten producten (richtlijn max ± 2–3 g/dag)',
      'Toegevoegde suiker',
      'Roofvis (kwik) en rijstdranken (arseen)' ],
    ok:[
      'Honing mag vanaf 12 maanden',
      'Volle zuivel (vet is nodig), klein gesneden en zachte texturen' ],
    note:'' },
  child_4_12:{ src:'Voedingscentrum — Kind 4–12 jaar',
    avoid:[ 'Rauwmelkse kaas en rauw/onvoldoende verhit ei, vlees en vis' ],
    limit:[ 'Zout en toegevoegde suiker', 'Roofvis i.v.m. kwik' ],
    ok:[ 'Zoveel mogelijk mee-eten met het gezin, gevarieerd volgens de Schijf van Vijf' ],
    note:'' },
  none:{ src:'', avoid:[], limit:[], ok:[], note:'Geen bijzondere voedingsregels.' }
};

interface Check {
  id: string;
  pat: string;
  stages: string[];
  warn: string;
  fix: string;
}

/** Waar een recept kan botsen met de situatie van wie mee-eet. */
export const CHECKS: readonly Check[] = [
  {id:'doorbakken', pat:'rood vlees|rosé|rose gebakken|biefstuk|hamburger|gehakt|tartaar|carpaccio|filet américain|rauwe ham|steak|lamsvlees',
   stages:['pregnant'],
   warn:'Vlees dat niet helemaal doorbakken is, wordt tijdens de zwangerschap afgeraden (toxoplasmose).',
   fix:'Bak het vlees helemaal door — geen rode of rosé kern, kern minstens 70 °C.'},
  {id:'rauwevis', pat:'rauwe vis|sushi|sashimi|gerookte zalm|gerookte vis|gerookte forel|haring|oester|mosselen rauw',
   stages:['pregnant','infant_6_12','toddler_1_3'],
   warn:'Rauwe of gerookte vis is af te raden (listeria).',
   fix:'Verhit de vis goed door, of kies verse vis die je gaar bakt.'},
  {id:'kaas', pat:'brie|camembert|blauwader|gorgonzola|roquefort|rauwmelks|rauwe melk|feta',
   stages:['pregnant','infant_6_12','toddler_1_3'],
   warn:'Zachte schimmelkaas en rauwmelkse kaas kunnen listeria bevatten.',
   fix:'Neem een gepasteuriseerde of harde kaas, of verhit de kaas goed mee in het gerecht.'},
  {id:'rauwei', pat:'rauw ei|rauwe eieren|mayonaise|tiramisu|mousse|lopende dooier|zachtgekookt ei',
   stages:['pregnant','infant_6_12','toddler_1_3','child_4_12'],
   warn:'Rauw of half gegaard ei wordt afgeraden (salmonella).',
   fix:'Gaar het ei helemaal door, of gebruik gepasteuriseerd ei.'},
  {id:'lever', pat:'lever|paté|leverworst',
   stages:['pregnant'],
   warn:'Lever en leverproducten bevatten veel vitamine A — niet tijdens de zwangerschap.',
   fix:'Laat de lever weg of vervang hem door gewoon vlees of kip.'},
  {id:'alcohol', pat:'alcohol|witte wijn|rode wijn|wijn|bier|cognac|rum|likeur|sherry|port|calvados',
   stages:['pregnant','breastfeeding','infant_6_12','toddler_1_3','child_4_12'],
   warn:'Er zit alcohol in dit recept.',
   fix:'Vervang de drank door (extra) bouillon of water, of laat de alcohol volledig verdampen voor je verdergaat.'},
  {id:'zout', pat:'zout|zeezout|bouillonblokje|bouillonblokjes|sojasaus|ketjap|maggi',
   stages:['infant_6_12','toddler_1_3'],
   warn:'Kleine kinderen kunnen weinig zout hebben; voeg voor hen niets extra toe.',
   fix:'Schep het kinderdeel uit de pan vóór je zout, sojasaus of een bouillonblokje toevoegt, en gebruik zoutarme bouillon.'},
  {id:'honing', pat:'honing',
   stages:['infant_6_12'],
   warn:'Honing mag pas vanaf 12 maanden (botulisme).',
   fix:'Laat de honing weg in het babydeel, of vervang hem door wat gepureerd fruit.'},
  {id:'verslikken', pat:'hele noten|noten|pijnboompitten|druiven|kerstomaat|kerstomaatjes|snoeptomaatjes|olijven|popcorn',
   stages:['infant_6_12','toddler_1_3'],
   warn:'Hele noten en ronde stukjes geven verslikkingsgevaar bij kleine kinderen.',
   fix:'Hak ze fijn of snijd ze in de lengte door voor het kinderdeel — of laat ze daar weg.'},
  {id:'roofvis', pat:'tonijn|zwaardvis|paling|haai|koningsmakreel|marlijn',
   stages:['pregnant','breastfeeding','infant_6_12','toddler_1_3','child_4_12'],
   warn:'Roofvis kan kwik bevatten; die eet je beter niet vaak.',
   fix:'Kies een andere vis, bijvoorbeeld zalm, kabeljauw, forel of koolvis.'},
  {id:'cafeine', pat:'koffie|espresso|cafeïne|energydrank|zwarte thee',
   stages:['pregnant','breastfeeding','infant_6_12','toddler_1_3'],
   warn:'Let op de cafeïne — rond zwangerschap en borstvoeding geldt maximaal ± 200 mg per dag, en voor kleine kinderen niets.',
   fix:'Gebruik een kleinere hoeveelheid, of kies cafeïnevrij.'},
  {id:'suiker', pat:'suiker|siroop|stroop|limonadesiroop',
   stages:['infant_6_12'],
   warn:'Voor een baby voeg je geen suiker toe.',
   fix:'Laat de suiker weg in het babydeel; fruit geeft genoeg zoetheid.'}
];

export interface Gezinslid {
  id: string;
  naam: string;
  situaties: string[];
  allergenen: string[];
  /** Eigen allergieen, komma's ertussen ("kiwi, blauwe bessen"). */
  eigenAllergie: string;
  eetMee: boolean;
  notitie: string;
}

export interface Waarschuwing {
  id: string;
  wie: string[];
  waarschuwing: string;
  oplossing: string;
  /** Eerste stap waarin het voorkomt, of -1 (alleen in de ingredienten). */
  stap: number;
  allergie: boolean;
}

const eigenWoorden = (m: Gezinslid) =>
  String(m.eigenAllergie || "")
    .split(/[,;]+/)
    .map((x) => x.trim())
    .filter((x) => x.length > 2);

function patroon(pat: string): RegExp | null {
  try {
    // Alleen een woordgrens vooraan, net als de oude app: "kaas" vindt ook "kaassaus" (bij allergie liever te vaak).
    // Behalve "ei": dat moet een heel woord zijn, anders telt "eind" of "eigen" mee.
    return new RegExp(`(?<![\\p{L}\\p{N}])(${pat.replace(/(^|\|)ei(?=\||$)/, "$1ei(?![\\p{L}])").replace(/(^|\|)mayo(?=\||$)/, "$1mayo(?![\\p{L}])")})`, "iu");
  } catch {
    return null;
  }
}

/** Welke punten raken dit recept, gezien wie er mee-eet? Allergie eerst: dat is een harde streep. */
export function waarschuwingen(recept: { ingredienten: string[]; stappen: string[] }, leden: readonly Gezinslid[]): Waarschuwing[] {
  const fam = leden.filter((m) => m.eetMee);
  if (!fam.length) return [];
  const tekst = [...recept.ingredienten, ...recept.stappen].join(" \n ");
  const uit: Waarschuwing[] = [];
  for (const m of fam) {
    const eigen = [
      ...m.allergenen.map((id) => ALLERGENEN.find((a) => a.id === id)).filter((a): a is (typeof ALLERGENEN)[number] => !!a),
      ...eigenWoorden(m).map((w) => ({ id: `eigen:${w.toLowerCase()}`, label: w, pat: w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") })),
    ];
    for (const a of eigen) {
      const re = patroon(a.pat);
      if (!re || !re.test(tekst)) continue;
      uit.push({
        id: `allergie:${a.id}:${m.id}`,
        wie: [m.naam],
        waarschuwing: `Dit recept bevat ${a.label.toLowerCase()}. Daar is ${m.naam} allergisch voor.`,
        oplossing: `Laat het weg of vervang het door iets zonder ${a.label.toLowerCase()}, en controleer ook de etiketten van sauzen, bouillon en kant-en-klare producten op sporen.`,
        stap: recept.stappen.findIndex((st) => re.test(st)),
        allergie: true,
      });
    }
  }
  for (const c of CHECKS) {
    const wie = fam.filter((m) => m.situaties.some((st) => c.stages.includes(st))).map((m) => m.naam);
    if (!wie.length) continue;
    const re = patroon(c.pat);
    if (!re || !re.test(tekst)) continue;
    uit.push({ id: c.id, wie, waarschuwing: c.warn, oplossing: c.fix, stap: recept.stappen.findIndex((st) => re.test(st)), allergie: false });
  }
  return uit;
}

/** Alle regels van een gezinslid, samengevoegd over zijn situaties. */
export function regelsVan(m: Gezinslid): { avoid: string[]; limit: string[]; ok: string[]; notes: string[]; srcs: string[] } {
  const avoid: string[] = [];
  const limit: string[] = [];
  const ok: string[] = [];
  const notes: string[] = [];
  const srcs: string[] = [];
  const voeg = (lijst: string[], x: string) => {
    if (x && !lijst.includes(x)) lijst.push(x);
  };
  for (const id of m.situaties) {
    const r = SITUATIE_REGELS[id];
    if (!r) continue;
    r.avoid.forEach((x) => voeg(avoid, x));
    r.limit.forEach((x) => voeg(limit, x));
    r.ok.forEach((x) => voeg(ok, x));
    voeg(notes, r.note);
    voeg(srcs, r.src);
  }
  return { avoid, limit, ok, notes, srcs };
}
