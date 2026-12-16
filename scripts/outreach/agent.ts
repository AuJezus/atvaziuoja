import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { config } from "./config";
import { TRADES, siteHost, toContact, type Found } from "./discover";
import { isPartner, partnerInvite } from "./partners";
import {
  eligibleForJob,
  followUpDue,
  hasReplied,
  isAutoReply,
  isBounceSender,
  looksBlocked,
  isClosed,
  looksLikeOptOut,
  matchContact,
  normalizeEmail,
  outCount,
  pickBatch,
  pickPartners,
  replySubject,
  stripQuoted,
  vilniusNow,
  wentSilent,
} from "./logic";
import type { Incoming } from "./mail";
import {
  dispatchPrompt,
  followUp,
  invitePrompt,
  jobOffer,
  parseDecision,
  parseDispatch,
  parseInvite,
  plainInvite,
  replyPrompt,
  system,
  withFooter,
} from "./prompts";
import type { Store } from "./store";
import type { Contact, Draft, Job, RequestInfo } from "./types";

export type Deps = {
  store: Store;
  ask: (system: string, prompt: string) => Promise<unknown>;
  send: (mail: { to: string; subject: string; text: string; inReplyTo?: string; references?: string[] }) => Promise<string>;
  notify: (text: string) => Promise<void>;
  askApproval: (draftId: string, text: string) => Promise<void>;
  now: () => Date;
  mode: typeof config.mode;
  /** Waits between two emails of one job offer. Absent: no wait (tests). */
  pause?: (seconds: number) => Promise<void>;
  /** 0..1, for the jitter between spread-out emails. */
  random?: () => number;
  /** Searches the web for partner companies; returns only checked ones. Absent: no searching. */
  discoverPartners?: (opts: { limit: number; knownSites: string[]; known: Set<string>; segments?: string[] }) => Promise<Found[]>;
  /** Emails of fixers signed up on the site: the site offers them jobs itself, so we do not. Absent: nobody. */
  signedUp?: () => Promise<Set<string>>;
  /** Searches the web for fixers and returns only ones whose address was checked on their page. Absent: no searching. */
  discover?: (opts: { limit: number; knownSites: string[]; known: Set<string>; hint?: string; trades?: string[] }) => Promise<Found[]>;
};

const label = (c: Contact) => `${c.name} <${c.email}>`;

export class Agent {
  /** One conversation is handled by one agent at a time; others run alongside. */
  private queues = new Map<string, Promise<void>>();

  constructor(private d: Deps) {}

  private get state() {
    return this.d.store.state;
  }

  // ---------- outgoing ----------

  async buildInvite(c: Contact): Promise<Draft> {
    let mail: { subject: string; body: string };
    try {
      mail = parseInvite(await this.d.ask(system, invitePrompt(c)), c);
    } catch (e) {
      console.error(`[agent] tailoring failed for ${c.email}, using the plain template:`, (e as Error).message);
      mail = plainInvite(c);
    }
    return this.draft(c, "invite", mail);
  }

  private draft(c: Contact, kind: "invite" | "job" | "followup", mail: { subject: string; body: string }): Draft {
    return {
      id: randomUUID().slice(0, 8),
      email: c.email,
      kind,
      subject: mail.subject,
      text: withFooter(mail.body, true),
      statusAfterSend: "contacted",
      createdAt: this.d.now().toISOString(),
    };
  }

