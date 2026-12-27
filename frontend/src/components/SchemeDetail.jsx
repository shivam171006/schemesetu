import { useEffect, useState } from "react";
import { getFeedback, getScheme, submitFeedback } from "../api";
import { useLang } from "../LanguageContext";

const STATUS_STYLE = {
  eligible: { key: "results.eligible", cls: "bg-green-100 text-indgreen" },
  more_info_required: { key: "results.moreInfo", cls: "bg-orange-100 text-saffron-dark" },
  not_eligible: { key: "results.notEligible", cls: "bg-gray-100 text-gray-600" },
};

function Section({ title, children }) {
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="mb-3 text-base font-bold text-navy">{title}</h2>
      {children}
    </section>
  );
}

export default function SchemeDetail({ schemeId, result, onBack, onAskCoach }) {
  const { t } = useLang();
  const [scheme, setScheme] = useState(null);
  const [error, setError] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const [feedbackDone, setFeedbackDone] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const [feedbackStats, setFeedbackStats] = useState({ count: 0, average_rating: null });

  useEffect(() => {
    let cancelled = false;
    setScheme(null);
    setError(false);
    setFeedbackDone(false);
    setFeedbackError("");
    setComment("");
    setRating(5);

    getScheme(schemeId)
      .then((data) => {
        if (!cancelled) setScheme(data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });

    getFeedback(schemeId)
      .then((data) => {
        if (!cancelled) setFeedbackStats(data);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [schemeId]);

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    setFeedbackSaving(true);
    setFeedbackError("");
    try {
      await submitFeedback({ scheme_id: schemeId, rating, comment });
      setFeedbackDone(true);
      setComment("");
      const updated = await getFeedback(schemeId);
      setFeedbackStats(updated);
    } catch {
      setFeedbackError(t("feedback.error"));
    } finally {
      setFeedbackSaving(false);
    }
  };

  const status = result ? STATUS_STYLE[result.status] : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          {t("detail.back")}
        </button>

        {scheme && (
          <div className="flex flex-wrap gap-2">
            {onAskCoach && (
              <button
                type="button"
                onClick={() => onAskCoach(scheme, result?.status || "eligible")}
                className="rounded-xl border border-indgreen bg-green-50 px-4 py-2 text-sm font-bold text-indgreen transition hover:bg-indgreen hover:text-white"
              >
                🤖 {t("coach.button")}
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-xl bg-saffron px-4 py-2 text-sm font-bold text-white shadow-xs transition hover:bg-saffron-dark"
            >
              📄 {t("pdf.download")}
            </button>
          </div>
        )}
      </div>

      {scheme && (
        <div className="hidden border-b-2 border-navy pb-3 print:block">
          <p className="text-lg font-bold text-navy">{t("appTitle")} — {t("pdf.subtitle")}</p>
          <p className="text-xs text-gray-500">{t("pdf.printedOn")}</p>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {t("detail.notFound")}
        </div>
      )}

      {!scheme && !error && <p className="text-sm text-gray-500">{t("detail.loading")}</p>}

      {scheme && (
        <>
          <div className="rounded-2xl bg-navy p-6 text-white shadow">
            <h1 className="text-xl font-bold">{scheme.name}</h1>
            {status && (
              <p className="mt-3 text-sm">
                {t("detail.yourStatus")}:{" "}
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.cls}`}>
                  {t(status.key)}
                </span>
              </p>
            )}
          </div>

          <Section title={t("detail.benefits")}>
            <p className="text-sm text-gray-700">{scheme.benefits}</p>
          </Section>

          <Section title={t("detail.conditions")}>
            <ul className="ml-5 list-disc space-y-1 text-sm text-gray-700">
              {scheme.rules.map((rule) => (
                <li key={rule.label}>{rule.label}</li>
              ))}
            </ul>
          </Section>

          <Section title={t("detail.documents")}>
            <div className="flex flex-wrap gap-2 print:flex-col">
              {scheme.documents.map((doc) => (
                <span
                  key={doc}
                  className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-sm text-gray-700 print:border-0 print:bg-transparent print:px-0 print:py-0.5"
                >
                  <span className="mr-2 hidden print:inline">☐</span>
                  {doc}
                </span>
              ))}
            </div>
          </Section>

          <Section title={t("detail.steps")}>
            <ol className="space-y-3">
              {scheme.apply_steps.map((step, i) => (
                <li key={step} className="flex gap-3 text-sm text-gray-700">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-saffron text-xs font-bold text-white">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </Section>

          <div className="flex items-center justify-between text-xs text-gray-500">
            <a
              href={scheme.source_url}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-navy hover:underline"
            >
              {t("detail.source")}
            </a>
            <span>
              {t("detail.updated")}: {scheme.last_updated}
            </span>
          </div>

          <div className="print:hidden">
            <Section title={t("feedback.title")}>
            {feedbackStats.count > 0 && (
              <p className="mb-3 text-xs font-medium text-gray-600">
                {t("feedback.average")}:{" "}
                <span className="font-bold text-saffron-dark">
                  ★ {feedbackStats.average_rating}/5
                </span>{" "}
                ({feedbackStats.count} {t("feedback.reviews")})
              </p>
            )}

            {feedbackDone ? (
              <div className="rounded-xl bg-green-50 p-3 text-sm font-medium text-indgreen">
                ✓ {t("feedback.thanks")}
              </div>
            ) : (
              <form onSubmit={handleFeedbackSubmit} className="space-y-3">
                <div className="flex items-center gap-1.5">
                  <span className="mr-2 text-xs font-medium text-gray-600">
                    {t("feedback.ratingLabel")}:
                  </span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className={`text-xl leading-none transition ${
                        star <= rating ? "text-saffron" : "text-gray-300"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>

                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t("feedback.commentPlaceholder")}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-navy focus:outline-none"
                />

                {feedbackError && <p className="text-xs text-red-600">{feedbackError}</p>}

                <button
                  type="submit"
                  disabled={feedbackSaving}
                  className="rounded-xl bg-navy px-4 py-2 text-xs font-bold text-white transition hover:bg-navy-dark disabled:opacity-60"
                >
                  {feedbackSaving ? t("feedback.submitting") : t("feedback.submit")}
                </button>
              </form>
            )}
            </Section>
          </div>
        </>
      )}
    </div>
  );
}