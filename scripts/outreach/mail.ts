import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import nodemailer, { type Transporter } from "nodemailer";
import { config } from "./config";
import type { Store } from "./store";

export type Incoming = {
  uid: number;
  from: string;
  subject: string;
  text: string;
  messageId: string;
  refs: string[];
  headers: Map<string, string>;
  date: Date;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Wait on the inbox forever. The server pushes new mail (IMAP IDLE), with a
 * slow poll as a safety net, and the connection is rebuilt if it drops.
 * Messages are only read, never marked or moved, so the mailbox looks the
 * same to its owner. Where we got to is kept in the state file, so mail that
 * arrived while the program was off is picked up on the next start.
 */
export async function watchInbox(
  store: Store,
  onMessage: (m: Incoming) => void,
): Promise<never> {
  for (;;) {
    const client = new ImapFlow({
      host: config.mail.imapHost,
      port: config.mail.imapPort,
      secure: config.mail.imapPort === 993,
      auth: { user: config.mail.user, pass: config.mail.pass },
      logger: false,
    });
    client.on("error", (e: Error) => console.error("[imap error]", e.message));
    try {
      await client.connect();
      const lock = await client.getMailboxLock("INBOX");
      try {
        const box = client.mailbox;
        if (!box) throw new Error("INBOX did not open");
        const validity = String(box.uidValidity);
        if (store.state.uidValidity !== validity) {
          // First run (or the server renumbered the mailbox): start from now,
          // old mail is not ours to answer.
          store.state.uidValidity = validity;
          store.state.lastUid = box.uidNext - 1;
          store.save();
        }
        console.log(`[imap] waiting for mail in ${config.mail.user}`);

        let wake: () => void = () => {};
        client.on("exists", () => wake());
        let closed = false;
        client.on("close", () => {
          closed = true;
          wake();
        });

        while (!closed) {
          const from = store.state.lastUid + 1;
          const batch: Incoming[] = [];
          for await (const msg of client.fetch(
            `${from}:*`,
            { uid: true, source: true },
            { uid: true },
          )) {
            // "N:*" always returns the newest message, even when it is older than N.
            if (msg.uid < from || !msg.source) continue;
            const p = await simpleParser(msg.source);
            const refs = [p.inReplyTo, ...(Array.isArray(p.references) ? p.references : [p.references])]
              .filter((r): r is string => Boolean(r));
            batch.push({
              uid: msg.uid,
              from: p.from?.value[0]?.address ?? "",
              subject: p.subject ?? "",
              text: p.text ?? "",
              messageId: p.messageId ?? `<uid-${msg.uid}@inbox>`,
              refs,
              headers: new Map([...p.headers].map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])),
              date: p.date ?? new Date(),
            });
          }
          for (const m of batch.sort((a, b) => a.uid - b.uid)) {
            store.state.lastUid = Math.max(store.state.lastUid, m.uid);
            store.save();
            onMessage(m);
          }
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, config.pollSeconds * 1000);
            wake = () => {
              clearTimeout(timer);
              resolve();
            };
          });
        }
      } finally {
        lock.release();
      }
    } catch (e) {
      console.error("[imap] connection lost:", (e as Error).message);
    }
    await client.logout().catch(() => {});
    await sleep(30_000);
  }
}

let transport: Transporter | null = null;

export async function sendMail(mail: {
  to: string;
  subject: string;
  text: string;
  inReplyTo?: string;
  references?: string[];
}): Promise<string> {
  transport ??= nodemailer.createTransport({
    host: config.mail.smtpHost,
    port: config.mail.smtpPort,
    secure: config.mail.smtpPort === 465,
    auth: { user: config.mail.user, pass: config.mail.pass },
  });
  const info = await transport.sendMail({
    from: { name: config.fromName, address: config.mail.user },
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    inReplyTo: mail.inReplyTo,
    references: mail.references,
    headers: { "List-Unsubscribe": `<mailto:${config.mail.user}?subject=Ne>` },
  });
  return info.messageId as string;
}
