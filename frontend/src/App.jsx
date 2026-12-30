import { useEffect, useMemo, useRef, useState } from "react";
import { checkEligibility, getAuthToken, getMe, setAuthToken } from "./api";
import { useLang } from "./LanguageContext";
import AdminDashboard from "./components/AdminDashboard";
import AuthModal from "./components/AuthModal";
import BrowseSchemes from "./components/BrowseSchemes";
import CompareModal from "./components/CompareModal";
import DocumentTracker from "./components/DocumentTracker";
import PrivacyPolicy from "./components/PrivacyPolicy";
import ProfileForm from "./components/ProfileForm";
import ScamChecker from "./components/ScamChecker";
import SchemeCard from "./components/SchemeCard";
import SchemeDetail from "./components/SchemeDetail";
import ChatWidget from "./components/ChatWidget";
import WhatIfSimulator from "./components/WhatIfSimulator";
import {
  buildShareText,
  getRequiredDocKeys,
  getSchemeDocReadiness,
} from "./utils/schemeRules";

const DOCS_STORAGE_KEY = "schemesetu_ready_docs";

function loadReadyDocs() {
  try {
    const raw = localStorage.getItem(DOCS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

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
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showWhatIf, setShowWhatIf] = useState(false);
  const [showDocTracker, setShowDocTracker] = useState(false);
  const [readyDocKeys, setReadyDocKeys] = useState(loadReadyDocs);
  const [copied, setCopied] = useState(false);
  const [printMaster, setPrintMaster] = useState(false);
  const [hash, setHash] = useState(window.location.hash);
  const resultsRef = useRef(null);
  const chatRef = useRef(null);

  const selectedId = getSelectedId(hash);
  const isAdminView = hash === "#/admin" && user?.role === "admin";
  const isBrowseView = hash === "#/browse";
  const isScamView = hash === "#/scam-check";
  const isPrivacyView = hash === "#/privacy";
  const isHomeView = !isAdminView && !isBrowseView && !isScamView && !isPrivacyView && !selectedId;

  useEffect(() => {
    try {
      localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(readyDocKeys));
    } catch {
      // ignore storage quota errors
    }
  }, [readyDocKeys]);

  useEffect(() => {
    const onAfterPrint = () => setPrintMaster(false);
    window.addEventListener("afterprint", onAfterPrint);
    return () => window.removeEventListener("afterprint", onAfterPrint);
  }, []);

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

  const navigate = (routeHash) => {
    window.location.hash = routeHash;
  };

  const toggleDocReady = (key) => {
    setReadyDocKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handlePrintMaster = () => {
    setPrintMaster(true);
    setTimeout(() => window.print(), 60);
  };

  const handleCopySummary = async () => {
    const text = buildShareText(results, lang);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback silently
    }
  };

  const handleWhatsAppShare = () => {
    const text = buildShareText(results, lang);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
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
      setSearchQuery("");
      setCategoryFilter("all");
    } catch (err) {
      setError(t("results.error"));
    } finally {
      setLoading(false);
    }
  };

  const count = (key) => (results ? results.filter((r) => r.status === key).length : 0);

  const readyDocSet = useMemo(() => new Set(readyDocKeys), [readyDocKeys]);

  const eligibleResults = useMemo(
    () => (results ? results.filter((r) => r.status === "eligible") : []),
    [results]
  );

  const masterDocs = useMemo(() => {
    const map = new Map();
    for (const s of eligibleResults) {
      for (const d of getRequiredDocKeys(s)) {
        if (!map.has(d.key)) map.set(d.key, d);
      }
    }
    return Array.from(map.values());
  }, [eligibleResults]);

  const resultCategories = useMemo(
    () => (results ? Array.from(new Set(results.map((r) => r.category))).sort() : []),
    [results]
  );

  const visible = results
    ? results.filter((r) => {
        if (filter !== "all" && r.status !== filter) return false;
        if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return [r.name, r.benefits, r.category, ...(r.documents || [])]
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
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

      <nav className="border-b border-navy/10 bg-white shadow-xs print:hidden">
        <div className="mx-auto flex max-w-3xl flex-wrap gap-2 px-4 py-2.5">
          {[
            { label: t("nav.check"), active: isHomeView, target: "" },
            { label: `📚 ${t("nav.browse")}`, active: isBrowseView, target: "/browse" },
            { label: `🛡️ ${t("nav.scam")}`, active: isScamView, target: "/scam-check" },
          ].map((item) => (
            <button
              key={item.target || "home"}
              type="button"
              onClick={() => navigate(item.target)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                item.active
                  ? "bg-navy text-white shadow-xs"
                  : "bg-cream text-navy hover:bg-saffron/15"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="mx-auto max-w-3xl space-y-8 px-4 py-8 print:py-2">
        {printMaster && (
          <section className="hidden space-y-4 print:block">
            <div className="border-b-2 border-navy pb-3">
              <h1 className="text-xl font-bold text-navy">
                {t("appTitle")} — {t("docs.masterTitle")}
              </h1>
              <p className="text-xs text-gray-500">{t("pdf.printedOn")}</p>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-bold text-navy">
                {t("detail.documents")} ({masterDocs.length})
              </h2>
              <ul className="space-y-1 text-sm text-gray-800">
                {masterDocs.map((d) => (
                  <li key={d.key}>
                    {readyDocSet.has(d.key) ? "☑" : "☐"} {lang === "hi" ? d.hi : d.en}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-bold text-navy">
                {t("results.eligible")} ({eligibleResults.length})
              </h2>
              <ol className="ml-5 list-decimal space-y-2 text-xs text-gray-800">
                {eligibleResults.map((s) => (
                  <li key={s.id}>
                    <p className="font-bold text-navy">{s.name}</p>
                    <p>{s.benefits}</p>
                    <p className="text-gray-600">{s.source_url}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}

        {isAdminView ? (
          <AdminDashboard onBack={closeScheme} />
        ) : isBrowseView ? (
          <div className={printMaster ? "print:hidden" : ""}>
            {compareIds.length > 0 && (
              <div className="sticky top-3 z-30 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-saffron/50 bg-white px-4 py-3 shadow-md">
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
            <BrowseSchemes
              onBack={closeScheme}
              onOpenScheme={openScheme}
              onAskCoach={askAiCoach}
              compareIds={compareIds}
              onToggleCompare={toggleCompare}
            />
          </div>
        ) : isScamView ? (
          <ScamChecker onBack={closeScheme} onOpenScheme={openScheme} />
        ) : isPrivacyView ? (
          <PrivacyPolicy
            user={user}
            onBack={closeScheme}
            onAccountDeleted={() => {
              setAuthToken("");
              setUser(null);
              setLastProfile(null);
              setResults(null);
            }}
          />
        ) : (
          <>
            {selectedId && (
              <div className={printMaster ? "print:hidden" : ""}>
                <SchemeDetail
                  schemeId={selectedId}
                  result={selectedResult}
                  onBack={closeScheme}
                  onAskCoach={askAiCoach}
                />
              </div>
            )}

            <div className={selectedId ? "hidden" : printMaster ? "space-y-8 print:hidden" : "space-y-8"}>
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

              <div className="flex flex-wrap gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => setShowWhatIf((prev) => !prev)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    showWhatIf
                      ? "border-navy bg-navy text-white"
                      : "border-saffron/60 bg-white text-navy hover:bg-orange-50"
                  }`}
                >
                  🎛️ {t("whatif.toggle")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDocTracker((prev) => !prev)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    showDocTracker
                      ? "border-indgreen bg-indgreen text-white"
                      : "border-indgreen/50 bg-white text-indgreen hover:bg-green-50"
                  }`}
                >
                  📋 {t("docs.toggle")}
                </button>
                <button
                  type="button"
                  onClick={handleWhatsAppShare}
                  className="rounded-xl border border-indgreen/50 bg-green-50 px-3.5 py-2 text-xs font-bold text-indgreen hover:bg-indgreen hover:text-white"
                >
                  💬 {t("share.whatsapp")}
                </button>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="rounded-xl border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  {copied ? `✓ ${t("share.copied")}` : `📎 ${t("share.copy")}`}
                </button>
              </div>

              {showWhatIf && (
                <WhatIfSimulator
                  key={JSON.stringify(lastProfile || {})}
                  baseProfile={lastProfile}
                  baseResults={results}
                  onOpenScheme={openScheme}
                />
              )}

              {showDocTracker && (
                <DocumentTracker
                  eligibleSchemes={eligibleResults}
                  readyDocKeys={readyDocKeys}
                  onToggleDoc={toggleDocReady}
                  onClearDocs={() => setReadyDocKeys([])}
                  onPrintMaster={handlePrintMaster}
                />
              )}

              <div className="space-y-2.5 rounded-2xl bg-white p-3.5 shadow-sm print:hidden">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("search.placeholder")}
                  className="w-full rounded-xl border border-gray-300 px-3.5 py-2 text-xs text-gray-900 focus:border-navy focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter("all")}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      categoryFilter === "all"
                        ? "bg-saffron text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    {t("search.allCategories")}
                  </button>
                  {resultCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                        categoryFilter === cat
                          ? "bg-saffron text-white"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                      }`}
                    >
                      {t(`categories.${cat}`) === `categories.${cat}` ? cat : t(`categories.${cat}`)}
                    </button>
                  ))}
                </div>
              </div>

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
                <p className="text-sm text-gray-500">
                  {searchQuery || categoryFilter !== "all" ? t("search.noMatch") : t("results.empty")}
                </p>
              ) : (
                visible.map((scheme) => (
                  <SchemeCard
                    key={scheme.id}
                    scheme={scheme}
                    onOpen={openScheme}
                    onAskCoach={askAiCoach}
                    docReadiness={
                      readyDocKeys.length > 0 && scheme.status === "eligible"
                        ? getSchemeDocReadiness(scheme, readyDocSet)
                        : null
                    }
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

      <footer className="mx-auto max-w-3xl space-y-2 px-4 pb-10 text-center text-xs text-gray-500 print:hidden">
        <p>{t("footer")}</p>
        <p>
          <button
            type="button"
            onClick={() => navigate("/privacy")}
            className="font-semibold text-navy hover:underline"
          >
            {t("privacy.link")}
          </button>
        </p>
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