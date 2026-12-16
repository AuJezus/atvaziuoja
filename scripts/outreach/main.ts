import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Agent } from "./agent";
import { askBrain, askResearcher } from "./brain";
import { config, requireMail } from "./config";
import { discoverPrompt, parseFound, researcherSystem, siteHost, verify } from "./discover";
import { batchIsDue, normalizeEmail } from "./logic";
import { SEGMENTS, partnerInvite, partnerPrompt } from "./partners";
import { sendMail, watchInbox } from "./mail";
import { parseDecision, replyPrompt, system } from "./prompts";
import { fetchNewRequests, fetchSignedUpEmails, manualRequest } from "./requests";
import { Store } from "./store";
import { askApproval, notify, watchButtons } from "./telegram";

const sleep = (seconds: number) => new Promise<void>((r) => setTimeout(r, seconds * 1000));

/** A fresh agent with web search looks for fixers; our own code then checks every address on the page it names. */
const discover: NonNullable<ConstructorParameters<typeof Agent>[0]["discover"]> = async (o) => {
  const raw = await askResearcher(researcherSystem, discoverPrompt(o));
  return verify(parseFound(raw, o.limit), o.known, o.limit);
};

/** The same, for companies that can send us customers: registered companies only. */
const discoverPartners: NonNullable<ConstructorParameters<typeof Agent>[0]["discoverPartners"]> = async (o) => {
  const raw = await askResearcher(researcherSystem, partnerPrompt(o));
  return verify(parseFound(raw, o.limit, SEGMENTS), o.known, o.limit, undefined, true);
};

function makeAgent(store: Store) {
  return new Agent({
    discover: config.brain === "claude" ? discover : undefined,
    discoverPartners: config.brain === "claude" ? discoverPartners : undefined,
    signedUp: fetchSignedUpEmails,
    store,
    ask: askBrain,
    send: sendMail,
    notify,
    askApproval,
    now: () => new Date(),
    mode: config.mode,
    pause: sleep,
  });
}