  /**
   * A customer job came in: a fresh agent words it and chooses who to offer
   * it to, then each chosen fixer gets the offer. The first to say yes gets
   * the job; the rest are told it is gone.
   */
  async dispatchJob(r: RequestInfo, maySearch = true): Promise<number> {
    if (this.state.jobs.some((j) => j.code === r.code)) return 0;
    const now = this.d.now();
    // Signed-up fixers get this job from the site itself: one job, one email.
    const signedUp = (await this.d.signedUp?.()) ?? new Set<string>();
    const candidates = this.d.store
      .contacts()
      .filter((c) => eligibleForJob(c, now) && ![c.email, ...c.aliases].some((e) => signedUp.has(e)));
    const tell = (text: string) => this.d.notify(`🧰 Job ${r.code}: ${text}`);
    if (this.sendingPaused()) {
      await tell("not offered, sending is paused because our mail provider blocked an email. Offer this one yourself.");
      return 0;
    }
    const today = vilniusNow(now).date;
    const offeredToday = this.state.jobs.filter((j) => vilniusNow(new Date(j.createdAt)).date === today).length;
    if (offeredToday >= config.maxJobsPerDay) {
      await tell(`not offered, ${offeredToday} jobs already went out today (the daily limit). Offer this one yourself if it is real.`);
      return 0;
    }
    // With an empty list the dispatcher still runs: it words the job and says whether it is real.
    const d = parseDispatch(
      await this.d.ask(system, dispatchPrompt(r, candidates, config.jobFanout)),
      r,
      candidates,
      config.jobFanout,
    );
    if (!d) {
      await tell("the agent could not word it safely, please offer this one yourself.");
      return 0;
    }
    if (!d.picks.length) {
      // A real job nobody on the list fits: look for fixers who do it, then try once more.
      if (d.real && maySearch && (await this.findFixers(d.what)) > 0) return this.dispatchJob(r, false);
      await tell(`no fixer on the list fits (${d.what}, ${d.where}). ${d.reason}`);
      return 0;
    }
    const job: Job = {
      id: randomUUID().slice(0, 8),
      code: r.code,
      where: d.where,
      what: d.what,
      when: d.when,
      price: d.price,
      sentTo: d.picks,
      takenBy: null,
      createdAt: now.toISOString(),
    };
    this.state.jobs.push(job);
    this.d.store.save();
    const picked = d.picks.map((e) => this.state.contacts[e]);
    await tell(
      `"${d.what}" ${d.where}, ${d.when}${d.price ? `, ${d.price} €` : ""}\nOffering it to: ${picked.map((c) => c.name).join("; ")}\nWhy: ${d.reason}`,
    );
    for (const [i, c] of picked.entries()) {
      // The same offer to several people within seconds is what a spam filter looks for.
      if (i > 0) await this.d.pause?.(config.sendGapSeconds);
      c.lastJobId = job.id;
      try {
        await this.deliver(this.draft(c, "job", jobOffer(job)));
      } catch (e) {
        console.error(`[job] ${c.email}:`, (e as Error).message);
        await this.d.notify(`⚠️ Could not send the job to ${label(c)}: ${(e as Error).message}`);
      }
    }
    this.d.store.save();
    return picked.length;
  }

  /** Dry: write to the preview file. Approve: ask on Telegram. Auto: send. */
  async deliver(draft: Draft) {
    const c = this.state.contacts[draft.email];
    if (this.d.mode === "dry") {
      mkdirSync(path.dirname(config.previewPath), { recursive: true });
      appendFileSync(
        config.previewPath,
        `\n---\n\n**${draft.kind} → ${label(c)}** (${draft.createdAt.slice(0, 16)})\n\nSubject: ${draft.subject}\n\n${draft.text}\n`,
      );
      console.log(`[dry] ${draft.kind} for ${c.email} written to ${config.previewPath}`);
      return;
    }
    if (this.d.mode === "approve") {
      this.state.drafts[draft.id] = draft;
      this.d.store.save();
      await this.d.askApproval(
        draft.id,
        `✉️ ${draft.kind === "reply" ? "Reply" : draft.kind === "job" ? "Job offer" : "Invitation"} to ${label(c)}\nSubject: ${draft.subject}\n\n${draft.text}`,
      );
      return;
    }
    await this.sendNow(draft);
  }

