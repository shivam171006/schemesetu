import ipaddress
import re
from typing import Any
from urllib.parse import urlparse

from eligibility import load_schemes

# Well-known legitimate Indian government domains beyond schemes.json
TRUSTED_GOV_DOMAINS = {
    "india.gov.in",
    "myscheme.gov.in",
    "uidai.gov.in",
    "digilocker.gov.in",
    "umang.gov.in",
    "scholarships.gov.in",
    "incometax.gov.in",
    "epfindia.gov.in",
    "esic.gov.in",
    "mp.gov.in",
    "mponline.gov.in",
    "samagra.gov.in",
}

URL_SHORTENERS = {
    "bit.ly",
    "tinyurl.com",
    "cutt.ly",
    "t.co",
    "rb.gy",
    "is.gd",
    "shorturl.at",
    "tiny.cc",
    "ow.ly",
    "rebrand.ly",
    "buff.ly",
    "t.ly",
    "wa.me",
    "chat.whatsapp.com",
}

SUSPICIOUS_TLDS = {
    ".xyz",
    ".top",
    ".click",
    ".tk",
    ".ml",
    ".ga",
    ".cf",
    ".gq",
    ".zip",
    ".shop",
    ".buzz",
    ".rest",
    ".loan",
    ".vip",
    ".icu",
    ".live",
    ".site",
    ".online",
    ".space",
    ".work",
    ".sbs",
    ".cfd",
    ".cyou",
    ".info",
}

SCHEME_BRAND_KEYWORDS = (
    "pmkisan",
    "pm-kisan",
    "kisan",
    "ayushman",
    "pmjay",
    "ladli",
    "ujjwala",
    "pmuy",
    "pmay",
    "awas",
    "eshram",
    "e-shram",
    "vishwakarma",
    "mudra",
    "sambal",
    "pmfby",
    "maandhan",
    "atalpension",
    "suryaghar",
    "sukanya",
    "jansuraksha",
    "myscheme",
    "uidai",
    "aadhaar",
    "aadhar",
    "scholarship",
    "yojana",
    "yojna",
    "sarkar",
    "govt",
)

# Regex patterns for URL extraction (ignores email addresses)
_URL_SCHEME_RE = re.compile(r"https?://[^\s<>\"')]+", re.IGNORECASE)
_URL_BARE_RE = re.compile(
    r"(?<![@\w./-])(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:gov\.in|nic\.in|ac\.in|edu\.in|co\.in|in|org|com|net|xyz|top|click|tk|ml|ga|cf|gq|zip|shop|buzz|rest|loan|vip|icu|live|site|online|info|ly|co|me|cc|gy|gd|at)(?:/[^\s<>\"')]*)?",
    re.IGNORECASE,
)

