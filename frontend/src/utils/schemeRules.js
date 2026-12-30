const OPS = {
  "==": (a, b) => a === b,
  "!=": (a, b) => a !== b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
  in: (a, b) => Array.isArray(b) && b.includes(a),
};

export function normalizeProfileForRules(profile) {
  if (!profile) return {};
  const out = {};
  for (const [key, value] of Object.entries(profile)) {
    if (value === null || value === undefined || value === "") continue;
    out[key] = typeof value === "string" ? value.trim().toLowerCase() : value;
  }
  return out;
}

export function checkRule(rule, profile) {
  const value = profile[rule.field];
  if (value === undefined || value === null) return "missing";
  const fn = OPS[rule.op];
  if (!fn) return "missing";
  return fn(value, rule.value) ? "pass" : "fail";
}

export function evaluateScheme(scheme, rawProfile) {
  const profile = normalizeProfileForRules(rawProfile);
  const passed = [];
  const failed = [];
  const missing = [];

  for (const rule of scheme.rules || []) {
    const res = checkRule(rule, profile);
    if (res === "pass") passed.push(rule.label);
    else if (res === "fail") failed.push(rule.label);
    else missing.push(rule.field);
  }

  const total = (scheme.rules || []).length;
  const match_percent = total ? Math.round((passed.length / total) * 100) : 0;

  let status = "eligible";
  if (failed.length > 0) status = "not_eligible";
  else if (missing.length > 0) status = "more_info_required";

  return {
    id: scheme.id,
    name: scheme.name,
    category: scheme.category,
    benefits: scheme.benefits,
    status,
    match_percent,
    near_miss: status === "not_eligible" && failed.length === 1 && missing.length === 0,
    passed_rules: passed,
    failed_rules: failed,
    missing_fields: Array.from(new Set(missing)).sort(),
    documents: scheme.documents || [],
    source_url: scheme.source_url,
    last_updated: scheme.last_updated,
  };
}

export function evaluateAllSchemes(schemes, rawProfile) {
  const order = { eligible: 0, more_info_required: 1, not_eligible: 2 };
  return (schemes || [])
    .map((s) => evaluateScheme(s, rawProfile))
    .sort((a, b) => order[a.status] - order[b.status] || b.match_percent - a.match_percent);
}

export function isMpScheme(scheme) {
  const id = (scheme?.id || "").toLowerCase();
  const url = (scheme?.source_url || "").toLowerCase();
  return id.startsWith("mp-") || id === "ladli-behna" || url.includes(".mp.gov.in");
}

const DOC_GROUPS = [
  { key: "mobile", en: "Mobile Number", hi: "मोबाइल नंबर", match: (d) => d.includes("mobile") },
  {
    key: "bank_account",
    en: "Bank Passbook / Account",
    hi: "बैंक पासबुक / खाता",
    match: (d) =>
      d.includes("passbook") ||
      d.includes("bank account") ||
      d.includes("savings bank") ||
      d.includes("cancelled cheque") ||
      d.includes("bank statement"),
  },
  { key: "samagra", en: "Samagra ID", hi: "समग्र आईडी", match: (d) => d.includes("samagra") },
  { key: "photo", en: "Passport Size Photo", hi: "पासपोर्ट फोटो", match: (d) => d.includes("passport photo") },
  {
    key: "land_record",
    en: "Land Record (Khatauni/B1)",
    hi: "ज़मीन रिकॉर्ड (खतौनी/B1)",
    match: (d) => d.includes("land record") || d.includes("land ownership") || d.includes("khatauni"),
  },
  {
    key: "income_cert",
    en: "Income Certificate",
    hi: "आय प्रमाण पत्र",
    match: (d) => d.includes("income certificate") || d.includes("income/bpl"),
  },
  {
    key: "bpl_ration",
    en: "BPL / Ration Card",
    hi: "BPL / राशन कार्ड",
    match: (d) => d.includes("bpl") || d.includes("ration card"),
  },
  { key: "caste_cert", en: "Digital Caste Certificate", hi: "डिजिटल जाति प्रमाण पत्र", match: (d) => d.includes("caste") },
  {
    key: "domicile",
    en: "Domicile / Residence Proof",
    hi: "निवास प्रमाण पत्र",
    match: (d) => d.includes("domicile") || d.includes("rural residence") || d.includes("address proof"),
  },
  {
    key: "marksheet",
    en: "10th / 12th Marksheet",
    hi: "10वीं / 12वीं मार्कशीट",
    match: (d) => d.includes("marksheet") || d.includes("education certificate"),
  },
  {
    key: "college_admission",
    en: "College Admission / Fee Receipt",
    hi: "कॉलेज एडमिशन / फ़ीस रसीद",
    match: (d) => d.includes("college admission"),
  },
  { key: "pan", en: "PAN Card", hi: "पैन कार्ड", match: (d) => d.includes("pan card") || d.includes("& pan") },
  { key: "birth_cert", en: "Birth Certificate", hi: "जन्म प्रमाण पत्र", match: (d) => d.includes("birth certificate") },
  {
    key: "disability_cert",
    en: "UDID / Disability Certificate",
    hi: "दिव्यांग / UDID प्रमाण पत्र",
    match: (d) => d.includes("udid") || d.includes("disability"),
  },
  { key: "electricity_bill", en: "Electricity Bill", hi: "बिजली का बिल", match: (d) => d.includes("electricity bill") },
  { key: "job_card", en: "MGNREGA Job Card", hi: "मनरेगा जॉब कार्ड", match: (d) => d.includes("job card") },
  { key: "aadhaar", en: "Aadhaar Card", hi: "आधार कार्ड", match: (d) => d.includes("aadhaar") || d.includes("aadhar") },
];