  async sendNow(draft: Draft): Promise<string> {
    const c = this.state.contacts[draft.email];
    delete this.state.drafts[draft.id];
    if (!c || isClosed(c)) {
      this.d.store.save();
      return "Not sent: this contact opted out or bounced";
    }
    if (draft.kind !== "reply" && this.sendingPaused()) {
      this.d.store.save();
      return "Not sent: sending is paused after a block";
    }
    if (draft.kind === "invite" && c.status !== "new") {
      this.d.store.save();
      return "Not sent: already contacted";
    }
    if (draft.kind === "job" && c.status === "declined") {
      this.d.store.save();
      return "Not sent: they declined";
    }
    if (draft.kind !== "reply" && (c.status === "silent" || wentSilent(c))) {
      this.d.store.save();
      return "Not sent: they never answer, we stopped writing";
    }
    if (draft.kind === "followup" && !followUpDue(c, this.d.now(), 1)) {
      this.d.store.save();
      return "Not sent: no reminder needed any more";
    }
    const messageId = await this.d.send({
      to: c.email,
      subject: draft.subject,
      text: draft.text,
      inReplyTo: draft.inReplyTo,
      references: draft.references,
    });
    c.messages.push({
      dir: "out",
      at: this.d.now().toISOString(),
      subject: draft.subject,
      text: draft.text,
      messageId,
    });
    if (draft.kind !== "reply" && c.status === "new") c.status = draft.statusAfterSend;
    // Second email and still not a word from them: remember it and leave them alone.
    if (c.status === "contacted" && wentSilent(c)) c.status = "silent";
    this.d.store.save();
    console.log(`[sent] ${draft.kind} to ${c.email}`);
    return "Sent ✅";
  }

  async onButton(action: "send" | "skip", draftId: string): Promise<string> {
    const draft = this.state.drafts[draftId];
    if (!draft) return "Already handled";
    if (action === "send") return this.sendNow(draft);
    delete this.state.drafts[draftId];
    const c = this.state.contacts[draft.email];
    if (c && draft.kind === "invite" && c.status === "new") c.status = "skipped";
    if (c && draft.kind === "followup" && c.status === "contacted") c.status = "silent";
    if (c && draft.kind === "reply") c.status = "handoff";
    this.d.store.save();
    return draft.kind === "reply" ? "Skipped, this one is yours now" : "Skipped";
  }

  /** The daily round of invitations. Marks the day first, so a crash cannot double-send. */
  async runBatch(pause: (seconds: number) => Promise<void>) {
    this.state.lastBatchDate = vilniusNow(this.d.now()).date;
    this.d.store.save();
    const { batch, reminders, partners } = await this.plan({
      invite: config.dailyLimit,
      followup: config.followUpLimit,
      partner: config.partnerLimit,
    });
    console.log(
      `[batch] ${batch.length} invitation(s), ${reminders.length} reminder(s) and ${partners.length} partner email(s) today (mode: ${this.d.mode})`,
    );
    const todo = this.builders(batch, reminders, partners);
    const sent: string[] = [];
    for (const [i, { c, build }] of todo.entries()) {
      if (this.sendingPaused()) break;
      try {
        const before = outCount(c);
        await this.deliver(await build());
        if (outCount(c) > before) sent.push(c.name);
      } catch (e) {
        console.error(`[batch] ${c.email}:`, (e as Error).message);
        await this.d.notify(`⚠️ Could not send to ${label(c)}: ${(e as Error).message}`);
      }
      if (this.d.mode === "auto" && i < todo.length - 1) await pause(config.sendGapSeconds);
    }
    // Nobody presses Send in auto mode, so say that the round happened.
    if (this.d.mode === "auto" && todo.length) {
      const left = pickBatch(this.d.store.contacts(), { limit: Infinity, target: config.target }).length;
      await this.d.notify(
        `📬 Today's round is done: ${sent.length} of ${todo.length} sent (${batch.length} invitation(s), ${reminders.length} reminder(s), ${partners.length} partner email(s)).\n${sent.map((n) => `- ${n}`).join("\n")}\n${left} fixer(s) still waiting for an invitation.`,
      );
    }
    return todo.length;
  }

