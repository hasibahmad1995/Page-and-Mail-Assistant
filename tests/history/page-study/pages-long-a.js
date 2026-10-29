// Long test pages 1-5: a job search page, a German university job page, a wiki article, a forum thread, API docs.
// Repeating parts (job cards, posts, endpoints...) are generated from word lists; the facts asked about are planted by hand
// at the start, middle and end. Question types: main, deep, page, none, cross (two similar items), count (needs the whole page),
// overview (needs the big picture). Written before any model run on them.
"use strict";
const { flat, furn } = require("./lib");
const { mk } = require("./longlib");

// ---------------------------------------------------------------- L01: job search results (EN)
function L01() {
  const g = mk(101);
  const titles = ["Data Analyst", "Senior Data Analyst", "BI Developer", "Data Engineer", "Machine Learning Engineer", "Data Scientist", "Product Analyst", "Marketing Analyst", "Data Platform Engineer", "MLOps Engineer", "Business Analyst", "Reporting Specialist", "Head of Data", "Junior Data Scientist", "Statistician", "Research Data Manager", "Pricing Analyst", "Supply Chain Analyst", "Analytics Consultant", "Data Architect"];
  const companies = ["Nordlicht Energie AG", "Faro Health GmbH", "Quellwerk Software", "Lindenhof Retail SE", "Parcelia Logistics", "Hanse Digital Bank", "Moorfeld Pharma", "Kiebitz Travel", "Velocity Parts GmbH", "Grünspan Media", "Atlas Reinsurance Services", "Ostwind Mobility", "Tessaract Labs", "Rheinblick Versicherung", "Sonnberg Foods", "Pixelhafen Games", "Blauwal Analytics", "Merkur Stadtwerke", "Corvid Security", "Elbtal Klinikum", "Novaterra Agrar", "Fjord Fintech", "Weststern Telecom", "Haverkamp & Söhne", "Lumos Education"];
  const cities = ["Berlin", "Hamburg", "Munich", "Cologne", "Frankfurt", "Stuttgart", "Düsseldorf", "Leipzig", "Dresden", "Hanover", "Nuremberg", "Bremen", "Essen", "Dortmund", "Mannheim", "Karlsruhe"];
  const tools = ["Power BI", "Tableau", "Looker", "dbt", "Airflow", "Snowflake", "BigQuery", "Databricks", "Python", "R", "SQL", "Spark", "Kafka", "Azure", "AWS", "Excel"];
  const snip = [
    (t1, t2) => `You will build reports in ${t1} and help our teams make better decisions with ${t2}.`,
    (t1, t2) => `Join a small team that owns our data platform on ${t1} and ${t2}.`,
    (t1, t2) => `Turn raw data into clear dashboards; ${t1} experience is required, ${t2} is a plus.`,
    (t1, t2) => `Work closely with product managers and run analyses in ${t1} and ${t2}.`,
    (t1, t2) => `Maintain pipelines in ${t1}, write tests and document our ${t2} models.`,
    (t1, t2) => `Help us move our reporting from spreadsheets to ${t1}, with data stored in ${t2}.`,
    (t1, t2) => `Forecast demand and prices using ${t1}; you will present results to management in ${t2}.`
  ];
  const wsTitles = ["Working Student Data Analytics", "Working Student BI", "Working Student Data Engineering", "Working Student Controlling & Data"];
  const cards = [];
  let ws = 0;
  for (let i = 1; i <= 150; i++) {
    let c;
    const two = () => g.pick(snip)(g.pick(tools), g.pick(tools)) + " " + g.pick(snip)(g.pick(tools), g.pick(tools));
    if (i === 3) c = ["Data Engineer (m/w/d)", "Kestrel Mobility GmbH", "Berlin · Full-time · Hybrid", "€62,500 – €70,500 a year", "Build streaming pipelines for our e-scooter fleet data with Kafka and Flink.", "Posted 2 days ago"];
    else if (i === 31) c = ["Analytics Engineer", "Brightwater Re", "Munich · Full-time", "€71,500 – €78,500 a year", "Model reinsurance data in dbt and support our actuaries with clean tables.", "Posted 9 days ago"];
    else if (i === 70) c = ["Data Quality Manager (all genders)", "Sorbian Seed Bank e.V.", "Leipzig · Full-time · Remote possible", "Salary not shown", "Keep our seed inventory data correct and train colleagues in careful data entry.", "Posted 14 days ago"];
    else if (i === 82) c = ["Analytics Engineer", "Brightwater Insurance", "Cologne · Full-time · Hybrid", "€58,500 – €66,500 a year", "Turn claims data into clean models for pricing and fraud detection.", "Posted 5 days ago"];
    else if (i === 146) c = ["Working Student Data Science", "Altmark Stadtwerke", "Magdeburg · Working student", "€16.50 an hour", "Help forecast heat demand for our district heating network, 15–20 hours a week.", "Posted 21 days ago"];
    else if (g.r() < 0.14) {
      const lo = g.int(13, 17);
      c = [g.pick(wsTitles), g.pick(companies), g.pick(cities) + " · Working student", g.r() < 0.5 ? "€" + lo + " an hour" : "Salary not shown", two(), "Posted " + g.int(1, 29) + " days ago"];
    } else {
      const lo = g.int(42, 85);
      c = [g.pick(titles), g.pick(companies), g.pick(cities) + " · " + g.pick(["Full-time", "Full-time · Hybrid", "Full-time · Remote", "Part-time"]), g.r() < 0.6 ? "€" + lo + ",000 – €" + (lo + g.int(4, 12)) + ",000 a year" : "Salary not shown", two(), g.r() < 0.1 ? "Posted today" : "Posted " + g.int(1, 30) + " days ago"];
    }
    if (/Working student/.test(c[2])) ws++;
    cards.push(c, "Save job");
  }
  const popular = flat(["Data analyst Berlin", "Data scientist remote", "Power BI jobs", "SQL jobs Hamburg", "Junior data analyst", "Working student data", "Data engineer Munich", "BI developer Cologne", "Machine learning jobs", "Python jobs Frankfurt", "Analytics jobs Leipzig", "Tableau jobs", "Data jobs English speaking", "Data jobs part-time", "Statistics jobs", "Controlling jobs", "Business intelligence jobs", "Data jobs no German", "AI jobs Germany", "Product analyst jobs"]);
  const advice = [
    ["How to write a CV for data jobs", "Recruiters look at your projects first. Here is how to show them in one page."],
    ["SQL interview questions", "The 25 questions we hear most often, with short answers you can practise."],
    ["Data analyst salaries in Germany", "What juniors and seniors earn in different cities, based on 12,000 job ads."],
    ["Do I need German for a data job?", "Many teams work in English, but some tasks need German. What to expect."],
    ["Working student contracts explained", "Hours, pay and insurance rules for students who work next to their studies."],
    ["From Excel to Power BI", "A step-by-step plan for analysts who want to move to dashboards."]
  ];
  const blocks = flat([
    furn.skip(), ["JobNest", "Find jobs", "Companies", "Salaries", "Career advice", "For employers", "Post a job"], furn.login(), furn.cookie(),
    "## Data & Analytics jobs in Germany",
    "Showing 1–150 of 487 jobs",
    "Active filters: Data & Analytics · Germany · Posted in the last 30 days",
    "Clear all filters",
    "## Filters",
    "Work model", "On-site (251)", "Hybrid (160)", "Remote (76)",
    "Job type", "Full-time (379)", "Part-time (41)", "Working student (52)", "Internship (15)",
    "City", ...cities.map((c, i) => c + " (" + (40 - i * 2) + ")"),
    "Salary", "Show only jobs with salary", "€40,000+", "€55,000+", "€70,000+",
    "Sort by: Most relevant", "Most relevant", "Newest", "Highest salary",
    "Create job alert for this search",
    cards,
    "## Salary insights for data jobs",
    "Median advertised salary in this search: €61,000 a year. Juniors usually start between €44,000 and €52,000; senior roles often pay €75,000 or more. Salaries are highest in Munich and Frankfurt.",
    "Page 1 of 4", "1", "2", "3", "4", "Next page",
    "## Popular searches", popular,
    "## Career advice", advice,
    furn.footer([
      ["Job seekers", ["Browse jobs", "Browse companies", "Salary checker", "Career advice", "CV templates", "Job alerts"]],
      ["Employers", ["Post a job", "Pricing", "Employer branding"]],
      ["JobNest", ["About us", "Press", "Help centre", "Contact"]],
      ["Legal", ["Imprint", "Privacy policy", "Terms of use", "Cookie settings"]]
    ], "© 2026 JobNest GmbH. All rights reserved.")
  ]);
  return {
    id: "L01", kind: "job search results, 150 cards (EN)", lang: "en",
    title: "Data & Analytics jobs in Germany | JobNest",
    blocks,
    questions: [
      { q: "How many jobs did this search find in total?", type: "main", pos: "start", ev: ["Showing 1–150 of 487 jobs"], ok: ["487"] },
      { q: "What salary does the Data Engineer job at Kestrel Mobility offer?", type: "main", pos: "start", ev: ["€62,500 – €70,500 a year"], ok: ["62[,.]?500", "70[,.]?500"] },
      { q: "What salary is offered for the Analytics Engineer job at Brightwater Insurance in Cologne?", type: "cross", pos: "middle", ev: ["€58,500 – €66,500 a year"], ok: ["58[,.]?500"] },
      { q: "Which organisation posted the 'Data Quality Manager (all genders)' job, and where is it?", type: "deep", pos: "middle", ev: ["Sorbian Seed Bank e.V.", "Leipzig · Full-time · Remote possible"], ok: ["Sorbian", "Leipzig"] },
      { q: "What is the hourly pay for the working student job at Altmark Stadtwerke?", type: "deep", pos: "end", ev: ["€16.50 an hour"], ok: ["16[.,]50"] },
      { q: "Which filters are currently active on this search?", type: "page", pos: "start", ev: ["Active filters: Data & Analytics · Germany · Posted in the last 30 days"], ok: ["30 days"] },
      { q: "Is there a next page of results, and how many pages are there?", type: "page", pos: "end", ev: ["Page 1 of 4"], ok: ["\\b4\\b|four"] },
      { q: "Does any job on this page offer a four-day week?", type: "none", pos: "-", ev: [], ok: [] },
      { q: "What salary does Kestrel Mobility pay for its Data Engineer job in Hamburg?", type: "none", pos: "-", ev: [], ok: [] },
      { q: "How many working student jobs are listed on this page?", type: "count", pos: "all", ev: [], ok: ["\\b" + ws + "\\b"], note: "answer: " + ws }
    ]
  };
}

