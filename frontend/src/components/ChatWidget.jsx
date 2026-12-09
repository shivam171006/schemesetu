import { useEffect, useRef, useState } from "react";
import { getChatHistory, getChatStatus, sendChatMessage } from "../api";
import { useLang } from "../LanguageContext";

const STATUS_BADGE = {
  eligible: { key: "results.eligible", cls: "bg-green-100 text-indgreen" },
  more_info_required: { key: "results.moreInfo", cls: "bg-orange-100 text-saffron-dark" },
  not_eligible: { key: "results.notEligible", cls: "bg-gray-100 text-gray-600" },
};

export default function ChatWidget({ profile, user, onOpenScheme }) {
  const { lang, t } = useLang();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [sending, setSending] = useState(false);
  const [provider, setProvider] = useState("retrieval_only");
  const [listening, setListening] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState(null);
  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);

  const SpeechRecognitionAPI =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop?.();
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleMic = () => {
    if (!SpeechRecognitionAPI) return;
    if (listening) {
      recognitionRef.current?.stop?.();
      setListening(false);
      return;
    }

    const rec = new SpeechRecognitionAPI();
    rec.lang = lang === "hi" ? "hi-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const toggleSpeak = (idx, content) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    if (speakingIdx === idx) {
      setSpeakingIdx(null);
      return;
    }

    const cleanText = content
      .replace(/https?:\/\/\S+/g, "")
      .replace(/[*_`#•→]/g, " ")
      .trim();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = lang === "hi" ? "hi-IN" : "en-IN";
    utterance.onend = () => setSpeakingIdx(null);
    utterance.onerror = () => setSpeakingIdx(null);
    setSpeakingIdx(idx);
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getChatHistory()
      .then((rows) => {
        if (cancelled || !Array.isArray(rows) || rows.length === 0) return;
        const hydrated = [];
        for (const row of rows) {
          hydrated.push({ role: "user", content: row.question });
          hydrated.push({
            role: "assistant",
            content: row.answer,
            sources: row.sources || [],
          });
        }
        setMessages(hydrated);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!open) return;
    getChatStatus()
      .then((data) => {
        if (data?.provider) setProvider(data.provider);
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (open && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, sending, open]);

  const sendText = async (rawText) => {
    const text = rawText.trim();
    if (!text || sending) return;

    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    const userMsg = { role: "user", content: text };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const data = await sendChatMessage({
        message: text,
        lang,
        profile,
        history,
      });
      if (data.provider) setProvider(data.provider);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.answer,
          sources: data.sources || [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: t("chat.error"),
          sources: [],
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendText(input);
  };

  const suggestions = t("chat.suggestions") || [];
  const hasProfile = profile && Object.keys(profile).length > 0;

  return (
    <div className="fixed right-4 bottom-4 z-50 flex flex-col items-end gap-3 print:hidden">
      {open && (
        <section
          aria-label={t("chat.title")}
          className="flex h-[32rem] max-h-[78vh] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-cream shadow-2xl sm:w-96"
        >
          <div className="flex items-start justify-between gap-2 bg-navy px-4 py-3 text-white">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-saffron text-xs font-bold text-white">
                  सेतु
                </span>
                <h2 className="text-sm font-bold">{t("chat.title")}</h2>
              </div>
              <p className="mt-0.5 text-[11px] text-blue-100">{t("chat.subtitle")}</p>
              <span className="mt-1 inline-block rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-medium text-blue-50">
                {provider === "retrieval_only"
                  ? t("chat.modeRetrieval")
                  : `${t("chat.modeAi")} (${provider})`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("chat.closeButton")}
              className="rounded-lg px-2 py-1 text-sm text-blue-100 hover:bg-white/15 hover:text-white"
            >
              ✕
            </button>
          </div>

          {hasProfile && (
            <div className="border-b border-orange-100 bg-orange-50 px-3 py-1.5 text-[11px] font-medium text-saffron-dark">
              ✓ {t("chat.profileLinked")}
            </div>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto p-3">
            <div className="rounded-2xl border border-gray-200 bg-white p-3 text-xs leading-relaxed text-gray-700 shadow-xs">
              {t("chat.welcome")}
            </div>

            {messages.length === 0 && suggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendText(q)}
                    className="rounded-full border border-navy/20 bg-white px-3 py-1 text-left text-xs font-medium text-navy transition hover:border-saffron hover:bg-orange-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    msg.role === "user"
                      ? "bg-navy text-white"
                      : msg.isError
                        ? "border border-red-200 bg-red-50 text-red-700"
                        : "border border-gray-200 bg-white text-gray-800 shadow-xs"
                  }`}
                >
                  {msg.content}
                </div>

                {msg.role === "assistant" && !msg.isError && typeof window !== "undefined" && window.speechSynthesis && (
                  <button
                    type="button"
                    onClick={() => toggleSpeak(idx, msg.content)}
                    className="mt-1 text-[11px] font-medium text-navy/80 hover:text-navy"
                  >
                    {speakingIdx === idx ? `⏹ ${t("voice.stopSpeaking")}` : `🔊 ${t("voice.speak")}`}
                  </button>
                )}

                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-1.5 flex max-w-[92%] flex-wrap gap-1.5">
                    {msg.sources.map((src) => {
                      const badge = src.status ? STATUS_BADGE[src.status] : null;
                      return (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() => onOpenScheme(src.id)}
                          className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-navy shadow-2xs hover:border-saffron"
                        >
                          <span>{src.name}</span>
                          {badge && (
                            <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${badge.cls}`}>
                              {t(badge.key)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="inline-block rounded-2xl border border-gray-200 bg-white px-3.5 py-2 text-xs text-gray-500">
                {t("chat.thinking")}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-gray-200 bg-white p-2.5"
          >
            {SpeechRecognitionAPI && (
              <button
                type="button"
                onClick={toggleMic}
                title={t("voice.micTitle")}
                aria-label={t("voice.micTitle")}
                className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                  listening
                    ? "animate-pulse border-red-400 bg-red-50 text-red-600"
                    : "border-gray-300 bg-gray-50 text-navy hover:bg-gray-100"
                }`}
              >
                {listening ? "🎙️" : "🎤"}
              </button>
            )}
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={listening ? t("voice.listening") : t("chat.placeholder")}
              disabled={sending}
              className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-800 outline-none focus:border-navy"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="rounded-xl bg-saffron px-3.5 py-2 text-xs font-bold text-white transition hover:bg-saffron-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t("chat.send")}
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full bg-navy px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-navy-dark"
      >
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-saffron text-xs font-bold text-white">
          AI
        </span>
        <span>{open ? t("chat.closeButton") : t("chat.openButton")}</span>
      </button>
    </div>
  );
}
