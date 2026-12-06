// Rekenregels uit de oude Panklaar, nagerekend met de spinazierisotto (2 porties) en de pasta met courgette.
// De uitkomsten zijn met de hand uitgerekend; de timerlabels zijn wat de oude app (v42) liet zien.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MEERDERE, telOp } from "../../shared/boodschappen.ts";
import { fmtNum, ingKey, parseIng, scaleIng } from "../../shared/ingredient.ts";
import { labelFromStep, stepIngs, timerLabel } from "../../shared/kookstap.ts";

const risotto = JSON.parse(readFileSync(new URL("./voorbeelden/spinazierisotto-met-kip.json", import.meta.url), "utf8")) as {
  name: string;
  ingredients: string[];
  steps: string[];
};
const pasta = ["300 g pasta", "2 courgettes", "1 citroen", "2 tenen knoflook", "olijfolie", "parmezaan"];

test("ingrediënt lezen", () => {
  assert.deepEqual(parseIng("200 g risottorijst (arborio of carnaroli)"), { qty: 200, unit: "g", name: "risottorijst (arborio of carnaroli)" });
  assert.deepEqual(parseIng("0,5 citroen"), { qty: 0.5, unit: "", name: "citroen" });
  assert.deepEqual(parseIng("1/2 citroen"), { qty: 0.5, unit: "", name: "citroen" });
  assert.deepEqual(parseIng("2 tenen knoflook"), { qty: 2, unit: "tenen", name: "knoflook" });
  assert.deepEqual(parseIng("3 Tl. suiker"), { qty: 3, unit: "tl", name: "suiker" });
  assert.deepEqual(parseIng("peper en zout"), { qty: null, unit: "", name: "peper en zout" });
  assert.deepEqual(parseIng("1/0 iets"), { qty: null, unit: "", name: "1/0 iets" });
});

test("getallen netjes schrijven", () => {
  assert.equal(fmtNum(2), "2");
  assert.equal(fmtNum(1.5), "1,5");
  assert.equal(fmtNum(0.75), "0,8");
  assert.equal(fmtNum(1800), "1800");
});

test("risotto van 2 naar 4 porties (keer 2)", () => {
  const uit = risotto.ingredients.map((t) => scaleIng(t, 4 / 2));
  assert.equal(uit[1], "400 g risottorijst (arborio of carnaroli)"); // 200 × 2
  assert.equal(uit[6], "1,8 l kippenbouillon"); // 900 × 2 = 1800 ml, mooi rond: in liters
  assert.equal(uit[10], "1 citroen"); // 0,5 × 2
  assert.equal(uit[4], "± 3 tenen knoflook"); // knoflook gaat minder hard: 2 × 2^0,75 = 3,4 → 3 (6 dec, slim omrekenen)
  assert.equal(uit[0], "4 kipfilets (600 g)"); // het gewicht tussen haakjes rekent mee (keuring 5 dec)
  assert.equal(uit[12], "peper en zout"); // geen getal: blijft staan
});

test("risotto van 2 naar 3 porties (keer 1,5)", () => {
  const uit = risotto.ingredients.map((t) => scaleIng(t, 3 / 2));
  assert.equal(uit[1], "300 g risottorijst (arborio of carnaroli)"); // 200 × 1,5
  assert.equal(uit[5], "150 ml witte wijn"); // 100 × 1,5
  assert.equal(uit[10], "1 citroen"); // 0,5 × 1,5 = 0,75 → op een halve afgerond: 1
  assert.equal(uit[4], "± 3 tenen knoflook"); // 2 × 1,5^0,75 = 2,7 → 3
});

