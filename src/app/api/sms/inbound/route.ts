import { timingSafeEqual } from "node:crypto";
import { after, NextResponse } from "next/server";
import {
  normalizePhone,
  notifyOpsInboundSms,
  sendOpsAlert,
} from "@/lib/notifications";
import { claimMark, clearMark, ONCE, setMark } from "@/lib/ops-marks";
import { reportFailedTexts, tickIfDue } from "@/lib/watchdog";
import { isKnownNumber, recordSms } from "@/lib/sms-history";
import { handleCloseoutReply } from "@/lib/closeout/service";
import { leadNameByPhone, stopLeadByPhone } from "@/lib/pro/lead-invites";
import { answerYesReply, declineByReply } from "@/lib/pro/lead-offers";
import { readReply, readReplyByRules } from "@/lib/pro/sms-replies";
import {
  isBalanceWarning,
  isPersonSender,
  isStopMessage,
  parseFailedSms,
  parseInboundSms,
} from "@/lib/sms-gateway";

export const dynamic = "force-dynamic";

function authorized(request: Request) {
  const secret = process.env.SMS_INBOUND_SECRET;
  if (!secret) return false;
  const given = Buffer.from(new URL(request.url).searchParams.get("key") ?? "");
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * The business phone reports every text it receives here (webhook of the
 * SMS gateway app). A reply from a fixer lead is read (by the model, word
 * lists as fallback): yes gets the link once more, no closes the offer,
 * stop ends all texts to that number, a question is left to a person with
 * a suggested answer. A booked fixer who was asked whether the job is done
 * answers with the price or "ne" (see handleCloseoutReply). Everything is
 * passed on to ops on Telegram so a fixer's answer is never missed.
 *
 * The same address also hears when a text of ours failed (ops are told at
 * once) and the phone's pings (proof that it can still reach the site).
 */
export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as {
    id?: unknown;
    event?: unknown;
  } | null;

  if (body?.event === "system:ping") {
    await setMark("phone-ping");
    return NextResponse.json({ ok: true });
  }

  // The phone repeats a report it got no quick answer to, under the same
  // id: handle each one once, or a slow reply becomes two texts back.
  const hookKey =
    typeof body?.id === "string" && body.id ? `hook:${body.id}` : null;
  if (hookKey && !(await claimMark(hookKey, ONCE))) {
    return NextResponse.json({ ok: true, duplicate: true });
  }
  // Anything from the phone is a good moment for the regular checks.
  after(async () => {
    try {
      await tickIfDue();
    } catch (error) {
      console.error("[sms inbound] tick failed", error);
    }
  });
  try {
    return await handle(body);
  } catch (error) {
    // Not handled after all: let the phone's next try through.
    if (hookKey) await clearMark(hookKey).catch(() => {});
    throw error;
  }
}

async function handle(body: unknown) {
  const failed = parseFailedSms(body);
  if (failed) {
    after(async () => {
      try {
        await reportFailedTexts([failed], Date.now(), 1);
      } catch (error) {
        console.error("[sms inbound] failure report failed", error);
      }
    });
    return NextResponse.json({ ok: true });
  }

  const sms = parseInboundSms(body);
  if (!sms) return NextResponse.json({ ok: true, ignored: true });

  if (isBalanceWarning(sms.message)) {
    try {
      if (await claimMark("sim-balance", 2 * 3_600_000)) {
        await sendOpsAlert(
          "🪫 Operatorius praneša, kad verslo SIM sąskaitoje nepakanka pinigų: dalis SMS neišeina. Papildykite Ežys sąskaitą arba užsakykite planą.",
        );
      }
    } catch (error) {
      console.error("[sms inbound] balance alert failed", error);
    }
    // The operator's own notice: ops were told, nothing more to keep.
    return NextResponse.json({ ok: true, balance: true });
  }

  // Codes, parcel notices and other service texts on this phone are private.
  if (!isPersonSender(sms.sender)) {
    return NextResponse.json({ ok: true, ignored: "not-a-person" });
  }

  // A number the site has never dealt with: most likely a private text on
  // the same phone. It is not stored and not read; ops still see it once on
  // Telegram, in case a new customer wrote to the number from the site.
  let knownNumber = true;
  try {
    knownNumber = await isKnownNumber(sms.sender);
  } catch (error) {
    // Better to keep a stranger's text than to lose a fixer's answer.
    console.error("[sms inbound] number lookup failed", error);
  }
  if (!knownNumber) {
    await notifyOpsInboundSms(
      sms.sender,
      sms.message,
      "nežinomas numeris, SMS svetainėje neišsaugota",
      false,
    );
    return NextResponse.json({ ok: true, ignored: "unknown-number" });
  }

  await recordSms("in", normalizePhone(sms.sender) || sms.sender, sms.message);

  // A booked fixer answering "is the job done?": the price, or no.
  let closeout: Awaited<ReturnType<typeof handleCloseoutReply>> = null;
  try {
    closeout = await handleCloseoutReply(sms.sender, sms.message);
  } catch (error) {
    console.error("[sms inbound] close-out reply failed", error);
  }
  if (closeout?.handled) {
    console.info(
      "[sms inbound]",
      JSON.stringify({ closeout: closeout.outcome }),
    );
    await notifyOpsInboundSms(
      sms.sender,
      sms.message,
      closeout.fixer,
      false,
      closeout.outcome === "done" ? "closeout-done" : "closeout-no",
    );
    return NextResponse.json({ ok: true, closeout: closeout.outcome });
  }

  const known = await leadNameByPhone(sms.sender);
  // Only a fixer we texted is read by the model; anyone else just goes to ops.
  const reading =
    known !== null
      ? await readReply(sms.message, "unknown")
      : isStopMessage(sms.message)
        ? readReplyByRules(sms.message)
        : null;
  const stop = reading?.kind === "stop";
  const who = stop ? await stopLeadByPhone(sms.sender) : known;

  let answered: string | null = null;
  try {
    if (reading?.kind === "yes" && who !== null && !closeout) {
      answered = await answerYesReply(sms.sender);
    } else if (closeout) {
      // Asked whether a job is done, and the answer could not be read.
      answered = "closeout-unclear";
    } else if (reading?.kind === "no" && who !== null) {
      answered = (await declineByReply(sms.sender)) ? "declined" : null;
    }
  } catch (error) {
    console.error("[sms inbound] reply handling failed", error);
  }
  // No number and no text in the log: just what was decided, for checking.
  console.info(
    "[sms inbound]",
    JSON.stringify({
      lead: known !== null,
      kind: reading?.kind ?? null,
      by: reading?.by ?? null,
      answered,
    }),
  );
  await notifyOpsInboundSms(
    sms.sender,
    sms.message,
    who ?? closeout?.fixer ?? null,
    stop && who !== null,
    answered,
    reading,
  );
  return NextResponse.json({
    ok: true,
    stopped: stop && who !== null,
    kind: reading?.kind ?? null,
  });
}