# Fraud / phishing message signal patterns (English + Hinglish + Hindi)
_MESSAGE_PATTERNS: list[tuple[str, str, str, str, str]] = [
    (
        "otp_pin_request",
        "high",
        r"(?:\botp\b|\bcvv\b|\batm\s*pin\b|\bupi\s*pin\b|bank\s*password|net\s*banking\s*password|ओटीपी|एटीएम\s*पिन|यूपीआई\s*पिन|सीवीवी|पासवर्ड\s*(?:भेजें|बताएँ|डालें))",
        "Asks for OTP, PIN, CVV, or bank password — official portals never ask for these over chat or SMS.",
        "OTP, PIN, CVV या बैंक पासवर्ड माँगा जा रहा है — सरकारी पोर्टल मैसेज या कॉल पर यह कभी नहीं माँगते।",
    ),
    (
        "fee_payment_request",
        "high",
        r"(?:registration\s*fee|processing\s*fee|application\s*fee|pay\s*(?:rs\.?|₹|inr)?\s*\d+|send\s*money|deposit\s*(?:rs\.?|₹)|upi\s*(?:id|payment)|qr\s*code|fees?\s*(?:jama|bharo|bhare|deni)|रजिस्ट्रेशन\s*फीस|आवेदन\s*शुल्क\s*जमा|पैसे\s*भेजें|फीस\s*जमा|क्यूआर\s*कोड)",
        "Requests a fee, UPI payment, or money transfer — welfare scheme info and checks are free or collected only inside official portals.",
        "रजिस्ट्रेशन फीस, UPI भुगतान या पैसे भेजने को कहा जा रहा है — ऐसी जानकारी या फॉर्म शुल्क केवल आधिकारिक पोर्टल पर ही होता है।",
    ),
    (
        "viral_forward",
        "medium",
        r"(?:forward\s+(?:to|this|in)|share\s+(?:with|in|to)\s+\d+|send\s+to\s+\d+\s*(?:groups?|friends?|contacts?)|share\s+in\s+\d+\s*groups?|शेयर\s*करें|ग्रुप\s*में\s*भेजें|लोगों\s*को\s*भेजें|फॉरवर्ड\s*करें)",
        "Pressures you to forward the message to friends or WhatsApp groups — a classic viral scam tactic.",
        "मैसेज को कई लोगों या व्हाट्सएप ग्रुप में शेयर/फॉरवर्ड करने का दबाव बनाया जा रहा है — यह आम फ़र्ज़ी तरीका है।",
    ),
    (
        "fake_urgency_cash",
        "medium",
        r"(?:free\s*(?:rs\.?|₹)\s*\d+|win\s*(?:rs\.?|₹)|claim\s+(?:now|today|free)|last\s*chance|expires?\s+today|urgent\s+kyc|account\s+(?:blocked|suspended)|abhi\s+apply\s+karo|muft\s*(?:rs\.?|₹)|aakhiri\s*mauka|मुफ्त\s*(?:₹|\d+\s*रुपये)|आखिरी\s*मौका|तुरंत\s*क्लेम|खाता\s*बंद|अकाउंट\s*ब्लॉक)",
        "Uses urgency, threats of account blockage, or 'free cash / claim now' promises commonly seen in scams.",
        "जल्दबाज़ी, अकाउंट बंद होने की धमकी या 'मुफ्त पैसे / तुरंत क्लेम' जैसे लालच भरे शब्द इस्तेमाल किए गए हैं।",
    ),
    (
        "apk_download",
        "high",
        r"(?:\.apk\b|download\s+app\s+from\s+link|install\s+apk|एपीके\s*डाउनलोड|फाइल\s*इंस्टॉल)",
        "Mentions downloading an APK file directly — never install government scheme APKs sent via WhatsApp.",
        "सीधे APK फ़ाइल डाउनलोड करने को कहा जा रहा है — व्हाट्सएप से आए किसी भी सरकारी योजना APK को इंस्टॉल न करें।",
    ),
]


def _normalize_host(host: str) -> str:
    h = host.strip().lower().rstrip(".")
    if h.startswith("www."):
        h = h[4:]
    return h


def _is_subdomain_or_equal(host: str, trusted: str) -> bool:
    return host == trusted or host.endswith(f".{trusted}")


def _is_ip_address(host: str) -> bool:
    try:
        ipaddress.ip_address(host.strip("[]"))
        return True
    except ValueError:
        return False


def _load_verified_domains() -> tuple[set[str], list[dict[str, str]]]:
    schemes = load_schemes()
    verified: set[str] = set()
    scheme_links: list[dict[str, str]] = []

    for s in schemes:
        url = str(s.get("source_url", "")).strip()
        parsed = urlparse(url)
        host = _normalize_host(parsed.netloc)
        if host:
            verified.add(host)
            scheme_links.append(
                {
                    "id": s["id"],
                    "name": s["name"],
                    "category": s.get("category", ""),
                    "source_url": url,
                    "host": host,
                }
            )
    return verified, scheme_links


def extract_urls(text: str) -> list[str]:
    """Extract unique URLs and bare domain links from a message or URL string."""
    found: list[str] = []
    seen: set[str] = set()

    def _clean(raw: str) -> str:
        return raw.rstrip(".,;:!?)।]\"'")

    for match in _URL_SCHEME_RE.findall(text):
        u = _clean(match)
        if u.lower() not in seen:
            seen.add(u.lower())
            found.append(u)

    # Mask explicit URLs before scanning for bare domains
    masked = _URL_SCHEME_RE.sub(" ", text)
    for match in _URL_BARE_RE.findall(masked):
        u = _clean(match)
        if u.lower() not in seen and ("." in u):
            seen.add(u.lower())
            found.append(u)

    return found