test("enkelvoud en meervoud passen bij de nieuwe hoeveelheid", () => {
  assert.equal(scaleIng("2 courgettes", 0.5), "1 courgette");
  assert.equal(scaleIng("1 courgette", 2), "2 courgettes");
  assert.equal(scaleIng("1 ui", 3), "3 uien");
  assert.equal(scaleIng("2 uien", 0.5), "1 ui");
  assert.equal(scaleIng("1 teen knoflook", 2), "± 2 tenen knoflook");
  assert.equal(scaleIng("1 snufje nootmuskaat", 2), "1 snufje nootmuskaat"); // vast
  assert.equal(telOp([], ["1 ui", "1 ui"], "x")[0]?.tekst, "2 uien");
  assert.equal(scaleIng("1 citroen", 1.5), "1,5 citroen"); // geen heel getal: enkelvoud blijft
  assert.equal(scaleIng("2 el olijfolie", 2), "± 3,5 el olijfolie"); // bakvet gaat minder hard
  assert.equal(ingKey("2 uien"), ingKey("1 ui"));
  // Keuring: bijvoeglijke naamwoorden blijven zoals ze zijn, het hoofdwoord verandert.
  assert.equal(scaleIng("1 grote ui", 2), "2 grote uien");
  assert.equal(scaleIng("1 rode paprika", 2), "2 rode paprika's");
  assert.equal(scaleIng("1 hele kip", 2), "2 hele kippen");
  assert.equal(scaleIng("1 middelgrote aubergine", 2), "2 middelgrote aubergines");
  assert.equal(scaleIng("1 verse rode peper", 2), "± 2 verse rode pepers");
  assert.equal(scaleIng("2 wortels", 0.5), "1 wortel");
  assert.equal(scaleIng("2 kipfilets (300 g)", 0.5), "1 kipfilet (150 g)");
  assert.equal(scaleIng("1 bosje peterselie", 2), "2 bosjes peterselie");
  assert.equal(scaleIng("1 blik tomaten", 2), "2 blikken tomaten");
  assert.equal(scaleIng("2 el olijfolie", 0.5), "1 el olijfolie");
  assert.equal(scaleIng("500 g kaas", 0.5), "250 g kaas");
  assert.equal(telOp([], ["1 kleine ui", "1 kleine ui"], "x")[0]?.tekst, "2 kleine uien");
  // "tomaten" (vers) valt niet weg in "1 blik tomaten".
  assert.equal(telOp([], ["1 blik tomaten", "tomaten"], "x").length, 2);
});

test("hetzelfde ingrediënt herkennen", () => {
  assert.equal(ingKey("2 courgettes"), ingKey("1 courgette"));
  assert.notEqual(ingKey("2 el olijfolie"), ingKey("olijfolie")); // andere eenheid: aparte regel
});

test("boodschappen van risotto en pasta optellen", () => {
  let lijst = telOp([], risotto.ingredients, risotto.name);
  lijst = telOp(lijst, pasta, "Pasta met courgette");
  const regel = (begin: string) => lijst.filter((b) => b.tekst.endsWith(begin));
  assert.deepEqual(regel("knoflook"), [{ tekst: "4 tenen knoflook", gerecht: MEERDERE, gedaan: false }]); // 2 + 2
  assert.deepEqual(regel("citroen"), [{ tekst: "1,5 citroen", gerecht: MEERDERE, gedaan: false }]); // 0,5 + 1
  assert.deepEqual(regel("olijfolie"), [{ tekst: "2 el olijfolie", gerecht: MEERDERE, gedaan: false }]); // "olijfolie" zonder hoeveelheid valt erin
  assert.deepEqual(regel("Parmezaanse kaas"), [{ tekst: "50 g Parmezaanse kaas", gerecht: MEERDERE, gedaan: false }]); // "parmezaan" is hetzelfde
  assert.deepEqual(regel("courgettes"), [{ tekst: "2 courgettes", gerecht: "Pasta met courgette", gedaan: false }]);
  assert.equal(lijst.length, risotto.ingredients.length + pasta.length - 4); // knoflook, citroen, olijfolie en parmezaan samengevoegd
  // Nog een courgette erbij: 2 + 1 = 3.
  assert.equal(telOp(lijst, ["1 courgette"], "Pasta met courgette").find((b) => b.tekst.includes("courgette"))?.tekst, "3 courgettes");
});

test("afgevinkte boodschappen tellen niet mee", () => {
  const lijst = telOp([{ tekst: "1 ui", gerecht: "Soep", gedaan: true }], ["1 ui"], "Risotto");
  assert.equal(lijst.length, 2);
  assert.equal(lijst[1]?.tekst, "1 ui");
});

