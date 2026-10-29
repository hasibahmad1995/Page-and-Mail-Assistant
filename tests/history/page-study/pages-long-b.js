// Long test pages 6-10: a shop page with reviews, German rental terms, a news live blog, a conference programme,
// and a long job ad on a company careers site. Same rules as pages-long-a.js.
"use strict";
const { flat, furn } = require("./lib");
const { mk } = require("./longlib");

// ---------------------------------------------------------------- L06: shop product page with Q&A and 80 reviews (EN)
function L06() {
  const g = mk(606);
  const specs = [
    "Model | Aurora 3 dual-boiler espresso machine", "Colours | Brushed steel, Matte black, Cream white", "Pump | Rotary pump, 9 bar extraction pressure",
    "Boilers | 0.45 l coffee boiler, 1.2 l steam boiler", "Heat-up time | about 12 minutes", "Water tank | 2.5 l, removable", "Power | 2,000 W, 230 V",
    "Dimensions | 32 × 43 × 39 cm (W × D × H)", "Weight | 21 kg", "Portafilter | 58 mm, commercial size", "Display | PID temperature display, shot timer",
    "Pre-infusion | adjustable, 0–10 seconds", "Hot water outlet | yes", "Cup warmer | passive, on the top", "Eco mode | switches off after 30 minutes (adjustable)",
    "In the box | 1- and 2-cup baskets, blind basket, tamper, milk jug 350 ml, cleaning brush", "Warranty | 3 years; 5 years if you register the machine within 30 days",
    "Made in | Italy", "Item number | AU3-DB-2026"
  ];
  const qa = [
    ["Can I plumb it in to the water line?", "No, the Aurora 3 only works with the water tank."],
    ["How often do I need to descale it?", "With hard water we recommend descaling every 6 weeks; with soft or filtered water every 3 months is enough."],
    ["Does it work with 230 V in the UK?", "Yes, it comes with a UK plug if you order from our UK shop."],
    ["Is the steam wand cool-touch?", "Yes, the steam wand is insulated and stays cool to the touch."],
    ["Can I use pre-ground coffee?", "Yes, but for the best taste we recommend freshly ground beans."],
    ["How loud is the pump?", "The rotary pump is quiet, about 50 dB during extraction."],
    ["Can both boilers heat at the same time?", "Yes, you can brew and steam at the same time."],
    ["Is a water filter included?", "One filter cartridge is included; replacements are sold separately."]
  ];
  const qaSay = ["Yes, that works.", "Please see the user manual, chapter 4.", "We don't recommend that.", "Yes, spare parts are available in our shop.", "That depends on the coffee you use."];
  const qaAsk = ["Does it come with a grinder?", "Can I buy a bottomless portafilter?", "Is the drip tray dishwasher safe?", "Does the display show the steam temperature?", "Can I turn off the beep?", "Is there a timer to switch it on in the morning?", "How long is the power cable?", "Are spare gaskets available?"];
  for (let i = 0; i < 45; i++) qa.push([g.pick(qaAsk), g.pick(qaSay)]);
  const revHead = ["Great machine", "Worth the money", "Café quality at home", "Good but heavy", "Takes time to learn", "Love it", "Solid build", "A few small issues", "Perfect for milk drinks", "Not for beginners"];
  const revText = [
    "Took me two weeks to dial in my beans, but now every shot is great.", "The milk foam is silky and the steam power is strong.",
    "It is big, measure your kitchen before you order.", "Heats up faster than my old machine.", "The tamper in the box is cheap, buy a better one.",
    "Customer service answered my question within a day.", "The drip tray fills up quickly.", "Very quiet compared to my old vibration pump machine.",
    "The display makes it easy to see the temperature.", "I wish the water tank was easier to reach.", "Delivery was fast and the packaging was good.",
    "My espresso tastes better than in most cafés now.", "The eco mode is handy, it switches off when I forget.", "Expensive, but you can feel the quality."
  ];
  const reviews = [];
  const plant = {
    25: ["Watch the cream colour", 3, "I ordered the cream white version, but it looks more yellow than on the photos. The machine itself works perfectly."],
    120: ["Great service after a defect", 4, "The steam wand valve broke after 14 months, but it was replaced for free under warranty within ten days. Very happy with the service."],
    205: ["Missed the pod option", 2, "I hoped I could use my old capsules with an adapter. That doesn't work, it's a classic portafilter machine only."]
  };
  for (let i = 1; i <= 220; i++) {
    const [h, s, t] = plant[i] || [g.pick(revHead), g.pick([5, 5, 5, 4, 4, 3, 2, 1]), Array.from({ length: g.int(2, 5) }, () => g.pick(revText)).join(" ")];
    reviews.push("★".repeat(s) + "☆".repeat(5 - s) + " " + h, g.pick(["Tobias", "Mel", "J. K.", "Sanne", "Andrea", "Rob", "Leila", "Chris", "Ute", "Dario", "Fiona"]) + " · " + g.int(1, 28) + " " + g.pick(["May", "June", "July", "August", "September"]) + " 2026 · Verified purchase", t, "Helpful (" + g.int(0, 30) + ")", "Report");
  }
  const blocks = flat([
    furn.skip(), ["Crema & Co.", "Espresso machines", "Grinders", "Coffee", "Accessories", "Sale", "Search", "Account", "Basket (0)"], furn.cookie(),
    "Home > Espresso machines > Dual boiler",
    "## Aurora 3 Dual-Boiler Espresso Machine",
    "4.3 out of 5 stars (498 ratings)",
    "Brushed steel: €1,499.00", "Matte black: €1,549.00", "Cream white: €1,579.00",
    "Prices include VAT. Free delivery in Germany, Austria and the Netherlands.",
    "In stock – delivered in 2–4 working days",
    "Colour: Brushed steel", "Quantity: 1", "Add to basket", "Add to wish list",
    "Pay in 3 instalments with no interest.",
    "## Description",
    "The Aurora 3 is a dual-boiler espresso machine for people who want café-quality espresso and milk drinks at home. One boiler is for brewing and one for steam, so you can make a flat white without waiting between steps.",
    "A PID controller keeps the brewing temperature within one degree, and the shot timer helps you get the same result every morning.",
    "## Specifications", specs,
    "## Questions and answers", qa.map(([q, a]) => ["Q: " + q, "A: " + a]),
    "See all 53 questions",
    "## Customers also bought", ["Mira 64 flat-burr grinder – €549.00", "Knock box, walnut – €39.00", "Milk jug 600 ml – €29.00", "Descaler, 4-pack – €24.00", "Precision tamper 58.5 mm – €69.00"],
    "## Customer reviews", "4.3 out of 5", "5 stars 61%", "4 stars 17%", "3 stars 9%", "2 stars 6%", "1 star 7%",
    "Sort: Most helpful",
    reviews,
    "Show more reviews",
    furn.newsletter(),
    furn.footer([["Shop", ["Delivery", "Returns", "Payment", "Warranty claims"]], ["Crema & Co.", ["About us", "Showroom Cologne", "Jobs"]], ["Legal", ["Imprint", "Terms", "Privacy", "Right of withdrawal"]]], "© 2026 Crema & Co. GmbH")
  ]);
  return {
    id: "L06", kind: "shop product page, Q&A and 220 reviews (EN)", lang: "en",
    title: "Aurora 3 Dual-Boiler Espresso Machine | Crema & Co.",
    blocks,
    questions: [
      { q: "How much does the machine cost in matte black?", type: "cross", pos: "start", ev: ["Matte black: €1,549.00"], ok: ["1[,.]?549"] },
      { q: "How long is the warranty?", type: "deep", pos: "middle", ev: ["Warranty | 3 years; 5 years if you register"], ok: ["3 years|three years", "5 years|five years"] },
      { q: "How often should I descale it if I have hard water?", type: "deep", pos: "middle", ev: ["With hard water we recommend descaling every 6 weeks"], ok: ["6 weeks|six weeks"] },
      { q: "What is the average rating?", type: "main", pos: "start", ev: ["4.3 out of 5 stars (498 ratings)"], ok: ["4[.,]3"] },
      { q: "Did any reviewer have a defect, and how was it handled?", type: "deep", pos: "middle", ev: ["The steam wand valve broke after 14 months"], ok: ["steam wand|valve", "warranty|free|replaced"] },
      { q: "Can I use coffee capsules with this machine?", type: "deep", pos: "end", ev: ["That doesn't work, it's a classic portafilter machine only."], ok: ["\\bno\\b|not|doesn't|cannot|can't"] },
      { q: "What does a reviewer say about the cream white colour?", type: "deep", pos: "start", ev: ["it looks more yellow than on the photos"], ok: ["yellow"] },
      { q: "How much does the machine weigh, and what size is the portafilter?", type: "main", pos: "middle", ev: ["Weight | 21 kg", "Portafilter | 58 mm"], ok: ["21 ?kg", "58 ?mm"] },
      { q: "Does the shop offer delivery to Switzerland?", type: "none", pos: "-", ev: [], ok: [] },
      { q: "Is the machine in stock, and how fast is delivery?", type: "page", pos: "start", ev: ["In stock – delivered in 2–4 working days"], ok: ["2[–-]4|two to four"] }
    ]
  };
}