  private builders(batch: Contact[], reminders: Contact[], partners: Contact[]) {
    return [
      ...batch.map((c) => ({ c, kind: "invite" as const, build: () => this.buildInvite(c) })),
      ...reminders.map((c) => ({ c, kind: "followup" as const, build: async () => this.reminder(c) })),
      ...partners.map((c) => ({ c, kind: "partner" as const, build: async () => this.draft(c, "invite", partnerInvite(c)) })),
    ];
  }

  // ---------- pausing after a block ----------

  sendingPaused() {
    return (this.state.pausedUntil ?? 0) > this.d.now().getTime();
  }

  /** Our mail provider refused a message: no cold email for a while. Replies still go out. */
  pauseSending(what: string) {
    const already = this.sendingPaused();
    this.state.pausedUntil = this.d.now().getTime() + config.blockPauseHours * 3600_000;
    this.d.store.save();
    console.log(`[blocked] ${what}; cold emails paused for ${config.blockPauseHours} h`);
    if (!already) {
      void this.d.notify(
        `🛑 Our mail provider blocked ${what}. I stopped all invitations, reminders and job offers for ${config.blockPauseHours} hours so the mailbox is not flagged. Replies to fixers still go out.`,
      );
    }
  }

  // ---------- spread-out sending ----------

  /**
   * One cold email at a time, spread over the working day: called every
   * minute, sends at most one, then waits dripMinutes (give or take 30 %).
   * Returns true when it sent something.
   */
  async drip(): Promise<boolean> {
    const now = this.d.now();
    const v = vilniusNow(now);
    if (v.weekend || v.hour < config.sendHour || v.hour >= config.sendUntilHour) return false;
    if (this.sendingPaused() || now.getTime() < (this.state.nextColdAt ?? 0)) return false;
    if (this.state.today?.date !== v.date) {
      this.state.today = { date: v.date, invite: 0, followup: 0, partner: 0, names: [], noted: false };
    }
    const t = this.state.today;
    const wait = (minutes: number) => {
      const jitter = 0.7 + 0.6 * (this.d.random?.() ?? Math.random());
      this.state.nextColdAt = now.getTime() + minutes * 60_000 * jitter;
    };
    const { batch, reminders, partners } = await this.plan({
      invite: config.dailyLimit - t.invite,
      followup: config.followUpLimit - t.followup,
      partner: config.partnerLimit - t.partner,
    });
    const next = this.builders(batch, reminders, partners)[0];
    if (!next) {
      // Nothing left for today (or nobody to write to): look again in half an hour, and say once how the day went.
      wait(30);
      if (!t.noted && t.names.length && this.d.mode === "auto") {
        t.noted = true;
        const left = pickBatch(this.d.store.contacts(), { limit: Infinity, target: config.target }).length;
        await this.d.notify(
          `📬 Today's emails are done: ${t.names.length} sent (${t.invite} invitation(s), ${t.followup} reminder(s), ${t.partner} partner email(s)).\n${t.names.map((n) => `- ${n}`).join("\n")}\n${left} fixer(s) still waiting for an invitation.`,
        );
      }
      this.d.store.save();
      return false;
    }
    this.state.lastBatchDate = v.date;
    wait(config.dripMinutes);
    this.d.store.save();
    const { c, kind, build } = next;
    try {
      const before = outCount(c);
      await this.deliver(await build());
      if (outCount(c) > before || this.d.mode !== "auto") {
        t[kind]++;
        t.names.push(c.name);
      }
    } catch (e) {
      console.error(`[drip] ${c.email}:`, (e as Error).message);
      await this.d.notify(`⚠️ Could not send to ${label(c)}: ${(e as Error).message}`);
    }
    this.d.store.save();
    return true;
  }