test("ingrediënten per kookstap", () => {
  const stap3 = stepIngs(risotto.steps[2] ?? "", risotto.ingredients).map((s) => s.text);
  assert.deepEqual(stap3, ["1 ui", "2 tenen knoflook", "2 el olijfolie"]);
});

test("timerlabels: wat er gaar wordt, niet de olie of bouillon (wens Jesse)", () => {
  // [stap, label] voor de risotto. De oude app gaf "olijfolie" bij stap 2 en 3 en "kippenbouillon" bij stap 6.
  const verwacht: [number, string][] = [
    [1, "kipfilets"], // "bak hem in 1 el olijfolie"
    [2, "ui en knoflook"], // "fruit ze in ... olijfolie"
    [3, "risottorijst"],
    [5, "risottorijst"], // bouillon erbij; de rijst wordt gaar
    [6, "spinazie"],
    [8, "rusten"],
  ];
  for (const [i, label] of verwacht) {
    const stap = risotto.steps[i] ?? "";
    const at = /\d+\s*(?:tot\s*\d+\s*)?min/.exec(stap)?.index;
    assert.equal(timerLabel(stap, risotto.ingredients, at, risotto.steps.slice(0, i)), label, `stap ${i + 1}`);
  }
  assert.equal(labelFromStep("Laat 10 min trekken", 5), "trekken");
  assert.equal(labelFromStep("Kook de eieren 6 min", 15), "eieren");
  const pasta = ["300 g pasta", "2 l water", "1 el zout", "2 el olijfolie", "1 courgette"];
  assert.equal(timerLabel("Kook de pasta in ruim water met zout 9 min.", pasta, 37), "pasta");
  assert.equal(timerLabel("Bak de courgette in 2 el olijfolie 6 min.", pasta, 34), "courgette");
});

test("bereik vooraan: beide getallen omrekenen (recept voor 4)", () => {
  assert.equal(scaleIng("2-3 teentjes knoflook", 6 / 4), "± 3-4 teentjes knoflook"); // knoflook: 2 en 3 × 1,5^0,75 = 2,7 en 4,1
  assert.equal(scaleIng("2-3 teentjes knoflook", 1 / 4), "1 teentje knoflook"); // 0,5 en 0,75 → minstens 1 teen
  assert.equal(scaleIng("100 – 150 ml room", 2), "200-300 ml room");
  assert.equal(scaleIng("250 g rijst", 1 / 4), "63 g rijst"); // gram: hele getallen
});

test("bewegend plaatje per stap van de spinazierisotto", async () => {
  const { kiesBeweging } = await import("../../shared/beweging.ts");
  assert.deepEqual(risotto.steps.map(kiesBeweging), [
    "koken", // verwarm de bouillon
    "bakken", // bak de kip 6 tot 8 min
    "bakken", // fruit ui en knoflook 3 min
    "bakken", // bak de rijst 1 tot 2 min
    "roeren", // blus af en roer
    "roeren", // schep bouillon erbij, blijf roeren 18 tot 20 min
    "roeren", // roer de spinazie erdoor, 2 min slinken
    "snijden", // snijd de kip
    "rusten", // dek af en laat 2 min rusten
    "opdienen", // maak af met citroen
  ]);
  assert.equal(kiesBeweging("Verwarm de oven voor op 200 graden."), "oven");
  assert.equal(kiesBeweging("Klop de eieren los."), "kloppen");
  assert.equal(kiesBeweging("Breng het water aan de kook en kook de pasta 9 min."), "koken");
  assert.equal(kiesBeweging("Schep op en serveer."), "opdienen");
  assert.equal(kiesBeweging("Leg alles klaar."), "pan");
});

test("afmeting van een foto uit de kop (geen reuzenplaatjes)", async () => {
  const { afmeting } = await import("../../worker/routes/fotos.ts");
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47], 0);
  png.set([0, 0, 0x06, 0x40, 0, 0, 0x04, 0xb0], 16); // 1600 × 1200
  assert.deepEqual(afmeting(png, "image/png"), { w: 1600, h: 1200 });
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0x03, 0x20, 0x04, 0xb0, 3, 0, 0, 0]);
  assert.deepEqual(afmeting(jpeg, "image/jpeg"), { w: 1200, h: 800 });
});

