import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { classify, legalForm, normalizeEmail, parseCsv } from "./logic";
import type { Contact, State } from "./types";

const empty = (): State => ({
  contacts: {},
  drafts: {},
  jobs: [],
  lastBatchDate: null,
  lastRequestAt: null,
  lastUid: 0,
  uidValidity: null,
  telegramOffset: 0,
});

export class Store {
  state: State;

  constructor(private file: string) {
    this.state = existsSync(file)
      ? { ...empty(), ...(JSON.parse(readFileSync(file, "utf8")) as State) }
      : empty();
  }

  /** Atomic write: a crash mid-save never leaves a half-written file. */
  save() {
    mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.state, null, 2));
    renameSync(tmp, this.file);
  }

  contacts() {
    return Object.values(this.state.contacts);
  }

  /**
   * Add rows from the outreach sheet (exported as CSV). Existing contacts
   * keep their status and history; rows without an email are left out.
   */
  importCsv(csv: string) {
    const rows = parseCsv(csv);
    let entities = 0;
    let persons = 0;
    let existing = 0;
    let noEmail = 0;
    for (const r of rows) {
      const name = r["Name"] ?? "";
      if (!name) continue;
      const kind = classify({ name, email: r["Email"] ?? "" });
      if (!kind) {
        noEmail++;
        continue;
      }
      const email = normalizeEmail(r["Email"]);
      if (this.state.contacts[email]) {
        existing++;
        continue;
      }
      const contact: Contact = {
        email,
        kind,
        legalForm: legalForm(name),
        aliases: [],
        name,
        trade: r["Trade"] ?? "",
        tradeWord: r["Trade word (used in M5)"] ?? "",
        districts: r["Districts"] ?? "",
        site: r["Source link"] ?? "",
        notes: r["Notes"] ?? "",
        status: "new",
        messages: [],
      };
      this.state.contacts[email] = contact;
      if (kind === "entity") entities++;
      else persons++;
    }
    this.save();
    return { entities, persons, existing, noEmail };
  }
}
