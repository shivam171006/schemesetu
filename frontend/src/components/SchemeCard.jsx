import { useLang } from "../LanguageContext";

const STATUS = {
  eligible: {
    textKey: "results.eligible",
    badge: "bg-green-100 text-indgreen",
    border: "border-l-indgreen",
    bar: "bg-indgreen",
  },
  more_info_required: {
    textKey: "results.moreInfo",
    badge: "bg-orange-100 text-saffron-dark",
    border: "border-l-saffron",
    bar: "bg-saffron",
  },
  not_eligible: {
    textKey: "results.notEligible",
    badge: "bg-gray-100 text-gray-600",
    border: "border-l-gray-400",
    bar: "bg-gray-400",
  },
};

export default function SchemeCard({
  scheme,
  onOpen,
  onAskCoach,
  docReadiness = null,
  isCompared = false,
  compareDisabled = false,
  onToggleCompare,
}) {
  const { t } = useLang();
  const status = STATUS[scheme.status];

  const catKey = `categories.${scheme.category}`;
  const catText = t(catKey) === catKey ? scheme.category : t(catKey);

  const missingText = scheme.missing_fields
    .map((f) => {
      const key = `fields.${f}`;
      return t(key) === key ? f : t(key);
    })
    .join(", ");

  return (
    <div
      className={`rounded-2xl border border-gray-200 border-l-8 bg-white p-5 shadow-sm ${status.border}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-navy/10 px-2 py-0.5 text-xs font-medium text-navy">
              {catText}
            </span>
            {scheme.near_miss && (
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                ⚡ {t("nearMiss.badge")}
              </span>
            )}
            {scheme.status === "eligible" && docReadiness && (
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  docReadiness.isReady
                    ? "bg-green-100 text-indgreen"
                    : "bg-orange-50 text-saffron-dark"
                }`}
              >
                {docReadiness.isReady
                  ? `✓ ${t("docs.cardReady")}`
                  : `📄 ${docReadiness.missing} ${t("docs.cardMissing")}`}
              </span>
            )}
          </div>
          <h3 className="mt-2 text-base font-bold text-navy">{scheme.name}</h3>
          <p className="mt-1 text-sm text-gray-600">{scheme.benefits}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${status.badge}`}
        >
          {t(status.textKey)}
        </span>
      </div>

      <div className="mt-4">
        <div className="mb-1 flex justify-between text-xs text-gray-500">
          <span>{t("results.match")}</span>
          <span className="font-semibold text-gray-700">{scheme.match_percent}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
          <div
            className={`h-full rounded-full ${status.bar}`}
            style={{ width: `${scheme.match_percent}%` }}
          />
        </div>
      </div>

      {scheme.failed_rules.length > 0 && (
        <div className="mt-4 rounded-xl bg-red-50 p-3">
          <p className="text-sm font-semibold text-red-700">{t("results.whyNot")}</p>
          <ul className="ml-5 mt-1 list-disc text-sm text-gray-700">
            {scheme.failed_rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
      )}

      {scheme.missing_fields.length > 0 && (
        <div className="mt-4 rounded-xl bg-orange-50 p-3">
          <p className="text-sm font-semibold text-saffron-dark">{t("results.fillInfo")}</p>
          <p className="mt-1 text-sm text-gray-700">{missingText}</p>
        </div>
      )}

      {scheme.status !== "not_eligible" && (
        <details className="mt-4 rounded-xl bg-gray-50 p-3">
          <summary className="cursor-pointer text-sm font-semibold text-navy">
            {t("results.documents")}
          </summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {scheme.documents.map((doc) => (
              <span
                key={doc}
                className="rounded-full border border-gray-200 bg-white px-3 py-1 text-xs text-gray-700"
              >
                {doc}
              </span>
            ))}
          </div>
        </details>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onOpen(scheme.id)}
          className="flex-1 rounded-xl border border-navy px-4 py-2 text-sm font-semibold text-navy hover:bg-navy hover:text-white"
        >
          {t("results.viewDetails")}
        </button>
        {onAskCoach && (
          <button
            type="button"
            onClick={() => onAskCoach(scheme, scheme.status)}
            className="rounded-xl border border-indgreen/50 bg-green-50 px-3.5 py-2 text-xs font-bold text-indgreen transition hover:bg-indgreen hover:text-white"
          >
            🤖 {t("coach.button")}
          </button>
        )}
        {onToggleCompare && (
          <button
            type="button"
            disabled={!isCompared && compareDisabled}
            onClick={() => onToggleCompare(scheme.id)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              isCompared
                ? "border-saffron bg-saffron text-white"
                : "border-gray-300 bg-white text-gray-700 hover:border-saffron hover:text-saffron-dark disabled:cursor-not-allowed disabled:opacity-40"
            }`}
          >
            {isCompared ? t("compare.added") : t("compare.add")}
          </button>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-gray-500">
        <a
          href={scheme.source_url}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-navy hover:underline"
        >
          {t("results.source")}
        </a>
        <span>
          {t("results.updated")}: {scheme.last_updated}
        </span>
      </div>
    </div>
  );
}