test("timer per stap van de risotto (zoals de oude app)", async () => {
  const { stapTimer } = await import("../../shared/kookstap.ts");
  const t = (i: number) => stapTimer(risotto.steps[i] ?? "", risotto.ingredients, risotto.steps.slice(0, i));
  assert.equal(t(0), null); // verwarmen, geen minuten
  assert.deepEqual(t(1), { minuten: 8, label: "kipfilets" }); // "6 tot 8 min": het getal vlak voor min
  assert.deepEqual(t(2), { minuten: 3, label: "ui en knoflook" });
  assert.deepEqual(t(5), { minuten: 20, label: "risottorijst" });
  assert.deepEqual(t(8), { minuten: 2, label: "rusten" });
});

test("kookstand: hoeveelheden van de stap zelf, staptekst omgerekend, timers met komma en uur (risotto naar 5 porties)", async () => {
  const { schaalStap, stapHoeveelheden, stapTimer } = await import("../../shared/kookstap.ts");
  const f = 5 / 2;
  const stap3 = risotto.steps[2] ?? ""; // "Snipper 1 ui, hak 2 tenen knoflook fijn en fruit ze in dezelfde pan met 1 el olijfolie 3 min glazig..."
  // 1 ui × 2,5 → 3 uien (hele stuks) · 2 tenen × 2,5^0,75 = 4 · 1 el × 2,5^0,75 = 2 (niet de 2 el van het hele recept)
  assert.deepEqual(stapHoeveelheden(stap3, risotto.ingredients, f), ["3 uien", "± 4 tenen knoflook", "± 2 el olijfolie"]);
  assert.equal(
    schaalStap(stap3, risotto.ingredients, f),
    "Snipper 3 uien, hak ± 4 tenen knoflook fijn en fruit ze in dezelfde pan met ± 2 el olijfolie 3 min glazig, zonder te laten kleuren.",
  ); // de 3 min blijft 3 min
  assert.equal(schaalStap("Verwarm de oven op 200 graden en bak 20 min.", [], 2), "Verwarm de oven op 200 graden en bak 20 min.");
  assert.deepEqual(stapTimer("Bak 1,5 min.", []), { minuten: 1.5, label: "timer" });
  assert.equal(stapTimer("Laat 1 uur trekken.", [])?.minuten, 60);
  assert.equal(stapTimer("Kook 0 min.", []), null);
});

test("slim omrekenen: vast, kruiden minder hard, hele stuks afronden (Hollandse pot voor 4)", async () => {
  const { ovenTip, schaalStap } = await import("../../shared/kookstap.ts");
  const pot = ["1 kg kruimige aardappelen", "750 g winterpeen", "3 uien", "1 rookworst", "1 snuf nootmuskaat", "2 laurierblaadjes", "3 eieren", "1 blik tomaten", "1 tl zout"];
  const voor = (n: number, lijst = false) => pot.map((t) => scaleIng(t, n / 4, { lijst }));
  // Voor 2: 0,5 kg wordt 500 g, 1,5 ui wordt 2 uien, een halve rookworst mag, een snuf en laurier blijven.
  assert.deepEqual(voor(2), ["500 g kruimige aardappelen", "375 g winterpeen", "2 uien", "0,5 rookworst", "1 snuf nootmuskaat", "2 laurierblaadjes", "2 eieren", "0,5 blik tomaten", "0,5 tl zout"]);
  // Voor 1: geen kwart ei of kwart blik op de boodschappenlijst (op een halve, het optellen doet de rest); 187,5 g wordt 190 g.
  assert.deepEqual(voor(1, true), ["250 g kruimige aardappelen", "190 g winterpeen", "1 ui", "0,5 rookworst", "1 snuf nootmuskaat", "2 laurierblaadjes", "1 ei", "0,5 blik tomaten", "0,5 tl zout"]);
  assert.equal(telOp([], [scaleIng("1 citroen", 0.5, { lijst: true }), scaleIng("1 citroen", 0.5, { lijst: true })], "x")[0]?.tekst, "1 citroen");
  // Voor 8: zout gaat minder hard (1 × 2^0,75 = 1,7 → 1,5 tl) met ±; de rest gewoon keer 2.
  assert.deepEqual(voor(8), ["2 kg kruimige aardappelen", "1,5 kg winterpeen", "6 uien", "2 rookworsten", "1 snuf nootmuskaat", "2 laurierblaadjes", "6 eieren", "2 blikken tomaten", "± 1,5 tl zout"]);
  assert.deepEqual(voor(8, true).at(-1), "1,5 tl zout"); // geen ± op de boodschappenlijst
  // In de stap: het gewicht van de kip gewoon keer 2, ook al staat "peper" erachter; de bakolie minder hard.
  assert.equal(
    schaalStap(risotto.steps[1] ?? "", risotto.ingredients, 2),
    "Bestrooi 600 g kipfilet met peper en zout en bak hem in ± 1,5 el olijfolie in 6 tot 8 min rondom gaar. Haal de kip uit de pan en laat hem rusten.",
  );
  assert.equal(schaalStap("Voeg 1 snufje nootmuskaat en 2 laurierblaadjes toe.", ["1 snufje nootmuskaat", "2 laurierblaadjes"], 3), "Voeg 1 snufje nootmuskaat en 2 laurierblaadjes toe.");
  // Oventijd rekent niet mee, maar er komt een tip bij.
  assert.match(ovenTip("Bak 30 min in de oven.", 2) ?? "", /10 tot 15 min langer/);
  assert.match(ovenTip("Bak 30 min in de oven.", 0.5) ?? "", /eerder/);
  assert.equal(ovenTip("Bak 30 min in de oven.", 1.25), null);
  assert.equal(ovenTip("Kook de pasta 10 min.", 2), null);
});

