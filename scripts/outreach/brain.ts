import { spawn } from "node:child_process";
import os from "node:os";
import { config } from "./config";
import { extractJson } from "./logic";

/**
 * One fresh agent per call. It gets a system prompt and one user prompt,
 * has no tools, and must answer with a single JSON object. Email text is
 * untrusted, so the agent can read and write words and nothing else.
 */
export async function askBrain(system: string, prompt: string): Promise<unknown> {
  const text =
    config.brain === "gemini"
      ? await askGemini(system, prompt)
      : await askClaude(system, prompt);
  return extractJson(text);
}

/**
 * The one exception to "no tools": the fixer search may search and read the
 * web, and nothing else. What it returns is checked by code before use.
 */
export async function askResearcher(system: string, prompt: string): Promise<unknown> {
  if (config.brain !== "claude") throw new Error("searching for fixers needs OUTREACH_BRAIN=claude");
  return extractJson(await askClaude(system, prompt, { tools: "WebSearch,WebFetch", minutes: 20 }));
}

function askClaude(
  system: string,
  prompt: string,
  opts: { tools: string; minutes: number } = { tools: "", minutes: 5 },
): Promise<string> {
  const args = [
    "-p",
    "--output-format", "json",
    "--tools", opts.tools,
    ...(opts.tools ? ["--allowedTools", opts.tools] : []),
    "--strict-mcp-config",
    "--setting-sources", "",
    "--no-session-persistence",
    "--system-prompt", system,
  ];
  if (config.claudeModel) args.push("--model", config.claudeModel);

  return new Promise((resolve, reject) => {
    // Run outside the repo so no project instructions leak into the agent.
    const child = spawn(config.claudeBin, args, {
      cwd: os.tmpdir(),
      stdio: ["pipe", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`claude timed out after ${opts.minutes} minutes`));
    }, opts.minutes * 60_000);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(new Error(`could not start "${config.claudeBin}": ${e.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      let parsed: { result?: string; is_error?: boolean } | null = null;
      try {
        parsed = JSON.parse(out) as { result?: string; is_error?: boolean };
      } catch {}
      if (code !== 0 || !parsed || parsed.is_error || typeof parsed.result !== "string") {
        const why = parsed?.result ?? (err || out).slice(0, 300);
        return reject(new Error(`claude failed (is Claude Code installed and signed in?): ${why}`));
      }
      resolve(parsed.result);
    });
    child.stdin.end(prompt);
  });
}

async function askGemini(system: string, prompt: string): Promise<string> {
  const [{ generateText }, { google }] = await Promise.all([
    import("ai"),
    import("@ai-sdk/google"),
  ]);
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY && process.env.GEMINI_API_KEY) {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = process.env.GEMINI_API_KEY;
  }
  const result = await generateText({
    model: google(config.geminiModel),
    system,
    prompt,
  });
  return result.text;
}
