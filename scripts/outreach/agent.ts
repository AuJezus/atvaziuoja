import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { config } from "./config";
import {
  eligibleForJob,
  isAutoReply,
  isBounceSender,
  isClosed,
  looksLikeOptOut,
  matchContact,
  normalizeEmail,
  outCount,
  pickBatch,
  replySubject,
  stripQuoted,
  vilniusNow,
} from "./logic";
import type { Incoming } from "./mail";
import {
  dispatchPrompt,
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

  private draft(c: Contact, kind: "invite" | "job", mail: { subject: string; body: string }): Draft {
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
  async dispatchJob(r: RequestInfo): Promise<number> {
    if (this.state.jobs.some((j) => j.code === r.code)) return 0;
    const now = this.d.now();
    const candidates = this.d.store.contacts().filter((c) => eligibleForJob(c, now));
    const tell = (text: string) => this.d.notify(`🧰 Job ${r.code}: ${text}`);
    const today = vilniusNow(now).date;
    const offeredToday = this.state.jobs.filter((j) => vilniusNow(new Date(j.createdAt)).date === today).length;
    if (offeredToday >= config.maxJobsPerDay) {
      await tell(`not offered, ${offeredToday} jobs already went out today (the daily limit). Offer this one yourself if it is real.`);
      return 0;
    }
    if (!candidates.length) {
      await tell("nobody on the list can be offered it right now.");
      return 0;
    }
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
    for (const c of picked) {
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
    if (draft.kind === "invite" && c.status !== "new") {
      this.d.store.save();
      return "Not sent: already contacted";
    }
    if (draft.kind === "job" && c.status === "declined") {
      this.d.store.save();
      return "Not sent: they declined";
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
    if (c && draft.kind === "reply") c.status = "handoff";
    this.d.store.save();
    return draft.kind === "reply" ? "Skipped, this one is yours now" : "Skipped";
  }

  /** The daily round of invitations. Marks the day first, so a crash cannot double-send. */
  async runBatch(pause: (seconds: number) => Promise<void>) {
    this.state.lastBatchDate = vilniusNow(this.d.now()).date;
    this.d.store.save();
    const pending = new Set(Object.values(this.state.drafts).map((d) => d.email));
    const batch = pickBatch(
      this.d.store.contacts().filter((c) => !pending.has(c.email)),
      { limit: config.dailyLimit, target: config.target },
    );
    console.log(`[batch] ${batch.length} invitation(s) today (mode: ${this.d.mode})`);
    for (const [i, c] of batch.entries()) {
      try {
        await this.deliver(await this.buildInvite(c));
      } catch (e) {
        console.error(`[batch] ${c.email}:`, (e as Error).message);
        await this.d.notify(`⚠️ Could not send to ${label(c)}: ${(e as Error).message}`);
      }
      if (this.d.mode === "auto" && i < batch.length - 1) await pause(config.sendGapSeconds);
    }
    return batch.length;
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
        if (hit && hit.status === "contacted") {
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
