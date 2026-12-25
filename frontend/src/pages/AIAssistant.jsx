import { useState } from "react";
import { Bot, Loader2, Send, Sparkles } from "lucide-react";
import api from "../services/api";

const SYSTEM_PROMPT =
  "You are CampusMind AI, an educational campus administration assistant. " +
  "Help with timetables, academic planning, attendance, student support and general study questions. " +
  "Do not claim to access live campus records unless they are explicitly provided in the request.";

// Used only when the API has no AI key or cannot reach its provider (some hosts
// block datacenter egress). Requests go straight from the browser instead.
export const FALLBACK_URL =
  import.meta.env.VITE_AI_FALLBACK_URL || "https://text.pollinations.ai/openai";
const FALLBACK_MODEL = import.meta.env.VITE_AI_FALLBACK_MODEL || "openai";

export async function askFallback(message) {
  const response = await fetch(FALLBACK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: FALLBACK_MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: message },
      ],
      temperature: 0.3,
    }),
    signal: AbortSignal.timeout ? AbortSignal.timeout(45000) : undefined,
  });
  if (!response.ok) throw new Error(`Fallback provider returned ${response.status}`);
  const data = await response.json();
  const answer = data?.choices?.[0]?.message?.content;
  if (typeof answer !== "string" || !answer.trim()) throw new Error("Empty fallback answer");
  return answer.trim();
}

export default function AIAssistant() {
  const [messages, setMessages] = useState([{ role: "assistant", content: "Hello! I can help with academic planning, timetable concepts, campus workflows and study questions. I do not automatically access private campus records." }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(event) {
    event.preventDefault(); const message = input.trim(); if (!message || busy) return;
    setMessages(current => [...current, { role: "user", content: message }]); setInput(""); setError(""); setBusy(true);
    try {
      const { data } = await api.post("/ai/chat/", { message });
      setMessages(current => [...current, { role: "assistant", content: data.answer }]);
    } catch (err) {
      const status = err.response?.status;
      // Only bypass the API when the server is unreachable or its provider is
      // down; auth and validation errors must still surface to the user.
      if (status === undefined || status >= 500) {
        try {
          const answer = await askFallback(message);
          setMessages(current => [...current, { role: "assistant", content: answer }]);
          return;
        } catch {
          // Fall through to the API error below.
        }
      }
      setError(err.response?.data?.detail || "The assistant could not respond. Please try again.");
    } finally { setBusy(false); }
  }

  return (
    <main className="chat-shell">
      <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-4 py-7 sm:px-6 sm:py-9">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-5">
          <div className="flex items-center gap-3.5">
            <span className="icon-tile icon-tile--on" aria-hidden="true">
              <Bot size={19} strokeWidth={1.75} />
            </span>
            <div>
              <p className="eyebrow">
                <Sparkles size={12} aria-hidden="true" />
                Academic &amp; campus assistant
              </p>
              <h1 className="page-title mt-1.5">CampusMind AI</h1>
              <p className="lede mt-1">Ask about academic planning, campus workflows or study topics.</p>
            </div>
          </div>
          <span className="badge">
            <Sparkles size={12} aria-hidden="true" />
            Not connected to records
          </span>
        </header>

        <section aria-live="polite" className="chat-thread flex-1 space-y-3">
          {messages.map((item, index) => (
            <div
              key={index}
              className={`chat-bubble ${item.role === "user" ? "chat-bubble--user" : "chat-bubble--assistant"}`}
            >
              {item.content}
            </div>
          ))}
          {busy && (
            <p className="meta flex items-center gap-2 pt-1">
              <Loader2 className="animate-spin" size={13} aria-hidden="true" />
              Thinking…
            </p>
          )}
          {error && (
            <p role="alert" className="alert alert-warning">{error}</p>
          )}
        </section>

        <form onSubmit={send} className="composer">
          <label className="sr-only" htmlFor="ai-message">Message CampusMind AI</label>
          <input
            id="ai-message"
            className="min-w-0 flex-1 border-0 bg-transparent px-2.5 text-[14px] outline-none focus:ring-0"
            placeholder="Ask about academic planning…"
            value={input}
            onChange={e => setInput(e.target.value)}
            maxLength={4000}
          />
          <button
            aria-label="Send message"
            disabled={busy || !input.trim()}
            className="btn btn-primary shrink-0 !px-3.5"
          >
            <Send size={16} />
          </button>
        </form>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-center font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-faint)]">
          <Sparkles size={12} aria-hidden="true" />
          AI responses may be inaccurate. Verify important academic or administrative decisions.
        </p>
      </div>
    </main>
  );
}