def _analyze_url(raw_url: str, verified_domains: set[str]) -> tuple[dict[str, Any], list[dict[str, str]]]:
    has_scheme = raw_url.lower().startswith(("http://", "https://"))
    parse_target = raw_url if has_scheme else f"https://{raw_url}"
    parsed = urlparse(parse_target)

    host_raw = (parsed.hostname or "").lower().rstrip(".")
    host = _normalize_host(host_raw)
    scheme_proto = parsed.scheme.lower()
    reasons: list[dict[str, str]] = []
    status = "unknown"

    if not host:
        return (
            {"url": raw_url, "host": "", "status": "caution"},
            [
                {
                    "code": "unparseable_url",
                    "severity": "medium",
                    "en": f"Could not cleanly verify link: {raw_url}",
                    "hi": f"इस लिंक को ठीक से सत्यापित नहीं किया जा सका: {raw_url}",
                }
            ],
        )

    is_verified = any(_is_subdomain_or_equal(host, d) for d in verified_domains)
    is_trusted_gov = any(_is_subdomain_or_equal(host, d) for d in TRUSTED_GOV_DOMAINS)
    is_gov_tld = host.endswith(".gov.in") or host.endswith(".nic.in")
    is_official = is_verified or is_trusted_gov or is_gov_tld

    # Security / phishing checks
    if "@" in parsed.netloc:
        reasons.append(
            {
                "code": "at_symbol_trick",
                "severity": "high",
                "en": f"Link '{raw_url}' contains '@' which can hide the real destination website.",
                "hi": f"लिंक '{raw_url}' में '@' चिह्न है, जिसका उपयोग असली फ़र्ज़ी वेबसाइट छुपाने के लिए होता है।",
            }
        )
        status = "suspicious"

    if _is_ip_address(host):
        reasons.append(
            {
                "code": "raw_ip_address",
                "severity": "high",
                "en": f"Uses a raw IP address ({host}) instead of an official government domain.",
                "hi": f"आधिकारिक सरकारी डोमेन की जगह सीधे IP एड्रेस ({host}) का उपयोग किया गया है।",
            }
        )
        status = "suspicious"

    if "xn--" in host:
        reasons.append(
            {
                "code": "punycode_homograph",
                "severity": "high",
                "en": f"Domain '{host}' uses encoded characters (punycode) — possible lookalike spoofing.",
                "hi": f"डोमेन '{host}' में छुपे हुए अक्षर (punycode) हैं — यह नकली मिलता-जुलता लिंक हो सकता है।",
            }
        )
        status = "suspicious"

    if any(_is_subdomain_or_equal(host, s) for s in URL_SHORTENERS):
        reasons.append(
            {
                "code": "url_shortener",
                "severity": "medium",
                "en": f"Shortened/redirect link ({host}) hides the actual destination. Do not trust for govt applications.",
                "hi": f"छोटा/रीडायरेक्ट लिंक ({host}) असली वेबसाइट छुपाता है। सरकारी आवेदन के लिए इस पर भरोसा न करें।",
            }
        )
        if status != "suspicious":
            status = "caution"

    if not is_official:
        has_suspicious_tld = any(host.endswith(tld) for tld in SUSPICIOUS_TLDS)
        looks_like_gov = (
            ".gov.in." in host
            or ".nic.in." in host
            or "-gov." in host
            or "gov-" in host
            or any(kw in host for kw in SCHEME_BRAND_KEYWORDS)
        )
        if looks_like_gov or ".gov.in." in host or ".nic.in." in host:
            reasons.append(
                {
                    "code": "lookalike_gov_domain",
                    "severity": "high",
                    "en": f"'{host}' mimics an Indian government or scheme name, but is NOT an official .gov.in/.nic.in or verified portal.",
                    "hi": f"'{host}' सरकारी योजना या पोर्टल जैसा दिखता है, लेकिन यह असली .gov.in/.nic.in या सत्यापित वेबसाइट नहीं है।",
                }
            )
            status = "suspicious"
        elif has_suspicious_tld:
            reasons.append(
                {
                    "code": "suspicious_tld",
                    "severity": "high",
                    "en": f"'{host}' uses a high-risk domain ending frequently abused for fake scheme scams.",
                    "hi": f"'{host}' ऐसे डोमेन एक्सटेंशन का उपयोग करता है जो अक्सर फ़र्ज़ी योजना ठगी में इस्तेमाल होता है।",
                }
            )
            status = "suspicious"
        elif status == "unknown":
            reasons.append(
                {
                    "code": "unverified_domain",
                    "severity": "medium",
                    "en": f"'{host}' is not in SchemeSetu's verified official portal list. Verify carefully before entering personal info.",
                    "hi": f"'{host}' SchemeSetu की सत्यापित आधिकारिक सूची में नहीं है। निजी जानकारी देने से पहले जाँच लें।",
                }
            )
            status = "caution"

    if has_scheme and scheme_proto == "http":
        reasons.append(
            {
                "code": "http_insecure",
                "severity": "medium",
                "en": f"Link '{raw_url}' uses insecure HTTP instead of encrypted HTTPS.",
                "hi": f"लिंक '{raw_url}' सुरक्षित HTTPS के बजाय असुरक्षित HTTP का उपयोग करता है।",
            }
        )
        if status == "unknown":
            status = "caution"

    if is_official and status != "suspicious":
        if is_verified:
            status = "verified_official"
            reasons.append(
                {
                    "code": "verified_scheme_domain",
                    "severity": "safe",
                    "en": f"'{host}' matches a verified official scheme portal in SchemeSetu's database.",
                    "hi": f"'{host}' SchemeSetu डेटाबेस के सत्यापित आधिकारिक योजना पोर्टल से मेल खाता है।",
                }
            )
        else:
            status = "official_gov"
            reasons.append(
                {
                    "code": "official_gov_domain",
                    "severity": "safe",
                    "en": f"'{host}' is an official Indian government domain (.gov.in / .nic.in).",
                    "hi": f"'{host}' एक आधिकारिक भारतीय सरकारी डोमेन (.gov.in / .nic.in) है।",
                }
            )

    return {"url": raw_url, "host": host, "status": status}, reasons