  /** Who is next, within the given limits per kind. */
  private async plan(limits: { invite: number; followup: number; partner: number }) {
    const pending = new Set(Object.values(this.state.drafts).map((d) => d.email));
    // Whoever already signed up on the site needs no invitation and no reminder.
    try {
      for (const e of (await this.d.signedUp?.()) ?? []) {
        const c = this.d.store.contacts().find((x) => x.email === e || x.aliases.includes(e));
        if (!c) continue;
        pending.add(c.email);
        if (c.status === "new" || c.status === "contacted") c.status = "agreed";
      }
      this.d.store.save();
    } catch (e) {
      console.error("[batch] could not read sign-ups:", (e as Error).message);
    }
    const free = this.d.store.contacts().filter((c) => !pending.has(c.email));
    const batch = pickBatch(free, { limit: limits.invite, target: config.target });
    // One reminder for those who got a single email a week ago and said nothing. After it we stop.
    const now = this.d.now();
    const reminders = free
      .filter((c) => followUpDue(c, now, config.followUpDays))
      .slice(0, Math.max(0, limits.followup));
    // The second audience: companies that can send us customers. Off unless a limit is set.
    const partners = pickPartners(free, limits.partner);
    return { batch, reminders, partners };
  }

  private reminder(c: Contact): Draft {
    const first = c.messages[0];
    return {
      ...this.draft(c, "followup", followUp(c)),
      inReplyTo: first.messageId,
      references: first.messageId ? [first.messageId] : undefined,
    };
  }

  // ---------- finding new fixers ----------

  /** Is it time to top the list up? Only when few are left to invite, and not more often than the set gap. */
  listIsLow() {
    if (!this.d.discover || !config.discover || !this.searchAllowed()) return false;
    const waiting = pickBatch(this.d.store.contacts(), { limit: Infinity, target: config.target }).length;
    return waiting < config.discoverLowWater;
  }

  private searchAllowed() {
    const last = this.state.lastDiscoveryAt ?? 0;
    return this.d.now().getTime() - last >= config.discoverEveryHours * 3600_000;
  }

  /**
   * Search the web for fixers we do not have yet and add the ones whose
   * address was confirmed on their own page. With a hint (a job nobody on
   * the list fits) it looks for that kind of fixer. Returns how many were added.
   */
  async findFixers(hint?: string): Promise<number> {
    if (!this.d.discover || !config.discover || !this.searchAllowed()) return 0;
    // Marked first: a failed or crashed search is not retried every minute.
    this.state.lastDiscoveryAt = this.d.now().getTime();
    this.d.store.save();
    const contacts = this.d.store.contacts();
    const known = new Set(contacts.flatMap((c) => [c.email, ...c.aliases]));
    const knownSites = [...new Set(contacts.map((c) => siteHost(c.site)).filter(Boolean))];
    // Without a job in hand, ask for the trades the list is thinnest in.
    const waiting = new Map<string, number>();
    for (const c of contacts) if (c.status === "new") waiting.set(c.trade, (waiting.get(c.trade) ?? 0) + 1);
    const trades = Object.keys(TRADES)
      .sort((x, y) => (waiting.get(x) ?? 0) - (waiting.get(y) ?? 0))
      .slice(0, 5);
    let found: Found[];
    try {
      found = await this.d.discover({ limit: config.discoverLimit, knownSites, known, hint, trades });
    } catch (e) {
      console.error("[discover]", (e as Error).message);
      await this.d.notify(`⚠️ The search for new fixers failed: ${(e as Error).message}`);
      return 0;
    }
    const added: Contact[] = [];
    for (const f of found.slice(0, config.discoverLimit)) {
      if (known.has(f.email) || this.state.contacts[f.email]) continue;
      const c = toContact(f);
      this.state.contacts[c.email] = c;
      known.add(c.email);
      added.push(c);
    }
    this.d.store.save();
    console.log(`[discover] added ${added.length} new fixer(s)`);
    const why = hint ? `Nobody on the list fit a job ("${hint}"), so I searched.` : "The list was running low, so I searched.";
    await this.d.notify(
      added.length
        ? `🔎 ${why} Added ${added.length} new fixer(s), each address checked on their own site:\n${added.map((c) => `- ${c.name} (${c.trade}) ${c.site}`).join("\n")}`
        : `🔎 ${why} Found nobody new with a confirmed email this time.`,
    );
    return added.length;
  }

