import { useEffect, useState } from "react";
import { deleteMyAccount, getSchemes } from "../api";
import { useLang } from "../LanguageContext";

export default function PrivacyPolicy({ user, onBack, onAccountDeleted }) {
  const { lang, t } = useLang();
  const [schemes, setSchemes] = useState([]);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deletedDone, setDeletedDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getSchemes()
      .then((data) => {
        if (!cancelled && Array.isArray(data)) setSchemes(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDeleteAccount = async () => {
    if (!window.confirm(t("privacy.confirmDelete"))) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteMyAccount();
      setDeletedDone(true);
      onAccountDeleted();
    } catch (err) {
      setDeleteError(err.message || t("privacy.deleteError"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-navy">{t("privacy.title")}</h2>
          <p className="mt-0.5 text-xs text-gray-500">{t("privacy.updated")}</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          {t("privacy.back")}
        </button>
      </div>

      <section className="rounded-2xl border-2 border-saffron bg-orange-50 p-5 shadow-sm">
        <h3 className="text-sm font-bold text-navy">{t("privacy.disclaimerTitle")}</h3>
        <p className="mt-2 text-sm leading-relaxed text-gray-800">
          {t("privacy.disclaimerBody")}
        </p>
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-5 text-sm leading-relaxed text-gray-700 shadow-sm">
        <h3 className="text-base font-bold text-navy">{t("privacy.dataTitle")}</h3>
        <ul className="ml-5 list-disc space-y-1.5">
          <li>{t("privacy.dataPoint1")}</li>
          <li>{t("privacy.dataPoint2")}</li>
          <li>{t("privacy.dataPoint3")}</li>
          <li>{t("privacy.dataPoint4")}</li>
        </ul>

        <h3 className="pt-3 text-base font-bold text-navy">{t("privacy.notCollectedTitle")}</h3>
        <p>{t("privacy.notCollectedBody")}</p>

        <h3 className="pt-3 text-base font-bold text-navy">{t("privacy.aiTitle")}</h3>
        <p>{t("privacy.aiBody")}</p>
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold text-navy">{t("privacy.deleteTitle")}</h3>
        <p className="mt-1 text-xs leading-relaxed text-gray-600">{t("privacy.deleteBody")}</p>

        {deletedDone && (
          <div className="mt-3 rounded-xl bg-green-50 p-3 text-xs font-semibold text-indgreen">
            ✓ {t("privacy.deleteSuccess")}
          </div>
        )}
        {deleteError && (
          <div className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">{deleteError}</div>
        )}

        {user ? (
          <button
            type="button"
            disabled={deleting}
            onClick={handleDeleteAccount}
            className="mt-3 rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 transition hover:bg-red-600 hover:text-white disabled:opacity-50"
          >
            {deleting ? t("privacy.deleting") : t("privacy.deleteBtn")}
          </button>
        ) : (
          !deletedDone && (
            <p className="mt-3 rounded-xl bg-cream px-3 py-2 text-xs text-gray-600">
              {t("privacy.loginToDelete")}
            </p>
          )
        )}
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h3 className="text-base font-bold text-navy">{t("privacy.sourcesTitle")}</h3>
        <p className="mt-1 text-xs text-gray-600">{t("privacy.sourcesSubtitle")}</p>
        <div className="mt-3 max-h-72 space-y-1.5 overflow-y-auto pr-1 text-xs">
          {schemes.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2"
            >
              <span className="font-medium text-navy">{s.name}</span>
              <a
                href={s.source_url}
                target="_blank"
                rel="noreferrer"
                className="break-all font-medium text-indgreen hover:underline"
              >
                {s.source_url} ↗
              </a>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-white p-5 text-xs text-gray-600 shadow-sm">
        <p className="font-bold text-navy">
          {lang === "hi" ? "संपर्क और सहायता" : "Contact & Support"}
        </p>
        <p className="mt-1">
          {lang === "hi"
            ? "डेटा या गोपनीयता से जुड़े किसी भी प्रश्न या खाते से जुड़ी सहायता के लिए कृपया हमारे GitHub रिपॉज़िटरी पर संपर्क करें:"
            : "For privacy questions, scheme corrections, or account deletion requests without signing in, please reach out via:"}{" "}
          <a
            href="https://github.com/shivam171006/schemesetu/issues"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-navy hover:underline"
          >
            github.com/shivam171006/schemesetu/issues
          </a>
        </p>
      </section>
    </div>
  );
}
