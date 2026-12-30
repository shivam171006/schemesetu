import json
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "schemes.json"

OPS = {
    "==": lambda a, b: a == b,
    "!=": lambda a, b: a != b,
    ">=": lambda a, b: a >= b,
    "<=": lambda a, b: a <= b,
    ">": lambda a, b: a > b,
    "<": lambda a, b: a < b,
    "in": lambda a, b: a in b,
}


def load_schemes():
    with open(DATA_FILE, encoding="utf-8") as f:
        return json.load(f)


def save_schemes(schemes):
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(schemes, f, indent=2, ensure_ascii=False)
        f.write("\n")


def check_rule(rule, profile):
    """Returns 'pass', 'fail' or 'missing'."""
    value = profile.get(rule["field"])
    if value is None:
        return "missing"
    return "pass" if OPS[rule["op"]](value, rule["value"]) else "fail"


def check_scheme(scheme, profile):
    passed, failed, missing = [], [], []

    for rule in scheme["rules"]:
        result = check_rule(rule, profile)
        if result == "pass":
            passed.append(rule["label"])
        elif result == "fail":
            failed.append(rule["label"])
        else:
            missing.append(rule["field"])

    total = len(scheme["rules"])
    match_percent = round(len(passed) / total * 100) if total else 0

    if failed:
        status = "not_eligible"
    elif missing:
        status = "more_info_required"
    else:
        status = "eligible"

    near_miss = status == "not_eligible" and len(failed) == 1 and len(missing) == 0

    return {
        "id": scheme["id"],
        "name": scheme["name"],
        "category": scheme["category"],
        "benefits": scheme["benefits"],
        "status": status,
        "match_percent": match_percent,
        "near_miss": near_miss,
        "passed_rules": passed,
        "failed_rules": failed,
        "missing_fields": sorted(set(missing)),
        "documents": scheme["documents"],
        "source_url": scheme["source_url"],
        "last_updated": scheme["last_updated"],
    }


def check_all(profile):
    order = {"eligible": 0, "more_info_required": 1, "not_eligible": 2}
    results = [check_scheme(s, profile) for s in load_schemes()]
    results.sort(key=lambda r: (order[r["status"]], -r["match_percent"]))
    return results