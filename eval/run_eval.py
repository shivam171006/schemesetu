"""SchemeSetu 50-Profile Eligibility + 50-Query Multilingual RAG Evaluation Suite."""

from pathlib import Path
import sys
import time

ROOT_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT_DIR / "backend"
DOCS_DIR = ROOT_DIR / "docs"
sys.path.insert(0, str(BACKEND_DIR))

from eligibility import check_all  # noqa: E402
from rag import SchemeRetriever  # noqa: E402

# 50 diverse citizen profiles covering MP + Central schemes, edge ages, incomes, and missing info
PROFILE_CASES = [
    # 1-10: Farmers (MP, other states, small, large, taxpayer, elderly)
    ("01 MP small farmer", {"state": "madhya pradesh", "gender": "male", "occupation": "farmer", "age": 35, "land_hectares": 1.5, "pays_income_tax": False, "has_bank_account": True, "is_epfo_esic_nps_member": False}, ["pm-kisan", "mp-cm-kisan-kalyan", "pm-kmy", "pm-fasal-bima", "kisan-credit-card"], ["ladli-behna", "mp-mmvy"], []),
    ("02 UP small farmer", {"state": "uttar pradesh", "gender": "male", "occupation": "farmer", "age": 32, "land_hectares": 1.2, "pays_income_tax": False, "has_bank_account": True, "is_epfo_esic_nps_member": False}, ["pm-kisan", "pm-kmy", "pm-fasal-bima", "kisan-credit-card"], ["mp-cm-kisan-kalyan", "ladli-behna"], []),
    ("03 MP large farmer >2ha", {"state": "madhya pradesh", "occupation": "farmer", "age": 38, "land_hectares": 4.5, "pays_income_tax": False, "has_bank_account": True, "is_epfo_esic_nps_member": False}, ["pm-kisan", "mp-cm-kisan-kalyan", "kisan-credit-card"], ["pm-kmy"], []),
    ("04 Taxpayer farmer", {"state": "madhya pradesh", "occupation": "farmer", "age": 40, "land_hectares": 1.0, "pays_income_tax": True, "has_bank_account": True, "is_epfo_esic_nps_member": False}, ["pm-fasal-bima", "kisan-credit-card"], ["pm-kisan", "mp-cm-kisan-kalyan", "atal-pension-yojana"], []),
    ("05 Elderly farmer age 76", {"state": "madhya pradesh", "occupation": "farmer", "age": 76, "land_hectares": 1.0, "pays_income_tax": False, "has_bank_account": True, "is_bpl": True}, ["pm-kisan", "ayushman-senior-70", "ignoaps-pension"], ["pm-kmy", "kisan-credit-card", "pmsby"], []),
    ("06 Farmer EPFO member", {"state": "bihar", "occupation": "farmer", "age": 29, "land_hectares": 1.5, "pays_income_tax": False, "has_bank_account": True, "is_epfo_esic_nps_member": True}, ["pm-kisan", "pm-fasal-bima"], ["pm-kmy", "pm-sym", "e-shram"], []),
    ("07 Young farmer age 18", {"state": "rajasthan", "occupation": "farmer", "age": 18, "land_hectares": 1.0, "pays_income_tax": False, "has_bank_account": True, "is_epfo_esic_nps_member": False}, ["pm-kisan", "pm-kmy", "atal-pension-yojana", "pmjjby", "pmsby"], ["ignoaps-pension", "ayushman-senior-70"], []),
    ("08 Farmer without bank acct", {"state": "madhya pradesh", "occupation": "farmer", "age": 30, "land_hectares": 1.0, "pays_income_tax": False, "has_bank_account": False}, [], ["pm-kisan", "mp-cm-kisan-kalyan", "pmjjby", "pmsby", "kisan-credit-card"], []),
    ("09 Farmer missing land info", {"state": "madhya pradesh", "occupation": "farmer", "age": 30, "pays_income_tax": False, "has_bank_account": True, "is_epfo_esic_nps_member": False}, ["pm-kisan", "mp-cm-kisan-kalyan"], [], ["pm-kmy"]),
    ("10 Farmer age 41 boundary", {"state": "maharashtra", "occupation": "farmer", "age": 41, "land_hectares": 1.0, "pays_income_tax": False, "has_bank_account": True}, ["pm-kisan", "pmjjby", "pmsby"], ["pm-kmy", "atal-pension-yojana", "pm-sym"], []),

    # 11-20: Women & Girl Child (MP + Central)
    ("11 MP eligible woman 28", {"state": "madhya pradesh", "gender": "female", "age": 28, "annual_income": 150000, "pays_income_tax": False, "has_bank_account": True, "is_bpl": True}, ["ladli-behna", "pm-ujjwala", "pm-matru-vandana", "ayushman-bharat-pmjay"], ["sukanya-samriddhi", "mp-ladli-laxmi"], []),
    ("12 MP woman age 20 (too young)", {"state": "madhya pradesh", "gender": "female", "age": 20, "annual_income": 120000, "pays_income_tax": False, "has_bank_account": True}, ["mp-ladli-laxmi", "pm-matru-vandana", "atal-pension-yojana"], ["ladli-behna"], []),
    ("13 MP woman age 61 (too old)", {"state": "madhya pradesh", "gender": "female", "age": 61, "annual_income": 120000, "pays_income_tax": False, "has_bank_account": True, "is_bpl": True}, ["ignoaps-pension", "pm-ujjwala", "pmsby"], ["ladli-behna", "pmjjby"], []),
    ("14 MP woman income 3L", {"state": "madhya pradesh", "gender": "female", "age": 35, "annual_income": 300000, "pays_income_tax": False, "has_bank_account": True}, ["pmay-urban", "pm-matru-vandana"], ["ladli-behna"], []),
    ("15 Non-MP woman age 30", {"state": "uttar pradesh", "gender": "female", "age": 30, "annual_income": 120000, "pays_income_tax": False, "has_bank_account": True, "is_bpl": True}, ["pm-ujjwala", "pm-matru-vandana", "ayushman-bharat-pmjay"], ["ladli-behna", "mp-ladli-laxmi"], []),
    ("16 MP girl child age 8", {"state": "madhya pradesh", "gender": "female", "age": 8, "pays_income_tax": False}, ["mp-ladli-laxmi", "sukanya-samriddhi"], ["ladli-behna", "pm-ujjwala", "pm-matru-vandana"], []),
    ("17 Girl child age 11 (non-MP)", {"state": "gujarat", "gender": "female", "age": 11, "pays_income_tax": False}, [], ["sukanya-samriddhi", "mp-ladli-laxmi", "ladli-behna"], []),
    ("18 Male checking women schemes", {"state": "madhya pradesh", "gender": "male", "age": 28, "annual_income": 100000, "pays_income_tax": False, "has_bank_account": True, "is_bpl": True}, ["ayushman-bharat-pmjay", "pmay-gramin", "atal-pension-yojana"], ["ladli-behna", "mp-ladli-laxmi", "pm-ujjwala", "pm-matru-vandana", "sukanya-samriddhi"], []),
    ("19 MP woman missing income", {"state": "madhya pradesh", "gender": "female", "age": 30, "pays_income_tax": False, "has_bank_account": True}, ["pmjjby", "pmsby"], ["sukanya-samriddhi"], ["ladli-behna", "pm-matru-vandana"]),
    ("20 High-income woman 9L", {"state": "madhya pradesh", "gender": "female", "age": 29, "annual_income": 900000, "pays_income_tax": True, "has_bank_account": True}, ["pmjjby", "pmsby", "pm-surya-ghar"], ["ladli-behna", "pm-matru-vandana", "pmay-urban"], []),

    # 21-30: Students (MP, SC/ST/OBC/General, Rural/Urban/BPL)
    ("21 MP SC college student", {"state": "madhya pradesh", "occupation": "student", "category": "sc", "education": "12th", "annual_income": 200000, "age": 19, "gender": "male", "has_bank_account": True}, ["mp-post-matric-sc", "mp-mmvy", "pmkvy"], ["mp-gaon-ki-beti", "mp-pratibha-kiran"], []),
    ("22 MP SC student income 3L", {"state": "madhya pradesh", "occupation": "student", "category": "sc", "education": "12th", "annual_income": 300000, "age": 19, "gender": "male", "has_bank_account": True}, ["mp-mmvy", "pmkvy"], ["mp-post-matric-sc"], []),
    ("23 MP girl BPL student 12th", {"state": "madhya pradesh", "occupation": "student", "gender": "female", "education": "12th", "annual_income": 120000, "is_bpl": True, "age": 18, "pays_income_tax": False, "has_bank_account": True}, ["mp-gaon-ki-beti", "mp-pratibha-kiran", "mp-mmvy", "mp-ladli-laxmi", "pmkvy"], ["ladli-behna"], []),
    ("24 MP girl non-BPL student", {"state": "madhya pradesh", "occupation": "student", "gender": "female", "education": "graduate", "annual_income": 400000, "is_bpl": False, "age": 20, "has_bank_account": True}, ["mp-gaon-ki-beti", "mp-mmvy", "pmkvy"], ["mp-pratibha-kiran", "ayushman-bharat-pmjay"], []),
    ("25 MP General student 10th", {"state": "madhya pradesh", "occupation": "student", "category": "general", "education": "10th", "annual_income": 200000, "age": 16, "has_bank_account": True}, ["pmkvy"], ["mp-mmvy", "mp-post-matric-sc", "mp-gaon-ki-beti"], []),
    ("26 Non-MP student 12th", {"state": "delhi", "occupation": "student", "category": "sc", "education": "12th", "annual_income": 150000, "age": 19, "has_bank_account": True}, ["pmkvy"], ["mp-mmvy", "mp-post-matric-sc", "mp-gaon-ki-beti", "mp-pratibha-kiran"], []),
    ("27 MP student income 9L", {"state": "madhya pradesh", "occupation": "student", "category": "obc", "education": "graduate", "annual_income": 900000, "age": 21, "has_bank_account": True}, ["pmkvy"], ["mp-mmvy", "pmay-urban"], []),
    ("28 MP student missing BPL", {"state": "madhya pradesh", "occupation": "student", "gender": "female", "education": "12th", "annual_income": 150000, "age": 19}, ["mp-gaon-ki-beti", "mp-mmvy"], [], ["mp-pratibha-kiran"]),
    ("29 Below 10th student age 15", {"state": "madhya pradesh", "occupation": "student", "education": "below 10th", "age": 15, "has_bank_account": True}, ["pmkvy"], ["mp-mmvy", "mp-post-matric-sc", "pmjjby"], []),
    ("30 MP PG girl student", {"state": "madhya pradesh", "occupation": "student", "gender": "female", "education": "post graduate", "category": "sc", "annual_income": 220000, "age": 23, "has_bank_account": True}, ["mp-mmvy", "mp-post-matric-sc", "pmkvy"], ["mp-gaon-ki-beti"], []),

    # 31-40: Workers, Artisans, Self-Employed, Formal Employees
    ("31 MP unorganised worker", {"state": "madhya pradesh", "occupation": "worker", "age": 30, "annual_income": 140000, "land_hectares": 0.5, "is_unorganised_worker": True, "is_epfo_esic_nps_member": False, "pays_income_tax": False, "has_bank_account": True}, ["mp-sambal", "pm-sym", "e-shram", "pm-vishwakarma", "pm-mudra", "pmkvy"], ["mp-mmvy"], []),
    ("32 Unorganised worker non-MP", {"state": "maharashtra", "occupation": "worker", "age": 28, "annual_income": 150000, "is_unorganised_worker": True, "is_epfo_esic_nps_member": False, "pays_income_tax": False, "has_bank_account": True}, ["pm-sym", "e-shram", "pm-vishwakarma", "pm-mudra"], ["mp-sambal", "ladli-behna"], []),
    ("33 MP Sambal land >1ha", {"state": "madhya pradesh", "occupation": "worker", "age": 32, "annual_income": 150000, "land_hectares": 1.8, "is_unorganised_worker": True, "is_epfo_esic_nps_member": False, "pays_income_tax": False, "has_bank_account": True}, ["pm-sym", "e-shram", "pm-vishwakarma"], ["mp-sambal"], []),
    ("34 Formal EPFO employee", {"state": "madhya pradesh", "occupation": "employee", "age": 34, "annual_income": 450000, "is_unorganised_worker": False, "is_epfo_esic_nps_member": True, "pays_income_tax": True, "has_bank_account": True}, ["pmjjby", "pmsby", "pmay-urban", "pm-surya-ghar"], ["pm-sym", "mp-sambal", "e-shram", "pm-vishwakarma", "atal-pension-yojana"], []),
    ("35 Self-employed Mudra", {"state": "karnataka", "occupation": "self-employed", "age": 42, "annual_income": 350000, "is_unorganised_worker": False, "has_bank_account": True}, ["pm-mudra", "pmkvy", "pmay-urban", "pmjjby", "pmsby"], ["pm-sym", "atal-pension-yojana"], []),
    ("36 Youth worker age 16", {"state": "odisha", "occupation": "worker", "age": 16, "is_unorganised_worker": True, "is_epfo_esic_nps_member": False, "pays_income_tax": False, "has_bank_account": True}, ["e-shram", "pmkvy"], ["pm-sym", "pm-vishwakarma", "pm-mudra", "pmjjby"], []),
    ("37 Worker age 55", {"state": "madhya pradesh", "occupation": "worker", "age": 55, "annual_income": 160000, "land_hectares": 0.0, "is_unorganised_worker": True, "is_epfo_esic_nps_member": False, "pays_income_tax": False, "has_bank_account": True}, ["mp-sambal", "e-shram", "pm-vishwakarma", "pmsby", "pm-mudra"], ["pm-sym", "atal-pension-yojana", "pmjjby"], []),
    ("38 Worker income 2.2L", {"state": "tamil nadu", "occupation": "worker", "age": 26, "annual_income": 220000, "is_unorganised_worker": True, "is_epfo_esic_nps_member": False, "pays_income_tax": False, "has_bank_account": True}, ["e-shram", "pm-vishwakarma", "pm-mudra"], ["pm-sym"], []),
    ("39 Unemployed youth 22", {"state": "madhya pradesh", "occupation": "unemployed", "age": 22, "annual_income": 0, "pays_income_tax": False, "has_bank_account": True}, ["pmkvy", "pm-mudra", "atal-pension-yojana", "pmjjby", "pmsby"], ["pm-kisan", "mp-mmvy"], []),
    ("40 Worker missing EPFO info", {"state": "madhya pradesh", "occupation": "worker", "age": 30, "annual_income": 120000, "land_hectares": 0.0, "is_unorganised_worker": True, "pays_income_tax": False, "has_bank_account": True}, ["pm-vishwakarma"], [], ["pm-sym", "mp-sambal", "e-shram"]),

    # 41-50: Seniors, Disability, Health, Housing & Edge Cases
    ("41 BPL senior citizen 65", {"state": "madhya pradesh", "age": 65, "gender": "male", "occupation": "retired", "is_bpl": True, "has_bank_account": True, "pays_income_tax": False}, ["ignoaps-pension", "ayushman-bharat-pmjay", "pmay-gramin", "pmsby"], ["ayushman-senior-70", "atal-pension-yojana", "pmjjby"], []),
    ("42 Senior citizen age 72", {"state": "punjab", "age": 72, "gender": "female", "occupation": "retired", "is_bpl": False, "has_bank_account": True, "annual_income": 500000}, ["ayushman-senior-70", "pmay-urban", "pm-surya-ghar"], ["ignoaps-pension", "ayushman-bharat-pmjay", "pmsby"], []),
    ("43 BPL disabled person 35", {"state": "madhya pradesh", "age": 35, "has_disability": True, "is_bpl": True, "has_bank_account": True, "pays_income_tax": False}, ["igndps-disability", "ayushman-bharat-pmjay", "pmay-gramin", "atal-pension-yojana"], ["ignoaps-pension", "ayushman-senior-70"], []),
    ("44 Non-BPL disabled person", {"state": "kerala", "age": 35, "has_disability": True, "is_bpl": False, "has_bank_account": True, "annual_income": 400000}, ["pmay-urban", "pmjjby", "pmsby"], ["igndps-disability", "ayushman-bharat-pmjay"], []),
    ("45 Disabled senior age 82", {"state": "bihar", "age": 82, "has_disability": True, "is_bpl": True, "has_bank_account": True}, ["ignoaps-pension", "ayushman-senior-70", "ayushman-bharat-pmjay"], ["igndps-disability"], []),
    ("46 BPL family age 45", {"state": "assam", "age": 45, "gender": "male", "is_bpl": True, "has_bank_account": True, "annual_income": 90000, "pays_income_tax": False}, ["ayushman-bharat-pmjay", "pmay-gramin", "pmay-urban", "pmjjby", "pmsby"], ["ignoaps-pension", "pm-ujjwala"], []),
    ("47 Middle-income urban EWS", {"state": "gujarat", "age": 33, "annual_income": 550000, "is_bpl": False, "has_bank_account": True}, ["pmay-urban", "pm-surya-ghar", "pmjjby", "pmsby"], ["ayushman-bharat-pmjay", "pmay-gramin"], []),
    ("48 Income 7L housing check", {"state": "haryana", "age": 33, "annual_income": 700000, "is_bpl": False, "has_bank_account": True}, ["pm-surya-ghar", "pmjjby", "pmsby"], ["pmay-urban", "ayushman-bharat-pmjay"], []),
    ("49 Completely empty profile", {}, [], [], ["pm-kisan", "ladli-behna", "ayushman-bharat-pmjay", "pm-sym", "mp-sambal"]),
    ("50 Boundary age 50 insurance", {"age": 50, "has_bank_account": True, "pays_income_tax": False}, ["pmjjby", "pmsby", "pm-surya-ghar"], ["atal-pension-yojana", "ignoaps-pension"], []),
]