  // ---------- finding partner companies ----------

  /** Top the partner list up when fewer than three days' worth are waiting. */
  partnersLow() {
    if (!this.d.discoverPartners || !config.discover || config.partnerLimit <= 0) return false;
    const last = this.state.lastPartnerDiscoveryAt ?? 0;
    if (this.d.now().getTime() - last < config.discoverEveryHours * 3600_000) return false;
    return pickPartners(this.d.store.contacts(), Infinity).length < config.partnerLimit * 3;
  }

  async findPartners(): Promise<number> {
    if (!this.partnersLow()) return 0;
    this.state.lastPartnerDiscoveryAt = this.d.now().getTime();
    this.d.store.save();
    const contacts = this.d.store.contacts();
    const known = new Set(contacts.flatMap((c) => [c.email, ...c.aliases]));
    const knownSites = [...new Set(contacts.map((c) => siteHost(c.site)).filter(Boolean))];
    let found: Found[];
    try {
      found = await this.d.discoverPartners!({ limit: config.discoverLimit, knownSites, known });
    } catch (e) {
      console.error("[discover]", (e as Error).message);
      await this.d.notify(`⚠️ The search for partner companies failed: ${(e as Error).message}`);
      return 0;
    }
    const added: Contact[] = [];
    for (const f of found.slice(0, config.discoverLimit)) {
      if (known.has(f.email) || this.state.contacts[f.email]) continue;
      const c = toContact(f, "partner");
      if (c.kind !== "entity") continue;
      this.state.contacts[c.email] = c;
      known.add(c.email);
      added.push(c);
    }
    this.d.store.save();
    console.log(`[discover] added ${added.length} partner company(ies)`);
    await this.d.notify(
      added.length
        ? `🤝 Searched for companies that can send us customers. Added ${added.length}, each checked on its own site:\n${added.map((c) => `- ${c.name} (${c.trade}) ${c.site}`).join("\n")}`
        : "🤝 Searched for partner companies, found nobody new with a confirmed email this time.",
    );
    return added.length;
  }

  // ---------- incoming ----------

  /** Returns at once; the reply agent for this conversation runs on its own. */
  onIncoming(m: Incoming): Promise<void> {
    const contact = this.route(m);
    if (!contact) return Promise.resolve();
    const prev = this.queues.get(contact.email) ?? Promise.resolve();
    const next = prev
      .then(() => this.handle(contact, m))
      .catch(async (e: Error) => {
        console.error(`[agent] ${contact.email}:`, e.message);
        contact.status = "handoff";
        this.d.store.save();
        await this.d.notify(`⚠️ The agent failed on a mail from ${label(contact)}, please answer it yourself.\n${e.message}`);
      });
    this.queues.set(contact.email, next);
    return next;
  }

  /** Mail from anyone we never wrote to is not ours: it is left alone. */
  private route(m: Incoming): Contact | undefined {
    const contacts = this.d.store.contacts();
    if (isAutoReply(m.headers, m.from)) {
      if (isBounceSender(m.from)) {
        const hit =
          matchContact(contacts, m.from, m.refs) ??
          contacts.find((c) => c.status === "contacted" && m.text.toLowerCase().includes(c.email));
        if (looksBlocked(`${m.subject}\n${m.text}`)) {
          // Our own provider refused to send it. The address is fine: put the contact back and stop sending.
          if (hit && hit.status === "contacted" && !hasReplied(hit)) {
            hit.messages.pop();
            if (!hit.messages.length) hit.status = "new";
          }
          this.pauseSending(hit ? `the email to ${label(hit)}` : "an email");
        } else if (hit && hit.status === "contacted") {
          hit.status = "bounced";
          this.d.store.save();
          void this.d.notify(`📭 Address does not work: ${label(hit)}`);
        }
      }
      return undefined;
    }
    const contact = matchContact(contacts, m.from, m.refs);
    if (!contact) return undefined;
    if (contact.messages.some((x) => x.messageId === m.messageId)) return undefined;
    return contact;
  }