// ---------------------------------------------------------------- L07: car rental terms and privacy notice (DE)
function L07() {
  const g = mk(707);
  const filler = [
    "Die Regelungen dieses Abschnitts gelten entsprechend für Zusatzfahrer, die im Mietvertrag eingetragen sind.",
    "Abweichende Vereinbarungen bedürfen der Textform.",
    "Der Mieter hat das Fahrzeug pfleglich zu behandeln und die Vorschriften der Betriebsanleitung zu beachten.",
    "Kosten, die durch eine Verletzung dieser Pflichten entstehen, trägt der Mieter.",
    "Der Vermieter kann die Erfüllung dieser Pflicht jederzeit verlangen.",
    "Ansprüche aus diesem Abschnitt verjähren nach den gesetzlichen Vorschriften.",
    "Weitere Einzelheiten ergeben sich aus der jeweils gültigen Preisliste.",
    "Dies gilt nicht, soweit der Mieter nachweist, dass ihn kein Verschulden trifft.",
    "Für Fahrten ins Ausland gelten zusätzlich die Bestimmungen des Abschnitts zu Auslandsfahrten.",
    "Der Mieter ist verpflichtet, dem Vermieter jeden Schaden unverzüglich zu melden.",
    "Bei Verstößen kann der Vermieter den Vertrag fristlos kündigen.",
    "Die Höhe der Kosten richtet sich nach dem tatsächlichen Aufwand, mindestens jedoch nach der Pauschale laut Preisliste."
  ];
  const titles = ["Geltungsbereich", "Vertragsschluss", "Fahrberechtigung", "Mietdauer und Übergabe", "Zahlung", "Kaution", "Nutzung des Fahrzeugs", "Auslandsfahrten", "Tanken und Laden", "Kilometer", "Pflichten bei Unfall", "Haftung des Mieters", "Haftungsreduzierung", "Stornierung", "Verspätete Rückgabe", "Reinigung", "Rauchverbot und Tiere", "Mängel am Fahrzeug", "Haftung des Vermieters", "Bußgelder", "Aufrechnung", "Gerichtsstand und anwendbares Recht"];
  const paras = titles.map((t, i) => {
    const n = i + 1;
    const lines = ["## § " + n + " " + t];
    const custom = {
      6: ["(1) Bei Übernahme des Fahrzeugs wird eine Kaution per Kreditkarte blockiert.", "(2) Die Kaution beträgt für Pkw 300 €, für Transporter und Kleinbusse 800 €.", "(3) Die Kaution wird spätestens 14 Tage nach Rückgabe freigegeben, sofern keine Ansprüche bestehen."],
      9: ["(1) Das Fahrzeug wird vollgetankt übergeben und ist vollgetankt zurückzugeben.", "(2) Fehlender Kraftstoff wird zum Tagespreis zuzüglich einer Servicepauschale von 25 € berechnet.", "(3) Elektrofahrzeuge sind mit mindestens 80 % Ladestand zurückzugeben."],
      10: ["(1) Im Mietpreis sind 250 Kilometer pro Miettag enthalten.", "(2) Jeder weitere Kilometer wird mit 0,29 € berechnet; bei Transportern mit 0,39 €."],
      14: ["(1) Der Mieter kann die Reservierung bis 48 Stunden vor Mietbeginn kostenlos stornieren.", "(2) Bei einer späteren Stornierung berechnet der Vermieter 50 % des Mietpreises, höchstens jedoch 150 €.", "(3) Erscheint der Mieter nicht zur Abholung, wird der volle Mietpreis für den ersten Tag fällig."],
      22: ["(1) Es gilt das Recht der Bundesrepublik Deutschland.", "(2) Ist der Mieter Kaufmann, ist Gerichtsstand Kassel.", "(3) Sollte eine Bestimmung dieser Bedingungen unwirksam sein, bleibt die Wirksamkeit der übrigen Bestimmungen unberührt."]
    }[n];
    if (custom) return [...lines, ...custom, ...Array.from({ length: g.int(1, 3) }, (_, k) => "(" + (custom.length + k + 1) + ") " + g.pick(filler))];
    const k = g.int(5, 10);
    for (let j = 1; j <= k; j++) lines.push("(" + j + ") " + Array.from({ length: g.int(2, 4) }, () => g.pick(filler)).join(" "));
    return lines;
  });
  const ds = ["Verantwortlich", "Erhobene Daten", "Zweck der Verarbeitung", "Rechtsgrundlagen", "Empfänger", "Übermittlung in Drittländer", "Speicherdauer", "Telematik", "Cookies", "Ihre Rechte", "Beschwerderecht"];
  const dsText = ["Wir verarbeiten Ihre Daten nur, soweit dies für den genannten Zweck erforderlich ist.", "Die Daten werden verschlüsselt übertragen.", "Eine automatisierte Entscheidungsfindung findet nicht statt.", "Sie können der Verarbeitung jederzeit mit Wirkung für die Zukunft widersprechen.", "Die Daten werden nach Ablauf der gesetzlichen Aufbewahrungsfristen gelöscht.", "Eine Weitergabe an Dritte erfolgt nur im Rahmen der gesetzlichen Vorschriften."];
  const dsec = ds.map((t, i) => {
    const out = ["### " + (i + 1) + ". " + t];
    if (t === "Speicherdauer") out.push("Vertragsdaten speichern wir zehn Jahre nach Ende des Mietvertrags, da wir handels- und steuerrechtlich dazu verpflichtet sind.");
    if (t === "Telematik") out.push("Unsere Fahrzeuge sind mit einem GPS-Modul ausgestattet. Standortdaten werden nur bei Diebstahlverdacht oder nicht fristgerechter Rückgabe ausgewertet.");
    for (let k = 0; k < g.int(4, 8); k++) out.push(g.pick(dsText) + " " + g.pick(dsText));
    return out;
  });
  const blocks = flat([
    furn.skip("de"), ["RheinMobil Autovermietung", "Pkw mieten", "Transporter mieten", "Stationen", "Angebote", "Hilfe", "Mein Konto"], furn.cookie("de"),
    "Startseite > Rechtliches > AGB",
    "## Allgemeine Mietbedingungen der RheinMobil Autovermietung GmbH",
    "Stand: 1. Juli 2026",
    "Inhalt: " + titles.map((t, i) => "§ " + (i + 1) + " " + t).join(" · "),
    paras,
    "## Datenschutzhinweise für Mietkunden",
    dsec,
    "Fragen zum Datenschutz richten Sie bitte an unseren Datenschutzbeauftragten: datenschutz@rheinmobil.example oder RheinMobil Autovermietung GmbH, Datenschutz, Wilhelmshöher Allee 210, 34119 Kassel.",
    "AGB als PDF herunterladen",
    furn.footer([["Service", ["Hilfe & FAQ", "Schaden melden", "Kontakt"]], ["Unternehmen", ["Über uns", "Karriere", "Presse"]], ["Rechtliches", ["Impressum", "AGB", "Datenschutz", "Cookie-Einstellungen"]]], "© 2026 RheinMobil Autovermietung GmbH")
  ]);
  return {
    id: "L07", kind: "rental terms and privacy notice (DE)", lang: "de",
    title: "AGB – RheinMobil Autovermietung",
    blocks,
    questions: [
      { q: "Bis wann kann ich meine Reservierung kostenlos stornieren?", type: "main", pos: "middle", ev: ["bis 48 Stunden vor Mietbeginn kostenlos stornieren"], ok: ["48 Stunden|48 hours"] },
      { q: "Was kostet eine spätere Stornierung?", type: "deep", pos: "middle", ev: ["50 % des Mietpreises, höchstens jedoch 150 €"], ok: ["50 ?%", "150"] },
      { q: "Wie hoch ist die Kaution für einen Transporter?", type: "cross", pos: "start", ev: ["für Transporter und Kleinbusse 800 €"], ok: ["800"] },
      { q: "Wie viele Kilometer pro Tag sind inklusive, und was kostet jeder weitere Kilometer bei einem Pkw?", type: "cross", pos: "middle", ev: ["Im Mietpreis sind 250 Kilometer pro Miettag enthalten", "Jeder weitere Kilometer wird mit 0,29 € berechnet"], ok: ["250", "0[,.]29"] },
      { q: "Mit wie viel Prozent Ladestand muss ich ein Elektroauto zurückgeben?", type: "deep", pos: "middle", ev: ["mit mindestens 80 % Ladestand zurückzugeben"], ok: ["80"] },
      { q: "Wo ist der Gerichtsstand?", type: "deep", pos: "end", ev: ["ist Gerichtsstand Kassel"], ok: ["Kassel"] },
      { q: "Wie lange werden meine Vertragsdaten gespeichert?", type: "deep", pos: "end", ev: ["Vertragsdaten speichern wir zehn Jahre"], ok: ["zehn Jahre|10 Jahre|ten years|10 years"] },
      { q: "An welche E-Mail-Adresse kann ich Datenschutzfragen schicken?", type: "deep", pos: "end", ev: ["datenschutz@rheinmobil.example"], ok: ["datenschutz@rheinmobil\\.example"] },
      { q: "Darf ich mit dem Mietwagen nach Norwegen fahren?", type: "none", pos: "-", ev: [], ok: [] },
      { q: "Von wann ist diese Fassung der Bedingungen?", type: "page", pos: "start", ev: ["Stand: 1. Juli 2026"], ok: ["1\\. Juli 2026|1 July 2026|July 1, 2026"] }
    ]
  };
}