# 50 multilingual queries (Hindi Devanagari, Hinglish, English) -> expected scheme IDs (any match in expected set)
QUERY_CASES = [
    # Hindi Devanagari (17)
    ("hi", "किसानों को साल में 6000 रुपये किस योजना में मिलते हैं?", {"pm-kisan", "mp-cm-kisan-kalyan"}),
    ("hi", "मध्य प्रदेश मुख्यमंत्री किसान कल्याण योजना क्या है?", {"mp-cm-kisan-kalyan"}),
    ("hi", "किसान पेंशन योजना 60 साल के बाद 3000 रुपये", {"pm-kmy"}),
    ("hi", "फसल खराब होने पर बीमा योजना", {"pm-fasal-bima"}),
    ("hi", "किसान क्रेडिट कार्ड लोन कैसे बनता है?", {"kisan-credit-card"}),
    ("hi", "लाड़ली बहना योजना मध्य प्रदेश की पात्रता क्या है?", {"ladli-behna"}),
    ("hi", "बेटी के जन्म पर लाड़ली लक्ष्मी योजना के फायदे", {"mp-ladli-laxmi"}),
    ("hi", "गरीब महिलाओं को मुफ्त गैस सिलेंडर कनेक्शन", {"pm-ujjwala"}),
    ("hi", "गर्भवती महिलाओं को 5000 रुपये सहायता योजना", {"pm-matru-vandana"}),
    ("hi", "बेटी की पढ़ाई के लिए सुकन्या समृद्धि खाता", {"sukanya-samriddhi"}),
    ("hi", "आयुष्मान भारत 5 लाख रुपये मुफ्त इलाज कार्ड", {"ayushman-bharat-pmjay"}),
    ("hi", "70 साल से ऊपर बुजुर्गों के लिए आयुष्मान स्वास्थ्य कार्ड", {"ayushman-senior-70"}),
    ("hi", "मज़दूरों के लिए संबल योजना मध्य प्रदेश", {"mp-sambal"}),
    ("hi", "ई-श्रम कार्ड कैसे बनवाएं?", {"e-shram"}),
    ("hi", "मेधावी विद्यार्थी छात्रवृत्ति योजना 12वीं के बाद फीस माफी", {"mp-mmvy"}),
    ("hi", "सोलर पैनल लगवाने पर मुफ्त बिजली सब्सिडी", {"pm-surya-ghar"}),
    ("hi", "दिव्यांग पेंशन योजना के लिए पात्रता", {"igndps-disability"}),

    # Hinglish (17)
    ("hinglish", "PM-KISAN ke liye kya documents chahiye?", {"pm-kisan"}),
    ("hinglish", "Atal Pension Yojana me kitni pension milti hai?", {"atal-pension-yojana"}),
    ("hinglish", "436 rupaye wala jeevan bima kaunsa hai?", {"pmjjby"}),
    ("hinglish", "20 rupaye saal wala durghatna bima", {"pmsby"}),
    ("hinglish", "Asangathit mazdooron ke liye 3000 pension yojana", {"pm-sym"}),
    ("hinglish", "MP me Sambal 2.0 card kaise banwaye?", {"mp-sambal"}),
    ("hinglish", "Vishwakarma yojana me toolkit aur training", {"pm-vishwakarma"}),
    ("hinglish", "Chhota business shuru karne ke liye Mudra loan", {"pm-mudra"}),
    ("hinglish", "Free skill training aur job certificate yojana", {"pmkvy"}),
    ("hinglish", "Gaon ki beti scholarship MP college girls", {"mp-gaon-ki-beti"}),
    ("hinglish", "Shahri BPL chhatraon ke liye Pratibha Kiran", {"mp-pratibha-kiran"}),
    ("hinglish", "MP SC student post matric scholarship MPTAAS", {"mp-post-matric-sc"}),
    ("hinglish", "Gaon me pakka ghar banane ke liye Awas Yojana", {"pmay-gramin"}),
    ("hinglish", "Shahar me EWS ghar ke liye subsidy scheme", {"pmay-urban"}),
    ("hinglish", "Budhape me BPL pension scheme kaunsi hai?", {"ignoaps-pension"}),
    ("hinglish", "Chhat par solar panel lagwane par 78000 subsidy", {"pm-surya-ghar"}),
    ("hinglish", "Ujjwala yojana me free gas connection", {"pm-ujjwala"}),

    # English (16)
    ("en", "Financial assistance for small farmers in India", {"pm-kisan", "mp-cm-kisan-kalyan"}),
    ("en", "Crop insurance scheme for farmers against natural calamity", {"pm-fasal-bima"}),
    ("en", "Subsidized agricultural credit card for farmers", {"kisan-credit-card"}),
    ("en", "Life insurance scheme Rs 2 lakh cover Rs 436 premium", {"pmjjby"}),
    ("en", "Accidental death insurance Rs 20 annual premium", {"pmsby"}),
    ("en", "Guaranteed pension scheme after age 60 for bank holders", {"atal-pension-yojana"}),
    ("en", "Old age monthly pension for BPL senior citizens", {"ignoaps-pension"}),
    ("en", "Monthly pension for severe disability 80 percent BPL", {"igndps-disability"}),
    ("en", "Maternity benefit cash support for pregnant women", {"pm-matru-vandana"}),
    ("en", "Girl child savings account under 10 years age", {"sukanya-samriddhi"}),
    ("en", "Toolkit grant and loan for traditional artisans and craftspeople", {"pm-vishwakarma"}),
    ("en", "Micro business collateral free loan Shishu Kishore Tarun", {"pm-mudra"}),
    ("en", "Cashless hospital treatment Rs 5 lakh for poor families", {"ayushman-bharat-pmjay"}),
    ("en", "Free health cover for senior citizens aged 70 and above", {"ayushman-senior-70"}),
    ("en", "Rural housing scheme to construct pucca house", {"pmay-gramin"}),
    ("en", "Rooftop solar subsidy 300 units free electricity", {"pm-surya-ghar"}),
]


