import { useEffect, useRef, useState } from "react";
import { checkEligibility, getAuthToken, getMe, setAuthToken } from "./api";
import { useLang } from "./LanguageContext";
import AdminDashboard from "./components/AdminDashboard";
import AuthModal from "./components/AuthModal";
import CompareModal from "./components/CompareModal";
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
  const [compareIds, setCompareIds] = useState([]);
  const [showCompare, setShowCompare] = useState(false);
  const [user, setUser] = useState(null);
  const [authModalMode, setAuthModalMode] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [hash, setHash] = useState(window.location.hash);
  const resultsRef = useRef(null);
  const chatRef = useRef(null);

  const selectedId = getSelectedId(hash);
  const isAdminView = hash === "#/admin" && user?.role === "admin";

  useEffect(() => {
    if (!getAuthToken()) return;
    getMe()
      .then((data) => {
        if (data?.user) {
          setUser(data.user);
          if (data.user.profile) setLastProfile(data.user.profile);
        }
      })
      .catch(() => setAuthToken(""));
  }, []);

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

  const toggleCompare = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const askAiCoach = (scheme, status) => {
    const templateKey =
      status === "not_eligible"
        ? "coach.askNotEligible"
        : status === "more_info_required"
          ? "coach.askMoreInfo"
          : "coach.askEligible";
    const prompt = t(templateKey).replace("{name}", scheme.name);
    chatRef.current?.ask(prompt);
  };

  const handleSubmit = async (profile) => {
    setLoading(true);
    setError("");
    try {
      const data = await checkEligibility(profile);
      setLastProfile(profile);
      setUser((prev) => (prev ? { ...prev, profile } : prev));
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
    <div className="min-h-screen bg-cream print:bg-white">
      <div className="flex h-1.5 print:hidden">
        <div className="flex-1 bg-saffron" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-indgreen" />
      </div>

      <header className="bg-navy text-white print:hidden">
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

          <div className="flex flex-wrap items-center justify-end gap-2">
            {user?.role === "admin" && (
              <button
                type="button"
                onClick={() => {
                  window.location.hash = isAdminView ? "" : "/admin";
                }}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  isAdminView
                    ? "bg-white text-navy"
                    : "bg-saffron text-white hover:bg-saffron-dark"
                }`}
              >
                {t("admin.navBtn")}
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs">
                <span className="font-semibold text-white">{user.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAuthToken("");
                    setUser(null);
                    if (isAdminView) window.location.hash = "";
                  }}
                  className="rounded-full bg-white/15 px-2.5 py-0.5 font-medium text-blue-100 hover:bg-white/25 hover:text-white"
                >
                  {t("auth.logoutBtn")}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAuthModalMode("login")}
                  className="rounded-full border border-white/30 px-3 py-1 text-xs font-medium text-white hover:bg-white/15"
                >
                  {t("auth.loginBtn")}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModalMode("register")}
                  className="rounded-full bg-saffron px-3 py-1 text-xs font-bold text-white hover:bg-saffron-dark"
                >
                  {t("auth.registerBtn")}
                </button>
              </div>
            )}

            <div className="flex shrink-0 gap-1 rounded-full border border-white/30 p-1">
              {langButton("hi", "हिंदी")}
              {langButton("en", "English")}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-4 py-8 print:py-2">
        {isAdminView ? (
          <AdminDashboard onBack={closeScheme} />
        ) : (
          <>
            {selectedId && (
              <SchemeDetail
                schemeId={selectedId}
                result={selectedResult}
                onBack={closeScheme}
                onAskCoach={askAiCoach}
              />
            )}

            <div className={selectedId ? "hidden" : "space-y-8"}>
          {user && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-indgreen">
              <span>✓ {t("auth.savedBanner")}</span>
              {user.role === "admin" && (
                <button
                  type="button"
                  onClick={() => {
                    window.location.hash = "/admin";
                  }}
                  className="rounded-lg bg-navy px-3 py-1 text-xs font-bold text-white hover:bg-navy-dark"
                >
                  {t("admin.openDashboard")}
                </button>
              )}
            </div>
          )}

          <ProfileForm
            key={user?.id || "guest"}
            onSubmit={handleSubmit}
            loading={loading}
            savedProfile={user?.profile || null}
          />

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

              {compareIds.length > 0 && (
                <div className="sticky top-3 z-30 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-saffron/50 bg-white px-4 py-3 shadow-md">
                  <div className="text-xs font-semibold text-navy">
                    {compareIds.length} {t("compare.selected")}
                    {compareIds.length < 2 && (
                      <span className="ml-2 font-normal text-gray-500">
                        ({t("compare.hint")})
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setCompareIds([])}
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50"
                    >
                      {t("compare.clear")}
                    </button>
                    <button
                      type="button"
                      disabled={compareIds.length < 2}
                      onClick={() => setShowCompare(true)}
                      className="rounded-lg bg-saffron px-3.5 py-1.5 text-xs font-bold text-white hover:bg-saffron-dark disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {t("compare.action")} ({compareIds.length})
                    </button>
                  </div>
                </div>
              )}

              {visible.length === 0 ? (
                <p className="text-sm text-gray-500">{t("results.empty")}</p>
              ) : (
                visible.map((scheme) => (
                  <SchemeCard
                    key={scheme.id}
                    scheme={scheme}
                    onOpen={openScheme}
                    onAskCoach={askAiCoach}
                    isCompared={compareIds.includes(scheme.id)}
                    compareDisabled={compareIds.length >= 3}
                    onToggleCompare={toggleCompare}
                  />
                ))
              )}
            </section>
          )}
            </div>
          </>
        )}
      </main>

      <footer className="mx-auto max-w-3xl px-4 pb-10 text-center text-xs text-gray-500 print:hidden">
        {t("footer")}
      </footer>

      <ChatWidget
        ref={chatRef}
        key={user?.id || "guest"}
        profile={lastProfile}
        user={user}
        onOpenScheme={openScheme}
      />

      {showCompare && compareIds.length >= 2 && (
        <CompareModal
          schemeIds={compareIds}
          results={results}
          onClose={() => setShowCompare(false)}
          onOpenScheme={openScheme}
        />
      )}

      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onSuccess={(loggedUser) => {
            setUser(loggedUser);
            if (loggedUser?.profile) setLastProfile(loggedUser.profile);
            if (loggedUser?.role === "admin") {
              window.location.hash = "/admin";
            }
          }}
        />
      )}
    </div>
  );
}