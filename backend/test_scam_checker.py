from eligibility import check_scheme
from rate_limit import RateLimiter
from scam_checker import check_message_or_url, extract_urls


def test_extract_urls_handles_scheme_bare_and_ignores_email():
    text = "Visit https://pmkisan.gov.in/ or bit.ly/abc123 or fake-pmkisan.xyz/claim. Mail help@gov.in."
    urls = extract_urls(text)
    assert "https://pmkisan.gov.in/" in urls
    assert "bit.ly/abc123" in urls
    assert "fake-pmkisan.xyz/claim" in urls
    assert all("@" not in u for u in urls)


def test_verified_official_scheme_urls_are_safe():
    res1 = check_message_or_url("Check PM-KISAN status at https://pmkisan.gov.in/")
    assert res1["verdict"] == "safe"
    assert res1["urls"][0]["status"] == "verified_official"

    # Official non-.gov.in portal listed in schemes.json
    res2 = check_message_or_url("Apply on https://maandhan.in/ for farmer pension")
    assert res2["verdict"] == "safe"
    assert res2["urls"][0]["status"] == "verified_official"


def test_lookalike_phishing_and_suspicious_tld_flagged():
    res = check_message_or_url(
        "URGENT! Apply PM-KISAN free Rs 6000 at https://pmkisan.gov.in.xyz/claim and pay Rs 50 registration fee"
    )
    assert res["verdict"] == "suspicious"
    codes = {r["code"] for r in res["reasons"]}
    assert "lookalike_gov_domain" in codes
    assert "fee_payment_request" in codes
    assert any(m["id"] == "pm-kisan" for m in res["official_matches"])


def test_hindi_otp_and_forward_scam_message():
    msg = "मुफ्त ₹5000 लाड़ली बहना योजना! तुरंत क्लेम करें, ओटीपी बताएं और 10 ग्रुप में शेयर करें bit.ly/ladli-free"
    res = check_message_or_url(msg)
    assert res["verdict"] == "suspicious"
    codes = {r["code"] for r in res["reasons"]}
    assert "otp_pin_request" in codes
    assert "viral_forward" in codes
    assert "url_shortener" in codes
    assert any(m["id"] == "ladli-behna" for m in res["official_matches"])


def test_raw_ip_and_punycode_flagged():
    assert check_message_or_url("http://192.168.1.99/pmay")["verdict"] == "suspicious"
    assert check_message_or_url("https://xn--pmksan-9va.in/apply")["verdict"] == "suspicious"


def test_unverified_plain_text_returns_caution():
    res = check_message_or_url("Please tell me about government pension scheme eligibility")
    assert res["verdict"] == "caution"


def test_near_miss_flag_in_eligibility_engine():
    scheme = {
        "id": "demo",
        "name": "Demo",
        "category": "test",
        "benefits": "Benefit",
        "rules": [
            {"field": "age", "op": ">=", "value": 18, "label": "Age min 18"},
            {"field": "has_bank_account", "op": "==", "value": True, "label": "Bank account"},
            {"field": "pays_income_tax", "op": "==", "value": False, "label": "Non taxpayer"},
        ],
        "documents": ["Aadhaar"],
        "source_url": "https://example.com",
        "last_updated": "2026-12-30",
    }
    # Fails only 1 rule, no missing fields -> near_miss True
    r1 = check_scheme(scheme, {"age": 17, "has_bank_account": True, "pays_income_tax": False})
    assert r1["status"] == "not_eligible"
    assert r1["near_miss"] is True

    # Fails 2 rules -> near_miss False
    r2 = check_scheme(scheme, {"age": 17, "has_bank_account": False, "pays_income_tax": False})
    assert r2["near_miss"] is False

    # Missing field + 1 fail -> near_miss False
    r3 = check_scheme(scheme, {"age": 17, "has_bank_account": True})
    assert r3["near_miss"] is False

    # Eligible -> near_miss False
    r4 = check_scheme(scheme, {"age": 25, "has_bank_account": True, "pays_income_tax": False})
    assert r4["near_miss"] is False


def test_sliding_window_rate_limiter():
    lim = RateLimiter()
    assert lim.check("login:1.2.3.4", max_requests=2, window_seconds=60) == 0
    assert lim.check("login:1.2.3.4", max_requests=2, window_seconds=60) == 0
    retry = lim.check("login:1.2.3.4", max_requests=2, window_seconds=60)
    assert retry >= 1
    # Different IP is unaffected
    assert lim.check("login:5.6.7.8", max_requests=2, window_seconds=60) == 0