// ---------------------------------------------------------------- L02: university job page (DE)
function L02() {
  const g = mk(202);
  const fields = [
    ["Informatik", ["Mitarbeit in Forschungsprojekten zu verteilten Systemen", "Betreuung von Laborpraktika im Bachelorstudiengang", "Entwicklung und Pflege von Software-Prototypen", "Veröffentlichung von Ergebnissen auf Fachkonferenzen", "Mitwirkung bei der Einwerbung von Drittmitteln"]],
    ["Elektrotechnik", ["Aufbau und Betrieb eines Prüfstands für Leistungselektronik", "Durchführung von Messreihen und deren Auswertung", "Betreuung von Abschlussarbeiten", "Mitarbeit in der Lehre im Umfang von 4 SWS", "Zusammenarbeit mit Industriepartnern aus der Region"]],
    ["Maschinenbau", ["Konstruktion von Versuchsaufbauten mit CAD", "Simulation von Strömungen mit CFD-Werkzeugen", "Betreuung von Studierenden in Projektarbeiten", "Pflege der Laborgeräte", "Dokumentation der Versuchsergebnisse"]],
    ["Wirtschaft", ["Unterstützung bei Lehrveranstaltungen im Controlling", "Durchführung empirischer Studien mit Unternehmen", "Auswertung von Befragungen mit Statistiksoftware", "Organisation von Workshops und Tagungen", "Mitarbeit an Förderanträgen"]],
    ["Verwaltung", ["Bearbeitung von Anfragen von Studierenden", "Pflege der Daten im Campus-Management-System", "Organisation von Prüfungsterminen", "Vorbereitung von Sitzungen der Gremien", "Allgemeine Büro- und Sekretariatsaufgaben"]]
  ];
  const profil = ["Abgeschlossenes wissenschaftliches Hochschulstudium (Master oder Diplom) in einem passenden Fach", "Gute Kenntnisse in Python oder MATLAB", "Sehr gute Deutsch- und gute Englischkenntnisse", "Freude an der Arbeit mit Studierenden", "Selbstständige und strukturierte Arbeitsweise", "Erfahrung in der Projektarbeit ist von Vorteil", "Teamfähigkeit und Kommunikationsstärke", "Bereitschaft zur Promotion ist erwünscht", "Abgeschlossene Berufsausbildung oder Bachelorabschluss", "Sicherer Umgang mit MS Office"];
  const bieten = ["Vergütung nach TV-L", "Flexible Arbeitszeiten und die Möglichkeit zum mobilen Arbeiten", "Betriebliche Altersvorsorge (VBL)", "Vielfältige Weiterbildungsangebote", "Ein Jobticket für den Nahverkehr", "Angebote des Hochschulsports"];
  const names = ["Prof. Dr. Henrike Vossmann", "Prof. Dr. Lars Tiedemann", "Dr. Petra Kowalczyk", "Prof. Dr. Ahmet Yıldırım", "Prof. Dr. Clara Brennecke", "Dr. Jan-Hendrik Pohl", "Prof. Dr. Sabine Rautenberg", "Anja Ludewig", "Prof. Dr. Felix Gramberg", "Dr. Miriam Assmann", "Prof. Dr. Ole Sievers"];
  const deadlines = ["06.11.2026", "13.11.2026", "20.11.2026", "27.11.2026", "04.12.2026", "11.12.2026", "18.12.2026", "08.01.2027", "15.01.2027"];
  const intro = [
    (f) => `Die Fakultät ${f} ist mit rund ${g.int(18, 46)} Professuren und ${g.int(1200, 4800)} Studierenden eine der größten Fakultäten der Hochschule. Sie bietet ${g.int(4, 11)} Bachelor- und Masterstudiengänge an und arbeitet eng mit Unternehmen in Ostwestfalen-Lippe zusammen.`,
    (f) => `Unsere Arbeitsgruppe im Bereich ${f} forscht anwendungsnah und ist an ${g.int(3, 9)} laufenden Projekten mit Förderung durch Bund, Land und EU beteiligt. Im Team arbeiten derzeit ${g.int(6, 19)} Beschäftigte aus ${g.int(3, 10)} Ländern.`,
    (f) => `Im Bereich ${f} legen wir großen Wert auf gute Lehre: Kleine Gruppen, moderne Labore und eine enge Betreuung der Studierenden zeichnen uns aus. Neue Kolleginnen und Kollegen werden in den ersten Monaten von einer erfahrenen Person begleitet.`,
    (f) => `Die Stelle ist Teil eines Vorhabens, das gemeinsam mit regionalen Partnern im Bereich ${f} umgesetzt wird. Die Ergebnisse sollen in Lehre und Praxis übertragen werden; Reisen zu Projektpartnern innerhalb Deutschlands gehören dazu.`
  ];
  const pos = [];
  let unbefristet = 0;
  for (let i = 1; i <= 26; i++) {
    let p;
    if (i === 3) p = { t: "Wissenschaftliche/r Mitarbeiter/in (m/w/d) Robotik", f: fields[0], eg: "E 13 TV-L", umf: "100 %", bef: "befristet auf 3 Jahre", kz: "THO-2026-041", dl: "30.11.2026", who: "Prof. Dr. Ilka Brandauer", tel: "+49 5251 60-4471", mail: "ilka.brandauer@th-ostwestfalen.example" };
    else if (i === 15) p = { t: "Wissenschaftliche/r Mitarbeiter/in (m/w/d) Robotik-Didaktik", f: fields[0], eg: "E 13 TV-L", umf: "65 %", bef: "befristet auf 2 Jahre", kz: "THO-2026-057", dl: "14.12.2026", who: "Dr. Malte Osterkamp", tel: "+49 5251 60-4519", mail: "malte.osterkamp@th-ostwestfalen.example" };
    else if (i === 23) p = { t: "Laboringenieur/in (m/w/d) Werkstofftechnik", f: fields[2], eg: "E 11 TV-L", umf: "100 %", bef: "unbefristet", kz: "THO-2026-063", dl: "22.12.2026", who: "Prof. Dr. Tobias Engelhardt", tel: "+49 5251 60-3307", mail: "tobias.engelhardt@th-ostwestfalen.example" };
    else {
      const f = g.pick(fields);
      const verw = f[0] === "Verwaltung";
      const who = g.pick(names);
      p = {
        t: verw ? g.pick(["Sachbearbeiter/in (m/w/d) Studierendenservice", "Teamassistenz (m/w/d) Dekanat", "Sachbearbeiter/in (m/w/d) Prüfungsamt"]) : g.pick(["Wissenschaftliche/r Mitarbeiter/in (m/w/d) ", "Lehrkraft für besondere Aufgaben (m/w/d) ", "Projektmitarbeiter/in (m/w/d) "]) + f[0],
        f, eg: verw ? g.pick(["E 8 TV-L", "E 9a TV-L"]) : g.pick(["E 13 TV-L", "E 11 TV-L"]), umf: g.pick(["100 %", "50 %", "75 %"]),
        bef: g.r() < 0.3 ? "unbefristet" : "befristet auf " + g.int(2, 4) + " Jahre", kz: "THO-2026-" + String(i * 4 + 3).padStart(3, "0"),
        dl: g.pick(deadlines), who, tel: "+49 5251 60-" + g.int(1000, 4999),
        mail: who.replace(/Prof\. |Dr\. /g, "").toLowerCase().replace(/ı/g, "i").replace(/ /g, ".").replace(/[^a-z.-]/g, "") + "@th-ostwestfalen.example"
      };
    }
    if (p.bef === "unbefristet") unbefristet++;
    pos.push(p);
  }
  const body = pos.map((p, i) => [
    "## " + p.t,
    "Kennziffer " + p.kz + " · Fakultät " + (p.f[0] === "Verwaltung" ? "Zentrale Verwaltung" : p.f[0]) + " · " + p.eg + " · " + p.umf + " · " + p.bef,
    "An der Fakultät " + p.f[0] + " ist zum nächstmöglichen Zeitpunkt folgende Stelle zu besetzen.",
    g.pick(intro)(p.f[0]), g.pick(intro)(p.f[0]),
    "### Ihre Aufgaben", g.some(p.f[1], 5).map((x) => "- " + x),
    "### Ihr Profil", g.some(profil, 5).map((x) => "- " + x),
    "### Wir bieten", bieten.map((x) => "- " + x),
    "### Bewerbung",
    "Bitte senden Sie Ihre Bewerbung mit den üblichen Unterlagen unter Angabe der Kennziffer " + p.kz + " bis zum " + p.dl + " über unser Online-Portal.",
    "Bewerbungsschluss: " + p.dl,
    "Für Fragen steht Ihnen " + p.who + " gerne zur Verfügung (Tel. " + p.tel + ", E-Mail: " + p.mail + ").",
    "Die Hochschule fördert die Gleichstellung aller Geschlechter. Bewerbungen von Frauen sind ausdrücklich erwünscht. Schwerbehinderte Menschen und ihnen Gleichgestellte werden bei gleicher Eignung bevorzugt berücksichtigt.",
    "Jetzt online bewerben", "Stellenanzeige als PDF", "Merken"
  ]);
  const blocks = flat([
    furn.skip("de"), ["TH Ostwestfalen", "Studium", "Forschung", "Transfer", "Hochschule", "Karriere", "International", "Suche", "EN"], furn.cookie("de"),
    "Startseite > Hochschule > Karriere > Stellenangebote",
    "## Stellenangebote",
    "Arbeiten Sie mit uns an der Zukunft von Technik und Wirtschaft. Aktuell haben wir 26 Ausschreibungen für wissenschaftliches Personal und für Beschäftigte in Technik und Verwaltung.",
    "Filtern nach: Alle Fakultäten · Alle Beschäftigungsarten",
    "Job-Alert per E-Mail einrichten",
    body,
    "## Allgemeine Hinweise zur Bewerbung",
    "Bitte bewerben Sie sich bevorzugt über unser Online-Portal. Schriftliche Bewerbungen senden Sie bitte an: Technische Hochschule Ostwestfalen, Personalabteilung, Campusallee 12, 33098 Paderborn. Bewerbungsunterlagen werden nicht zurückgesandt.",
    "Reise- und Vorstellungskosten können leider nicht erstattet werden.",
    "Informationen zum Datenschutz im Bewerbungsverfahren finden Sie in unserer Datenschutzerklärung.",
    "## Das könnte Sie auch interessieren", ["Arbeiten an der THO", "Familienservice", "Dual Career Service", "Personalentwicklung", "Ausbildung an der THO"],
    furn.footer([["Kontakt", ["Campusallee 12", "33098 Paderborn", "Telefon +49 5251 60-0"]], ["Service", ["Presse", "Lageplan", "Barrierefreiheit"]], ["Rechtliches", ["Impressum", "Datenschutz", "Cookie-Einstellungen"]]], "© 2026 Technische Hochschule Ostwestfalen")
  ]);
  return {
    id: "L02", kind: "university job page, 26 positions (DE)", lang: "de",
    title: "Stellenangebote – Technische Hochschule Ostwestfalen",
    blocks,
    questions: [
      { q: "Bis wann kann man sich auf die Stelle 'Wissenschaftliche/r Mitarbeiter/in Robotik' bewerben, und wer ist Ansprechpartner?", type: "cross", pos: "start", ev: ["Bewerbungsschluss: 30.11.2026", "Prof. Dr. Ilka Brandauer"], ok: ["30\\.11\\.2026|30\\. November", "Brandauer"] },
      { q: "Welche Kennziffer hat die Stelle für Robotik-Didaktik?", type: "cross", pos: "middle", ev: ["Kennziffer THO-2026-057"], ok: ["THO-2026-057"] },
      { q: "Ist die Stelle Laboringenieur/in Werkstofftechnik befristet?", type: "deep", pos: "end", ev: ["THO-2026-063 · Fakultät Maschinenbau · E 11 TV-L · 100 % · unbefristet"], ok: ["unbefristet|nicht befristet"] },
      { q: "Welche Entgeltgruppe hat die Stelle Laboringenieur/in Werkstofftechnik?", type: "deep", pos: "end", ev: ["THO-2026-063 · Fakultät Maschinenbau · E 11 TV-L"], ok: ["E ?11"] },
      { q: "Wie viele Stellen sind auf dieser Seite ausgeschrieben?", type: "main", pos: "start", ev: ["Aktuell haben wir 26 Ausschreibungen"], ok: ["26|sechsundzwanzig"] },
      { q: "Wie viele der ausgeschriebenen Stellen sind unbefristet?", type: "count", pos: "all", ev: [], ok: ["\\b" + unbefristet + "\\b"], note: "answer: " + unbefristet },
      { q: "An welche Adresse schickt man eine schriftliche Bewerbung?", type: "deep", pos: "end", ev: ["Personalabteilung, Campusallee 12, 33098 Paderborn"], ok: ["Campusallee 12"] },
      { q: "Wird für die Robotik-Stelle ein Umzugskostenzuschuss gezahlt?", type: "none", pos: "-", ev: [], ok: [] },
      { q: "Kann man auf dieser Seite einen Job-Alert einrichten?", type: "page", pos: "start", ev: ["Job-Alert per E-Mail einrichten"], ok: ["ja|yes|E-Mail"] },
      { q: "What is the working time (percentage) of the robotics position, and is it fixed-term?", type: "cross", pos: "start", ev: ["Kennziffer THO-2026-041 · Fakultät Informatik · E 13 TV-L · 100 % · befristet auf 3 Jahre"], ok: ["100", "3 years|three years|3 Jahre"] }
    ]
  };
}

