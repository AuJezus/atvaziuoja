/**
 * Fills a LOCAL database with one demo fixer so the dashboard can be seen
 * full of life: half a year of finished jobs, this week's calendar, quotes,
 * invoices, cash receipts and journal expenses.
 *
 *   pnpm demo:pro          wipe + recreate the demo fixer, print a login link
 *   pnpm demo:pro link     only print a fresh login link
 *
 * It refuses to run against anything but a local SQLite file.
 */
import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import {
  proBlocks,
  proClients,
  proDocuments,
  proJobs,
  proJournalEntries,
  proLoginTokens,
  pros,
  proSessions,
  type ProDocumentBuyer,
  type ProDocumentLine,
  type ProDocumentSeller,
  type ProJournalKind,
} from "../src/db/schema";
import { roundCash, sumLines } from "../src/lib/pro/money";
import { addDays, dayKey, vilniusToMs, weekday } from "../src/lib/pro/time";
import { DEMO_RECEIPT_PHOTO } from "./seed-pro-demo-photo";

const PRO_ID = "demo-meistras";
const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

if (databaseUrl && !databaseUrl.startsWith("file:")) {
  console.error(
    "Demo data only goes into a local SQLite file. DATABASE_URL points elsewhere, so nothing was changed.",
  );
  process.exit(1);
}

