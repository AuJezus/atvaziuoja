// Imported first by agent.test.ts so the config module reads test settings.
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

process.env.OUTREACH_DATA_DIR = mkdtempSync(path.join(os.tmpdir(), "outreach-test-"));
process.env.OUTREACH_DAILY_LIMIT = "2";
process.env.OUTREACH_JOB_FANOUT = "2";
process.env.OUTREACH_MAX_MESSAGES = "3";
process.env.OUTREACH_TARGET = "all";
process.env.OUTREACH_MAX_JOBS_PER_DAY = "2";
