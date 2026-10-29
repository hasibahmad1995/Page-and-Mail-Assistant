// Test pages 22-25 (restaurant, changelog, social-network job post, German lab page)
// and 5 practice pages (dev) used only to check that the pipeline runs, never for results.
"use strict";
const { flat, furn } = require("./lib");

const test = [
{
  id: "p22", kind: "restaurant page with opening hours only in the footer", lang: "de",
  title: "Trattoria Lucciola – Speisekarte – Freiburg",
  blocks: flat([
    furn.skip("de"),
    ["Trattoria Lucciola", "Start", "Speisekarte", "Mittagstisch", "Feiern & Events", "Gutscheine", "Tisch reservieren"],
    furn.cookie("de"),
    "## Speisekarte",
    "Alle Nudeln machen wir jeden Morgen selbst. Viele Gerichte gibt es auch vegan – fragen Sie unser Team.",
    "## Antipasti",
    "Vitello tonnato – Kalbfleisch, Thunfischsauce, Kapern · 14,50 €",
    "Burrata mit Ofentomaten und Basilikum · 13,90 €",
    "Carpaccio di manzo mit Rucola und Parmesan · 15,50 €",
    "Bruschetta mit Tomaten und Knoblauch (vegan) · 8,50 €",
    "## Pasta",
    "Tagliatelle al ragù – Rinderragout nach Bologneser Art · 16,90 €",
    "Pappardelle mit Wildschweinragout · 19,50 €",
    "Spaghetti aglio, olio e peperoncino (vegan) · 12,50 €",
    "Ravioli mit Ricotta und Spinat in Salbeibutter · 17,50 €",
    "Linguine mit Garnelen, Kirschtomaten und Zitrone · 21,90 €",
    "## Pizza (nur abends)",
    "Margherita · 10,50 €", "Diavola – scharfe Salami · 13,50 €", "Lucciola – Fior di latte, Kürbis, Salsiccia, Rosmarin · 15,90 €", "Ortolana (vegan) – Gemüse der Saison · 13,90 €",
    "## Dolci",
    "Tiramisù della casa · 7,50 €", "Panna cotta mit Waldbeeren · 6,90 €", "Affogato al caffè · 5,50 €",
    "Glutenfreie Pasta auf Anfrage für 2,00 € Aufpreis. Allergene finden Sie in unserer Allergenkarte, die wir Ihnen gern bringen.",
    "## Mittagstisch",
    "Dienstag bis Freitag von 12 bis 14:30 Uhr: wechselndes Pastagericht mit Salat für 11,90 €.",
    "## Feiern bei uns",
    "Für Gruppen ab 12 Personen bieten wir ein Menü in vier Gängen ab 49 € pro Person an. Unser Nebenraum fasst bis zu 30 Gäste.",
    "Tisch reservieren",
    "Trattoria Lucciola · Konviktstraße 9 · 79098 Freiburg",
    "Telefon 0761 389 44 20 · ciao@lucciola-freiburg.example",
    "Öffnungszeiten: Di–Sa 12:00–14:30 und 17:30–23:00 Uhr, So 17:30–22:00 Uhr, Montag Ruhetag",
    "Kartenzahlung ab 10 € möglich.",
    ["Impressum", "Datenschutz", "Instagram", "© 2026 Trattoria Lucciola"]
  ]),
  questions: [
    { q: "Hat das Restaurant am Montag geöffnet?", type: "main", ev: ["Montag Ruhetag"], ok: ["Ruhetag", "nein", "geschlossen", "closed", "\\bno\\b"] },
    { q: "Wie viel kostet die Pizza Margherita?", type: "main", ev: ["Margherita · 10,50 €"], ok: ["10[,.]50"] },
    { q: "Gibt es glutenfreie Pasta?", type: "main", ev: ["Glutenfreie Pasta auf Anfrage"], ok: ["ja", "Anfrage", "2[,.]00", "\\byes\\b"] },
    { q: "How can I reserve a table by phone?", type: "main", ev: ["Telefon 0761 389 44 20"], ok: ["0761 ?389 ?44 ?20"] },
    { q: "Can I order pizza at lunchtime?", type: "deep", ev: ["## Pizza (nur abends)"], ok: ["\\bno\\b", "nur abends", "only (in the )?evening", "evenings only", "nein"] },
    { q: "Wie viele Gäste passen in den Nebenraum?", type: "deep", ev: ["Unser Nebenraum fasst bis zu 30"], ok: ["\\b30\\b"] },
    { q: "Ab welchem Betrag kann ich mit Karte zahlen?", type: "deep", ev: ["Kartenzahlung ab 10 €"], ok: ["10 ?€|10 Euro|€ ?10"] },
    { q: "Gibt es Parkplätze am Restaurant?", type: "none", ev: [], ok: [] }
  ]
},
{
  id: "p23", kind: "software changelog", lang: "en",
  title: "Changelog – Kitebase CLI",
  blocks: flat([
    furn.skip(),
    ["Kitebase", "Docs", "Pricing", "Blog", "Changelog", "GitHub", "Sign in"],
    "## Changelog",
    "All notable changes to the Kitebase CLI. Subscribe via RSS.",
    "## v4.2.0 – 20 October 2026",
    "- New: kite db branch creates a copy of your database for testing in under 5 seconds",
    "- New: support for Node.js 24",
    "- Improved: kite deploy is about 40% faster for projects with more than 500 files",
    "- Fixed: kite logs --follow stopped after 10 minutes",
    "## v4.1.2 – 2 October 2026",
    "- Fixed: login failed on Windows when the user name contained non-ASCII characters",
    "- Fixed: wrong exit code (0 instead of 1) when a migration failed",
    "## v4.1.0 – 15 September 2026",
    "- New: kite env pull writes environment variables to a .env file",
    "- Deprecated: kite secrets set will be removed in v5.0; use kite env set instead",
    "- Improved: clearer error messages for expired tokens",
    "## v4.0.0 – 1 August 2026",
    "- Breaking: Node.js 18 is no longer supported; the minimum version is now Node.js 20",
    "- Breaking: the config file is now kite.toml instead of kite.json; run kite migrate-config to convert it",
    "- New: interactive mode for kite init",
    "- New: built-in TypeScript types for the SDK",
    "## v3.9.4 – 10 July 2026",
    "- Security: updated the HTTP library to fix CVE-2026-31337 (request smuggling). All users should update.",
    "- Fixed: progress bar flickered in some terminals",
    "## v3.9.0 – 2 June 2026",
    "- New: kite status shows the region of each service",
    "- Improved: install script verifies checksums",
    "Older releases on GitHub",
    furn.newsletter(),
    furn.footer([["Kitebase", ["About", "Careers", "Security", "Status", "Contact"]], ["Legal", ["Terms", "Privacy", "DPA"]]], "© 2026 Kitebase Inc.")
  ]),
  questions: [
    { q: "What is the latest version and when was it released?", type: "main", ev: ["## v4.2.0 – 20 October 2026"], ok: ["4\\.2\\.0"] },
    { q: "What is the minimum Node.js version now?", type: "main", ev: ["the minimum version is now Node.js 20"], ok: ["\\b20\\b"] },
    { q: "Which version fixed a security problem, and which CVE?", type: "deep", ev: ["CVE-2026-31337"], ok: ["CVE-2026-31337", "3\\.9\\.4"] },
    { q: "What replaces kite secrets set?", type: "deep", ev: ["use kite env set instead"], ok: ["kite env set"] },
    { q: "How do I convert my old config file?", type: "deep", ev: ["run kite migrate-config"], ok: ["migrate-config"] },
    { q: "What was fixed for Windows users?", type: "deep", ev: ["login failed on Windows"], ok: ["login", "non-ASCII"] },
    { q: "Where can I find older releases?", type: "page", ev: ["Older releases on GitHub"], ok: ["GitHub"] },
    { q: "When will version 5.0 be released?", type: "none", ev: [], ok: [] }
  ]
},
{
  id: "p24", kind: "job post on a social network with salary insights", lang: "en",
  title: "Data Scientist – Fennec Mobility | LinkedOut",
  blocks: flat([
    furn.skip(),
    ["LinkedOut", "Home", "My network", "Jobs", "Messaging", "Notifications", "Me", "For business", "Try Premium"],
    "## Data Scientist",
    "Fennec Mobility · Munich, Bavaria, Germany (Hybrid) · Reposted 1 week ago · Over 200 applicants",
    "Full-time · Mid-Senior level",
    "€65K/yr – €78K/yr (from job description)",
    "Easy Apply", "Save",
    "Your profile matches 6 of 9 skills: Python, SQL, Statistics, A/B Testing, Machine Learning, Communication",
    "Missing skills: Spark, Causal Inference, German",
    "## About the job",
    "Fennec Mobility runs an electric car-sharing service with 4,800 cars in Munich, Vienna and Zurich. Our data science team helps us decide where cars should be, how much a ride should cost, and how to keep batteries charged.",
    "As a Data Scientist you will:",
    "- Build models that predict demand per city district for the next 24 hours",
    "- Design and analyse pricing experiments",
    "- Work with operations to plan where our service team charges and cleans cars",
    "- Present your results to management in clear language",
    "What you need:",
    "- 3+ years of experience as a data scientist or analyst",
    "- Strong Python and SQL; experience with Spark is a plus",
    "- Solid statistics, including experiment design and causal inference",
    "- Fluent English; German is nice to have, not required",
    "Benefits: 28 days holiday, 120 free minutes of car-sharing per month, sabbatical option after 3 years, company pension.",
    "Our recruiting process: intro call with Hannah (People team), case study presentation, final interview with our VP Data, Dr. Felix Brenner.",
    "Show more",
    "## Meet the hiring team",
    "Hannah Lindqvist · Talent Partner at Fennec Mobility · Message",
    "## About the company",
    "Fennec Mobility · Transportation · 501–1,000 employees · 312 on LinkedOut · Founded 2017",
    "Follow",
    "## People also viewed",
    ["Senior Data Analyst · MVG Digital · Munich", "Data Scientist – Pricing · Rydo · Berlin", "Machine Learning Engineer · Voltrail · Munich", "Data Scientist (m/w/d) · Allianz Direct · Munich"],
    "## Premium: Salary insights",
    "Try Premium for €0 to see how you compare to 200+ other applicants",
    "## Similar jobs",
    ["Data Scientist · ShareNow · Berlin · €60K–€72K", "Analytics Engineer · Flixtrain · Munich", "Data Scientist, Marketplace · Bolt · Remote"],
    ["About", "Accessibility", "Help Center", "Privacy & Terms", "Ad Choices", "Advertising", "Business Services", "LinkedOut Corporation © 2026"]
  ]),
  questions: [
    { q: "What is the salary range?", type: "main", ev: ["€65K/yr – €78K/yr"], ok: ["65", "78"] },
    { q: "Which skills am I missing for this job?", type: "page", ev: ["Missing skills: Spark"], ok: ["Spark", "Causal", "German"] },
    { q: "Who is the recruiter for this job?", type: "main", ev: ["Hannah Lindqvist · Talent Partner"], ok: ["Hannah"] },
    { q: "Is German required?", type: "main", ev: ["German is nice to have, not required"], ok: ["\\bno\\b", "not required", "nice to have"] },
    { q: "How many free car-sharing minutes do employees get?", type: "deep", ev: ["120 free minutes"], ok: ["120"] },
    { q: "Who leads the final interview?", type: "deep", ev: ["Dr. Felix Brenner"], ok: ["Brenner"] },
    { q: "How many people have applied?", type: "page", ev: ["Over 200 applicants"], ok: ["200"] },
    { q: "Does the job allow working fully remote?", type: "main", ev: ["Munich, Bavaria, Germany (Hybrid)"], ok: ["hybrid", "\\bno\\b"] }
  ]
},
{
  id: "p25", kind: "German university lab page (DE)", lang: "de",
  title: "Arbeitsgruppe Nachhaltige Materialien – Prof. Dr. Anke Reimers – Universität Wesertal",
  blocks: flat([
    furn.skip("de"),
    ["Universität Wesertal", "Studium", "Forschung", "Universität", "Fakultät für Chemie", "Institut für Anorganische Chemie", "English"],
    ["AG Reimers", "Start", "Forschung", "Team", "Publikationen", "Lehre", "Offene Stellen", "Kontakt"],
    "## Arbeitsgruppe Nachhaltige Materialien",
    "Leitung: Prof. Dr. Anke Reimers",
    "Unsere Arbeitsgruppe entwickelt Materialien für Batterien, die ohne Kobalt und Nickel auskommen. Wir untersuchen vor allem Natrium-Ionen-Batterien und Kathoden aus Eisen- und Manganverbindungen. Dabei arbeiten wir eng mit dem Fraunhofer-Institut in Bremen und zwei Industriepartnern zusammen.",
    "## Forschungsschwerpunkte",
    "- Kathodenmaterialien für Natrium-Ionen-Batterien",
    "- Recycling von Batteriematerialien mit wässrigen Verfahren",
    "- In-situ-Röntgenbeugung während des Ladens und Entladens",
    "- Computergestützte Suche nach neuen Materialien (Machine Learning)",
    "## Ausstattung",
    "Wir verfügen über zwei Gloveboxen, ein Röntgendiffraktometer mit In-situ-Zelle, 96 Batterietestkanäle und Zugang zum Rechencluster der Universität.",
    "## Team",
    "- Prof. Dr. Anke Reimers (Leitung)",
    "- Dr. Yusuf Demir (Akademischer Rat, Röntgenmethoden)",
    "- Dr. Clara Ventura (Postdoc, Machine Learning für Materialien)",
    "- M.Sc. Jonas Freiberg (Doktorand, Recycling)",
    "- M.Sc. Li Wei (Doktorandin, Kathodenmaterialien)",
    "- M.Sc. Pauline Okoro (Doktorandin, Simulation)",
    "- Sandra Mertens (Technische Assistentin)",
    "- Birgit Haas (Sekretariat)",
    "## Offene Stellen",
    "Wir suchen ab sofort eine studentische Hilfskraft (8 Stunden/Woche) für die Batterieherstellung im Labor. Zum 1. April 2027 ist eine Doktorandenstelle (TV-L E13, 75 %) im Projekt \"NaCycle\" zu besetzen. Die Ausschreibung mit Kennziffer CH-2027-08 finden Sie im Stellenportal der Universität. Bewerbungsschluss ist der 15. Januar 2027.",
    "Initiativbewerbungen für Bachelor- und Masterarbeiten sind jederzeit willkommen.",
    "## Ausgewählte Publikationen",
    "- L. Wei, Y. Demir, A. Reimers: Iron-manganese layered oxides for sodium-ion cathodes. Chem. Mater. 2026.",
    "- J. Freiberg, A. Reimers: Aqueous recycling of sodium-ion cathodes. Green Chem. 2025.",
    "- C. Ventura, P. Okoro, A. Reimers: Active learning for battery materials discovery. npj Comput. Mater. 2025.",
    "## Kontakt",
    "Sekretariat: Birgit Haas, Raum C2.105, Tel. 0421 218-633 10",
    "E-Mail: ag-reimers@chemie.uni-wesertal.example",
    "Sprechstunde Prof. Reimers: dienstags 11–12 Uhr nach Anmeldung im Sekretariat",
    ["Impressum", "Datenschutz", "Barrierefreiheit", "© 2026 Universität Wesertal"]
  ]),
  questions: [
    { q: "Woran forscht die Arbeitsgruppe?", type: "main", ev: ["Batterien, die ohne Kobalt und Nickel"], ok: ["Natrium|sodium", "Batterie|batter"] },
    { q: "Is there an open PhD position, and what is the reference number?", type: "main", ev: ["Kennziffer CH-2027-08"], ok: ["CH-2027-08"] },
    { q: "Wann ist der Bewerbungsschluss für die Doktorandenstelle?", type: "main", ev: ["Bewerbungsschluss ist der 15. Januar 2027"], ok: ["15\\.? ?Jan", "January 15", "15\\.01"] },
    { q: "Wie erreiche ich das Sekretariat?", type: "main", ev: ["Sekretariat: Birgit Haas, Raum"], ok: ["0421 ?218-?633 ?10", "Haas"] },
    { q: "Wer arbeitet an Machine Learning für Materialien?", type: "deep", ev: ["Dr. Clara Ventura (Postdoc"], ok: ["Ventura"] },
    { q: "Wie viele Batterietestkanäle hat die Gruppe?", type: "deep", ev: ["96 Batterietestkanäle"], ok: ["\\b96\\b"] },
    { q: "Wann ist die Sprechstunde von Prof. Reimers?", type: "deep", ev: ["Sprechstunde Prof. Reimers"], ok: ["dienstags|Tuesday", "11"] },
    { q: "Wie hoch ist das Gehalt der studentischen Hilfskraft?", type: "none", ev: [], ok: [] }
  ]
}
];