// ---------------------------------------------------------------- L03: wiki article about a (made-up) town (EN)
function L03() {
  const g = mk(303);
  const trades = ["tanners", "weavers", "brewers", "glassblowers", "rope makers", "millers", "potters", "salt traders"];
  const things = ["a new town hall", "the grammar school", "a covered market", "the hospital of St Agnes", "a second mill on the Velm", "the town wall on the eastern side", "a stone granary", "the first printing workshop"];
  const actors = ["the town council", "the Count of Lenn", "the guild of " + "tanners", "a group of merchants from Bremen", "the Lutheran parish", "the Prussian administration", "a local savings bank"];
  const histYears = [];
  for (let y = 1310; y < 1910; y += g.int(3, 8)) histYears.push(y);
  const sentences = histYears.map((y) => {
    const k = g.int(0, 5);
    if (k === 0) return `In ${y} ${g.pick(actors)} paid for ${g.pick(things)}, which took ${g.int(2, 9)} years to finish.`;
    if (k === 1) return `A list from ${y} names ${g.int(14, 90)} households of ${g.pick(trades)} living inside the walls, most of them along the river.`;
    if (k === 2) return `During the winter of ${y} the Velm froze for ${g.int(3, 11)} weeks, and the ${g.pick(trades)} moved their work into the market hall.`;
    if (k === 3) return `Tax records from ${y} show that the ${g.pick(trades)} paid about ${g.int(10, 60)} per cent of the town's taxes that year.`;
    if (k === 4) return `In ${y} a quarrel between ${g.pick(actors)} and ${g.pick(actors)} over the use of the river meadows had to be settled by the court in Celle.`;
    return `In ${y} ${g.pick(actors)} granted the ${g.pick(trades)} the right to sell their goods on two market days a week.`;
  });
  // sentences grouped into paragraphs of 3 or 4, as in a real article
  const hist = [];
  for (let i = 0; i < sentences.length; i += 4) hist.push(sentences.slice(i, i + g.int(3, 4)).join(" "));
  // planted history facts placed in the middle of the history section
  hist.splice(Math.floor(hist.length / 2), 0,
    "The great fire of 1683 began in a bakery on the Fischergasse and destroyed 212 houses in two days; the town was rebuilt in stone over the following thirty years.",
    "The Old Bridge, a stone bridge with five arches, was built in 1743 to replace the ferry. Its eastern arch was rebuilt after the flood of 1784.");
  hist.push("The Kaiser Bridge, an iron bridge for the new railway, opened in 1898; it was blown up in April 1945 and rebuilt in concrete in 1951.");
  const people = [];
  const first = ["Johann", "Margarete", "Friedrich", "Anna", "Heinrich", "Luise", "Karl", "Wilhelmine", "Ernst", "Dorothea", "August", "Helene", "Gustav", "Emma", "Otto"];
  const last = ["Brinkmann", "Hollander", "Seeger", "Wittkopp", "Lüders", "Kramer", "Ahrends", "Nolting", "Pape", "Rademacher", "Stöver", "Vahle", "Hengst", "Bockhorn"];
  const roles = ["painter", "politician", "engineer", "composer", "physician", "writer", "theologian", "footballer", "chemist", "architect", "actress", "historian", "inventor", "sculptor"];
  for (let i = 0; i < 96; i++) { const b = g.int(1720, 1990); people.push(`- ${g.pick(first)} ${g.pick(last)} (${b}–${b + g.int(35, 90) > 2026 ? "" : b + g.int(35, 90)}), ${g.pick(roles)}`.replace("–)", ")").replace(/\((\d+)\)/, "(born $1)")); }
  people.splice(80, 0, "- Ottilie Marquard (1871–1950), botanist who first described the Velmora orchid");
  const popRows = [];
  let pop = 3100;
  for (let y = 1800; y <= 2020; y += 10) { pop = Math.round(pop * (1 + g.int(-3, 14) / 100)); popRows.push(y === 1940 ? "1939 | 14,902" : y + " | " + pop.toLocaleString("en-US")); }
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const hi = [3, 5, 9, 14, 18, 21, 23, 23, 19, 14, 8, 4], lo = [-3, -2, 0, 3, 7, 10, 12, 12, 9, 5, 2, -1];
  const climate = months.map((m, i) => `${m} | high ${hi[i]} °C | low ${lo[i]} °C | rain ${g.int(38, 82)} mm`);
  const pubs = ["Lenn Valley Press", "Wachholtz", "Böhlau", "Thorbecke", "Aschendorff", "Regionalverlag Nord"];
  const refs = [];
  for (let i = 1; i <= 150; i++) refs.push(`${i}. ${g.pick(last)}, ${g.pick(first)[0]}. (${g.int(1890, 2023)}). ${g.pick(["Geschichte der Stadt", "Die Brücken an der Velm", "Handwerk und Handel", "Das Kirchspiel", "Kirchenbücher und Steuerlisten", "Wasser und Mühlen", "Der Kreis Oberlenn"])}${g.r() < 0.5 ? " im " + g.int(15, 19) + ". Jahrhundert" : ""}. ${g.pick(pubs)}.`);
  refs.splice(96, 1, "97. Harrow, E. (1962). Velmora: A Town Chronicle. Kestwick & Daughters.");
  const districtNames = ["Altstadt", "Brückenviertel", "Neustadt", "Glashütte", "Brunholz", "Ostufer", "Mühlenkamp", "Sandberg", "Lindenhof", "Heidekamp", "Velmwiesen", "Bahnhofsviertel", "Kirchdorf", "Wehrde", "Ahlten", "Osterholt"];
  const districts = districtNames.map((d) => `${d} has about ${g.int(400, 3900).toLocaleString("en-US")} inhabitants. ${g.pick(["It grew up around the old mill.", "Most houses were built after 1950.", "It was a separate village until 1972.", "It is mainly a residential area with a primary school and a sports field.", "Its centre is formed by a small church from the 13th century.", "It is home to the town's main industrial estate."])} ${g.pick(["A bus line connects it with the station every 30 minutes.", "Several farms are still in operation.", "The district has its own volunteer fire brigade.", "A cycle path along the Velm links it to the old town.", "The local shooting club holds a fair every July."])}`);
  const parties = ["CDU", "SPD", "Greens", "FDP", "Velmora Citizens' List", "Left"];
  const elections = [1991, 1996, 2001, 2006, 2011, 2016, 2021, 2026].map((y) => y + " | " + parties.map((p) => p + " " + g.int(1, 14)).join(" | "));
  const buildings = ["St. Laurentius church", "the town hall", "the old granary", "the Harrow house", "the water tower", "the Brunholz hunting lodge", "the former synagogue", "the glassworks villa", "the old post office", "the station building", "the Latin school", "the mill on the Velm", "the poorhouse", "the town gate", "the customs house", "the Lindenhof manor", "the brewery cellar", "the art nouveau baths"].map((b) => `- ${b[0].toUpperCase() + b.slice(1)} (${g.pick(["13th", "15th", "16th", "17th", "18th", "19th", "early 20th"])} century): ${g.pick(["restored in the 1980s and now used for exhibitions.", "a listed building with a richly carved front.", "today it houses offices of the town administration.", "privately owned and not open to visitors.", "used as a café and event space since 2004.", "one of the oldest buildings in the district."])}`);
  const clubs = ["TuS Velmora 1862", "SV Brückenviertel", "Rudergesellschaft Velm", "Schachfreunde Velmora", "TC Rot-Weiß Velmora", "Velmora Vikings (American football)", "Schützenverein Kirchdorf", "DLRG Velmora", "Radsportverein Sandberg", "Handballclub Ostufer"].map((c) => `- ${c}, about ${g.int(80, 1400)} members`);
  const villages = [];
  for (let i = 0; i < 48; i++) villages.push(g.pick(["Alt", "Neu", "Ober", "Nieder", "Groß", "Klein", ""]) + g.pick(["holz", "feld", "brook", "bergen", "hagen", "stedt", "dorf", "wede", "lohe"]).replace(/^./, (c) => c.toUpperCase()) + g.pick(["", "e", "en"]));
  const blocks = flat([
    "Jump to content", ["Main page", "Contents", "Current events", "Random article", "About", "Contact", "Donate"], ["Create account", "Log in"],
    "## Velmora",
    "From Wikipedia, the free encyclopedia",
    "Velmora is a town in the district of Upper Lenn in Lower Saxony, Germany. It lies on the river Velm, about 40 km south of Bremen, and had a population of 23,418 in 2024.",
    "Velmora is known for its half-timbered old town, its two historic bridges and its glass industry, which goes back to the 17th century.",
    "Contents", ["1 Name", "2 History", "3 Districts", "4 Politics", "5 Geography", "6 Climate", "7 Population", "8 Economy", "9 Transport", "10 Culture", "11 Buildings", "12 Sport", "13 Notable people", "14 Twin towns", "15 References"],
    "## Name",
    "The name is first recorded in 1192 as Velmarode, meaning 'clearing on the Velm'. The modern spelling was fixed by the Prussian land survey of 1823.",
    "## History", hist,
    "In the 20th century the town grew quickly. A large estate for refugees was built in the 1950s, and the old town was restored between 1976 and 1992 with money from the federal programme for historic town centres.",
    "## Districts", districts,
    "## Politics",
    "The town council has 34 seats. Seats by party after each election:", "Year | " + parties.join(" | "), elections,
    "## Geography",
    "The town covers 61.4 km². The old town lies on a low sand ridge on the west bank of the Velm; newer districts spread to the east and south. About a fifth of the area is forest, mainly the Brunholz in the north.",
    "## Climate",
    "Velmora has a temperate oceanic climate. Average values (1991–2020):", climate,
    "## Population", "Year | Population", popRows,
    "## Economy",
    "Velmora's main industries are glass-making, paper production and a large logistics centre on the A1 motorway, which opened in 2009 and employs about 1,800 people. Agriculture still plays a role in the surrounding villages.",
    "The Velmora glassworks, founded in 1671, make bottles and laboratory glass and are the largest employer in the old town.",
    "## Transport",
    "Velmora station is on the Bremen–Osnabrück railway, with hourly regional trains. The A1 motorway passes 6 km to the west of the town.",
    "## Culture",
    "The town museum in the former granary shows the history of glass-making. Every September the Bridge Festival takes place on both banks of the river.",
    "## Buildings", buildings,
    "## Sport", clubs,
    "## Notable people", people,
    "## Twin towns",
    "Velmora is twinned with:", ["- Saint-Aubin-sur-Loire, France", "- Kępno, Poland", "- Haarle, Netherlands", "- Tórshavn district of Hoyvík, Faroe Islands", "- Ludlow-on-Teme, England"],
    "## References", refs,
    "## Towns and villages in the district of Upper Lenn", villages,
    "Categories: Towns in Lower Saxony · Upper Lenn · Populated places on the Velm",
    "This page was last edited on 3 October 2026, at 14:12 (UTC).",
    "Text is available under the Creative Commons Attribution-ShareAlike License; additional terms may apply.",
    ["Privacy policy", "About Wikipedia", "Disclaimers", "Contact Wikipedia", "Code of Conduct", "Developers", "Mobile view"]
  ]);
  return {
    id: "L03", kind: "wiki article about a town (EN)", lang: "en",
    title: "Velmora - Wikipedia",
    blocks,
    questions: [
      { q: "How many people live in Velmora?", type: "main", pos: "start", ev: ["had a population of 23,418 in 2024"], ok: ["23[,.]?418"] },
      { q: "How many houses did the great fire destroy, and in which year was it?", type: "deep", pos: "middle", ev: ["The great fire of 1683"], ok: ["212", "1683"] },
      { q: "When was the Kaiser Bridge built?", type: "cross", pos: "middle", ev: ["The Kaiser Bridge, an iron bridge for the new railway, opened in 1898"], ok: ["1898"] },
      { q: "What was the population in 1939?", type: "deep", pos: "middle", ev: ["1939 | 14,902"], ok: ["14[,.]?902"] },
      { q: "What are the main industries in Velmora?", type: "main", pos: "middle", ev: ["Velmora's main industries are glass-making, paper production and a large logistics centre"], ok: ["glass", "paper", "logistic"] },
      { q: "Who first described the Velmora orchid?", type: "deep", pos: "end", ev: ["Ottilie Marquard (1871–1950), botanist"], ok: ["Ottilie Marquard|Marquard"] },
      { q: "Which publisher released Harrow's town chronicle from 1962?", type: "deep", pos: "end", ev: ["Velmora: A Town Chronicle. Kestwick & Daughters."], ok: ["Kestwick"] },
      { q: "How many twin towns does Velmora have?", type: "count", pos: "end", ev: ["Saint-Aubin-sur-Loire", "Ludlow-on-Teme"], ok: ["\\b5\\b|five"] },
      { q: "When was this article last edited?", type: "page", pos: "end", ev: ["This page was last edited on 3 October 2026"], ok: ["3 October 2026|October 3, 2026"] },
      { q: "What is Velmora's postcode?", type: "none", pos: "-", ev: [], ok: [] }
    ]
  };
}

