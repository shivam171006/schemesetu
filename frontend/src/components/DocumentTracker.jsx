import { useMemo } from "react";
import { useLang } from "../LanguageContext";
import { getRequiredDocKeys, getSchemeDocReadiness } from "../utils/schemeRules";

export default function DocumentTracker({
  eligibleSchemes,
  readyDocKeys,
  onToggleDoc,
  onClearDocs,
  onPrintMaster,
}) {
  const { lang, t } = useLang();

  const docsList = useMemo(() => {
    const map = new Map();
    for (const s of eligibleSchemes || []) {
      for (const d of getRequiredDocKeys(s)) {
        const existing = map.get(d.key);
        if (existing) {
          existing.count += 1;
        } else {
          map.set(d.key, { ...d, count: 1 });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [eligibleSchemes]);

  const readySet = useMemo(() => new Set(readyDocKeys || []), [readyDocKeys]);

  const readyDocsCount = docsList.filter((d) => readySet.has(d.key)).length;
  const pct = docsList.length ? Math.round((readyDocsCount / docsList.length) * 100) : 0;
  const readySchemesCount = (eligibleSchemes || []).filter(
    (s) => getSchemeDocReadiness(s, readySet).isReady
  ).length;

  if (!eligibleSchemes || eligibleSchemes.length === 0) {
    return (
      <section className="rounded-2xl border border-gray-200 bg-white p-5 text-xs text-gray-600 shadow-sm print:hidden">
        {t("docs.noEligible")}
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-indgreen/40 bg-white p-5 shadow-sm print:hidden">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-navy">📋 {t("docs.title")}</h3>
          <p className="mt-0.5 text-xs text-gray-600">{t("docs.hint")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {readyDocsCount > 0 && (
            <button
              type="button"
              onClick={onClearDocs}
              className="rounded-lg border border-gray-300 px-3 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50"
            >
              {t("docs.clear")}
            </button>
          )}
          <button
            type="button"
            onClick={onPrintMaster}
            className="rounded-lg bg-saffron px-3 py-1 text-xs font-bold text-white hover:bg-saffron-dark"
          >
            🖨️ {t("docs.printMaster")}
          </button>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-1 flex flex-wrap justify-between gap-2 text-xs">
          <span className="font-semibold text-navy">
            {readyDocsCount} / {docsList.length} {t("docs.readyLabel")} ({pct}%)
          </span>
          <span className="font-semibold text-indgreen">
            ✓ {readySchemesCount} / {eligibleSchemes.length} {t("docs.schemesReady")}
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
          <div
            className="h-full rounded-full bg-indgreen transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {docsList.map((doc) => {
          const checked = readySet.has(doc.key);
          const label = lang === "hi" ? doc.hi : doc.en;
          return (
            <button
              key={doc.key}
              type="button"
              onClick={() => onToggleDoc(doc.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                checked
                  ? "border-indgreen bg-green-50 text-indgreen"
                  : "border-gray-300 bg-white text-gray-700 hover:border-navy"
              }`}
            >
              <span>{checked ? "☑" : "☐"}</span>
              <span>{label}</span>
              <span className="rounded-full bg-gray-100 px-1.5 text-[10px] text-gray-600">
                {doc.count}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-[11px] text-gray-500">🔒 {t("docs.privacyNote")}</p>
    </section>
  );
}
