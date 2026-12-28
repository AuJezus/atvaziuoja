import { clearMark, getMark, setMark } from "@/lib/ops-marks";

/**
 * One switch for every text the site sends: customer news, job offers,
 * invitations, retries, replies and texts written by hand. While it is on,
 * nothing is handed to the phone (or Twilio); email, Telegram and received
 * texts work as before. Kept in the database, so it takes effect at once on
 * every server with no redeploy. SMS_PAUSED=1 in the environment pauses too.
 */
const PAUSE_MARK = "texts-paused";

type Env = Record<string, string | undefined>;

export async function textsPaused(env: Env = process.env) {
  if (env.SMS_PAUSED?.trim() === "1") return true;
  return Boolean(await getMark(PAUSE_MARK));
}

/** Since when texts are paused and why; null when they are being sent. */
export async function textsPauseState(env: Env = process.env) {
  const mark = await getMark(PAUSE_MARK);
  if (mark) return { since: mark.at, note: mark.note, byEnv: false };
  if (env.SMS_PAUSED?.trim() === "1") {
    return { since: null, note: "SMS_PAUSED=1", byEnv: true };
  }
  return null;
}

export async function setTextsPaused(
  paused: boolean,
  note: string | null = null,
  now = Date.now(),
) {
  if (paused) await setMark(PAUSE_MARK, now, { note });
  else await clearMark(PAUSE_MARK);
  return textsPauseState();
}
