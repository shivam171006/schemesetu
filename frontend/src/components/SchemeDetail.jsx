import { useEffect, useState } from "react";
import { getScheme } from "../api";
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

export default function SchemeDetail({ schemeId, result, onBack }) {
  const { t } = useLang();
  const [scheme, setScheme] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setScheme(null);
    setError(false);

    getScheme(schemeId)
      .then((data) => {
        if (!cancelled) setScheme(data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [schemeId]);

  const status = result ? STATUS_STYLE[result.status] : null;

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
      >
        {t("detail.back")}
      </button>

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
            <div className="flex flex-wrap gap-2">
              {scheme.documents.map((doc) => (
                <span
                  key={doc}
                  className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-sm text-gray-700"
                >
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
        </>
      )}
    </div>
  );
}