function status(store: Store) {
  const counts: Record<string, number> = {};
  for (const c of store.contacts()) {
    const key = `${c.audience === "partner" ? "partner " : ""}${c.status} (${c.kind === "person" ? "individual" : c.legalForm})`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  console.log(`Mode: ${config.mode} | daily invitations: ${config.dailyLimit} | target: ${config.target}`);
  console.log(`Contacts: ${store.contacts().length}`);
  for (const [k, v] of Object.entries(counts).sort()) console.log(`  ${k}: ${v}`);
  console.log(`Jobs offered: ${store.state.jobs.length} | drafts waiting for approval: ${Object.keys(store.state.drafts).length}`);
  console.log(`Last invitation round: ${store.state.lastBatchDate ?? "never"}`);
  const t = store.state.today;
  if (t) console.log(`Sent on ${t.date}: ${t.invite} invitation(s), ${t.followup} reminder(s), ${t.partner} partner email(s)`);
  if ((store.state.pausedUntil ?? 0) > Date.now()) {
    console.log(`SENDING PAUSED until ${new Date(store.state.pausedUntil!).toISOString()} (our mail provider blocked an email)`);
  }
}

/** Jobs typed with `pnpm outreach job "..."` wait here for the running program. */
function takeTypedJobs() {
  if (!existsSync(config.jobInboxDir)) return [];
  return readdirSync(config.jobInboxDir)
    .filter((f) => f.endsWith(".txt"))
    .sort()
    .map((f) => {
      const file = path.join(config.jobInboxDir, f);
      const text = readFileSync(file, "utf8");
      renameSync(file, `${file}.done`);
      return manualRequest(text, f.replace(/\.txt$/, ""));
    });
}

async function run(store: Store) {
  const agent = makeAgent(store);
  status(store);
  if (config.mode === "auto") {
    await notify(`🤖 Outreach agent started in AUTO mode: it sends without asking. ${config.dailyLimit} invitations per day.`);
  }

  const hasMail = Boolean(config.mail.user && config.mail.pass);
  if (config.mode !== "dry") requireMail();
  if (hasMail) {
    // Each new mail gets its own agent; this loop goes straight back to waiting.
    void watchInbox(store, (m) => void agent.onIncoming(m));
  } else {
    console.log("[dry] no mailbox set, only writing previews");
  }
  if (config.mode === "approve") {
    void watchButtons(store, (action, id) => agent.onButton(action, id));
  }

  for (;;) {
    try {
      // Spread over the day by default; OUTREACH_DRIP_MINUTES=0 brings back the single round.
      if (config.dripMinutes > 0) await agent.drip();
      else if (batchIsDue(store.state, new Date(), config.sendHour, config.sendUntilHour)) await agent.runBatch(sleep);
      const requests = [
        ...takeTypedJobs(),
        ...(config.watchRequests ? await fetchNewRequests(store) : []),
      ];
      for (const r of requests) {
        try {
          await agent.dispatchJob(r);
        } catch (e) {
          console.error(`[job ${r.code}]`, (e as Error).message);
          await notify(`⚠️ Job ${r.code} could not be offered: ${(e as Error).message}`);
        }
      }
      if (agent.listIsLow()) await agent.findFixers();
      if (agent.partnersLow()) await agent.findPartners();
      store.save();
    } catch (e) {
      console.error("[loop]", (e as Error).message);
    }
    await sleep(60);
  }
}

async function main() {
  const [cmd = "run", ...args] = process.argv.slice(2);
  const store = new Store(config.statePath);

  switch (cmd) {
    case "run":
      return run(store);

    case "import": {
      if (!args[0]) throw new Error("Usage: pnpm outreach import <contacts.csv>");
      const r = store.importCsv(readFileSync(args[0], "utf8"));
      console.log(
        `Added ${r.persons} individual fixers and ${r.entities} companies. Already known: ${r.existing}. Without an email (left out): ${r.noEmail}.`,
      );
      return;
    }

    case "status":
      return status(store);

    case "requeue": {
      // Run only while the agent is stopped. Puts contacts wrongly marked as bounced back in the queue.
      let n = 0;
      for (const e of args.map(normalizeEmail)) {
        const c = store.state.contacts[e];
        if (!c || c.status !== "bounced" || c.messages.some((x) => x.dir === "in")) continue;
        c.messages = [];
        c.status = "new";
        n++;
      }
      store.save();
      console.log(`Put ${n} contact(s) back in the queue.`);
      return;
    }

    case "resume": {
      // Run only while the agent is stopped. Ends a pause set after a block.
      store.state.pausedUntil = null;
      store.save();
      console.log("Pause cleared.");
      return;
    }

    case "job": {
      const text = args.join(" ").trim();
      if (!text) throw new Error('Usage: pnpm outreach job "Žirmūnai, pakeisti maišytuvą virtuvėje, trečiadienį 17-19, 40-60 eur"');
      mkdirSync(config.jobInboxDir, { recursive: true });
      writeFileSync(path.join(config.jobInboxDir, `${Date.now()}.txt`), text);
      console.log("Job queued. The running agent picks it up within a minute.");
      return;
    }

    case "preview": {
      // Write today's invitations and a sample job offer to the preview file. Sends nothing, changes nothing.
      const dry = new Agent({
        store: new Store(path.join(config.dataDir, "preview-state.tmp.json")),
        ask: askBrain,
        send: async () => {
          throw new Error("preview never sends");
        },
        notify: async (t) => console.log(`[telegram would say]\n${t}\n`),
        askApproval: async () => {},
        now: () => new Date(),
        mode: "dry",
      });
      dry["d"].store.state = structuredClone(store.state);
      await dry.runBatch(async () => {});
      if (args.length) await dry.dispatchJob(manualRequest(args.join(" "), "preview"));
      console.log(`Preview written to ${config.previewPath}`);
      return;
    }

    case "discover": {
      // Try the fixer search by hand. Prints what it would add; saves nothing, emails nobody.
      const contacts = store.contacts();
      const base = {
        limit: config.discoverLimit,
        known: new Set(contacts.flatMap((c) => [c.email, ...c.aliases])),
        knownSites: [...new Set(contacts.map((c) => siteHost(c.site)).filter(Boolean))],
      };
      const partners = args[0] === "partners";
      const found = partners
        ? await discoverPartners(base)
        : await discover({ ...base, hint: args.join(" ").trim() || undefined });
      console.log(`Would add ${found.length} ${partners ? "partner company(ies)" : "fixer(s)"}:`);
      for (const f of found) console.log(`- ${f.name} | ${f.trade} | ${f.email} | ${f.site}\n  ${f.notes}`);
      if (partners && found[0]) {
        const mail = partnerInvite({ ...found[0], tradeWord: "" } as never);
        console.log(`\nThe email the first one would get:\n\nSubject: ${mail.subject}\n\n${mail.body}`);
      }
      return;
    }

    case "simulate": {
      // What would the reply agent do if this fixer wrote this? Sends nothing, changes nothing.
      const [email, ...words] = args;
      const c = structuredClone(store.state.contacts[normalizeEmail(email ?? "")]);
      if (!c || !words.length) throw new Error('Usage: pnpm outreach simulate <email> "their reply text"');
      c.messages.push({ dir: "in", at: new Date().toISOString(), subject: "Re:", text: words.join(" ") });
      const job = store.state.jobs.find((j) => j.id === c.lastJobId);
      console.log(parseDecision(await askBrain(system, replyPrompt(c, job))));
      return;
    }

    default:
      throw new Error(`Unknown command "${cmd}". Commands: run, import, status, job, preview, discover, simulate, requeue, resume`);
  }
}

main().catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