def evaluate_profiles():
    assert len(PROFILE_CASES) == 50, f"Expected 50 profiles, got {len(PROFILE_CASES)}"
    t0 = time.perf_counter()
    total_checks = 0
    passed_checks = 0
    failed_details = []

    for label, profile, must_eligible, must_not, must_more in PROFILE_CASES:
        by_id = {r["id"]: r["status"] for r in check_all(profile)}

        for sid in must_eligible:
            total_checks += 1
            if by_id.get(sid) == "eligible":
                passed_checks += 1
            else:
                failed_details.append(f"{label}: expected {sid}=eligible, got {by_id.get(sid)}")

        for sid in must_not:
            total_checks += 1
            if by_id.get(sid) == "not_eligible":
                passed_checks += 1
            else:
                failed_details.append(f"{label}: expected {sid}=not_eligible, got {by_id.get(sid)}")

        for sid in must_more:
            total_checks += 1
            if by_id.get(sid) == "more_info_required":
                passed_checks += 1
            else:
                failed_details.append(
                    f"{label}: expected {sid}=more_info_required, got {by_id.get(sid)}"
                )

    elapsed_ms = (time.perf_counter() - t0) * 1000
    return {
        "profiles": len(PROFILE_CASES),
        "total_checks": total_checks,
        "passed_checks": passed_checks,
        "accuracy": round(passed_checks / total_checks * 100, 2),
        "elapsed_ms": round(elapsed_ms, 1),
        "failures": failed_details,
    }


