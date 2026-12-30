import { useState } from "react";
import { checkScam } from "../api";
import { useLang } from "../LanguageContext";

const VERDICT_STYLE = {
  safe: {
    box: "border-indgreen bg-green-50",
    badge: "bg-indgreen text-white",
    titleKey: "scam.verdictSafe",
    icon: "✓",
  },
  caution: {
    box: "border-saffron bg-orange-50",
    badge: "bg-saffron text-white",
    titleKey: "scam.verdictCaution",
    icon: "!",
  },
  suspicious: {
    box: "border-red-500 bg-red-50",
    badge: "bg-red-600 text-white",
    titleKey: "scam.verdictSuspicious",
    icon: "⚠",
  },
};

const SAMPLES = [
  {
    key: "official",
    text: "Check your PM-KISAN installment status only on https://pmkisan.gov.in/",
  },
  {
    key: "phishing",
    text: "URGENT! Claim free Rs 6000 PM-KISAN cash today at https://pmkisan.gov.in.xyz/claim and pay Rs 50 registration fee!",
  },
  {
    key: "hindiOtp",
    text: "मुफ्त ₹5000 लाड़ली बहना योजना! तुरंत क्लेम करें, ओटीपी बताएं और 10 ग्रुप में शेयर करें bit.ly/ladli-free",
  },
];

export default function ScamChecker({ onBack, onOpenScheme }) {
  const { lang, t } = useLang();
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const runCheck = async (value) => {
    const cleaned = value.trim();
    if (cleaned.length < 3) return;
    setLoading(true);
    setError("");
    try {
      const data = await checkScam(cleaned);
      setResult(data);
    } catch {
      setError(t("scam.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runCheck(text);
  };

  const style = result ? VERDICT_STYLE[result.verdict] || VERDICT_STYLE.caution : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-navy">🛡️ {t("scam.title")}</h2>
          <p className="mt-1 text-sm text-gray-600">{t("scam.subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          {t("scam.back")}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <textarea
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("scam.placeholder")}
          className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/20"
        />

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-gray-500">{t("scam.samples")}:</span>
          {SAMPLES.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => {
                setText(s.text);
                runCheck(s.text);
              }}
              className="rounded-full border border-navy/20 bg-cream px-3 py-1 text-xs font-medium text-navy hover:border-saffron hover:bg-orange-50"
            >
              {t(`scam.sample_${s.key}`)}
            </button>
          ))}
        </div>

        <button
          type="submit"
          disabled={loading || text.trim().length < 3}
          className="rounded-xl bg-navy px-5 py-2.5 text-sm font-bold text-white transition hover:bg-navy-dark disabled:opacity-50"
        >
          {loading ? t("scam.checking") : t("scam.checkBtn")}
        </button>
      </form>

      {error && <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</div>}

      {result && style && (
        <section className={`space-y-4 rounded-2xl border-2 p-5 shadow-sm ${style.box}`}>
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${style.badge}`}
            >
              {style.icon}
            </span>
            <div>
              <h3 className="text-base font-bold text-navy">{t(style.titleKey)}</h3>
              <p className="text-xs text-gray-700">
                {lang === "hi" ? result.summary_hi : result.summary_en}
              </p>
            </div>
          </div>

          {result.urls?.length > 0 && (
            <div className="rounded-xl bg-white p-3.5">
              <p className="mb-2 text-xs font-bold text-navy">{t("scam.linksFound")}</p>
              <div className="space-y-2">
                {result.urls.map((u) => (
                  <div
                    key={u.url}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2 text-xs"
                  >
                    <span className="break-all font-mono text-gray-800">{u.url}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        u.status === "verified_official" || u.status === "official_gov"
                          ? "bg-green-100 text-indgreen"
                          : u.status === "suspicious"
                            ? "bg-red-100 text-red-700"
                            : "bg-orange-100 text-saffron-dark"
                      }`}
                    >
                      {t(`scam.urlStatus.${u.status}`) || u.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.reasons?.length > 0 && (
            <div className="rounded-xl bg-white p-3.5">
              <p className="mb-2 text-xs font-bold text-navy">{t("scam.reasons")}</p>
              <ul className="space-y-1.5 text-xs text-gray-700">
                {result.reasons.map((r, i) => (
                  <li key={`${r.code}-${i}`} className="flex gap-2">
                    <span
                      className={
                        r.severity === "high"
                          ? "font-bold text-red-600"
                          : r.severity === "medium"
                            ? "font-bold text-saffron-dark"
                            : "font-bold text-indgreen"
                      }
                    >
                      •
                    </span>
                    <span>{lang === "hi" ? r.hi : r.en}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.official_matches?.length > 0 && (
            <div className="rounded-xl bg-white p-3.5">
              <p className="mb-2 text-xs font-bold text-indgreen">{t("scam.officialLinks")}</p>
              <div className="space-y-2">
                {result.official_matches.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-green-100 bg-green-50/50 px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenScheme(m.id)}
                      className="font-semibold text-navy hover:underline"
                    >
                      {m.name}
                    </button>
                    <a
                      href={m.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-indgreen hover:underline"
                    >
                      {m.source_url} ↗
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