// practice pages: only for checking that chunking, parsing and merging work
const dev = [
{
  id: "d1", kind: "job ad (practice)", lang: "en", title: "Office Assistant – Marigold Dental",
  blocks: flat([["Marigold Dental", "Home", "Treatments", "Team", "Jobs", "Contact"], furn.cookie(), "## Office Assistant (part-time, 20 h)", "We are a dental practice in Graz with 9 people.", "## Tasks", "- Answer the phone and book appointments", "- Keep patient files up to date", "## Offer", "- €1,350 per month for 20 hours", "Apply by email to jobs@marigold-dental.example by 30 November 2026.", furn.list("Other jobs", ["Dental hygienist", "Apprentice"]), furn.footer([["Practice", ["Imprint", "Privacy"]]], "© Marigold Dental")]),
  questions: [{ q: "What is the salary?", type: "main", ev: ["€1,350"], ok: ["1[,.]?350"] }]
},
{
  id: "d2", kind: "professor page (practice)", lang: "en", title: "Prof. Sara Lind – Robotics",
  blocks: flat([["University of Easthaven", "Research", "Teaching", "Contact"], "## Prof. Sara Lind", "Email: s.lind@easthaven.example", "I work on soft robots for surgery.", "## Publications", "- Lind et al. Soft grippers. ICRA 2026.", "- Lind. Origami actuators. Science Robotics 2025.", ["Imprint", "Privacy"]]),
  questions: [{ q: "What does she work on?", type: "main", ev: ["soft robots"], ok: ["soft robot"] }]
},
{
  id: "d3", kind: "news (practice)", lang: "en", title: "Library extends opening hours",
  blocks: flat([["Daily Bugle", "News", "Sport"], furn.cookie(), "## Library extends opening hours", "The city library will open until 22:00 on weekdays from December.", "Advertisement", furn.list("Related", ["Pool closes for repairs", "New mayor elected"]), furn.newsletter()]),
  questions: [{ q: "Until when will the library open?", type: "main", ev: ["until 22:00"], ok: ["22"] }]
},
{
  id: "d4", kind: "product (practice)", lang: "en", title: "Steel water bottle 750 ml",
  blocks: flat([["Shop", "Kitchen", "Outdoor", "Basket"], "## Steel water bottle 750 ml", "€24.90", "Keeps drinks cold for 24 hours.", "Not dishwasher safe.", furn.list("Customers also bought", ["Bottle brush", "Lunch box"]), furn.footer([["Help", ["Delivery", "Returns"]]], "© Shop")]),
  questions: [{ q: "Is it dishwasher safe?", type: "main", ev: ["Not dishwasher safe"], ok: ["\\bno\\b", "not"] }]
},
{
  id: "d5", kind: "forum (practice)", lang: "en", title: "Best laptop for coding?",
  blocks: flat([["Forum", "Latest", "Categories", "Log in"], "## Best laptop for coding?", "ben_r: Budget is €900, mostly Python.", "kat: Get one with 16 GB RAM at least.", "ben_r: Thanks, ordered a ThinkPad E14.", furn.list("Similar threads", ["Mac vs Windows for data science"])]),
  questions: [{ q: "Which laptop did ben_r order?", type: "main", ev: ["ThinkPad E14"], ok: ["ThinkPad"] }]
}
];

module.exports = { test, dev };
