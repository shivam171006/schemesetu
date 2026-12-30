import { useEffect, useMemo, useState } from "react";
import { getSchemes } from "../api";
import { useLang } from "../LanguageContext";
import { evaluateAllSchemes } from "../utils/schemeRules";

const TOGGLES = [
  { key: "has_bank_account", labelKey: "fields.has_bank_account" },
  { key: "is_bpl", labelKey: "fields.is_bpl" },
  { key: "pays_income_tax", labelKey: "fields.pays_income_tax" },
  { key: "is_unorganised_worker", labelKey: "fields.is_unorganised_worker" },
  { key: "is_epfo_esic_nps_member", labelKey: "fields.is_epfo_esic_nps_member" },
  { key: "has_disability", labelKey: "fields.has_disability" },
];

export default function WhatIfSimulator({ baseProfile, baseResults, onOpenScheme }) {
  const { lang, t } = useLang();
  const [schemes, setSchemes] = useState(null);
  const [simProfile, setSimProfile] = useState(() => ({ ...(baseProfile || {}) }));

  useEffect(() => {
    let cancelled = false;
    getSchemes()
      .then((data) => {
        if (!cancelled) setSchemes(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const baseEligibleIds = useMemo(
    () => new Set((baseResults || []).filter((r) => r.status === "eligible").map((r) => r.id)),
    [baseResults]
  );

  const simResults = useMemo(() => {
    if (!schemes) return null;
    return evaluateAllSchemes(schemes, simProfile);
  }, [schemes, simProfile]);

  const diff = useMemo(() => {
    if (!simResults) return { eligible: 0, unlocked: [], lost: [] };
    const simEligible = simResults.filter((r) => r.status === "eligible");
    const simIds = new Set(simEligible.map((r) => r.id));
    return {
      eligible: simEligible.length,
      unlocked: simEligible.filter((r) => !baseEligibleIds.has(r.id)),
      lost: (baseResults || []).filter((r) => r.status === "eligible" && !simIds.has(r.id)),
    };
  }, [simResults, baseEligibleIds, baseResults]);

  const ageVal = typeof simProfile.age === "number" ? simProfile.age : 25;
  const incomeVal = typeof simProfile.annual_income === "number" ? simProfile.annual_income : 150000;
  const landVal = typeof simProfile.land_hectares === "number" ? simProfile.land_hectares : 0;

  const setNum = (key, value) => setSimProfile((prev) => ({ ...prev, [key]: value }));
  const toggleBool = (key) =>
    setSimProfile((prev) => ({ ...prev, [key]: prev[key] === true ? false : true }));

  const formatINR = (n) =>
    new Intl.NumberFormat(lang === "hi" ? "hi-IN" : "en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(n);

  return (
    <section className="rounded-2xl border border-saffron/40 bg-white p-5 shadow-sm print:hidden">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-navy">🎛️ {t("whatif.title")}</h3>
          <p className="mt-0.5 text-xs text-gray-600">{t("whatif.hint")}</p>
        </div>
        <button
          type="button"
          onClick={() => setSimProfile({ ...(baseProfile || {}) })}
          className="rounded-lg border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
        >
          ↺ {t("whatif.reset")}
        </button>
      </div>

      {!schemes ? (
        <p className="mt-4 text-xs text-gray-500">{t("detail.loading")}</p>
      ) : (
        <div className="mt-4 space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-cream p-3">
              <div className="mb-1 flex justify-between text-xs font-semibold text-navy">
                <span>{t("whatif.age")}</span>
                <span>{ageVal} {t("whatif.yrs")}</span>
              </div>
              <input
                type="range"
                min={0}
                max={90}
                step={1}
                value={ageVal}
                onChange={(e) => setNum("age", Number(e.target.value))}
                className="w-full accent-navy"
              />
            </div>

            <div className="rounded-xl bg-cream p-3">
              <div className="mb-1 flex justify-between text-xs font-semibold text-navy">
                <span>{t("whatif.income")}</span>
                <span>{formatINR(incomeVal)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1200000}
                step={10000}
                value={Math.min(incomeVal, 1200000)}
                onChange={(e) => setNum("annual_income", Number(e.target.value))}
                className="w-full accent-saffron"
              />
            </div>

            <div className="rounded-xl bg-cream p-3">
              <div className="mb-1 flex justify-between text-xs font-semibold text-navy">
                <span>{t("whatif.land")}</span>
                <span>{landVal.toFixed(1)} ha</span>
              </div>
              <input
                type="range"
                min={0}
                max={5}
                step={0.1}
                value={Math.min(landVal, 5)}
                onChange={(e) => setNum("land_hectares", Number(e.target.value))}
                className="w-full accent-indgreen"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {TOGGLES.map((item) => {
              const active = simProfile[item.key] === true;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleBool(item.key)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "border-navy bg-navy text-white"
                      : "border-gray-300 bg-white text-gray-600 hover:border-navy"
                  }`}
                >
                  {active ? "✓ " : ""}{t(item.labelKey)}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-gray-50 p-2.5">
              <p className="text-xl font-bold text-navy">{diff.eligible}</p>
              <p className="text-[11px] text-gray-600">{t("whatif.nowEligible")}</p>
            </div>
            <div className="rounded-xl bg-green-50 p-2.5">
              <p className="text-xl font-bold text-indgreen">+{diff.unlocked.length}</p>
              <p className="text-[11px] text-gray-600">{t("whatif.unlocked")}</p>
            </div>
            <div className="rounded-xl bg-red-50 p-2.5">
              <p className="text-xl font-bold text-red-600">-{diff.lost.length}</p>
              <p className="text-[11px] text-gray-600">{t("whatif.lost")}</p>
            </div>
          </div>

          {diff.unlocked.length > 0 && (
            <div className="rounded-xl border border-green-200 bg-green-50 p-3">
              <p className="mb-2 text-xs font-bold text-indgreen">
                🔓 {t("whatif.unlockedList")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {diff.unlocked.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onOpenScheme(s.id)}
                    className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-navy shadow-xs ring-1 ring-green-200 hover:bg-navy hover:text-white"
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {diff.lost.length > 0 && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3">
              <p className="mb-1.5 text-xs font-bold text-red-700">
                {t("whatif.lostList")}
              </p>
              <p className="text-xs text-gray-700">
                {diff.lost.map((s) => s.name).join(" • ")}
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