// Same numbers on every run, so the demo looks the same each time.
let state = 20261214;
function random() {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T>(items: readonly T[]) =>
  items[Math.floor(random() * items.length)];
const id = (prefix: string, n: number) =>
  `demo-${prefix}-${String(n).padStart(4, "0")}`;

const seller: ProDocumentSeller = {
  legalName: "Tomas Petrauskas",
  certNo: "872341",
  address: "Žirmūnų g. 68-14, Vilnius",
  phone: "+37060000001",
  email: "tomas@example.com",
  iban: "LT12 7300 0101 2345 6789",
  bank: "Swedbank",
};

const clients = [
  ["Rasa Kazlauskienė", "+37061200011", "Antakalnio g. 54-12, Vilnius"],
  ["Mindaugas Jankauskas", "+37061200012", "Kalvarijų g. 131-7, Vilnius"],
  ["Eglė Stankevičiūtė", "+37061200013", "Vytenio g. 22-3, Vilnius"],
  ["Darius Urbonas", "+37061200014", "Ukmergės g. 222-45, Vilnius"],
  ["Jolanta Žukauskienė", "+37061200015", "Architektų g. 17-28, Vilnius"],
  ["Paulius Vaitkus", "+37061200016", "Pavilnionių g. 31-9, Vilnius"],
  ["Ingrida Petrauskaitė", "+37061200017", "Sėlių g. 8-2, Vilnius"],
  ["Vytautas Butkus", "+37061200018", "Žirmūnų g. 104-61, Vilnius"],
  ["Kavinė „Ryto kava“, MB", "+37061200019", "Pylimo g. 14, Vilnius"],
  ["Aušra Navickienė", "+37061200020", "Laisvės pr. 77-30, Vilnius"],
  ["Tadas Morkūnas", "+37061200021", "Šeškinės g. 45-18, Vilnius"],
  ["Namo bendrija „Neris 12“", "+37061200022", "Rinktinės g. 12, Vilnius"],
].map(([name, phone, address], index) => ({
  id: id("kl", index + 1),
  name,
  phone,
  address,
  code: name.includes("MB")
    ? "305812344"
    : name.includes("bendrija")
      ? "301245877"
      : null,
}));

type Template = {
  title: string;
  minutes: number;
  hours: number;
  rate: number;
  parts: [name: string, unit: string, qty: number, price: number][];
};

const templates: Template[] = [
  {
    title: "Maišytuvo keitimas virtuvėje",
    minutes: 60,
    hours: 1,
    rate: 35,
    parts: [["Virtuvinis maišytuvas", "vnt.", 1, 54.9]],
  },
  {
    title: "Užsikimšusios kanalizacijos valymas",
    minutes: 90,
    hours: 1.5,
    rate: 40,
    parts: [],
  },
  {
    title: "Klozeto bakelio remontas",
    minutes: 60,
    hours: 1,
    rate: 35,
    parts: [["Bakelio mechanizmas", "vnt.", 1, 18.5]],
  },
  {
    title: "Skalbimo mašinos pajungimas",
    minutes: 60,
    hours: 1,
    rate: 35,
    parts: [
      ["Vandens žarna 2 m", "vnt.", 1, 7.99],
      ["Sifonas su atvadu", "vnt.", 1, 9.4],
    ],
  },
  {
    title: "Boilerio keitimas",
    minutes: 150,
    hours: 2.5,
    rate: 38,
    parts: [
      ["Lanksčios žarnos", "vnt.", 2, 6.5],
      ["Apsauginis vožtuvas", "vnt.", 1, 12.9],
    ],
  },
  {
    title: "Radiatoriaus keitimas",
    minutes: 120,
    hours: 2,
    rate: 38,
    parts: [
      ["Termostatinis ventilis", "vnt.", 1, 21.0],
      ["Jungtys", "kompl.", 1, 14.3],
    ],
  },
  {
    title: "Varvančio čiaupo remontas",
    minutes: 45,
    hours: 1,
    rate: 30,
    parts: [["Tarpinės", "kompl.", 1, 3.2]],
  },
  {
    title: "Klozeto keitimas",
    minutes: 120,
    hours: 2,
    rate: 38,
    parts: [
      ["Gofruota jungtis", "vnt.", 1, 8.9],
      ["Silikonas sanitarinis", "vnt.", 1, 5.6],
    ],
  },
  {
    title: "Dušo kabinos sandarinimas",
    minutes: 90,
    hours: 1.5,
    rate: 35,
    parts: [["Silikonas sanitarinis", "vnt.", 2, 5.6]],
  },
  {
    title: "Vamzdžio pratekėjimo šalinimas",
    minutes: 75,
    hours: 1.5,
    rate: 40,
    parts: [["PPR vamzdis ir jungtys", "kompl.", 1, 16.8]],
  },
];

const linesOf = (template: Template): ProDocumentLine[] => [
  {
    name: template.title,
    unit: "val.",
    qty: template.hours,
    price: template.rate,
  },
  ...template.parts.map(([name, unit, qty, price]) => ({
    name,
    unit,
    qty,
    price,
  })),
];

const buyerOf = (client: (typeof clients)[number]): ProDocumentBuyer => ({
  name: client.name,
  code: client.code,
  address: client.address,
});

const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

async function loginLink() {
  const token = randomBytes(32).toString("base64url");
  await db.insert(proLoginTokens).values({
    tokenHash: hash(token),
    proId: PRO_ID,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  const base = (
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  ).replace(/\/$/, "");
  return `${base}/darbastalis/prisijungti/${token}`;
}

async function wipe() {
  for (const table of [
    proSessions,
    proLoginTokens,
    proJournalEntries,
    proDocuments,
    proBlocks,
    proJobs,
    proClients,
  ]) {
    await db.delete(table).where(eq(table.proId, PRO_ID));
  }
  await db.delete(pros).where(eq(pros.id, PRO_ID));
}

async function seed() {
  const now = Date.now();
  const today = dayKey(now);
  const at = (day: string, time: string) => new Date(vilniusToMs(day, time));

  await wipe();

  await db.insert(pros).values({
    id: PRO_ID,
    name: "Tomas Petrauskas",
    phone: seller.phone!,
    email: seller.email,
    trades: ["santechnikas"],
    areas: ["all"],
    availability: ["weekday-morning", "weekday-afternoon", "urgent"],
    note: "Demonstracinis meistras (tik vietinei peržiūrai).",
    offersConsentAt: at(addDays(today, -190), "10:00"),
    status: "active",
    workHours: { days: [1, 2, 3, 4, 5], from: "08:00", to: "17:00" },
    seller: {
      legalName: seller.legalName,
      certNo: seller.certNo,
      address: seller.address,
      iban: seller.iban,
      bank: seller.bank,
      invoiceSeries: "SF",
      invoiceStart: 1,
    },
    expenseMethod: "actual",
    createdAt: at(addDays(today, -190), "10:00"),
  });

  await db.insert(proClients).values(
    clients.map((client, index) => ({
      id: client.id,
      proId: PRO_ID,
      name: client.name,
      phone: client.phone,
      address: client.address,
      note: index === 0 ? "Durų kodas 54, šuo draugiškas." : null,
      createdAt: at(addDays(today, -185 + index * 9), "09:00"),
    })),
  );

  const jobs: (typeof proJobs.$inferInsert)[] = [];
  const documents: (typeof proDocuments.$inferInsert)[] = [];
  let jobNo = 0;
  let docNo = 0;
  let invoiceNo = 0;
  let receiptNo = 0;
  let quoteNo = 0;

  const invoice = (
    job: typeof proJobs.$inferInsert,
    client: (typeof clients)[number],
    lines: ProDocumentLine[],
    issueDate: string,
    paid: { date: string; method: "cash" | "transfer" } | null,
    status: "issued" | "void" = "issued",
  ) => {
    const invoiceId = id("dok", ++docNo);
    const total = sumLines(lines);
    documents.push({
      id: invoiceId,
      proId: PRO_ID,
      kind: "invoice",
      series: "SF",
      number: ++invoiceNo,
      clientId: client.id,
      jobId: job.id,
      seller,
      buyer: buyerOf(client),
      lines,
      total,
      issueDate,
      dueDate: addDays(issueDate, 7),
      status,
      paidDate: paid?.date ?? null,
      paidMethod: paid?.method ?? null,
      publicToken: `demo-${randomBytes(12).toString("hex")}`,
      createdAt: at(issueDate, "17:30"),
    });
    if (paid?.method === "cash") {
      documents.push({
        id: id("dok", ++docNo),
        proId: PRO_ID,
        kind: "receipt",
        series: "PPK",
        number: ++receiptNo,
        clientId: client.id,
        jobId: job.id,
        parentId: invoiceId,
        seller,
        buyer: buyerOf(client),
        lines: [],
        total: roundCash(total),
        issueDate: paid.date,
        publicToken: `demo-${randomBytes(12).toString("hex")}`,
        createdAt: at(paid.date, "17:31"),
      });
    }
  };

  const starts = ["08:30", "10:30", "13:00", "15:00"];
  let lateDone = false;

  // Half a year of finished work, each job invoiced on the day.
  for (let back = 185; back >= 1; back--) {
    const day = addDays(today, -back);
    // Some months are busier than others, as in real life.
    const quiet = [0.1, 0.34, 0.2, 0.05, 0.28, 0.14][
      Number(day.slice(5, 7)) % 6
    ];
    if (weekday(day) > 5 || random() < quiet) continue;
    const count = random() < 0.35 ? 1 : random() < 0.8 ? 2 : 3;
    for (let slot = 0; slot < count; slot++) {
      const template = pick(templates);
      const client = pick(clients);
      const lines = linesOf(template);
      const startsAt = at(day, starts[slot]);
      const job = {
        id: id("darbas", ++jobNo),
        proId: PRO_ID,
        clientId: client.id,
        title: template.title,
        address: client.address,
        startsAt,
        durationMin: template.minutes,
        status: "done" as const,
        price: sumLines(lines),
        doneAt: new Date(startsAt.getTime() + template.minutes * 60_000),
        createdAt: at(addDays(day, -3), "12:00"),
      };
      jobs.push(job);

      // One older invoice is overdue.
      const late = !lateDone && back <= 18;
      if (late) lateDone = true;
      if (late) {
        invoice(job, client, lines, day, null);
      } else if (random() < 0.42) {
        invoice(job, client, lines, day, { date: day, method: "cash" });
      } else {
        const payDay = addDays(day, Math.floor(random() * 5));
        invoice(job, client, lines, day, {
          date: payDay > today ? today : payDay,
          method: "transfer",
        });
      }
    }
  }

  // The newest bank-transfer invoices are still waiting for the money.
  documents
    .filter((document) => document.paidMethod === "transfer")
    .slice(-3)
    .forEach((document) => {
      document.paidDate = null;
      document.paidMethod = null;
    });

  // One invoice with a mistake: voided and issued again, numbering intact.
  const fixed = jobs[jobs.length - 9];
  const fixedClient = clients.find((client) => client.id === fixed.clientId)!;
  const fixedDay = dayKey(fixed.startsAt!.getTime());
  invoice(
    fixed,
    fixedClient,
    [{ name: fixed.title, unit: "val.", qty: 1, price: 30 }],
    fixedDay,
    null,
    "void",
  );
  documents.sort(
    (a, b) =>
      a.issueDate.localeCompare(b.issueDate) ||
      Number(a.createdAt) - Number(b.createdAt),
  );
  // Numbers follow issue order, as they would if typed in day by day.
  let sf = 0;
  let ppk = 0;
  for (const document of documents) {
    document.number = document.kind === "invoice" ? ++sf : ++ppk;
    // Lists show the newest first, so creation follows the numbering.
    document.createdAt = new Date(
      at(document.issueDate, "12:00").getTime() + (sf + ppk) * 1000,
    );
  }
  invoiceNo = sf;
  receiptNo = ppk;

  // Today and the days ahead.
  const plan: [
    offset: number,
    time: string,
    template: number,
    client: number,
  ][] = [
    [0, "08:30", 0, 0],
    [0, "11:00", 1, 3],
    [0, "14:30", 3, 6],
    [1, "09:00", 4, 1],
    [1, "13:30", 6, 9],
    [2, "08:30", 5, 11],
    [2, "12:00", 2, 4],
    [2, "15:00", 8, 7],
    [3, "10:00", 7, 2],
    [4, "09:00", 9, 8],
    [4, "11:30", 0, 10],
    [7, "08:30", 1, 5],
    [8, "13:00", 4, 0],
  ];
  let cursor = today;
  const workdays: string[] = [];
  while (workdays.length < 9) {
    if (weekday(cursor) <= 5) workdays.push(cursor);
    cursor = addDays(cursor, 1);
  }
  // On a weekend "today" is empty and the plan starts on Monday.
  const dayAt = (offset: number) => workdays[Math.min(offset, 8)];
  for (const [offset, time, templateIndex, clientIndex] of plan) {
    const template = templates[templateIndex];
    const client = clients[clientIndex];
    const startsAt = at(dayAt(offset), time);
    const finished = startsAt.getTime() + template.minutes * 60_000 < now;
    jobs.push({
      id: id("darbas", ++jobNo),
      proId: PRO_ID,
      clientId: client.id,
      title: template.title,
      note:
        offset === 0 && time === "11:00"
          ? "Klientė sakė, kad vanduo nebenubėga ir vonioje. Pasiimti spiralę."
          : null,
      address: client.address,
      startsAt,
      durationMin: template.minutes,
      status: finished ? "done" : "scheduled",
      price: sumLines(linesOf(template)),
      doneAt: finished
        ? new Date(startsAt.getTime() + template.minutes * 60_000)
        : null,
    });
  }
  jobs.push({
    id: id("darbas", ++jobNo),
    proId: PRO_ID,
    clientId: clients[11].id,
    title: "Rūsio vamzdyno apžiūra",
    note: "Laiką suderinti su pirmininku.",
    address: clients[11].address,
    startsAt: null,
    durationMin: 120,
    status: "scheduled",
    price: 90,
  });

  // Quotes: one accepted by the customer, one waiting, one that ran out.
  const quote = (
    client: (typeof clients)[number],
    lines: ProDocumentLine[],
    issueDate: string,
    acceptedAt: Date | null,
    note: string | null,
  ) =>
    documents.push({
      id: id("dok", ++docNo),
      proId: PRO_ID,
      kind: "quote",
      series: "SAM",
      number: ++quoteNo,
      clientId: client.id,
      seller,
      buyer: buyerOf(client),
      lines,
      total: sumLines(lines),
      issueDate,
      dueDate: addDays(issueDate, 14),
      note,
      acceptedAt,
      publicToken: `demo-${randomBytes(12).toString("hex")}`,
      createdAt: at(issueDate, "18:00"),
    });

  quote(
    clients[4],
    [
      { name: "Senos vonios demontavimas", unit: "val.", qty: 2, price: 35 },
      {
        name: "Dušo padėklo ir kabinos montavimas",
        unit: "val.",
        qty: 5,
        price: 38,
      },
      { name: "Dušo kabina 90×90", unit: "vnt.", qty: 1, price: 389 },
      { name: "Vamzdžiai ir jungtys", unit: "kompl.", qty: 1, price: 64.5 },
    ],
    addDays(today, -24),
    null,
    "Kaina galioja perkant kabiną per mane.",
  );
  quote(
    clients[11],
    [
      { name: "Stovo keitimas rūsyje", unit: "m", qty: 12, price: 28 },
      {
        name: "Uždaromosios armatūros keitimas",
        unit: "vnt.",
        qty: 6,
        price: 22.5,
      },
      { name: "Darbas", unit: "val.", qty: 8, price: 40 },
    ],
    addDays(today, -5),
    at(addDays(today, -3), "19:12"),
    "Darbus galiu pradėti kitą savaitę.",
  );
  quote(
    clients[8],
    [
      {
        name: "Plautuvės ir riebalų gaudyklės montavimas",
        unit: "val.",
        qty: 3,
        price: 40,
      },
      { name: "Riebalų gaudyklė", unit: "vnt.", qty: 1, price: 149 },
      { name: "Sifonai ir jungtys", unit: "kompl.", qty: 1, price: 27.8 },
    ],
    addDays(today, -1),
    null,
    null,
  );

  // Time off in the calendar.
  await db.insert(proBlocks).values({
    id: id("uzimta", 1),
    proId: PRO_ID,
    startsAt: at(dayAt(3), "14:00"),
    endsAt: at(dayAt(3), "17:00"),
    note: "Pas odontologą",
  });

  // Expenses typed in by hand, month after month.
  const expenses: (typeof proJournalEntries.$inferInsert)[] = [];
  let expenseNo = 0;
  const expense = (
    date: string,
    kind: ProJournalKind,
    doc: string,
    content: string,
    amount: number,
    photo: string | null = null,
  ) => {
    if (date > today) return;
    expenses.push({
      id: id("isl", ++expenseNo),
      proId: PRO_ID,
      date,
      kind,
      document: `${date} ${doc}`,
      content,
      amount,
      photo,
      createdAt: at(date, "19:00"),
    });
  };
  for (let month = 6; month >= 0; month--) {
    const first = `${addDays(today, -month * 30).slice(0, 7)}-01`;
    const n = 100 + (6 - month) * 10;
    expense(
      addDays(first, 2),
      "goods",
      `sąskaita faktūra Nr. SS${n}41`,
      "Vamzdžiai, jungtys, tarpinės",
      86.4 + month * 7.3,
    );
    expense(
      addDays(first, 5),
      "other",
      `kasos kvitas Nr. ${n}/27`,
      "Degalai",
      62.15 + month * 2.1,
    );
    expense(
      addDays(first, 9),
      "goods",
      `kasos kvitas Nr. ${n}/113`,
      "Silikonas, sandarinimo juosta",
      23.9 + month,
    );
    expense(
      addDays(first, 14),
      "taxes",
      "dokumentas Nr. VSD",
      "VSD ir PSD įmokos „Sodrai“",
      214.6,
    );
    expense(
      addDays(first, 17),
      "other",
      `sąskaita faktūra Nr. TEL${n}9`,
      "Mobilusis ryšys",
      14.9,
    );
    expense(
      addDays(first, 22),
      "other",
      `kasos kvitas Nr. ${n}/52`,
      "Degalai",
      58.4 + month * 1.7,
    );
  }
  expense(
    addDays(today, -1),
    "goods",
    "kasos kvitas Nr. 48/1173",
    "Maišytuvas, žarnos, sifonas",
    78.27,
    DEMO_RECEIPT_PHOTO,
  );

  for (let i = 0; i < jobs.length; i += 50) {
    await db.insert(proJobs).values(jobs.slice(i, i + 50));
  }
  for (let i = 0; i < documents.length; i += 40) {
    await db.insert(proDocuments).values(documents.slice(i, i + 40));
  }
  await db.insert(proJournalEntries).values(expenses);

  console.log(
    `Demo fixer ready: ${jobs.length} jobs, ${invoiceNo} invoices, ${receiptNo} receipts, ${quoteNo} quotes, ${expenses.length} expenses.`,
  );
}

async function main() {
  if (process.argv[2] !== "link") await seed();
  const [exists] = await db.select().from(pros).where(eq(pros.id, PRO_ID));
  if (!exists) {
    console.error('No demo fixer yet. Run without "link" first.');
    process.exit(1);
  }
  console.log(`Login link (valid 7 days):\n${await loginLink()}`);
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error);
    process.exit(1);
  },
);
