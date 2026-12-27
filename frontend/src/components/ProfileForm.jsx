import { useState } from "react";
import { extractProfileFromText } from "../api";
import { useLang } from "../LanguageContext";
import { useVoiceInput } from "../useVoiceInput";

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Other UT",
];

const GENDERS = ["male", "female", "other"];
const EDUCATIONS = ["below 10th", "10th", "12th", "graduate", "post graduate"];
const OCCUPATIONS = [
  "student", "farmer", "worker", "self-employed",
  "employee", "homemaker", "unemployed", "retired",
];
const CATEGORIES = ["general", "obc", "sc", "st"];

const YES_NO_KEYS = [
  "has_bank_account",
  "pays_income_tax",
  "is_unorganised_worker",
  "is_epfo_esic_nps_member",
  "is_bpl",
  "has_disability",
];

const INITIAL = {
  name: "",
  age: "",
  gender: "",
  state: "",
  education: "",
  occupation: "",
  annual_income: "",
  category: "",
  land_hectares: "",
  pays_income_tax: "",
  has_bank_account: "",
  is_unorganised_worker: "",
  is_epfo_esic_nps_member: "",
  is_bpl: "",
  has_disability: "",
};

const INT_FIELDS = ["age", "annual_income"];
const FLOAT_FIELDS = ["land_hectares"];
const BOOL_FIELDS = YES_NO_KEYS;

const LAST_STEP = 3;

const inputClass =
  "w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/20";

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-gray-800">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

function YesNoButtons({ label, value, onChange, t }) {
  const options = [
    { v: "yes", text: t("form.yes") },
    { v: "no", text: t("form.no") },
    { v: "", text: t("form.dontKnow") },
  ];

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-gray-800">{label}</p>
      <div className="flex gap-2">
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            onClick={() => onChange(o.v)}
            className={`flex-1 rounded-xl border px-3 py-2 text-sm font-medium transition ${
              value === o.v
                ? "border-navy bg-navy text-white"
                : "border-gray-300 bg-white text-gray-700 hover:border-navy"
            }`}
          >
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}