export function normalizeDocInfo(rawDoc) {
  const clean = String(rawDoc || "").trim();
  const low = clean.toLowerCase();
  const group = DOC_GROUPS.find((g) => g.match(low));
  if (group) {
    return { key: group.key, en: group.en, hi: group.hi };
  }
  return { key: low, en: clean, hi: clean };
}

export function getRequiredDocKeys(scheme) {
  const map = new Map();
  for (const doc of scheme?.documents || []) {
    const info = normalizeDocInfo(doc);
    if (info.key && !map.has(info.key)) {
      map.set(info.key, info);
    }
  }
  return Array.from(map.values());
}

export function getSchemeDocReadiness(scheme, readySet) {
  const required = getRequiredDocKeys(scheme);
  const total = required.length;
  const ready = required.filter((d) => readySet.has(d.key)).length;
  return {
    ready,
    total,
    missing: total - ready,
    isReady: total > 0 && ready === total,
  };
}

export function buildShareText(results, lang) {
  const eligible = (results || []).filter((r) => r.status === "eligible");
  const nearMiss = (results || []).filter((r) => r.near_miss);
  const docMap = new Map();

  for (const s of eligible) {
    for (const d of getRequiredDocKeys(s)) {
      if (!docMap.has(d.key)) docMap.set(d.key, lang === "hi" ? d.hi : d.en);
    }
  }

  const lines = [];
  if (lang === "hi") {
    lines.push("SchemeSetu — मेरी पात्र सरकारी योजनाएँ");
    lines.push("");
    if (eligible.length > 0) {
      lines.push(`पात्र योजनाएँ (${eligible.length}):`);
      eligible.slice(0, 8).forEach((s, i) => {
        lines.push(`${i + 1}. ${s.name}`);
        lines.push(`   लाभ: ${s.benefits}`);
        lines.push(`   लिंक: ${s.source_url}`);
      });
      if (eligible.length > 8) lines.push(`...और ${eligible.length - 8} अन्य योजनाएँ`);
    } else {
      lines.push("अभी कोई पूर्ण पात्र योजना नहीं मिली — और जानकारी भरकर जाँचें।");
    }
    if (docMap.size > 0) {
      lines.push("");
      lines.push(`ज़रूरी दस्तावेज़ (${docMap.size}): ${Array.from(docMap.values()).join(", ")}`);
    }
    if (nearMiss.length > 0) {
      lines.push("");
      lines.push(`लगभग पात्र (1 शर्त दूर): ${nearMiss.slice(0, 3).map((s) => s.name).join(", ")}`);
    }
    lines.push("");
    lines.push("नोट: अंतिम पात्रता हमेशा आधिकारिक सरकारी पोर्टल पर ही सत्यापित करें।");
  } else {
    lines.push("SchemeSetu — My Eligible Government Schemes");
    lines.push("");
    if (eligible.length > 0) {
      lines.push(`Eligible Schemes (${eligible.length}):`);
      eligible.slice(0, 8).forEach((s, i) => {
        lines.push(`${i + 1}. ${s.name}`);
        lines.push(`   Benefit: ${s.benefits}`);
        lines.push(`   Official: ${s.source_url}`);
      });
      if (eligible.length > 8) lines.push(`...and ${eligible.length - 8} more schemes`);
    } else {
      lines.push("No fully eligible schemes yet — fill missing details to check more.");
    }
    if (docMap.size > 0) {
      lines.push("");
      lines.push(`Required Documents (${docMap.size}): ${Array.from(docMap.values()).join(", ")}`);
    }
    if (nearMiss.length > 0) {
      lines.push("");
      lines.push(`Almost Eligible (1 condition away): ${nearMiss.slice(0, 3).map((s) => s.name).join(", ")}`);
    }
    lines.push("");
    lines.push("Note: Final eligibility is always confirmed on the official government portal.");
  }

  return lines.join("\n");
}
