import { useCallback, useEffect, useRef, useState } from "react";
import {
  createAdminScheme,
  deleteAdminScheme,
  getAdminStats,
  getSchemes,
  updateAdminScheme,
} from "../api";
import { useLang } from "../LanguageContext";

const RULE_FIELDS = [
  "age", "gender", "state", "education", "occupation", "annual_income",
  "category", "pays_income_tax", "has_bank_account", "land_hectares",
  "is_unorganised_worker", "is_epfo_esic_nps_member", "is_bpl", "has_disability",
];
const RULE_OPS = ["==", "!=", ">=", "<=", ">", "<", "in"];
const CATEGORIES = [
  "farmer", "insurance", "pension", "women", "worker", "student", "health", "housing",
];

function emptyDraft() {
  return {
    id: "",
    name: "",
    category: "farmer",
    benefits: "",
    documentsText: "Aadhaar, Bank passbook",
    applyStepsText: "Official portal kholo\nForm bharo",
    source_url: "https://",
    rules: [{ field: "age", op: ">=", value: "18", label: "Age kam se kam 18 saal" }],
  };
}

function parseRuleValue(raw, op) {
  const trimmed = String(raw).trim();
  if (op === "in") {
    return trimmed.split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);
  }
  if (trimmed.toLowerCase() === "true") return true;
  if (trimmed.toLowerCase() === "false") return false;
  if (trimmed !== "" && !Number.isNaN(Number(trimmed))) {
    return trimmed.includes(".") ? parseFloat(trimmed) : parseInt(trimmed, 10);
  }
  return trimmed.toLowerCase();
}

function formatRuleValue(val) {
  if (Array.isArray(val)) return val.join(", ");
  return String(val);
}

function schemeToDraft(scheme) {
  return {
    id: scheme.id,
    name: scheme.name,
    category: scheme.category,
    benefits: scheme.benefits,
    documentsText: (scheme.documents || []).join(", "),
    applyStepsText: (scheme.apply_steps || []).join("\n"),
    source_url: scheme.source_url,
    rules: (scheme.rules || []).map((r) => ({
      field: r.field,
      op: r.op,
      value: formatRuleValue(r.value),
      label: r.label,
    })),
  };
}

