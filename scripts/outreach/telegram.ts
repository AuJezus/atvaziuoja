import { config } from "./config";
import type { Store } from "./store";

const api = (method: string) =>
  `https://api.telegram.org/bot${config.telegram.token}/${method}`;

const enabled = () => Boolean(config.telegram.token && config.telegram.chatId);

async function call<T>(method: string, body: unknown): Promise<T | null> {
  try {
    const res = await fetch(api(method), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(40_000),
    });
    const json = (await res.json()) as { ok: boolean; result?: T; description?: string };
    if (!json.ok) {
      console.error(`[telegram ${method}]`, json.description);
      return null;
    }
    return json.result ?? null;
  } catch (e) {
    console.error(`[telegram ${method}]`, (e as Error).message);
    return null;
  }
}

/** Telegram refuses messages over 4096 characters. */
const clip = (text: string) => (text.length > 3900 ? `${text.slice(0, 3900)}\n…` : text);

export async function notify(text: string) {
  if (!enabled()) {
    console.log("[telegram skipped]\n" + text);
    return;
  }
  await call("sendMessage", {
    chat_id: config.telegram.chatId,
    text: clip(text),
    disable_web_page_preview: true,
  });
}

export async function askApproval(draftId: string, text: string) {
  if (!enabled()) {
    throw new Error("approve mode needs TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID");
  }
  await call("sendMessage", {
    chat_id: config.telegram.chatId,
    text: clip(text),
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [[
        { text: "✅ Send", callback_data: `send:${draftId}` },
        { text: "❌ Skip", callback_data: `skip:${draftId}` },
      ]],
    },
  });
}

type Update = {
  update_id: number;
  callback_query?: {
    id: string;
    data?: string;
    message?: { message_id: number; chat: { id: number } };
  };
};

/**
 * Listen for the Send / Skip buttons. Only presses from the owner's own
 * chat count; anything else is acknowledged and dropped.
 */
export async function watchButtons(
  store: Store,
  onPress: (action: "send" | "skip", draftId: string) => Promise<string>,
): Promise<never> {
  for (;;) {
    const updates = await call<Update[]>("getUpdates", {
      offset: store.state.telegramOffset,
      timeout: 25,
      allowed_updates: ["callback_query"],
    });
    if (!updates) {
      await new Promise((r) => setTimeout(r, 15_000));
      continue;
    }
    for (const u of updates) {
      store.state.telegramOffset = u.update_id + 1;
      store.save();
      const q = u.callback_query;
      if (!q) continue;
      const fromOwner = String(q.message?.chat.id) === config.telegram.chatId;
      const m = /^(send|skip):(.+)$/.exec(q.data ?? "");
      let answer = "Ignored";
      if (fromOwner && m) {
        answer = await onPress(m[1] as "send" | "skip", m[2]).catch(
          (e: Error) => `Failed: ${e.message}`,
        );
      }
      await call("answerCallbackQuery", { callback_query_id: q.id, text: answer.slice(0, 190) });
      if (fromOwner && q.message) {
        await call("editMessageReplyMarkup", {
          chat_id: q.message.chat.id,
          message_id: q.message.message_id,
          reply_markup: { inline_keyboard: [[{ text: answer.slice(0, 60), callback_data: "done" }]] },
        });
      }
    }
  }
}