// ---------------------------------------------------------------- L08: news live blog, newest first (EN)
function L08() {
  const g = mk(808);
  const upd = [
    () => `Wind gusts of ${g.int(80, 140)} km/h have been measured in ${g.pick(["Cuxhaven", "Büsum", "Emden", "Wilhelmshaven", "Norddeich", "Husum"])}.`,
    () => `Police ask people in ${g.pick(["Bremerhaven", "Stade", "Glückstadt", "Brake"])} to stay at home and avoid the dikes.`,
    () => `Deutsche Bahn says trains between ${g.pick(["Hamburg and Westerland", "Bremen and Norddeich", "Hamburg and Cuxhaven"])} are not running.`,
    () => `About ${g.int(2, 40) * 1000} households in ${g.pick(["Lower Saxony", "Schleswig-Holstein", "Bremen"])} are without power, the grid operator says.`,
    () => `Fire crews have been called out ${g.int(40, 400)} times since midnight, mostly for fallen trees.`,
    () => `The water level in ${g.pick(["Cuxhaven", "Bremerhaven", "Emden"])} is now ${g.int(1, 3)}.${g.int(0, 9)} metres above mean high water.`,
    () => `Schools in ${g.pick(["Nordfriesland", "Cuxhaven district", "Aurich district", "Dithmarschen"])} will stay closed tomorrow.`,
    () => `Our reporter in ${g.pick(["Husum", "Emden", "Cuxhaven"])} describes empty streets and waves breaking over the harbour wall.`,
    () => `The weather service has extended its warning until ${g.int(6, 22)}:00 tomorrow.`
  ];
  const items = [];
  // times run from 05:40 (first update) to 07:55 next day, written newest first
  let t = 5 * 60 + 40;
  const times = [];
  for (let i = 0; i < 240; i++) { times.push(t); t += g.int(5, 9); }
  const fmt = (m) => { const d = m >= 1440 ? "Thursday" : "Wednesday"; m %= 1440; return d + " " + String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
  const plant = {
    15: "Storm Edda has been upgraded to a severe storm. The weather service now expects gusts of up to 150 km/h on the islands.",
    95: "The Port of Hamburg has stopped all ship movements. The harbour master says the port will stay closed at least until the storm surge has passed.",
    102: "Ferries to Heligoland, Sylt and Amrum have been cancelled for the rest of the day.",
    160: "The storm surge reached 3.4 metres above mean high water at St. Pauli – the highest since 2013. The fish market is flooded.",
    239: "The Port of Hamburg reopened at 06:10. Ferry services to the islands will restart at noon, the operators say."
  };
  for (let i = 0; i < 240; i++) items.push(fmt(times[i]), plant[i] || Array.from({ length: g.int(1, 3) }, () => g.pick(upd)()).join(" "), g.r() < 0.25 ? "Share this update" : null);
  // newest first
  const pairs = [];
  for (let i = 0; i < 240; i++) pairs.push([items[i * 3], items[i * 3 + 1], items[i * 3 + 2]]);
  pairs.reverse();
  const blocks = flat([
    furn.skip(), ["Nordblick", "News", "Politics", "Business", "Sport", "Weather", "Live"], furn.login(), furn.cookie(),
    "## Live: Storm Edda hits the North Sea coast",
    "Updated " + fmt(times[239]) + " · " + "240 updates",
    "Key points", "- The Port of Hamburg was closed for most of the night and has now reopened.", "- The storm surge in Hamburg was the highest since 2013.", "- Trains and ferries to the coast and islands are still affected this morning.",
    "Turn on notifications",
    pairs,
    "This live blog has ended. Our full report is here: What Storm Edda means for the coast.",
    "## Most read", ["Who pays for storm damage to your car?", "How storm surges are measured", "Photos: the night of the storm", "Train chaos: what passengers can claim"],
    furn.newsletter(),
    furn.footer([["Nordblick", ["About", "Contact", "Jobs", "Advertise"]], ["Legal", ["Imprint", "Privacy", "Terms"]]], "© 2026 Nordblick Media")
  ]);
  return {
    id: "L08", kind: "news live blog, 240 updates newest first (EN)", lang: "en",
    title: "Live: Storm Edda hits the North Sea coast | Nordblick",
    blocks, _times: { closed: fmt(times[95]), surge: fmt(times[160]) },
    questions: [
      { q: "Is the Port of Hamburg open now?", type: "main", pos: "start", ev: ["The Port of Hamburg reopened at 06:10."], ok: ["reopen|open again|is open|06:10"] },
      { q: "When did the Port of Hamburg stop all ship movements?", type: "deep", pos: "middle", ev: ["The Port of Hamburg has stopped all ship movements."], ok: [fmt(times[95]).split(" ")[1]], note: "answer: " + fmt(times[95]) },
      { q: "How high was the storm surge at St. Pauli?", type: "deep", pos: "middle", ev: ["The storm surge reached 3.4 metres above mean high water at St. Pauli"], ok: ["3[.,]4"] },
      { q: "When will the ferries to the islands run again?", type: "cross", pos: "start", ev: ["Ferry services to the islands will restart at noon"], ok: ["noon|12:00|midday"] },
      { q: "What maximum gusts did the weather service expect when the storm was upgraded?", type: "deep", pos: "end", ev: ["gusts of up to 150 km/h on the islands"], ok: ["150"] },
      { q: "Which ferry connections were cancelled?", type: "deep", pos: "middle", ev: ["Ferries to Heligoland, Sylt and Amrum have been cancelled"], ok: ["Heligoland", "Sylt", "Amrum"] },
      { q: "What are the key points of this live blog?", type: "overview", pos: "start", ev: ["- The Port of Hamburg was closed for most of the night and has now reopened."], ok: ["port|harbour", "surge|2013"] },
      { q: "How many updates does the live blog have?", type: "page", pos: "start", ev: ["240 updates"], ok: ["240"] },
      { q: "How many people were injured by the storm?", type: "none", pos: "-", ev: [], ok: [] },
      { q: "Is the live blog still running?", type: "page", pos: "end", ev: ["This live blog has ended."], ok: ["ended|no|not"] }
    ]
  };
}

// ---------------------------------------------------------------- L09: conference programme, 3 days (EN)
function L09() {
  const g = mk(909);
  const topics = ["Federated learning", "Graph databases", "Query optimisation", "Data lakes", "Privacy-preserving analytics", "Stream processing", "Vector search", "Data quality", "Benchmarking", "Time-series storage", "Data cleaning with LLMs", "Column stores", "Provenance", "Schema evolution", "Cost-based scaling"];
  const forms = ["Towards", "Rethinking", "A study of", "Fast", "Scalable", "Practical", "Lessons from", "Benchmarking"];
  const sfirst = ["A.", "B.", "C.", "D.", "E.", "F.", "G.", "H.", "I.", "J.", "K.", "L.", "M.", "N.", "P.", "R.", "S.", "T."];
  const slast = ["Novak", "Okafor", "Lindqvist", "Garcia", "Tanaka", "Meyer", "Rossi", "Chen", "Kowalski", "Haddad", "Silva", "Andersen", "Dubois", "Petrov", "Nguyen", "Fischer", "Brennan", "Iyer", "Costa", "Weber"];
  const unis = ["TU Munich", "ETH Zurich", "University of Edinburgh", "KTH", "EPFL", "TU Delft", "University of Warsaw", "Sapienza Rome", "Uppsala University", "Aalto University", "CWI Amsterdam", "University of Porto"];
  const slots = ["09:00", "09:30", "10:00", "11:00", "11:30", "12:00", "14:00", "14:30", "15:00", "16:00", "16:30"];
  const rooms = ["Room A", "Room B", "Room C", "Room D", "Room E", "Room F", "Room G", "Room H"];
  const abs = ["We present a new method and show that it is up to three times faster on standard benchmarks.", "This talk reports on five years of running the system in production.", "We compare six open-source systems on real workloads from industry partners.", "Our approach needs no changes to existing applications.", "We show where current methods fail and propose a simple fix.", "Joint work with colleagues from industry; code and data are available.", "The results question a common assumption in the field.", "We discuss open problems and invite the audience to collaborate."];
  const plant = {
    "Day 2|14:30|Room B": "Ingrid Solheim (University of Bergen) – Sampling tricks for very large joins",
    "Day 2|14:30|Room C": "Paul Ambrose (TU Delft) – Sampling for streaming joins",
    "Day 1|14:30|Room B": "Rana Aziz (EPFL) – Join sampling revisited",
    "Day 3|11:00|Room D": "Yuki Hamada (Kyoto University) – Undo logs for learned indexes"
  };
  const days = [];
  let talks = 0;
  for (const [d, date] of [["Day 1", "Tuesday 8 June 2027"], ["Day 2", "Wednesday 9 June 2027"], ["Day 3", "Thursday 10 June 2027"]]) {
    const out = ["## " + d + " – " + date];
    out.push("08:00 – Registration and coffee, Foyer");
    if (d !== "Day 3") out.push("08:45 – Keynote, Main hall: " + (d === "Day 1" ? "Prof. Margit Halvorsen (University of Oslo) – Forty years of query optimisation" : "Dr. Samuel Achebe (Lagos Data Institute) – Data systems for the next billion users"));
    else out.push("08:45 – Keynote, Main hall: Prof. Lena Kirchhoff (TU Berlin) – What databases can learn from compilers");
    for (const s of slots) {
      if (s === "12:00") { out.push("12:30 – Lunch, Garden terrace"); }
      for (const r of rooms) {
        if (s === "12:00") continue;
        const key = d + "|" + s + "|" + r;
        const talk = plant[key] || g.pick(sfirst) + " " + g.pick(slast) + " (" + g.pick(unis) + ") – " + g.pick(forms) + " " + g.pick(topics).toLowerCase();
        out.push(s + " – " + r + ": " + talk, g.pick(abs) + " " + g.pick(abs));
        talks++;
      }
    }
    if (d === "Day 2") out.push("19:00 – Conference dinner at the Castle Restaurant (Ljubljana Castle). Tickets: €85, must be booked by 15 May 2027.");
    days.push(out);
  }
  const blocks = flat([
    furn.skip(), ["DataSys Europe 2027", "Home", "Call for Papers", "Programme", "Keynotes", "Registration", "Venue", "Travel", "Sponsors"],
    "## Programme",
    "DataSys Europe 2027 · 8–10 June 2027 · Ljubljana, Slovenia · Cankarjev dom congress centre",
    "All times are local time (CEST). The programme may still change; last update 20 October 2026.",
    "Download programme as PDF", "Add to calendar",
    "Rooms: Main hall (keynotes), Rooms A to H (talks). Room D has no step-free access; please contact us if you need help.",
    days,
    "## Workshops on 7 June",
    "Pre-conference workshops take place on Monday 7 June 2027 and need a separate ticket (€120). Topics: data engineering for science, teaching databases, and benchmarking in the cloud.",
    "## Sponsors", ["Platinum: Lumina Cloud", "Gold: Quellwerk Software, Northwind Data", "Silver: Corvid Security, Tessaract Labs"],
    furn.footer([["DataSys Europe", ["Contact: info@datasys-europe.example", "Code of conduct", "Privacy"]]], "© 2026 DataSys Europe Association")
  ]);
  return {
    id: "L09", kind: "conference programme, 3 days (EN)", lang: "en",
    title: "Programme – DataSys Europe 2027",
    blocks,
    questions: [
      { q: "Who gives the talk at 14:30 on Day 2 in Room B?", type: "cross", pos: "middle", ev: ["Ingrid Solheim (University of Bergen) – Sampling tricks for very large joins"], ok: ["Solheim"] },
      { q: "Who gives the keynote on Day 3, and what is it about?", type: "main", pos: "end", ev: ["Prof. Lena Kirchhoff (TU Berlin) – What databases can learn from compilers"], ok: ["Kirchhoff", "compiler"] },
      { q: "Where and when is the conference?", type: "main", pos: "start", ev: ["DataSys Europe 2027 · 8–10 June 2027 · Ljubljana, Slovenia"], ok: ["Ljubljana", "8[–-]10 June|June 8"] },
      { q: "How much is a ticket for the conference dinner, and by when must it be booked?", type: "deep", pos: "middle", ev: ["Tickets: €85, must be booked by 15 May 2027"], ok: ["85", "15 May"] },
      { q: "In which room and at what time is Yuki Hamada's talk?", type: "deep", pos: "end", ev: ["11:00 – Room D: Yuki Hamada"], ok: ["Room D", "11:00", "Day 3|10 June|Thursday"] },
      { q: "Which room has no step-free access?", type: "page", pos: "start", ev: ["Room D has no step-free access"], ok: ["Room D"] },
      { q: "How much do the pre-conference workshops cost?", type: "deep", pos: "end", ev: ["need a separate ticket (€120)"], ok: ["120"] },
      { q: "How many keynotes are there in total?", type: "count", pos: "all", ev: ["Prof. Margit Halvorsen", "Dr. Samuel Achebe", "Prof. Lena Kirchhoff"], ok: ["\\b3\\b|three"] },
      { q: "Is there live streaming of the talks?", type: "none", pos: "-", ev: [], ok: [] },
      { q: "When was the programme last updated?", type: "page", pos: "start", ev: ["last update 20 October 2026"], ok: ["20 October 2026|October 20"] }
    ]
  };
}

// ---------------------------------------------------------------- L10: long job ad on a company careers site (EN)
function L10() {
  const g = mk(1010);
  const similar = [];
  const st = ["Backend Developer (Go)", "Frontend Developer (React)", "Site Reliability Engineer", "Engineering Manager Payments", "QA Engineer", "Data Engineer", "Mobile Developer (Kotlin)", "Security Engineer", "Product Designer", "Technical Writer"];
  for (let i = 0; i < 70; i++) similar.push(g.pick(st), g.pick(["Berlin", "Munich", "Remote (EU)", "Vienna", "Lisbon"]) + " · " + g.pick(["Full-time", "Full-time · Hybrid"]));
  const story = [
    "Since 2014 we have grown from three founders in a Kreuzberg backyard to 640 people in five offices.",
    "Today more than 9,000 restaurants and cafés in eight countries use our point-of-sale system every day.",
    "We believe software for small businesses should be as good as software for big ones.",
    "Our engineering teams are organised in small product squads that own their services end to end.",
    "We release to production more than 40 times a day, with automated tests and gradual rollouts.",
    "Every engineer spends one week per quarter on a team of their choice to learn new parts of the product."
  ];
  const faq = [
    ["How long does the hiring process take?", "Usually three to four weeks from your application to an offer."],
    ["Can I work fully remote?", "For this role we expect you in the Berlin office two days a week; the other days are flexible."],
    ["Do you sponsor visas?", "Yes. We help with the visa process and pay for a relocation service."],
    ["Do I need to speak German?", "No. Our working language is English. We offer free German classes if you want to learn."],
    ["Can I apply for more than one role?", "Yes, but please tell us which role you prefer."],
    ["What hardware will I get?", "A MacBook Pro or a Linux laptop of your choice, plus a monitor for home."],
    ["Is there a coding challenge?", "Yes, a take-home task of about three hours, which we pay with €150."],
    ["What happens after I apply?", "You will hear from us within ten working days, even if it's a no."]
  ];
  const values = ["Customers first", "Own it", "Keep it simple", "Learn every day", "Be kind and direct"];
  const valueText = ["We visit restaurants regularly to see how our product is used.", "Teams decide how they work and take responsibility for the result.", "We prefer boring technology that works over the newest trend.", "We share what we learn in weekly demos and written notes.", "We give feedback early, clearly and with respect."];
  const benefits = ["- 30 days of paid holiday", "- €1,500 learning budget per year", "- Urban Sports Club membership", "- Company pension with 20% employer top-up", "- Deutschlandticket", "- Two weeks of work from anywhere in the EU per year", "- Parental leave top-up to 100% of salary for 8 weeks", "- Lunch on Tuesdays and Thursdays", "- Mental health support via Nilo.health", "- Virtual stock options"];
  const voices = [
    ["Mehmet, Backend Engineer", "I joined from a bank two years ago. What surprised me most is how much trust we get: my team decides itself how we split the work."],
    ["Sarah, Engineering Manager", "We hire for curiosity. You don't need to know every tool on day one, but you should enjoy finding out how things work."],
    ["Priya, SRE", "On-call is paid extra and we really do fix the causes of alerts, so nights are quiet most of the time."],
    ["Lukas, Frontend Engineer", "The restaurant visits are my favourite part. Seeing a waiter use something you built last week is a great feeling."],
    ["Ana, Product Manager", "Engineers are in the room when we decide what to build. Nobody throws tickets over a wall."],
    ["Tom, Data Engineer", "I moved from Lisbon to Berlin with the relocation service. They found me a flat in four weeks, which is quite something in Berlin."],
    ["Yara, QA Engineer", "We have a real learning culture: every Friday afternoon is reserved for reading, courses or side projects."],
    ["Felix, Backend Engineer", "Our code reviews are kind but thorough. I learned more in my first six months here than in three years before."]
  ];
  const benefitText = ["Our pension plan is run by an external provider; you can choose how much of your salary goes into it.", "The learning budget can be used for books, courses, conferences and certifications.", "Parental leave top-up is available to all parents, regardless of gender.", "Work from anywhere means any EU country with a stable internet connection.", "Lunch is cooked by a local caterer and there are always vegetarian and vegan options.", "Stock options vest over four years with a one-year cliff."];
  const blocks = flat([
    furn.skip(), ["Tablo", "Product", "Pricing", "Customers", "Careers", "Blog", "Log in", "Book a demo"], furn.cookie(),
    "Careers > Engineering > Senior Backend Engineer (Payments)",
    "## Senior Backend Engineer (Payments)",
    "Berlin · Full-time · Hybrid (2 office days a week) · Engineering",
    "Apply for this job", "Share", furn.share(),
    "## About Tablo", story, story.map((s) => s.replace("Since 2014", "Back in 2014").replace("Today", "Right now")).slice(0, 3),
    "## Our values", values.map((v, i) => ["### " + v, valueText[i]]),
    "## The role",
    "Our Payments squad builds the systems that move about €2.1 billion a year from guests to restaurants. You will join a team of six engineers, one product manager and one designer, led by Engineering Manager Dalia Rahimi.",
    "## What you will do",
    "- Design and build services in Kotlin and Go that handle card payments, tips and payouts",
    "- Improve the reliability of our payment flows; we aim for 99.98% availability",
    "- Work with our payment partners on new methods such as Twint and iDEAL",
    "- Review code, mentor two mid-level engineers and take part in the on-call rotation (one week in six)",
    "- Help us move from our old monolith to separate services",
    "## What you bring",
    "- At least 5 years of backend development experience, ideally in fintech or e-commerce",
    "- Very good knowledge of Kotlin, Java or Go",
    "- Experience with PostgreSQL and event-driven systems such as Kafka",
    "- Understanding of PCI DSS or other payment security rules is a plus",
    "- You write clearly in English",
    "## What we offer",
    "Salary range: €85,000 – €102,000 a year, depending on experience, plus virtual stock options.",
    benefits,
    "### Benefits in detail", benefitText,
    "## Our tech stack", ["Kotlin", "Go", "PostgreSQL", "Kafka", "Kubernetes", "Terraform", "AWS", "Datadog", "GitHub Actions"].map((x) => "- " + x),
    "## How we hire",
    "1. 30-minute call with our recruiter Jonas Weller", "2. Take-home task (about 3 hours, paid)", "3. Technical interview with two engineers", "4. Values interview with the hiring manager", "5. Offer",
    "## FAQ", faq.map(([q, a]) => ["Q: " + q, "A: " + a]),
    "## Ready to apply?",
    "Apply with your CV through the form below by 30 November 2026. A cover letter is optional. If you have questions about the role, write to Jonas Weller at talent@tablo.example.",
    "First name", "Last name", "Email", "CV (PDF, max. 10 MB)", "LinkedIn profile (optional)", "Earliest start date", "Salary expectation", "I agree to the privacy notice for applicants.", "Submit application",
    "## Similar jobs at Tablo", similar,
    "## What our team says", voices.map(([w, t]) => [t, "— " + w]),
    "## Life at Tablo", "Read our engineering blog", "Meet the team", "Our offices", "Diversity at Tablo",
    furn.footer([["Product", ["POS system", "Online ordering", "Payments", "Pricing"]], ["Company", ["About", "Careers", "Press", "Contact"]], ["Legal", ["Imprint", "Privacy", "Terms"]]], "© 2026 Tablo GmbH, Berlin")
  ]);
  return {
    id: "L10", kind: "long job ad on a careers site (EN)", lang: "en",
    title: "Senior Backend Engineer (Payments) – Careers at Tablo",
    blocks,
    questions: [
      { q: "What is the salary range for this job?", type: "main", pos: "middle", ev: ["Salary range: €85,000 – €102,000 a year"], ok: ["85[,.]?000", "102[,.]?000"] },
      { q: "What is the deadline to apply, and who can I contact with questions?", type: "main", pos: "end", ev: ["by 30 November 2026", "write to Jonas Weller at talent@tablo.example"], ok: ["30 November 2026|November 30", "Weller|talent@tablo\\.example"] },
      { q: "How many days a week do I have to be in the office?", type: "main", pos: "start", ev: ["Hybrid (2 office days a week)"], ok: ["\\b2\\b|two"] },
      { q: "Who leads the team I would join?", type: "deep", pos: "middle", ev: ["led by Engineering Manager Dalia Rahimi"], ok: ["Dalia Rahimi|Rahimi"] },
      { q: "How much is the take-home task paid?", type: "deep", pos: "end", ev: ["which we pay with €150"], ok: ["150"] },
      { q: "Do they sponsor visas?", type: "deep", pos: "end", ev: ["We help with the visa process and pay for a relocation service."], ok: ["yes|sponsor|help"] },
      { q: "How many years of experience do they want?", type: "main", pos: "middle", ev: ["At least 5 years of backend development experience"], ok: ["\\b5\\b|five"] },
      { q: "How many steps does the hiring process have, and what are they?", type: "overview", pos: "middle", ev: ["1. 30-minute call with our recruiter Jonas Weller", "5. Offer"], ok: ["\\b5\\b|five|call", "offer"] },
      { q: "Is there a signing bonus?", type: "none", pos: "-", ev: [], ok: [] },
      { q: "What do I need to fill in on the application form?", type: "page", pos: "end", ev: ["CV (PDF, max. 10 MB)"], ok: ["CV"] }
    ]
  };
}

module.exports = [L06(), L07(), L08(), L09(), L10()];