export default function AdminDashboard({ onBack }) {
  const { t } = useLang();
  const [stats, setStats] = useState(null);
  const [schemes, setSchemes] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);
  const usersRef = useRef(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statsData, schemesData] = await Promise.all([getAdminStats(), getSchemes()]);
      setStats(statsData);
      setSchemes(schemesData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openNew = () => {
    setEditingId(null);
    setDraft(emptyDraft());
    setShowForm(true);
    setError("");
  };

  const openEdit = (scheme) => {
    setEditingId(scheme.id);
    setDraft(schemeToDraft(scheme));
    setShowForm(true);
    setError("");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      id: draft.id.trim().toLowerCase(),
      name: draft.name.trim(),
      category: draft.category,
      benefits: draft.benefits.trim(),
      documents: draft.documentsText.split(",").map((d) => d.trim()).filter(Boolean),
      apply_steps: draft.applyStepsText.split("\n").map((s) => s.trim()).filter(Boolean),
      source_url: draft.source_url.trim(),
      rules: draft.rules.map((r) => ({
        field: r.field,
        op: r.op,
        value: parseRuleValue(r.value, r.op),
        label: r.label.trim(),
      })),
    };

    try {
      if (editingId) {
        await updateAdminScheme(editingId, payload);
      } else {
        await createAdminScheme(payload);
      }
      setShowForm(false);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t("admin.confirmDelete"))) return;
    setError("");
    try {
      await deleteAdminScheme(id);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateRule = (idx, key, val) => {
    setDraft((prev) => ({
      ...prev,
      rules: prev.rules.map((r, i) => (i === idx ? { ...r, [key]: val } : r)),
    }));
  };

  const filteredSchemes = schemes.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.id.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q)
    );
  });

  const maxCat = stats?.category_breakdown?.length
    ? Math.max(...stats.category_breakdown.map((c) => c.count), 1)
    : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">{t("admin.title")}</h2>
          <p className="text-xs text-gray-500">{t("admin.subtitle")}</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          {t("admin.backToCitizen")}
        </button>
      </div>

      {error && <div className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</div>}

      {loading && !stats ? (
        <p className="text-sm text-gray-500">{t("detail.loading")}</p>
      ) : (
        stats && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl bg-white p-4 shadow-sm">
                <p className="text-2xl font-bold text-navy">{stats.total_schemes}</p>
                <p className="text-xs text-gray-500">{t("admin.totalSchemes")}</p>
              </div>
              <button
                type="button"
                onClick={() => usersRef.current?.scrollIntoView({ behavior: "smooth" })}
                className="rounded-2xl bg-white p-4 text-left shadow-sm transition hover:ring-2 hover:ring-indgreen/40"
              >
                <p className="text-2xl font-bold text-indgreen">{stats.total_users}</p>
                <p className="text-xs text-gray-500">{t("admin.totalUsers")} ↓</p>
              </button>
              <div className="rounded-2xl bg-white p-4 shadow-sm">
                <p className="text-2xl font-bold text-saffron-dark">{stats.total_chats}</p>
                <p className="text-xs text-gray-500">{t("admin.totalChats")}</p>
              </div>
              <div className="rounded-2xl bg-white p-4 shadow-sm">
                <p className="text-2xl font-bold text-navy">
                  {stats.average_rating ? `★ ${stats.average_rating}` : "—"}
                </p>
                <p className="text-xs text-gray-500">
                  {t("admin.avgRating")} ({stats.total_feedback})
                </p>
              </div>
            </div>

            <section className="rounded-2xl bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-navy">{t("admin.categoryChart")}</h3>
              <div className="space-y-2">
                {stats.category_breakdown.map((item) => (
                  <div key={item.category} className="flex items-center gap-3 text-xs">
                    <span className="w-24 shrink-0 font-medium text-gray-700 capitalize">
                      {t(`categories.${item.category}`) || item.category}
                    </span>
                    <div className="h-3 flex-1 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-saffron"
                        style={{ width: `${Math.round((item.count / maxCat) * 100)}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-bold text-navy">{item.count}</span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )
      )}

      <section className="rounded-2xl bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-navy">{t("admin.manageSchemes")}</h3>
          <button
            type="button"
            onClick={openNew}
            className="rounded-xl bg-saffron px-3.5 py-2 text-xs font-bold text-white hover:bg-saffron-dark"
          >
            {t("admin.addScheme")}
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleSave}
            className="space-y-3 rounded-2xl border border-orange-200 bg-cream p-4"
          >
            <h4 className="text-sm font-bold text-navy">
              {editingId ? t("admin.editScheme") : t("admin.addScheme")}
            </h4>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-gray-700">{t("admin.fields.id")}</span>
                <input
                  required
                  disabled={Boolean(editingId)}
                  value={draft.id}
                  onChange={(e) => setDraft({ ...draft, id: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 disabled:bg-gray-100"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-gray-700">{t("admin.fields.category")}</span>
                <select
                  value={draft.category}
                  onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t(`categories.${c}`) || c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block text-xs">
              <span className="font-medium text-gray-700">{t("admin.fields.name")}</span>
              <input
                required
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
              />
            </label>

            <label className="block text-xs">
              <span className="font-medium text-gray-700">{t("admin.fields.benefits")}</span>
              <textarea
                required
                rows={2}
                value={draft.benefits}
                onChange={(e) => setDraft({ ...draft, benefits: e.target.value })}
                className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
              />
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-700">{t("admin.fields.rules")}</span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      rules: [...prev.rules, { field: "age", op: ">=", value: "18", label: "" }],
                    }))
                  }
                  className="text-xs font-semibold text-navy hover:underline"
                >
                  {t("admin.fields.addRule")}
                </button>
              </div>

              {draft.rules.map((rule, idx) => (
                <div key={idx} className="grid gap-2 rounded-xl bg-white p-2.5 sm:grid-cols-4">
                  <select
                    value={rule.field}
                    onChange={(e) => updateRule(idx, "field", e.target.value)}
                    className="rounded-lg border border-gray-300 px-2 py-1.5 text-xs"
                  >
                    {RULE_FIELDS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                  <select
                    value={rule.op}
                    onChange={(e) => updateRule(idx, "op", e.target.value)}
                    className="rounded-lg border border-gray-300 px-2 py-1.5 text-xs"
                  >
                    {RULE_OPS.map((op) => (
                      <option key={op} value={op}>
                        {op}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder={t("admin.fields.ruleValue")}
                    value={rule.value}
                    onChange={(e) => updateRule(idx, "value", e.target.value)}
                    className="rounded-lg border border-gray-300 px-2 py-1.5 text-xs"
                  />
                  <div className="flex gap-1">
                    <input
                      required
                      placeholder={t("admin.fields.ruleLabel")}
                      value={rule.label}
                      onChange={(e) => updateRule(idx, "label", e.target.value)}
                      className="w-full rounded-lg border border-gray-300 px-2 py-1.5 text-xs"
                    />
                    {draft.rules.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            rules: prev.rules.filter((_, i) => i !== idx),
                          }))
                        }
                        className="rounded-lg px-2 text-xs text-red-600 hover:bg-red-50"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-gray-700">{t("admin.fields.documents")}</span>
                <input
                  value={draft.documentsText}
                  onChange={(e) => setDraft({ ...draft, documentsText: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-gray-700">{t("admin.fields.sourceUrl")}</span>
                <input
                  required
                  type="url"
                  value={draft.source_url}
                  onChange={(e) => setDraft({ ...draft, source_url: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
                />
              </label>
            </div>

            <label className="block text-xs">
              <span className="font-medium text-gray-700">{t("admin.fields.applySteps")}</span>
              <textarea
                rows={3}
                value={draft.applyStepsText}
                onChange={(e) => setDraft({ ...draft, applyStepsText: e.target.value })}
                className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
              />
            </label>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-navy px-4 py-2 text-xs font-bold text-white hover:bg-navy-dark disabled:opacity-60"
              >
                {saving ? t("admin.saving") : t("admin.save")}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-medium text-gray-700"
              >
                {t("admin.cancel")}
              </button>
            </div>
          </form>
        )}

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("admin.searchPlaceholder")}
          className="w-full rounded-xl border border-gray-300 px-3.5 py-2 text-xs focus:border-navy focus:outline-none"
        />

        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {filteredSchemes.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 bg-gray-50 px-3.5 py-2.5"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-navy">{s.name}</p>
                <p className="text-[11px] text-gray-500">
                  {s.id} • {s.category}
                </p>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => openEdit(s)}
                  className="rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-medium text-navy hover:bg-gray-100"
                >
                  {t("admin.edit")}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(s.id)}
                  className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
                >
                  {t("admin.delete")}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {stats && (
        <>
          <section ref={usersRef} className="scroll-mt-6 rounded-2xl bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-bold text-navy">
              {t("admin.registeredUsers")} ({stats.users?.length || 0})
            </h3>
            {!stats.users || stats.users.length === 0 ? (
              <p className="text-xs text-gray-500">{t("admin.noData")}</p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {stats.users.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-navy">{u.name}</p>
                      <p className="text-[11px] text-gray-600">{u.email}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          u.role === "admin"
                            ? "bg-saffron/20 text-saffron-dark"
                            : "bg-navy/10 text-navy"
                        }`}
                      >
                        {u.role}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          u.has_profile
                            ? "bg-green-100 text-indgreen"
                            : "bg-gray-200 text-gray-600"
                        }`}
                      >
                        {u.has_profile ? t("admin.profileSaved") : t("admin.noProfile")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-bold text-navy">{t("admin.recentFeedback")}</h3>
            {stats.recent_feedback.length === 0 ? (
              <p className="text-xs text-gray-500">{t("admin.noData")}</p>
            ) : (
              <div className="space-y-2">
                {stats.recent_feedback.map((f) => (
                  <div key={f.id} className="rounded-xl bg-gray-50 p-2.5 text-xs">
                    <div className="flex justify-between font-semibold text-navy">
                      <span>{f.scheme_id || "General"}</span>
                      <span className="text-saffron-dark">★ {f.rating}/5</span>
                    </div>
                    {f.comment && <p className="mt-1 text-gray-600">{f.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-bold text-navy">{t("admin.recentChats")}</h3>
            {stats.recent_chats.length === 0 ? (
              <p className="text-xs text-gray-500">{t("admin.noData")}</p>
            ) : (
              <div className="space-y-2">
                {stats.recent_chats.map((c) => (
                  <div key={c.id} className="rounded-xl bg-gray-50 p-2.5 text-xs">
                    <p className="font-medium text-gray-800">{c.question}</p>
                    <p className="mt-1 text-[10px] text-gray-500">
                      {c.provider} • {c.lang}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
          </div>
        </>
      )}
    </div>
  );
}
