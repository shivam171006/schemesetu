import { useEffect, useMemo, useState } from "react";
import { getSchemes } from "../api";
import { useLang } from "../LanguageContext";
import { isMpScheme } from "../utils/schemeRules";

export default function BrowseSchemes({
  onBack,
  onOpenScheme,
  onAskCoach,
  compareIds = [],
  onToggleCompare,
}) {
  const { t } = useLang();
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [scope, setScope] = useState("all");

  useEffect(() => {
    let cancelled = false;
    getSchemes()
      .then((data) => {
        if (!cancelled) setSchemes(data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(schemes.map((s) => s.category))).sort(),
    [schemes]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return schemes.filter((s) => {
      if (category !== "all" && s.category !== category) return false;
      if (scope === "mp" && !isMpScheme(s)) return false;
      if (scope === "central" && isMpScheme(s)) return false;
      if (!q) return true;
      const hay = [
        s.name,
        s.benefits,
        s.category,
        ...(s.documents || []),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [schemes, query, category, scope]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-navy">📚 {t("browse.title")}</h2>
          <p className="mt-0.5 text-sm text-gray-600">{t("browse.subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          {t("browse.back")}
        </button>
      </div>

      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search.placeholder")}
            className="min-w-[200px] flex-1 rounded-xl border border-gray-300 px-3.5 py-2 text-sm focus:border-navy focus:outline-none"
          />
          <div className="flex gap-1 rounded-xl border border-gray-200 bg-cream p-1 text-xs">
            {[
              { id: "all", label: t("browse.allScope") },
              { id: "central", label: t("browse.central") },
              { id: "mp", label: t("browse.mp") },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScope(item.id)}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  scope === item.id ? "bg-navy text-white" : "text-gray-600 hover:text-navy"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              category === "all"
                ? "bg-saffron text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            {t("search.allCategories")} ({schemes.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                category === cat
                  ? "bg-saffron text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {t(`categories.${cat}`) === `categories.${cat}` ? cat : t(`categories.${cat}`)}
            </button>
          ))}
        </div>
      </div>

      {loading && <p className="text-sm text-gray-500">{t("detail.loading")}</p>}
      {error && <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{t("results.error")}</div>}

      {!loading && !error && (
        <>
          <p className="text-xs font-medium text-gray-500">
            {filtered.length} {t("browse.found")}
          </p>

          {filtered.length === 0 ? (
            <p className="text-sm text-gray-500">{t("search.noMatch")}</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filtered.map((s) => {
                const mp = isMpScheme(s);
                const compared = compareIds.includes(s.id);
                return (
                  <article
                    key={s.id}
                    className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-navy/10 px-2 py-0.5 text-[10px] font-bold text-navy">
                          {t(`categories.${s.category}`) === `categories.${s.category}`
                            ? s.category
                            : t(`categories.${s.category}`)}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            mp ? "bg-orange-100 text-saffron-dark" : "bg-green-100 text-indgreen"
                          }`}
                        >
                          {mp ? t("browse.mp") : t("browse.central")}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-navy">{s.name}</h3>
                      <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-gray-600">
                        {s.benefits}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenScheme(s.id)}
                        className="flex-1 rounded-xl border border-navy px-3 py-1.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white"
                      >
                        {t("results.viewDetails")}
                      </button>
                      {onAskCoach && (
                        <button
                          type="button"
                          onClick={() => onAskCoach(s, "eligible")}
                          className="rounded-xl border border-indgreen/50 bg-green-50 px-2.5 py-1.5 text-[11px] font-bold text-indgreen hover:bg-indgreen hover:text-white"
                        >
                          🤖
                        </button>
                      )}
                      {onToggleCompare && (
                        <button
                          type="button"
                          disabled={!compared && compareIds.length >= 3}
                          onClick={() => onToggleCompare(s.id)}
                          className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold ${
                            compared
                              ? "border-saffron bg-saffron text-white"
                              : "border-gray-300 bg-white text-gray-700 hover:border-saffron disabled:opacity-40"
                          }`}
                        >
                          {compared ? "✓" : "+"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