def evaluate_rag():
    assert len(QUERY_CASES) == 50, f"Expected 50 queries, got {len(QUERY_CASES)}"
    retriever = SchemeRetriever(use_embeddings=True)
    # Warm up index outside query timer
    retriever.retrieve("PM-KISAN", top_k=1)

    t0 = time.perf_counter()
    hit1 = 0
    hit3 = 0
    rr_sum = 0.0
    by_lang = {}
    misses = []

    for lang, query, expected in QUERY_CASES:
        hits = retriever.retrieve(query, top_k=3)
        hit_ids = [h["id"] for h in hits]
        stats = by_lang.setdefault(lang, {"total": 0, "hit1": 0, "hit3": 0})
        stats["total"] += 1

        rank = next((i + 1 for i, hid in enumerate(hit_ids) if hid in expected), None)
        if rank == 1:
            hit1 += 1
            stats["hit1"] += 1
        if rank is not None:
            hit3 += 1
            stats["hit3"] += 1
            rr_sum += 1.0 / rank
        else:
            misses.append(f"[{lang}] '{query}' -> got {hit_ids}, expected {sorted(expected)}")

    elapsed_ms = (time.perf_counter() - t0) * 1000
    return {
        "queries": len(QUERY_CASES),
        "using_embeddings": not retriever._embedding_failed,
        "hit1": hit1,
        "hit1_pct": round(hit1 / len(QUERY_CASES) * 100, 1),
        "hit3": hit3,
        "hit3_pct": round(hit3 / len(QUERY_CASES) * 100, 1),
        "mrr": round(rr_sum / len(QUERY_CASES), 3),
        "avg_latency_ms": round(elapsed_ms / len(QUERY_CASES), 1),
        "by_lang": by_lang,
        "misses": misses,
    }


