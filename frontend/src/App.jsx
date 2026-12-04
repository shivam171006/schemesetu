import { useEffect, useRef, useState } from "react";
import { checkEligibility } from "./api";
import { useLang } from "./LanguageContext";
import ProfileForm from "./components/ProfileForm";
import SchemeCard from "./components/SchemeCard";
import SchemeDetail from "./components/SchemeDetail";
import ChatWidget from "./components/ChatWidget";

const STATS = [
  {
    key: "eligible",
    labelKey: "results.eligible",
    active: "border-indgreen bg-green-50",
    number: "text-indgreen",
  },
  {
    key: "more_info_required",
    labelKey: "results.moreInfo",
    active: "border-saffron bg-orange-50",
    number: "text-saffron-dark",
  },
  {
    key: "not_eligible",
    labelKey: "results.notEligible",
    active: "border-gray-400 bg-gray-100",
    number: "text-gray-600",
  },
];

function getSelectedId(hash) {
  const match = hash.match(/^#\/scheme\/(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export default function App() {
  const { lang, setLang, t } = useLang();
  const [results, setResults] = useState(null);
  const [lastProfile, setLastProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [hash, setHash] = useState(window.location.hash);
  const resultsRef = useRef(null);

  const selectedId = getSelectedId(hash);

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (selectedId) window.scrollTo(0, 0);
  }, [selectedId]);

  useEffect(() => {
    if (results && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [results]);

  const openScheme = (id) => {
    window.location.hash = `/scheme/${encodeURIComponent(id)}`;
  };

  const closeScheme = () => {
    window.location.hash = "";
  };

  const handleSubmit = async (profile) => {
    setLoading(true);
    setError("");
    try {
      const data = await checkEligibility(profile);
      setLastProfile(profile);
      setResults(data);
      setFilter("all");
    } catch (err) {
      setError(t("results.error"));
    } finally {
      setLoading(false);
    }
  };

  const count = (key) => (results ? results.filter((r) => r.status === key).length : 0);

  const visible = results
    ? results.filter((r) => filter === "all" || r.status === filter)
    : [];

  const selectedResult = results ? results.find((r) => r.id === selectedId) : null;

  const langButton = (code, text) => (
    <button
      type="button"
      onClick={() => setLang(code)}
      className={`rounded-full px-3 py-1 text-sm font-medium transition ${
        lang === code ? "bg-white text-navy" : "text-white hover:bg-white/20"
      }`}
    >
      {text}
    </button>
  );

  return (
    <div className="min-h-screen bg-cream">
      <div className="flex h-1.5">
        <div className="flex-1 bg-saffron" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-indgreen" />
      </div>

      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-6">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-saffron text-xl font-bold text-white shadow">
              सेतु
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{t("appTitle")}</h1>
              <p className="text-sm text-blue-100">{t("tagline")}</p>
            </div>
          </div>

          <div className="flex shrink-0 gap-1 rounded-full border border-white/30 p-1">
            {langButton("hi", "हिंदी")}
            {langButton("en", "English")}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-4 py-8">
        {selectedId && (
          <SchemeDetail schemeId={selectedId} result={selectedResult} onBack={closeScheme} />
        )}

        <div className={selectedId ? "hidden" : "space-y-8"}>
          <ProfileForm onSubmit={handleSubmit} loading={loading} />

          {error && (
            <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</div>
          )}

          {results && (
            <section ref={resultsRef} className="scroll-mt-6 space-y-5">
              <div className="grid grid-cols-3 gap-3">
                {STATS.map((s) => (
                  <button
                    key={s.key}
                    onClick={() => setFilter(filter === s.key ? "all" : s.key)}
                    className={`rounded-2xl border-2 p-4 text-center transition ${
                      filter === s.key
                        ? s.active
                        : "border-transparent bg-white shadow-sm hover:shadow"
                    }`}
                  >
                    <p className={`text-3xl font-bold ${s.number}`}>{count(s.key)}</p>
                    <p className="text-xs font-medium text-gray-600">{t(s.labelKey)}</p>
                  </button>
                ))}
              </div>

              <p className="text-xs text-gray-500">
                {filter === "all" ? t("results.filterOff") : t("results.filterOn")}
              </p>

              {visible.length === 0 ? (
                <p className="text-sm text-gray-500">{t("results.empty")}</p>
              ) : (
                visible.map((scheme) => (
                  <SchemeCard key={scheme.id} scheme={scheme} onOpen={openScheme} />
                ))
              )}
            </section>
          )}
        </div>
      </main>

      <footer className="mx-auto max-w-3xl px-4 pb-10 text-center text-xs text-gray-500">
        {t("footer")}
      </footer>

      <ChatWidget profile={lastProfile} onOpenScheme={openScheme} />
    </div>
  );
}