test("keuring slim omrekenen: lastige regels", async () => {
  const { schaalStap, ovenTip } = await import("../../shared/kookstap.ts");
  const ings = ["1 rode peper", "1 rode paprika", "2 grote uien", "1 l water", "1 tl zout"];
  // Het juiste ingrediënt bij het getal, ook met een bijvoeglijk woord ervoor; meervoud op het hoofdwoord.
  assert.equal(schaalStap("Snijd 1 rode paprika en 1 rode peper.", ings, 2), "Snijd 2 rode paprika's en ± 2 rode pepers.");
  assert.equal(schaalStap("Snijd 1 rode paprika.", ings, 0.5), "Snijd 0,5 rode paprika.");
  assert.equal(schaalStap("Snipper 2 grote uien.", ings, 0.5), "Snipper 1 grote ui.");
  // Water hoort bij de liter, niet bij het zout erachter.
  assert.equal(schaalStap("Kook 1 l water met zout.", ings, 2), "Kook 2 l water met zout.");
  assert.equal(schaalStap("Doe 2 el water met 1 tl zout erbij.", ings, 2), "Doe 4 el water met ± 1,5 tl zout erbij.");
  // Een maat is geen hoeveelheid.
  assert.equal(schaalStap("Snijd in stukken van 3 cm en kook 20 min.", ["1 kg aardappelen"], 2), "Snijd in stukken van 3 cm en kook 20 min.");
  // Bereik met dezelfde regels.
  assert.equal(scaleIng("2-3 tenen knoflook", 2), "± 3-5 tenen knoflook");
  assert.equal(scaleIng("2-3 tenen knoflook", 1 / 4, { lijst: true }), "1 teen knoflook");
  // Optellen met meervoudige eenheden.
  assert.deepEqual(telOp([], ["1 blik tomaten", "1 blik tomaten", "1 blik tomaten"], "x").map((b) => b.tekst), ["3 blikken tomaten"]);
  assert.deepEqual(telOp([], ["2 tenen knoflook", "1 teen knoflook", "1 snufje nootmuskaat", "1 snuf nootmuskaat"], "x").map((b) => b.tekst), ["3 tenen knoflook", "2 snufjes nootmuskaat"]);
  // Samengestelde producten gaan gewoon mee; kruiden alleen in kleine hoeveelheden.
  assert.deepEqual(
    ["250 g gemberkoek", "200 ml currysaus", "2 knoflookbroodjes", "50 g knoflookboter", "1 kg zout (zoutkorst)", "1 tl kerriepoeder", "2 cm gember"].map((t) => scaleIng(t, 2)),
    ["500 g gemberkoek", "400 ml currysaus", "4 knoflookbroodjes", "100 g knoflookboter", "2 kg zout (zoutkorst)", "± 1,5 tl kerriepoeder", "± 3 cm gember"],
  );
  // Gewicht tussen haakjes netjes; stuks op een halve. Meervoud en eenheden.
  assert.equal(scaleIng("1 ui (150 g)", 0.25), "0,5 ui (38 g)");
  assert.deepEqual(["4 aardappelen", "4 kippenpoten", "4 teentjes knoflook", "4 takjes tijm"].map((t) => scaleIng(t, 0.25)), ["1 aardappel", "1 kippenpoot", "1 teentje knoflook", "1 takje tijm"]);
  assert.deepEqual(["1 zakje gist", "1 zak spinazie", "1 rookworst", "1 pot pesto"].map((t) => scaleIng(t, 2)), ["2 zakjes gist", "2 zakken spinazie", "2 rookworsten", "2 potten pesto"]);
  assert.equal(scaleIng("3 el bloem", 1.5), "4,5 el bloem");
  // Een omgerekende regel met ± telt en rekent gewoon verder (bijvoorbeeld via Claude).
  assert.equal(parseIng("± 3 tenen knoflook").qty, 3);
  assert.equal(scaleIng("750 g peen", 1.5), "1125 g peen"); // niet rond: blijft in gram
  assert.equal(ovenTip("Haal uit de oven en laat 10 min rusten.", 2), null);
  assert.match(ovenTip("Zet 1 uur in de ovenschaal in de oven.", 2) ?? "", /langer/);
});