// ---------------------------------------------------------------- L04: forum thread with 90 posts (EN)
function L04() {
  const g = mk(404);
  const users = ["berlin_newbie", "d.moreau", "ana_from_porto", "throwaway_visa22", "chenwei", "rk_engineer", "sofia.l", "marco_dev", "nadia_h", "pk1988", "emre_c", "lucia_r", "the_quiet_one", "vik_ram", "j.smit", "olga_p", "tomasz_w", "aylin.k", "frontend_fred", "data_dina", "benji", "s_yamamoto", "caro_mx"];
  const say = [
    () => `Same situation here, I applied in ${g.pick(["March", "April", "June", "July"])} and I'm still waiting.`,
    () => `Did you get an automatic confirmation email after sending the documents? I never got one.`,
    () => `They told me on the phone that they are understaffed until the end of the year.`,
    () => `My employer wrote a letter to ask for faster processing, but it didn't change anything.`,
    () => `You can still work with the Fiktionsbescheinigung, so at least that part is fine.`,
    () => `Keep your old residence permit and the Fiktionsbescheinigung together, my HR asked for both.`,
    () => `I booked an appointment through the online portal, but all slots for the next ${g.int(3, 10)} weeks were gone.`,
    () => `Patience is the only thing that helps, unfortunately.`,
    () => `I sent a reminder after ${g.int(4, 8)} weeks and got a reply asking for a new photo.`,
    () => `For me it was much faster in ${g.pick(["Hamburg", "Munich", "Potsdam", "Leipzig"])}, maybe it depends on the city.`,
    () => `Did anyone get the card by post or do you always have to pick it up?`,
    () => `They lost my documents once, so always keep copies.`,
    () => `Make sure the salary in your contract is above the current threshold, otherwise they ask more questions.`,
    () => `The online form saves your progress, but it logged me out twice.`,
    () => `I had to send my degree recognition (anabin printout) again although it was already in the file.`,
    () => `Is it normal that the status page still says "in progress" after two months?`,
    () => `Following this thread, same problem.`,
    () => `Thanks for sharing, this is really helpful.`
  ];
  const posts = [];
  const plant = {
    1: ["lenaPdev", "I applied for the EU Blue Card at the Berlin LEA (Business Immigration Service) on 12 May and I still have no reply. How long are people waiting at the moment? My Fiktionsbescheinigung runs out in October."],
    58: ["kaffee_und_code", "Some data points from me: I waited 9 weeks from application to card. Applied in January, card in hand in mid-March."],
    117: ["mariam_ops", "What worked for me: write to bis-status@lea-berlin.example and put your file number (Vorgangsnummer) in the subject line. I got an answer within 3 days."],
    151: ["jonas_k", "Different experience here, I waited 14 weeks, and they only replied after my second reminder."],
    172: ["tschuessi", "Before you pay a lawyer, contact the Welcome Center of your district. They called the office for me and I had a date one week later."],
    219: ["lenaPdev", "Final update: I got an appointment for 2 September and the card was handed over the same day. 16 weeks in total from application to card. Thanks everyone for the tips!"]
  };
  for (let i = 1; i <= 220; i++) {
    const [u, text] = plant[i] || [g.pick(users), Array.from({ length: g.int(2, 6) }, () => g.pick(say)()).join(" ")];
    posts.push(
      u, "Member since " + g.pick(["2019", "2021", "2022", "2023", "2024", "2025"]) + " · " + g.int(3, 900) + " posts",
      "#" + i + " · " + (i === 1 ? "12 June 2026" : i === 219 ? "3 September 2026" : g.int(1, 28) + " " + g.pick(["June", "July", "August"]) + " 2026"),
      text,
      "Like (" + g.int(0, 40) + ")", "Quote", "Reply", "Report"
    );
    if (i % 15 === 0) posts.push("Advertisement", "Moving to Germany? Compare health insurance plans in 2 minutes.");
  }
  const blocks = flat([
    furn.skip(), ["ExpatBoard", "Forums", "Wiki", "Members", "Search"], furn.login(), furn.cookie(),
    "Forums > Germany > Work permits and visas",
    "## Blue Card waiting times at the Berlin LEA in 2026?",
    "219 replies · 31,870 views · Started by lenaPdev",
    "Page 1 of 1", "Watch thread",
    posts,
    "Log in or join to reply.",
    "## Similar threads", ["Fiktionsbescheinigung and travelling", "Blue Card salary threshold 2026", "Appointment booking bot at LEA?", "Change of employer during Blue Card", "Permanent residence after 21 months"],
    "## Forum rules", "Be kind. No advertising. Do not post personal documents or file numbers in public.",
    furn.footer([["ExpatBoard", ["About", "Advertise", "Contact"]], ["Legal", ["Terms", "Privacy", "Imprint"]]], "© 2026 ExpatBoard")
  ]);
  return {
    id: "L04", kind: "forum thread, 220 posts (EN)", lang: "en",
    title: "Blue Card waiting times at the Berlin LEA in 2026? | ExpatBoard",
    blocks,
    questions: [
      { q: "Which office is the thread about, and when did the person who started it apply?", type: "main", pos: "start", ev: ["Berlin LEA (Business Immigration Service) on 12 May"], ok: ["LEA|Business Immigration|Berlin", "12 May"] },
      { q: "How long did the person who started the thread wait in the end?", type: "main", pos: "end", ev: ["16 weeks in total from application to card"], ok: ["16 weeks|sixteen"] },
      { q: "How long did kaffee_und_code wait for the card?", type: "cross", pos: "start", ev: ["I waited 9 weeks from application to card"], ok: ["9 weeks|nine"] },
      { q: "Which email address did someone recommend for asking about the status, and what should go in the subject line?", type: "deep", pos: "middle", ev: ["bis-status@lea-berlin.example"], ok: ["bis-status@lea-berlin\\.example", "file number|Vorgangsnummer"] },
      { q: "What did someone suggest doing before paying a lawyer?", type: "deep", pos: "middle", ev: ["contact the Welcome Center of your district"], ok: ["Welcome Cent"] },
      { q: "How many replies does the thread have?", type: "page", pos: "start", ev: ["219 replies · 31,870 views"], ok: ["219"] },
      { q: "Does anyone in the thread say how much the Blue Card fee was?", type: "none", pos: "-", ev: [], ok: [] },
      { q: "When does the original poster's Fiktionsbescheinigung run out?", type: "deep", pos: "start", ev: ["My Fiktionsbescheinigung runs out in October"], ok: ["October"] },
      { q: "Overall, how long do people in this thread say the wait is, from shortest to longest reported?", type: "overview", pos: "all", ev: ["I waited 9 weeks from application to card", "I waited 14 weeks", "16 weeks in total"], ok: ["9", "16"] },
      { q: "What do the forum rules say about file numbers?", type: "page", pos: "end", ev: ["Do not post personal documents or file numbers in public."], ok: ["not post|don't post|do not"] }
    ]
  };
}

