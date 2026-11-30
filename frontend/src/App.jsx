import { useEffect, useRef, useState } from "react";
import { checkEligibility } from "./api";
import ProfileForm from "./components/ProfileForm";
import SchemeCard from "./components/SchemeCard";

const STATS = [
  {
    key: "eligible",
    label: "Eligible",
    active: "border-indgreen bg-green-50",
    number: "text-indgreen",
  },
  {
    key: "more_info_required",
    label: "Aur jaankari",
    active: "border-saffron bg-orange-50",
    number: "text-saffron-dark",
  },
  {
    key: "not_eligible",
    label: "Eligible nahi",
    active: "border-gray-400 bg-gray-100",
    number: "text-gray-600",
  },
];

export default function App() {
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const resultsRef = useRef(null);

  useEffect(() => {
    if (results && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [results]);

  const handleSubmit = async (profile) => {
    setLoading(true);
    setError("");
    try {
      const data = await checkEligibility(profile);
      setResults(data);
      setFilter("all");
    } catch (err) {
      setError("Server se connect nahi ho paya. Backend chal raha hai na?");
    } finally {
      setLoading(false);
    }
  };

  const count = (key) => (results ? results.filter((r) => r.status === key).length : 0);

  const visible = results
    ? results.filter((r) => filter === "all" || r.status === filter)
    : [];

  return (
    <div className="min-h-screen bg-cream">
      <div className="flex h-1.5">
        <div className="flex-1 bg-saffron" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-indgreen" />
      </div>

      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-6">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-saffron text-xl font-bold text-white shadow">
            सेतु
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">SchemeSetu</h1>
            <p className="text-sm text-blue-100">
              सही योजना, सही समय पर — aapke liye sahi sarkari yojana dhundo
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-8 px-4 py-8">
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
                  <p className="text-xs font-medium text-gray-600">{s.label}</p>
                </button>
              ))}
            </div>

            <p className="text-xs text-gray-500">
              {filter === "all"
                ? "Sab schemes dikh rahi hain. Filter ke liye upar kisi box pe click karo."
                : "Filter lagaa hai. Dobara click karke hata sakte ho."}
            </p>

            {visible.length === 0 ? (
              <p className="text-sm text-gray-500">Is filter me koi scheme nahi.</p>
            ) : (
              visible.map((scheme) => <SchemeCard key={scheme.id} scheme={scheme} />)
            )}
          </section>
        )}
      </main>

      <footer className="mx-auto max-w-3xl px-4 pb-10 text-center text-xs text-gray-500">
        Yeh sirf jaankari ke liye hai. Final eligibility official portal par hi confirm
        hoti hai.
      </footer>
    </div>
  );
}