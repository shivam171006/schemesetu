const STATUS = {
  eligible: {
    text: "Eligible",
    badge: "bg-green-100 text-indgreen",
    border: "border-l-indgreen",
    bar: "bg-indgreen",
  },
  more_info_required: {
    text: "Aur jaankari chahiye",
    badge: "bg-orange-100 text-saffron-dark",
    border: "border-l-saffron",
    bar: "bg-saffron",
  },
  not_eligible: {
    text: "Eligible nahi",
    badge: "bg-gray-100 text-gray-600",
    border: "border-l-gray-400",
    bar: "bg-gray-400",
  },
};

export default function SchemeCard({ scheme }) {
  const status = STATUS[scheme.status];

  return (
    <div
      className={`rounded-2xl border border-gray-200 border-l-8 bg-white p-5 shadow-sm ${status.border}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="rounded-md bg-navy/10 px-2 py-0.5 text-xs font-medium capitalize text-navy">
            {scheme.category}
          </span>
          <h3 className="mt-2 text-base font-bold text-navy">{scheme.name}</h3>
          <p className="mt-1 text-sm text-gray-600">{scheme.benefits}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${status.badge}`}
        >
          {status.text}
        </span>
      </div>

      <div className="mt-4">
        <div className="mb-1 flex justify-between text-xs text-gray-500">
          <span>Match</span>
          <span className="font-semibold text-gray-700">{scheme.match_percent}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
          <div
            className={`h-full rounded-full ${status.bar}`}
            style={{ width: `${scheme.match_percent}%` }}
          />
        </div>
      </div>

      {scheme.failed_rules.length > 0 && (
        <div className="mt-4 rounded-xl bg-red-50 p-3">
          <p className="text-sm font-semibold text-red-700">Kyun eligible nahi:</p>
          <ul className="ml-5 mt-1 list-disc text-sm text-gray-700">
            {scheme.failed_rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
      )}

      {scheme.missing_fields.length > 0 && (
        <div className="mt-4 rounded-xl bg-orange-50 p-3">
          <p className="text-sm font-semibold text-saffron-dark">Yeh jaankari bharo:</p>
          <p className="mt-1 text-sm text-gray-700">{scheme.missing_fields.join(", ")}</p>
        </div>
      )}

      {scheme.status !== "not_eligible" && (
        <details className="mt-4 rounded-xl bg-gray-50 p-3">
          <summary className="cursor-pointer text-sm font-semibold text-navy">
            Zaroori documents dekho
          </summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {scheme.documents.map((doc) => (
              <span
                key={doc}
                className="rounded-full border border-gray-200 bg-white px-3 py-1 text-xs text-gray-700"
              >
                {doc}
              </span>
            ))}
          </div>
        </details>
      )}

      <div className="mt-4 flex items-center justify-between text-xs text-gray-500">
        <a
          href={scheme.source_url}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-navy hover:underline"
        >
          Official source ↗
        </a>
        <span>Updated: {scheme.last_updated}</span>
      </div>
    </div>
  );
}