def write_report(prof_res: dict, rag_res: dict) -> Path:
    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    report_path = DOCS_DIR / "eval_report.md"

    lines = [
        "# SchemeSetu Evaluation Report (50 Profiles + 50 Queries)",
        "",
        "## 1. Deterministic Eligibility Engine (50 Citizen Profiles)",
        f"- **Profiles Tested:** {prof_res['profiles']}",
        f"- **Rule/Status Assertions Checked:** {prof_res['total_checks']}",
        f"- **Assertions Passed:** {prof_res['passed_checks']} / {prof_res['total_checks']}",
        f"- **Accuracy:** {prof_res['accuracy']}%",
        f"- **Total Evaluation Time (50 x 30 schemes):** {prof_res['elapsed_ms']} ms",
        "",
        "## 2. Multilingual RAG Retriever (50 Queries: Hindi, Hinglish, English)",
        f"- **Queries Tested:** {rag_res['queries']}",
        f"- **Embedding Model Active (`paraphrase-multilingual-MiniLM-L12-v2` + ChromaDB):** {rag_res['using_embeddings']}",
        f"- **Top-1 Accuracy (Hit@1):** {rag_res['hit1']}/{rag_res['queries']} ({rag_res['hit1_pct']}%)",
        f"- **Top-3 Recall (Hit@3):** {rag_res['hit3']}/{rag_res['queries']} ({rag_res['hit3_pct']}%)",
        f"- **Mean Reciprocal Rank (MRR@3):** {rag_res['mrr']}",
        f"- **Avg Retrieval Latency:** {rag_res['avg_latency_ms']} ms / query",
        "",
        "### Language Breakdown",
        "| Language | Queries | Hit@1 | Hit@3 |",
        "| --- | ---: | ---: | ---: |",
    ]
    for lang, st in rag_res["by_lang"].items():
        h1p = round(st["hit1"] / st["total"] * 100, 1)
        h3p = round(st["hit3"] / st["total"] * 100, 1)
        lines.append(f"| {lang} | {st['total']} | {st['hit1']}/{st['total']} ({h1p}%) | {st['hit3']}/{st['total']} ({h3p}%) |")

    if prof_res["failures"]:
        lines.extend(["", "### Eligibility Failures"])
        lines.extend(f"- {f}" for f in prof_res["failures"])

    if rag_res["misses"]:
        lines.extend(["", "### RAG Top-3 Misses"])
        lines.extend(f"- {m}" for m in rag_res["misses"])

    report_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return report_path


def main():
    prof_res = evaluate_profiles()
    rag_res = evaluate_rag()
    report_path = write_report(prof_res, rag_res)

    print(
        f"Eligibility: {prof_res['passed_checks']}/{prof_res['total_checks']} "
        f"({prof_res['accuracy']}%) in {prof_res['elapsed_ms']} ms"
    )
    print(
        f"RAG (embeddings={rag_res['using_embeddings']}): "
        f"Hit@1={rag_res['hit1']}/50 ({rag_res['hit1_pct']}%), "
        f"Hit@3={rag_res['hit3']}/50 ({rag_res['hit3_pct']}%), "
        f"MRR={rag_res['mrr']}, avg={rag_res['avg_latency_ms']} ms"
    )
    print(f"Report written to {report_path}")
    if prof_res["failures"]:
        print("Eligibility failures:")
        for f in prof_res["failures"]:
            print(" -", f)
    if rag_res["misses"]:
        print("RAG misses:")
        for m in rag_res["misses"]:
            print(" -", m)


if __name__ == "__main__":
    main()