test("web-push versleuteling (RFC 8291): de ontvanger kan het bericht weer lezen", async () => {
  const { versleutel } = await import("../../worker/push.ts");
  const ontvanger = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const pub = new Uint8Array((await crypto.subtle.exportKey("raw", ontvanger.publicKey)) as ArrayBuffer);
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const tekst = "Timer klaar: knoflook";
  const body = await versleutel(new TextEncoder().encode(tekst), pub, auth);
  // Ontsleutelen zoals de telefoon dat doet.
  const zout = body.slice(0, 16);
  assert.equal(new DataView(body.buffer).getUint32(16), 4096);
  assert.equal(body[20], 65);
  const zenderPub = body.slice(21, 86);
  const geheim = body.slice(86);
  const ab = (u: Uint8Array): ArrayBuffer => u.slice().buffer as ArrayBuffer;
  const hmac = async (k: Uint8Array, d: Uint8Array) =>
    new Uint8Array(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", ab(k), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), ab(d)));
  const cat = (...d: Uint8Array[]) => Uint8Array.from(d.flatMap((x) => [...x]));
  const enc = new TextEncoder();
  const zender = await crypto.subtle.importKey("raw", ab(zenderPub), { name: "ECDH", namedCurve: "P-256" }, false, []);
  const gedeeld = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: zender }, ontvanger.privateKey, 256));
  const ikm = await hmac(await hmac(auth, gedeeld), cat(enc.encode("WebPush: info\0"), pub, zenderPub, new Uint8Array([1])));
  const prk = await hmac(zout, ikm);
  const cek = (await hmac(prk, cat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const open = new Uint8Array(
    await crypto.subtle.decrypt({ name: "AES-GCM", iv: ab(nonce) }, await crypto.subtle.importKey("raw", ab(cek), "AES-GCM", false, ["decrypt"]), ab(geheim)),
  );
  assert.equal(open[open.length - 1], 2);
  assert.equal(new TextDecoder().decode(open.slice(0, -1)), tekst);
});

test("push alleen naar bekende push-diensten", async () => {
  const { toegestaanEindpunt } = await import("../../worker/push.ts");
  assert.equal(toegestaanEindpunt("https://web.push.apple.com/QGx"), true);
  assert.equal(toegestaanEindpunt("https://fcm.googleapis.com/fcm/send/x"), true);
  assert.equal(toegestaanEindpunt("http://web.push.apple.com/x"), false);
  assert.equal(toegestaanEindpunt("https://web.push.apple.com.kwaad.example/x"), false);
  assert.equal(toegestaanEindpunt("https://169.254.169.254/"), false);
  assert.equal(toegestaanEindpunt("https://web.push.apple.com:8443/x"), false);
});

