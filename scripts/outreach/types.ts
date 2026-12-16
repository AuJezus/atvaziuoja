export type ContactStatus =
  | "new" // not emailed yet
  | "contacted" // invitation sent, no reply yet
  | "talking" // they replied, conversation is open
  | "agreed" // said yes
  | "declined" // said no thanks
  | "opted_out" // asked not to be emailed, never write again
  | "handoff" // a human has to take over
  | "bounced" // address does not work
  | "skipped" // person pressed Skip on the invitation
  | "silent"; // two emails from us, never a reply: not written to again

export type Message = {
  dir: "out" | "in";
  at: string;
  subject: string;
  text: string;
  messageId?: string;
  from?: string;
};

/** A registered legal person (UAB, MB, IĮ...) or a natural person. */
export type ContactKind = "entity" | "person";

/** A customer request as the dispatcher sees it: no name, phone or email. */
export type RequestInfo = {
  /** Public request code, or "manual-…" for a job typed in by the owner. */
  code: string;
  category: string;
  problems: string[];
  description: string;
  urgency: string;
  address: string;
  preferredDate: string;
  timeWindow: string;
  priceFrom: number | null;
  priceTo: number | null;
};

export type Job = {
  id: string;
  code: string;
  /** Reads after "Turime klientą", e.g. "Žirmūnuose". */
  where: string;
  /** Reads after "kuriam reikia", e.g. "pakeisti maišytuvą virtuvėje". */
  what: string;
  when: string;
  /** EUR range, e.g. "40-60", or "" when unknown. */
  price: string;
  sentTo: string[];
  /** Email of the first fixer who said yes; later ones are told it is gone. */
  takenBy: string | null;
  createdAt: string;
};

export type Contact = {
  email: string;
  kind: ContactKind;
  /** Legal form found in the name ("MB", "UAB"...), empty for persons. */
  legalForm: string;
  /** Other addresses this company has replied from. */
  aliases: string[];
  name: string;
  trade: string;
  tradeWord: string;
  districts: string;
  site: string;
  notes: string;
  status: ContactStatus;
  /** "partner": a company that can send us customers, not a fixer. Absent: a fixer. */
  audience?: "partner";
  /** Set when the agent found this contact on the web by itself. */
  foundBy?: "agent";
  /** The last job we offered this contact. */
  lastJobId?: string;
  messages: Message[];
};

export type Draft = {
  id: string;
  email: string;
  kind: "invite" | "job" | "reply" | "followup";
  subject: string;
  text: string;
  inReplyTo?: string;
  references?: string[];
  /** Status to set on the contact once this draft is really sent. */
  statusAfterSend: ContactStatus;
  createdAt: string;
};

export type State = {
  contacts: Record<string, Contact>;
  drafts: Record<string, Draft>;
  jobs: Job[];
  lastBatchDate: string | null;
  /** created_at (ms) of the newest customer request already dispatched. */
  lastRequestAt: number | null;
  /** When the agent last searched the web for new fixers (ms). */
  lastDiscoveryAt?: number | null;
  lastPartnerDiscoveryAt?: number | null;
  /** Cold emails sent today, by kind, for the spread-out sending. */
  today?: { date: string; invite: number; followup: number; partner: number; names: string[]; noted: boolean };
  /** Earliest time (ms) the next cold email may go out. */
  nextColdAt?: number;
  /** While set and in the future, no cold email leaves (our mail provider blocked one). */
  pausedUntil?: number | null;
  lastUid: number;
  uidValidity: string | null;
  telegramOffset: number;
};

export type Mode = "dry" | "approve" | "auto";

export type ReplyIntent =
  | "agreed"
  | "wants_job"
  | "interested"
  | "question"
  | "declined"
  | "opt_out"
  | "needs_human"
  | "other";

export type ReplyDecision = {
  intent: ReplyIntent;
  /** Lithuanian (or the fixer's language) reply body, or null for no reply. */
  reply: string | null;
  /** One or two English sentences for the Telegram alert. */
  summary: string;
};