def _match_official_schemes(text: str, scheme_links: list[dict[str, str]]) -> list[dict[str, str]]:
    low = text.lower()
    keywords_map = {
        "pm-kisan": ("pm-kisan", "pm kisan", "pmkisan", "पीएम किसान", "किसान सम्मान"),
        "ladli-behna": ("ladli behna", "ladli bahna", "लाड़ली बहना", "लाडली बहना"),
        "mp-ladli-laxmi": ("ladli laxmi", "लाड़ली लक्ष्मी"),
        "ayushman-bharat-pmjay": ("ayushman", "pmjay", "pm-jay", "आयुष्मान"),
        "ayushman-senior-70": ("vaya vandana", "70+", "senior 70"),
        "pm-ujjwala": ("ujjwala", "pmuy", "उज्ज्वला", "free gas"),
        "e-shram": ("e-shram", "eshram", "ई-श्रम"),
        "pm-vishwakarma": ("vishwakarma", "विश्वकर्मा"),
        "pmay-gramin": ("pmayg", "pmay-g", "awas gramin", "आवास योजना"),
        "pmay-urban": ("pmayu", "pmay-u", "awas urban"),
        "pm-surya-ghar": ("surya ghar", "solar", "सूर्य घर", "मुफ्त बिजली"),
        "atal-pension-yojana": ("atal pension", "apy", "अटल पेंशन"),
        "pm-mudra": ("mudra", "मुद्रा"),
        "sukanya-samriddhi": ("sukanya", "सुकन्या"),
        "mp-sambal": ("sambal", "संबल"),
        "pm-fasal-bima": ("fasal bima", "pmfby", "फसल बीमा"),
        "pmjjby": ("pmjjby", "jeevan jyoti", "436"),
        "pmsby": ("pmsby", "suraksha bima"),
        "pm-sym": ("shram yogi", "pm-sym"),
        "pm-kmy": ("kisan maandhan", "pm-kmy"),
        "pmkvy": ("pmkvy", "kaushal vikas"),
    }

    matched: list[dict[str, str]] = []
    seen_ids: set[str] = set()
    for item in scheme_links:
        sid = item["id"]
        if sid in seen_ids:
            continue
        kws = keywords_map.get(sid, (sid.replace("-", " "),))
        if item["host"] in low or any(kw in low for kw in kws):
            seen_ids.add(sid)
            matched.append(
                {
                    "id": item["id"],
                    "name": item["name"],
                    "source_url": item["source_url"],
                }
            )
        if len(matched) >= 3:
            break
    return matched