test("recept uit de receptgegevens van een pagina (JSON-LD, zoals Allerhande en kookblogs)", async () => {
  const { receptUitPagina, isoMinuten } = await import("../../shared/receptdata.ts");
  const html = `<html><head><script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", name: "x" },
      {
        "@type": "Recipe",
        name: "Pasta met courgette &amp; citroen",
        recipeYield: "4 personen",
        totalTime: "PT25M",
        recipeCategory: "hoofdgerecht",
        recipeIngredient: ["300 g pasta", "2 courgettes", "1 citroen"],
        recipeInstructions: [
          { "@type": "HowToStep", text: "Kook de pasta 9 min." },
          { "@type": "HowToSection", itemListElement: [{ "@type": "HowToStep", text: "Bak de <b>courgette</b> 6 min." }] },
        ],
      },
    ],
  })}</script></head></html>`;
  assert.deepEqual(receptUitPagina(html), {
    naam: "Pasta met courgette & citroen",
    porties: 4,
    minuten: 25,
    ingredienten: ["300 g pasta", "2 courgettes", "1 citroen"],
    stappen: ["Kook de pasta 9 min.", "Bak de courgette 6 min."],
    soort: "diner",
    uitleg: "",
  });
  assert.equal(isoMinuten("PT1H15M"), 75);
  const metLijst = (instr: unknown, cat: unknown) =>
    receptUitPagina(`<script type="application/ld+json">${JSON.stringify({ "@type": ["Recipe"], name: "Erwtensoep", recipeYield: ["4", "4 personen"], recipeCategory: cat, recipeIngredient: ["500 g spliterwten"], recipeInstructions: instr })}</script>`);
  assert.deepEqual(metLijst("1. Week de erwten.\n2. Kook ze 60 min.\n3. Verwarm de oven op 180 gr. C.", ["Soep", "Hoofdgerecht"])?.stappen, [
    "Week de erwten.",
    "Kook ze 60 min.",
    "Verwarm de oven op 180 gr. C.",
  ]);
  assert.equal(metLijst("Week de erwten. Kook ze 60 min. Verwarm de oven op 180 gr. C. Klaar.", ["Soep", "Hoofdgerecht"])?.stappen.length, 4);
  assert.equal(metLijst("x", ["Soep", "Hoofdgerecht"])?.soort, "diner");
  assert.equal(metLijst("x", "Soep")?.soort, "bijgerecht");
  assert.equal(receptUitPagina("<html>geen recept</html>"), null);
});

test("recept inladen: alleen gewone openbare https-adressen", async () => {
  const { veiligAdres } = await import("../../worker/routes/inladen.ts");
  assert.ok(veiligAdres("https://www.ah.nl/allerhande/recept/R-R1234/pasta"));
  assert.ok(veiligAdres("https://www.picnic.app/nl/recepten/risotto"));
  for (const slecht of ["https://localhost./x", "http://www.ah.nl/x", "https://127.0.0.1/x", "https://localhost/x", "https://[::1]/x", "https://intranet/x", "https://user:pw@ah.nl/x", "https://ah.nl:8443/x", "https://printer.local/x", "ftp://ah.nl/x", "geen adres"]) {
    assert.equal(veiligAdres(slecht), null, slecht);
  }
});

