import { useEffect, useState } from "react";
import { getScheme } from "../api";
import { useLang } from "../LanguageContext";

const STATUS_BADGE = {
  eligible: { key: "results.eligible", cls: "bg-green-100 text-indgreen" },
  more_info_required: { key: "results.moreInfo", cls: "bg-orange-100 text-saffron-dark" },
  not_eligible: { key: "results.notEligible", cls: "bg-gray-100 text-gray-600" },
};

export default function CompareModal({ schemeIds, results, onClose, onOpenScheme }) {
  const { t } = useLang();
  const [schemes, setSchemes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all(schemeIds.map((id) => getScheme(id)))
      .then((items) => {
        if (!cancelled) setSchemes(items);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [schemeIds]);

  const statusFor = (id) => results?.find((r) => r.id === id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6">
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between bg-navy px-5 py-3.5 text-white">
          <h2 className="text-base font-bold">{t("compare.title")}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-blue-100 hover:bg-white/15 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-5">
          {loading ? (
            <p className="text-sm text-gray-500">{t("detail.loading")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-200 bg-cream">
                    <th className="w-36 p-3 font-bold text-navy" />
                    {schemes.map((s) => (
                      <th key={s.id} className="p-3 align-top">
                        <span className="rounded bg-navy/10 px-2 py-0.5 text-[10px] font-medium text-navy">
                          {t(`categories.${s.category}`) || s.category}
                        </span>
                        <p className="mt-1.5 text-sm font-bold text-navy">{s.name}</p>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  <tr>
                    <td className="p-3 font-bold text-gray-700">{t("compare.status")}</td>
                    {schemes.map((s) => {
                      const res = statusFor(s.id);
                      const badge = res ? STATUS_BADGE[res.status] : null;
                      return (
                        <td key={s.id} className="p-3 align-top">
                          {badge && (
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                            >
                              {t(badge.key)} ({res.match_percent}%)
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-gray-700">{t("compare.benefits")}</td>
                    {schemes.map((s) => (
                      <td key={s.id} className="p-3 align-top text-gray-700 leading-relaxed">
                        {s.benefits}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-gray-700">{t("compare.rules")}</td>
                    {schemes.map((s) => (
                      <td key={s.id} className="p-3 align-top">
                        <ul className="ml-4 list-disc space-y-1 text-gray-700">
                          {(s.rules || []).map((r) => (
                            <li key={r.label}>{r.label}</li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-gray-700">{t("compare.documents")}</td>
                    {schemes.map((s) => (
                      <td key={s.id} className="p-3 align-top">
                        <div className="flex flex-wrap gap-1">
                          {(s.documents || []).map((d) => (
                            <span
                              key={d}
                              className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] text-gray-700"
                            >
                              {d}
                            </span>
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-gray-700">{t("compare.steps")}</td>
                    {schemes.map((s) => (
                      <td key={s.id} className="p-3 align-top">
                        <ol className="ml-4 list-decimal space-y-1 text-gray-700">
                          {(s.apply_steps || []).map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenScheme(s.id);
                            }}
                            className="rounded-lg bg-navy px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-navy-dark"
                          >
                            {t("results.viewDetails")}
                          </button>
                          <a
                            href={s.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-gray-300 px-2.5 py-1 text-[11px] font-medium text-navy hover:bg-gray-50"
                          >
                            {t("compare.source")}
                          </a>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