def check_message_or_url(text: str) -> dict[str, Any]:
    """Deterministically analyze a pasted URL or WhatsApp/SMS message for govt-scheme scam risks."""
    cleaned = text.strip()
    verified_domains, scheme_links = _load_verified_domains()
    urls = extract_urls(cleaned)

    url_results: list[dict[str, Any]] = []
    reasons: list[dict[str, str]] = []
    seen_reason_keys: set[tuple[str, str]] = set()

    def _add_reason(r: dict[str, str]):
        key = (r["code"], r["en"])
        if key not in seen_reason_keys:
            seen_reason_keys.add(key)
            reasons.append(r)

    for u in urls:
        res, u_reasons = _analyze_url(u, verified_domains)
        url_results.append(res)
        for r in u_reasons:
            _add_reason(r)

    low = cleaned.lower()
    for code, severity, pattern, en_msg, hi_msg in _MESSAGE_PATTERNS:
        if re.search(pattern, low, flags=re.IGNORECASE):
            _add_reason(
                {
                    "code": code,
                    "severity": severity,
                    "en": en_msg,
                    "hi": hi_msg,
                }
            )

    has_high = any(r["severity"] == "high" for r in reasons)
    has_medium = any(r["severity"] == "medium" for r in reasons)
    has_official_url = any(
        u["status"] in {"verified_official", "official_gov"} for u in url_results
    )

    if has_high:
        verdict = "suspicious"
        summary_en = "High scam/phishing risk detected. Do NOT click the link, pay fees, or share OTP/Aadhaar details."
        summary_hi = "यह लिंक या मैसेज संदिग्ध (फ़र्ज़ी) लग रहा है। किसी लिंक पर क्लिक न करें, पैसे न भेजें और OTP/आधार साझा न करें।"
    elif has_medium:
        verdict = "caution"
        summary_en = "Proceed with caution — unverified links or warning signs found. Cross-check on the official portal below."
        summary_hi = "सावधानी रखें — इसमें असत्यापित लिंक या संदेहास्पद संकेत हैं। नीचे दिए आधिकारिक पोर्टल पर ही जाँच करें।"
    elif has_official_url:
        verdict = "safe"
        summary_en = "Verified official portal detected with no scam warning signs in this text."
        summary_hi = "यह लिंक आधिकारिक सरकारी पोर्टल से मेल खाता है और इस टेक्स्ट में ठगी का कोई संकेत नहीं मिला।"
    else:
        verdict = "caution"
        summary_en = "No URL or strong scam pattern detected. Always apply only via official .gov.in/.nic.in portals."
        summary_hi = "कोई लिंक या बड़ा ठगी संकेत नहीं मिला। फिर भी केवल आधिकारिक .gov.in/.nic.in पोर्टल से ही आवेदन करें।"

    # Sort reasons: high -> medium -> safe
    sev_order = {"high": 0, "medium": 1, "safe": 2}
    reasons.sort(key=lambda r: sev_order.get(r["severity"], 3))

    return {
        "verdict": verdict,
        "summary_en": summary_en,
        "summary_hi": summary_hi,
        "urls": url_results,
        "reasons": reasons,
        "official_matches": _match_official_schemes(cleaned, scheme_links),
    }
