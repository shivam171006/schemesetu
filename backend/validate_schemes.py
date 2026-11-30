import json
import sys
from pathlib import Path

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "schemes.json"

ALLOWED_FIELDS = {
    "age", "gender", "state", "education", "occupation",
    "annual_income", "category", "pays_income_tax", "has_bank_account",
    "land_hectares", "is_unorganised_worker", "is_epfo_esic_nps_member",
    "is_bpl", "has_disability",
}
ALLOWED_OPS = {"==", "!=", ">=", "<=", ">", "<", "in"}
REQUIRED_KEYS = {
    "id", "name", "category", "benefits", "rules",
    "documents", "apply_steps", "source_url", "last_updated",
}


def main():
    try:
        with open(DATA_FILE, encoding="utf-8") as f:
            schemes = json.load(f)
    except json.JSONDecodeError as e:
        print(f"JSON galat hai (comma ya bracket check karo): {e}")
        sys.exit(1)

    errors = []
    seen_ids = set()

    for i, s in enumerate(schemes, start=1):
        name = s.get("name", f"#{i}")

        missing = REQUIRED_KEYS - set(s.keys())
        if missing:
            errors.append(f"{name}: missing keys {sorted(missing)}")
            continue

        if s["id"] in seen_ids:
            errors.append(f"{name}: duplicate id '{s['id']}'")
        seen_ids.add(s["id"])

        if not s["source_url"].startswith("https://"):
            errors.append(f"{name}: source_url https:// se shuru hona chahiye")

        if not s["rules"]:
            errors.append(f"{name}: rules khali hain")

        for rule in s["rules"]:
            if rule.get("field") not in ALLOWED_FIELDS:
                errors.append(f"{name}: unknown field '{rule.get('field')}'")
            if rule.get("op") not in ALLOWED_OPS:
                errors.append(f"{name}: unknown op '{rule.get('op')}'")
            if "value" not in rule or "label" not in rule:
                errors.append(f"{name}: rule me value ya label nahi hai")
            value = rule.get("value")
            if isinstance(value, str) and value != value.lower():
                errors.append(f"{name}: value lowercase me likho -> '{value}'")

    if errors:
        print(f"{len(errors)} problem mili:")
        for e in errors:
            print(" -", e)
        sys.exit(1)

    print(f"Sab theek hai. Total schemes: {len(schemes)}")


if __name__ == "__main__":
    main()