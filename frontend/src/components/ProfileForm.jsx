import { useState } from "react";

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Delhi", "Jammu and Kashmir", "Ladakh", "Other UT",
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
const BOOL_FIELDS = [
  "pays_income_tax",
  "has_bank_account",
  "is_unorganised_worker",
  "is_epfo_esic_nps_member",
  "is_bpl",
  "has_disability",
];

const STEPS = ["Basic jaankari", "Kaam aur income", "Kuch aur sawal"];
const LAST_STEP = STEPS.length;

const YES_NO_QUESTIONS = [
  { key: "has_bank_account", label: "Kya aapka bank account hai?" },
  { key: "pays_income_tax", label: "Kya aap income tax bharte ho?" },
  { key: "is_unorganised_worker", label: "Kya aap unorganised sector me kaam karte ho? (mazdoori, rehdi, ghar ka kaam, etc.)" },
  { key: "is_epfo_esic_nps_member", label: "Kya aap EPFO / ESIC / NPS member ho?" },
  { key: "is_bpl", label: "Kya aapka parivar BPL (gareebi rekha ke neeche) hai?" },
  { key: "has_disability", label: "Kya aapko koi disability hai?" },
];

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

function YesNoButtons({ label, value, onChange }) {
  const options = [
    { v: "yes", text: "Haan" },
    { v: "no", text: "Nahi" },
    { v: "", text: "Pata nahi" },
  ];

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-gray-800">{label}</p>
      <div className="flex gap-2">
        {options.map((o) => (
          <button
            key={o.text}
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

function Stepper({ step }) {
  return (
    <div className="mb-8 flex items-center">
      {STEPS.map((label, i) => {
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
            {i < STEPS.length - 1 && (
              <div className={`mx-2 h-1 flex-1 rounded ${done ? "bg-indgreen" : "bg-gray-200"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function ProfileForm({ onSubmit, loading }) {
  const [form, setForm] = useState(INITIAL);
  const [step, setStep] = useState(1);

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

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-orange-100 bg-white p-6 shadow-lg sm:p-8"
    >
      <div className="mb-6">
        <h2 className="text-xl font-bold text-navy">Apni details bharo</h2>
        <p className="text-sm text-gray-500">
          Jo pata nahi use chhod do. Hum "aur jaankari chahiye" dikha denge.
        </p>
      </div>

      <Stepper step={step} />

      {step === 1 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Naam">
            <input className={inputClass} value={form.name} onChange={set("name")} />
          </Field>

          <Field label="Age (saal)">
            <input
              type="number"
              min="0"
              max="120"
              className={inputClass}
              value={form.age}
              onChange={set("age")}
            />
          </Field>

          <Field label="Gender">
            <select className={inputClass} value={form.gender} onChange={set("gender")}>
              <option value="">Chuno</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </Field>

          <Field label="State">
            <select className={inputClass} value={form.state} onChange={set("state")}>
              <option value="">Chuno</option>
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
          <Field label="Occupation">
            <select className={inputClass} value={form.occupation} onChange={set("occupation")}>
              <option value="">Chuno</option>
              <option value="student">Student</option>
              <option value="farmer">Farmer</option>
              <option value="worker">Mazdoor / Worker</option>
              <option value="self-employed">Self-employed / Vyapaari</option>
              <option value="employee">Naukri (employee)</option>
              <option value="homemaker">Homemaker</option>
              <option value="unemployed">Berozgaar</option>
              <option value="retired">Retired</option>
            </select>
          </Field>

          <Field label="Education">
            <select className={inputClass} value={form.education} onChange={set("education")}>
              <option value="">Chuno</option>
              <option value="below 10th">10th se kam</option>
              <option value="10th">10th</option>
              <option value="12th">12th</option>
              <option value="graduate">Graduate</option>
              <option value="post graduate">Post graduate</option>
            </select>
          </Field>

          <Field label="Saalana income (Rs)" hint="Saal bhar ki total, rupees me">
            <input
              type="number"
              min="0"
              className={inputClass}
              value={form.annual_income}
              onChange={set("annual_income")}
            />
          </Field>

          <Field label="Category">
            <select className={inputClass} value={form.category} onChange={set("category")}>
              <option value="">Chuno</option>
              <option value="general">General</option>
              <option value="obc">OBC</option>
              <option value="sc">SC</option>
              <option value="st">ST</option>
            </select>
          </Field>

          <Field label="Zameen (hectare me)" hint="Farmer ho to bharo. 1 hectare = lagbhag 2.5 acre">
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
          {YES_NO_QUESTIONS.map((q) => (
            <YesNoButtons
              key={q.key}
              label={q.label}
              value={form[q.key]}
              onChange={setValue(q.key)}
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
            ← Peeche
          </button>
        ) : (
          <span />
        )}

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-saffron px-6 py-2.5 text-sm font-semibold text-white shadow hover:bg-saffron-dark disabled:opacity-60"
        >
          {step < LAST_STEP ? "Aage →" : loading ? "Check ho raha hai..." : "Schemes dhundo"}
        </button>
      </div>
    </form>
  );
}