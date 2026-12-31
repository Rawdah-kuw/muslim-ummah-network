// Reads a class poster with Claude. The first model sees the image at up to
// 2576px on the long edge; the older one shrinks it to 1568px, which blurs the
// small names in weekly timetables, so it only runs if the first call fails.
const TRIES = [
  { model: "claude-opus-5-6", max_tokens: 16000, output_config: { effort: "medium" }, ms: 150000 },
  { model: "claude-sonnet-4-6", max_tokens: 8000, ms: 110000 },
];

function parse(data) {
  if (data?.stop_reason === "refusal" || data?.stop_reason === "max_tokens") return null;
  // Thinking blocks can come before the answer.
  const text = (data?.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
  const from = text.indexOf("{"), to = text.lastIndexOf("}");
  if (from < 0 || to < from) return null;
  try { return JSON.parse(text.slice(from, to + 1)); } catch { return null; }
}

// Returns the parsed JSON object, or null when both tries fail.
export async function readPoster(content) {
  for (const { ms, ...body } of TRIES) {
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({ ...body, messages: [{ role: "user", content }] }),
        signal: AbortSignal.timeout(ms),
      });
      const data = await r.json();
      const out = r.ok ? parse(data) : null;
      if (out) return out;
      console.log("POSTER_READ failed", body.model, r.status, data?.stop_reason || data?.error?.type);
    } catch (e) {
      console.log("POSTER_READ failed", body.model, e.name);
    }
  }
  return null;
}