function Stepper({ step, labels }) {
  return (
    <div className="mb-8 flex items-center">
      {labels.map((label, i) => {
        const n = i + 1;
        const done = step > n;
        const active = step === n;
        return (
          <div key={label} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold ${
                  done
                    ? "bg-indgreen text-white"
                    : active
                    ? "bg-saffron text-white"
                    : "bg-gray-200 text-gray-500"
                }`}
              >
                {done ? "✓" : n}
              </div>
              <span className="mt-1 hidden text-xs text-gray-600 sm:block">{label}</span>
            </div>
            {i < labels.length - 1 && (
              <div className={`mx-2 h-1 flex-1 rounded ${done ? "bg-indgreen" : "bg-gray-200"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function profileToForm(savedProfile, base = INITIAL) {
  if (!savedProfile) return base;
  const next = { ...base };
  for (const key of Object.keys(INITIAL)) {
    const val = savedProfile[key];
    if (val === undefined || val === null) continue;
    if (BOOL_FIELDS.includes(key)) {
      next[key] = val ? "yes" : "no";
    } else {
      next[key] = String(val);
    }
  }
  return next;
}

export default function ProfileForm({ onSubmit, loading, savedProfile }) {
  const { lang, t } = useLang();
  const [form, setForm] = useState(() => profileToForm(savedProfile));
  const [step, setStep] = useState(1);
  const [smartText, setSmartText] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [smartMsg, setSmartMsg] = useState(null);

  const smartVoice = useVoiceInput(lang, (transcript) => {
    setSmartText((prev) => (prev ? `${prev} ${transcript}` : transcript));
  });

  const handleSmartFill = async () => {
    const text = smartText.trim();
    if (text.length < 3 || extracting) return;
    setExtracting(true);
    setSmartMsg(null);
    try {
      const res = await extractProfileFromText(text);
      const count = res.extracted_fields?.length || 0;
      if (count === 0) {
        setSmartMsg({ ok: false, text: t("smartFill.noneFound") });
      } else {
        setForm((prev) => profileToForm(res.profile, prev));
        setSmartMsg({ ok: true, text: `✓ ${count} ${t("smartFill.filled")}` });
      }
    } catch {
      setSmartMsg({ ok: false, text: t("smartFill.error") });
    } finally {
      setExtracting(false);
    }
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const setValue = (key) => (value) => setForm({ ...form, [key]: value });

  const handleSubmit = (e) => {
    e.preventDefault();

    if (step < LAST_STEP) {
      setStep(step + 1);
      return;
    }

    const profile = {};
    for (const [key, value] of Object.entries(form)) {
      if (value === "") continue;
      if (INT_FIELDS.includes(key)) profile[key] = parseInt(value, 10);
      else if (FLOAT_FIELDS.includes(key)) profile[key] = parseFloat(value);
      else if (BOOL_FIELDS.includes(key)) profile[key] = value === "yes";
      else profile[key] = value;
    }
    onSubmit(profile);
  };

  const submitText =
    step < LAST_STEP ? t("form.next") : loading ? t("form.loading") : t("form.submit");

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-orange-100 bg-white p-6 shadow-lg sm:p-8"
    >
      <div className="mb-6">
        <h2 className="text-xl font-bold text-navy">{t("form.title")}</h2>
        <p className="text-sm text-gray-500">{t("form.hint")}</p>
      </div>

      <div className="mb-6 rounded-2xl border border-saffron/30 bg-cream p-4">
        <p className="text-xs font-bold text-navy">✨ {t("smartFill.title")}</p>
        <p className="mt-0.5 text-[11px] text-gray-600">{t("smartFill.hint")}</p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {smartVoice.supported && (
            <button
              type="button"
              onClick={smartVoice.toggle}
              title={t("voice.micTitle")}
              className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                smartVoice.listening
                  ? "animate-pulse border-red-400 bg-red-50 text-red-600"
                  : "border-gray-300 bg-white text-navy hover:bg-gray-50"
              }`}
            >
              {smartVoice.listening ? "🎙️" : "🎤"}
            </button>
          )}
          <input
            type="text"
            value={smartText}
            onChange={(e) => setSmartText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSmartFill();
              }
            }}
            placeholder={smartVoice.listening ? t("voice.listening") : t("smartFill.placeholder")}
            className="min-w-[200px] flex-1 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 focus:border-navy focus:outline-none"
          />
          <button
            type="button"
            disabled={extracting || smartText.trim().length < 3}
            onClick={handleSmartFill}
            className="rounded-xl bg-navy px-4 py-2 text-xs font-bold text-white transition hover:bg-navy-dark disabled:opacity-50"
          >
            {extracting ? t("smartFill.loading") : t("smartFill.button")}
          </button>
        </div>
        {smartMsg && (
          <p
            className={`mt-2 text-xs font-medium ${
              smartMsg.ok ? "text-indgreen" : "text-saffron-dark"
            }`}
          >
            {smartMsg.text}
          </p>
        )}
      </div>

      <Stepper step={step} labels={t("form.steps")} />

      {step === 1 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("form.name")}>
            <input className={inputClass} value={form.name} onChange={set("name")} />
          </Field>

          <Field label={t("form.age")}>
            <input
              type="number"
              min="0"
              max="120"
              className={inputClass}
              value={form.age}
              onChange={set("age")}
            />
          </Field>

          <Field label={t("form.gender")}>
            <select className={inputClass} value={form.gender} onChange={set("gender")}>
              <option value="">{t("form.choose")}</option>
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {t(`options.gender.${g}`)}
                </option>
              ))}
            </select>
          </Field>

          <Field label={t("form.state")}>
            <select className={inputClass} value={form.state} onChange={set("state")}>
              <option value="">{t("form.choose")}</option>
              {STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}

      {step === 2 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("form.occupation")}>
            <select className={inputClass} value={form.occupation} onChange={set("occupation")}>
              <option value="">{t("form.choose")}</option>
              {OCCUPATIONS.map((o) => (
                <option key={o} value={o}>
                  {t(`options.occupation.${o}`)}
                </option>
              ))}
            </select>
          </Field>

          <Field label={t("form.education")}>
            <select className={inputClass} value={form.education} onChange={set("education")}>
              <option value="">{t("form.choose")}</option>
              {EDUCATIONS.map((e) => (
                <option key={e} value={e}>
                  {t(`options.education.${e}`)}
                </option>
              ))}
            </select>
          </Field>

          <Field label={t("form.income")} hint={t("form.incomeHint")}>
            <input
              type="number"
              min="0"
              className={inputClass}
              value={form.annual_income}
              onChange={set("annual_income")}
            />
          </Field>

          <Field label={t("form.category")}>
            <select className={inputClass} value={form.category} onChange={set("category")}>
              <option value="">{t("form.choose")}</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`options.category.${c}`)}
                </option>
              ))}
            </select>
          </Field>

          <Field label={t("form.land")} hint={t("form.landHint")}>
            <input
              type="number"
              min="0"
              step="0.1"
              className={inputClass}
              value={form.land_hectares}
              onChange={set("land_hectares")}
            />
          </Field>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5">
          {YES_NO_KEYS.map((key) => (
            <YesNoButtons
              key={key}
              label={t(`questions.${key}`)}
              value={form[key]}
              onChange={setValue(key)}
              t={t}
            />
          ))}
        </div>
      )}

      <div className="mt-8 flex items-center justify-between gap-3">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            className="rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            {t("form.back")}
          </button>
        ) : (
          <span />
        )}

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-saffron px-6 py-2.5 text-sm font-semibold text-white shadow hover:bg-saffron-dark disabled:opacity-60"
        >
          {submitText}
        </button>
      </div>
    </form>
  );
}