test("gezin: waarschuwingen bij de risotto (allergie en zwangerschap), geen vals alarm", async () => {
  const { waarschuwingen } = await import("../../shared/gezin.ts");
  const lid = (naam: string, situaties: string[], allergenen: string[] = [], eigenAllergie = "", eetMee = true) => ({
    id: naam,
    naam,
    situaties,
    allergenen,
    eigenAllergie,
    eetMee,
    notitie: "",
  });
  const r = { ingredienten: risotto.ingredients, stappen: risotto.steps };
  const w = waarschuwingen(r, [lid("Zoë", ["pregnant"]), lid("Jesse", [], ["melk"]), lid("Leah", ["toddler_1_3"], [], "", false)]);
  const ids = w.map((x) => x.id);
  assert.ok(ids.includes("allergie:melk:Jesse")); // Parmezaanse kaas, roomboter
  assert.ok(ids.includes("alcohol")); // witte wijn
  assert.deepEqual(w.find((x) => x.id === "alcohol")?.wie, ["Zoë"]); // Leah eet niet mee
  assert.equal(w.find((x) => x.id === "alcohol")?.stap, 4); // "Blus af met 100 ml witte wijn"
  assert.ok(!ids.includes("zout")); // alleen voor baby en peuter, en die eet niet mee
  // "ei" alleen als heel woord: "eind" of "eigen" geven geen ei-allergie.
  const pasta = { ingredienten: ["300 g pasta", "2 eieren"], stappen: ["Kook tot het eind van de tijd in eigen bouillon."] };
  assert.equal(waarschuwingen({ ingredienten: ["300 g pasta"], stappen: pasta.stappen }, [lid("A", [], ["ei"])]).length, 0);
  assert.equal(waarschuwingen(pasta, [lid("A", [], ["ei"])]).length, 1);
  // Samenstellingen en "eier-" worden ook gevonden (keuring).
  const vind = (regel: string, allergeen: string) => waarschuwingen({ ingredienten: [regel], stappen: [] }, [lid("C", [], [allergeen])]).length;
  for (const [regel, a] of [["eiersalade", "ei"], ["2 eierkoeken", "ei"], ["1 el mayo", "ei"], ["100 g geitenkaas", "melk"], ["boerenkaas", "melk"], ["2 el pesto", "melk"], ["300 g volkorenpasta", "gluten"], ["zelfrijzend bakmeel", "gluten"], ["1 tl worcestersaus", "vis"], ["Gruyère", "melk"]]) {
    assert.equal(vind(regel, a), 1, regel);
  }
  assert.equal(vind("1 el mayonaise", "ei"), 1);
  // Eigen allergie in gewone tekst.
  assert.equal(waarschuwingen({ ingredienten: ["2 kiwi's"], stappen: [] }, [lid("B", [], [], "kiwi, aardbei")]).length, 1);
  assert.equal(waarschuwingen(r, []).length, 0);
});

test("voorraad: wat er al is, komt niet op de boodschappenlijst", async () => {
  const { inVoorraad } = await import("../../worker/routes/plannen.ts");
  assert.equal(inVoorraad("200 g risottorijst (arborio of carnaroli)", ["Risottorijst"]), true);
  assert.equal(inVoorraad("2 el olijfolie", ["olijfolie"]), true);
  assert.equal(inVoorraad("peper en zout", ["zout"]), true);
  assert.equal(inVoorraad("200 g verse spinazie", ["spinazie"]), true);
  assert.equal(inVoorraad("1 ui", ["uien"]), true); // ui en uien zijn nu hetzelfde
  assert.equal(inVoorraad("2 kipfilets", ["kip"]), false);
  assert.equal(inVoorraad("100 ml room", ["roomboter"]), false);
});

test("vragen tijdens koken zonder AI (zoals de oude app)", async () => {
  const { receptAntwoord } = await import("../../shared/kookstap.ts");
  const ing = risotto.ingredients.map((r) => scaleIng(r, 2));
  assert.equal(receptAntwoord("Hoeveel rijst heb ik nodig?", ing, risotto.steps), "400 g risottorijst (arborio of carnaroli)");
  assert.match(receptAntwoord("Hoe lang moet de spinazie?", ing, risotto.steps) ?? "", /2 min slinken/);
  assert.equal(receptAntwoord("Kan ik de wijn vervangen?", ing, risotto.steps), null); // dat is voor de AI
  // Tijdvragen tonen de stappen met dezelfde (omgerekende) hoeveelheden als het scherm.
  const { schaalStap } = await import("../../shared/kookstap.ts");
  const stappen = risotto.steps.map((s) => schaalStap(s, risotto.ingredients, 2));
  const tijd = receptAntwoord("Hoe lang duurt het?", ing, stappen) ?? "";
  assert.match(tijd, /400 g risottorijst/);
  assert.doesNotMatch(tijd, /\b200 g risottorijst/);
});
