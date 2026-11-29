from eligibility import check_all, check_scheme

SCHEME = {
    "id": "test-scheme",
    "name": "Test Scheme",
    "category": "test",
    "benefits": "test benefit",
    "rules": [
        {"field": "age", "op": ">=", "value": 18, "label": "Age min 18"},
        {"field": "age", "op": "<=", "value": 40, "label": "Age max 40"},
        {"field": "has_bank_account", "op": "==", "value": True, "label": "Bank account"},
    ],
    "documents": ["Aadhaar"],
    "source_url": "https://example.com",
    "last_updated": "2026-11-29",
}


def test_eligible_when_all_rules_pass():
    result = check_scheme(SCHEME, {"age": 30, "has_bank_account": True})
    assert result["status"] == "eligible"
    assert result["match_percent"] == 100
    assert result["failed_rules"] == []


def test_not_eligible_when_age_too_high():
    result = check_scheme(SCHEME, {"age": 45, "has_bank_account": True})
    assert result["status"] == "not_eligible"
    assert "Age max 40" in result["failed_rules"]


def test_not_eligible_when_age_too_low():
    result = check_scheme(SCHEME, {"age": 15, "has_bank_account": True})
    assert result["status"] == "not_eligible"
    assert "Age min 18" in result["failed_rules"]


def test_more_info_required_when_field_missing():
    result = check_scheme(SCHEME, {"age": 30})
    assert result["status"] == "more_info_required"
    assert result["missing_fields"] == ["has_bank_account"]


def test_failed_rule_beats_missing_field():
    result = check_scheme(SCHEME, {"age": 45})
    assert result["status"] == "not_eligible"


def test_match_percent_is_calculated_from_rules():
    result = check_scheme(SCHEME, {"age": 45, "has_bank_account": True})
    assert result["match_percent"] == 67


def test_empty_profile_gives_more_info_for_all_schemes():
    results = check_all({})
    assert len(results) > 0
    assert all(r["status"] == "more_info_required" for r in results)
    assert all(r["match_percent"] == 0 for r in results)


def test_results_sorted_eligible_first():
    order = {"eligible": 0, "more_info_required": 1, "not_eligible": 2}
    results = check_all({"age": 45, "occupation": "farmer", "pays_income_tax": False})
    ranks = [order[r["status"]] for r in results]
    assert ranks == sorted(ranks)