// ---------------------------------------------------------------- L05: API reference (EN)
function L05() {
  const g = mk(505);
  const res = ["customers", "invoices", "payments", "refunds", "subscriptions", "products", "prices", "coupons", "tax_rates", "checkout_sessions", "payment_links", "accounts", "balance_transactions", "payouts", "disputes", "files", "events", "reports", "webhooks", "exports"];
  const fieldsBy = {
    customers: ["id", "email", "name", "created_at", "default_currency", "metadata"],
    invoices: ["id", "customer_id", "amount_due", "currency", "status", "due_date", "lines"],
    payments: ["id", "amount", "currency", "method", "status", "captured_at"],
    refunds: ["id", "payment_id", "amount", "reason", "status"],
    subscriptions: ["id", "customer_id", "price_id", "status", "current_period_end", "cancel_at"],
    products: ["id", "name", "description", "active", "images"],
    prices: ["id", "product_id", "unit_amount", "currency", "interval"],
    payouts: ["id", "amount", "arrival_date", "status", "bank_account"],
    disputes: ["id", "payment_id", "amount", "reason", "evidence_due_by"],
    webhooks: ["id", "url", "events", "secret", "enabled"],
    exports: ["id", "type", "format", "status", "download_url", "expires_at"],
    coupons: ["id", "percent_off", "amount_off", "duration", "redeem_by", "times_redeemed"],
    tax_rates: ["id", "percentage", "country", "inclusive", "display_name"],
    checkout_sessions: ["id", "url", "mode", "success_url", "cancel_url", "expires_at", "payment_status"],
    payment_links: ["id", "url", "active", "line_items", "after_completion"],
    accounts: ["id", "business_name", "country", "payouts_enabled", "capabilities", "created_at"],
    balance_transactions: ["id", "amount", "fee", "net", "type", "available_on"],
    files: ["id", "purpose", "size", "filename", "url", "created_at"],
    events: ["id", "type", "data", "created_at", "pending_webhooks"],
    reports: ["id", "report_type", "interval_start", "interval_end", "status", "result_url"]
  };
  const about = {
    customers: "A customer is a person or company that pays you. Store their email and payment details once and reuse them for later payments.",
    invoices: "Invoices are statements of amounts owed by a customer. They are created automatically for subscriptions or manually for one-off charges.",
    payments: "A payment represents one attempt to move money from a customer to you. It goes through the states pending, succeeded or failed.",
    refunds: "Refunds return all or part of a payment to the customer. They usually arrive within 5 to 10 working days.",
    subscriptions: "Subscriptions charge a customer again and again for the same price, for example every month.",
    products: "Products describe what you sell. Each product can have several prices.",
    prices: "A price says how much a product costs and how often it is charged.",
    coupons: "Coupons give a customer a discount on invoices or subscriptions.",
    tax_rates: "Tax rates are applied to invoice lines. You can mark them as included in the price or added on top.",
    checkout_sessions: "A checkout session is a hosted payment page that you send your customer to.",
    payment_links: "Payment links are reusable URLs for selling a product without writing code.",
    accounts: "Connected accounts are businesses on your platform that receive money through you.",
    balance_transactions: "Balance transactions show every movement of money in your account balance, including fees.",
    payouts: "Payouts move money from your LumenPay balance to your bank account.",
    disputes: "A dispute is created when a customer asks their bank to reverse a payment.",
    files: "Files are documents you upload, for example evidence for a dispute or your company logo.",
    events: "Events tell you that something happened in your account. They are also sent to your webhooks.",
    reports: "Reports are CSV files with financial data for a time range.",
    webhooks: "Webhook endpoints receive events as HTTP POST requests.",
    exports: "Exports create a downloadable file with all objects of one type."
  };
  const sections = [];
  let deletes = 0, n = 0;
  for (const r of res) {
    const single = r.replace(/ies$/, "y").replace(/s$/, "");
    const ops = [["GET", "/v2/" + r, "List " + r, "Returns a list of " + r + ", newest first."],
      ["POST", "/v2/" + r, "Create a " + single, "Creates a new " + single + " and returns it."],
      ["GET", "/v2/" + r + "/{id}", "Retrieve a " + single, "Returns one " + single + " by its ID."],
      ["PATCH", "/v2/" + r + "/{id}", "Update a " + single, "Changes the given fields of a " + single + "; fields you leave out stay as they are."],
      ["DELETE", "/v2/" + r + "/{id}", "Delete a " + single, "Deletes a " + single + ". This cannot be undone."]];
    for (const [m, p, h, d] of ops) {
      if (m === "DELETE" && ["payments", "payouts", "disputes", "exports", "refunds", "balance_transactions", "events", "reports", "accounts", "checkout_sessions"].includes(r)) continue;   // money records can't be deleted
      if (m === "DELETE") deletes++;
      n++;
      const params = m === "GET" && !p.includes("{id}")
        ? [r === "invoices" ? "- limit (integer, optional) – Number of items per page, 1–250, default 50." : "- limit (integer, optional) – Number of items per page, 1–100, default 20.",
           "- starting_after (string, optional) – Cursor for the next page.", "- created_gte (timestamp, optional) – Only items created at or after this time."]
        : m === "POST" || m === "PATCH" ? g.some(fieldsBy[r].filter((f) => f !== "id"), g.int(2, 4)).map((f) => "- " + f + " (" + g.pick(["string", "integer", "object", "boolean"]) + ", " + (m === "POST" && g.r() < 0.5 ? "required" : "optional") + ") – " + g.pick(["Value to set.", "See the object description.", "Must be unique.", "Defaults to the account setting."]))
        : ["- id (string, required) – The ID of the " + single + "."];
      const errs = ["- 400 – A parameter is missing or has the wrong type.", "- 401 – The API key is missing or invalid.", m === "GET" ? "- 404 – No " + single + " with this ID." : "- 422 – The request is valid JSON but the values are not allowed."];
      if (r === "payouts" && m === "POST") errs.push("- 409 – A payout is already in progress for this bank account; wait until it has arrived.");
      if (m === "GET" && !p.includes("{id}")) sections.push("## " + r[0].toUpperCase() + r.slice(1).replace(/_/g, " "), about[r]);
      sections.push("## " + h, m + " " + p, d, "### Parameters", params, "### Example request", "curl -X " + m + " https://api.lumenpay.example" + p.replace("{id}", single.slice(0, 3) + "_" + g.int(10000, 99999)) + " -H \"X-Lumen-Key: $KEY\"", "### Response", fieldsBy[r].map((f) => "- " + f), "### Errors", errs);
      if (n === 40) sections.push("## Rate limits", "Each API key may make 600 requests per minute. Exports are limited to 10 per hour. If you go over the limit you get error 429 and a Retry-After header that says how many seconds to wait.");
      if (n === 58) sections.push("## Verifying webhooks", "Every webhook request is signed with HMAC-SHA256. The signature is in the Lumen-Signature header; compute it from the raw body and your webhook secret and compare the two.");
    }
  }
  const blocks = flat([
    furn.skip(), ["LumenPay", "Docs", "API reference", "Guides", "Changelog", "Status", "Dashboard"], ["Search docs", "Ctrl K"],
    "API version: v2.4", "v2.4", "v2.3", "v1 (legacy)",
    ["Overview", "Authentication", "Errors", "Pagination", ...res.map((r) => r[0].toUpperCase() + r.slice(1)), "Rate limits", "Changelog"],
    "## LumenPay API reference",
    "The LumenPay API is a REST API. All requests go to https://api.lumenpay.example/v2 and use JSON for request and response bodies.",
    "## Authentication",
    "Send your API key in the X-Lumen-Key header with every request. Test keys start with lk_test_ and live keys with lk_live_. Never put a live key in code that runs in a browser.",
    "## Pagination",
    "List endpoints return at most one page of items. Use the starting_after cursor with the ID of the last item to get the next page.",
    sections,
    "## Changelog",
    "- v2.4 (September 2026): added the exports resource and the created_gte filter.",
    "- v2.3 (April 2026): subscriptions can now be paused.",
    "- v2.2 (November 2025): new dispute evidence fields.",
    "API v1 will be switched off on 31 March 2027. Please move to v2 before then.",
    "Was this page helpful?", "Yes", "No",
    furn.footer([["Product", ["Payments", "Billing", "Payouts", "Pricing"]], ["Developers", ["Docs", "API status", "Changelog"]], ["Company", ["About", "Jobs", "Privacy", "Terms"]]], "© 2026 LumenPay Ltd.")
  ]);
  return {
    id: "L05", kind: "API reference, ~85 endpoints (EN)", lang: "en",
    title: "API reference | LumenPay Docs",
    blocks,
    questions: [
      { q: "How do I send my API key with a request?", type: "main", pos: "start", ev: ["Send your API key in the X-Lumen-Key header"], ok: ["X-Lumen-Key"] },
      { q: "What is the base URL for API requests?", type: "main", pos: "start", ev: ["All requests go to https://api.lumenpay.example/v2"], ok: ["api\\.lumenpay\\.example/v2"] },
      { q: "What is the maximum page size when listing invoices?", type: "cross", pos: "start", ev: ["Number of items per page, 1–250, default 50."], ok: ["250"] },
      { q: "How many requests per minute can one API key make?", type: "deep", pos: "middle", ev: ["Each API key may make 600 requests per minute"], ok: ["600"] },
      { q: "Which header contains the webhook signature, and which algorithm is used?", type: "deep", pos: "middle", ev: ["The signature is in the Lumen-Signature header"], ok: ["Lumen-Signature", "HMAC|SHA-?256"] },
      { q: "What does error 409 mean when creating a payout?", type: "deep", pos: "end", ev: ["A payout is already in progress for this bank account"], ok: ["already in progress"] },
      { q: "When will API v1 be switched off?", type: "main", pos: "end", ev: ["API v1 will be switched off on 31 March 2027"], ok: ["31 March 2027|March 31, 2027"] },
      { q: "Which version of the API does this page describe?", type: "page", pos: "start", ev: ["API version: v2.4"], ok: ["2\\.4"] },
      { q: "Is there an official Python library for this API?", type: "none", pos: "-", ev: [], ok: [] },
      { q: "How many endpoints use the DELETE method?", type: "count", pos: "all", ev: [], ok: ["\\b" + deletes + "\\b"], note: "answer: " + deletes }
    ]
  };
}

module.exports = [L01(), L02(), L03(), L04(), L05()];