  private async handle(c: Contact, m: Incoming) {
    const from = normalizeEmail(m.from);
    if (from && from !== c.email && !c.aliases.includes(from)) c.aliases.push(from);
    c.messages.push({
      dir: "in",
      at: m.date.toISOString(),
      subject: m.subject,
      text: m.text,
      messageId: m.messageId,
      from,
    });
    this.d.store.save();
    const fresh = (stripQuoted(m.text) || m.text).slice(0, 1200);
    console.log(`[in] ${c.email}: ${fresh.slice(0, 80).replace(/\s+/g, " ")}`);

    if (c.status === "opted_out") return;

    if (looksLikeOptOut(m.text)) {
      c.status = "opted_out";
      this.d.store.save();
      await this.d.notify(`🚫 Opted out, will not be emailed again: ${label(c)}\n\n${fresh}`);
      return;
    }
    if (isPartner(c)) {
      // A company answering the partner email is a business conversation: the owner takes it from here.
      c.status = "handoff";
      this.d.store.save();
      await this.d.notify(`🤝 A partner company answered, over to you: ${label(c)} (${c.trade})\n\n${fresh}`);
      return;
    }
    if (c.status === "handoff") {
      await this.d.notify(`📨 New mail in a conversation you took over: ${label(c)}\n\n${fresh}`);
      return;
    }
    if (outCount(c) >= config.maxOurMessages) {
      c.status = "handoff";
      this.d.store.save();
      await this.d.notify(`🙋 Long conversation, over to you: ${label(c)}\n\n${fresh}`);
      return;
    }

    const job = this.state.jobs.find((j) => j.id === c.lastJobId);
    const decision = parseDecision(await this.d.ask(system, replyPrompt(c, job)));
    console.log(`[agent] ${c.email}: ${decision.intent}`);

    switch (decision.intent) {
      case "other":
        return;
      case "opt_out":
        c.status = "opted_out";
        this.d.store.save();
        await this.d.notify(`🚫 Opted out, will not be emailed again: ${label(c)}\n${decision.summary}\n\n${fresh}`);
        return;
      case "declined":
        c.status = "declined";
        this.d.store.save();
        await this.d.notify(`👋 Declined: ${label(c)}\n${decision.summary}`);
        return;
      case "needs_human":
        c.status = "handoff";
        this.d.store.save();
        await this.d.notify(`🙋 Needs you: ${label(c)}\n${decision.summary}\n\nTheir message:\n${fresh}`);
        return;
    }

    c.status = decision.intent === "agreed" ? "agreed" : "talking";
    this.d.store.save();
    if (decision.intent === "agreed") {
      await this.d.notify(`🎉 Agreed to join: ${label(c)} (${c.trade})\n${decision.summary}\n\nTheir message:\n${fresh}`);
    } else if (decision.intent === "wants_job" && job && !job.takenBy) {
      job.takenBy = c.email;
      this.d.store.save();
      await this.d.notify(`🔧 Wants job ${job.code} ("${job.what}" ${job.where}). Send them the customer details: ${label(c)}\n${decision.summary}\n\nTheir message:\n${fresh}`);
    } else if (decision.intent === "wants_job") {
      await this.d.notify(`🔧 Also wanted a job that is already taken: ${label(c)}\n${decision.summary}`);
    }

    const ids = c.messages.map((x) => x.messageId).filter((x): x is string => Boolean(x));
    await this.deliver({
      id: randomUUID().slice(0, 8),
      email: c.email,
      kind: "reply",
      subject: replySubject(m.subject || c.messages[0]?.subject || ""),
      text: withFooter(decision.reply!, false),
      inReplyTo: m.messageId,
      references: ids,
      statusAfterSend: c.status,
      createdAt: this.d.now().toISOString(),
    });
  }
}
