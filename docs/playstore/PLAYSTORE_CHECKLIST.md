# SchemeSetu — Google Play Store Submission Kit

Everything needed to publish **SchemeSetu** cleanly on your friend's Google Play Console account without hitting policy rejections.

---

## 1. Ready-Made Assets in This Repo

- **App Icon (512×512 PNG):** `frontend/public/icons/icon-512.png`
- **Adaptive / Maskable Icon (512×512 PNG):** `frontend/public/icons/icon-maskable-512.png`
- **PWA Icon (192×192 PNG):** `frontend/public/icons/icon-192.png`
- **Feature Graphic (1024×500 PNG):** `docs/playstore/feature-graphic-1024x500.png`
- **Live Privacy Policy & Disclaimer Page:** `https://<YOUR-FRONTEND-DOMAIN>/#/privacy`
- **In-App Account Deletion:** `DELETE /me` + button inside `/#/privacy` (required by Play Store for apps with login)
- **Digital Asset Links Template (for TWA):** `docs/playstore/assetlinks.json.example`

> You still need **2–8 phone screenshots** (1080×1920 or 1080×2400 PNG) captured from the live hosted app showing:
> 1. Home / 3-step form + Quick Voice Auto-Fill
> 2. Eligibility Results + Near-Miss badge + Search
> 3. What-If Simulator / Document Tracker
> 4. Scam Link Checker
> 5. Hindi / English AI Coach Chatbot

---

## 2. Step-by-Step: Host First, Then Package `.aab`

1. **Deploy Backend** on Render Free (`render.yaml`) and **Frontend** on Vercel or Cloudflare Pages (`frontend/`).
   - Set `VITE_API_URL` on frontend to the live Render URL.
   - Set `CORS_ORIGINS` on Render to the live frontend URL.
   - Verify `https://<YOUR-FRONTEND-DOMAIN>/#/privacy` opens cleanly and `https://<YOUR-FRONTEND-DOMAIN>/manifest.json` loads.
2. **Generate Signed Android App Bundle (`.aab`) via PWABuilder (Easiest — No Android Studio Needed):**
   - Go to https://www.pwabuilder.com/ and paste `https://<YOUR-FRONTEND-DOMAIN>`.
   - Click **Package for stores → Android → Generate Package**.
   - Package ID: `in.schemesetu.twa` (or your chosen unique ID).
   - App Name: `SchemeSetu`.
   - Ensure **Target SDK = 36 (Android 16)** (mandatory for new Play Store apps/updates).
   - Keep the downloaded **signing keystore (`.keystore` / `.jks`) + passwords** backed up safely!
3. **Remove the Chrome URL Bar (Digital Asset Links):**
   - After creating the app in Play Console, copy the **App signing key SHA-256** from **Release → Setup → App integrity → App signing**.
   - Copy `docs/playstore/assetlinks.json.example` to `frontend/public/.well-known/assetlinks.json`, replace the package name & SHA-256 fingerprint, commit, and redeploy the frontend.
4. **Access Friend's Play Console Safely:**
   - Have your friend invite your Google email under **Users and permissions** with access to this app (instead of sharing their Google password).
   - If your friend's personal account was created **after Nov 13, 2023**, Google requires a **Closed Testing** release with **12+ opted-in testers for 14 consecutive days** before Production unlocks. *(Recruit 15–20 friends to prevent dropouts.)* Older personal accounts or Organization accounts are exempt.

---

## 3. Mandatory Play Console Form Answers (Avoid Rejection!)

- **App Content → Government Apps Declaration:** Select **No** *(SchemeSetu is NOT developed by or on behalf of a government entity).*
- **App Content → Privacy Policy URL:** `https://<YOUR-FRONTEND-DOMAIN>/#/privacy`
- **App Content → Account Deletion URL:** `https://<YOUR-FRONTEND-DOMAIN>/#/privacy`
- **App Content → App Access:** If login is optional, select *"All functionality is available without special access"* (or provide a demo citizen account).
- **App Content → Ads:** **No** (no ads).
- **App Content → Content Rating:** IARC questionnaire (Education / Utility / Reference — **Everyone / 3+**).
- **Data Safety Form:**
  - Data collected (optional login/features): Name, Email address, User-entered eligibility info, In-app chat prompts & ratings.
  - Data encrypted in transit: **Yes** (HTTPS).
  - Users can request deletion of data/account: **Yes** (in-app `Delete My Account Permanently` button on `/#/privacy`).
  - Does NOT collect: Aadhaar/Govt IDs, Financial/Bank account numbers, Location, Contacts, Camera, or Advertising IDs.

---

## 4. Ready-to-Paste Store Listing Copy

**App Name (max 30 chars):**
`SchemeSetu - Scheme Checker`

**Short Description (max 80 chars):**
`Check eligibility for Indian govt schemes with rules, Hindi/EN AI & scam check.`

**Full Description (includes mandatory non-government disclaimer & official sources):**

```text
DISCLAIMER: SchemeSetu is an independent, non-government informational platform created by students of SISTec-E, Bhopal. It is NOT affiliated with, endorsed, authorized, or sponsored by the Government of India, the Government of Madhya Pradesh, or any government entity. All scheme details are sourced from publicly available official government portals listed below. Final eligibility and applications occur strictly on the official portals.

SchemeSetu helps citizens discover Central and Madhya Pradesh welfare schemes in simple Hindi and English. Core principle: deterministic rules decide eligibility; AI only explains.

Key Features:
• Rule-Based Eligibility Check across 30 verified schemes (Farmers, Women, Students, Workers, Pension, Housing, Health, Insurance)
• Smart Voice & Text Auto-Fill (Hindi, Hinglish, English)
• What-If Simulator & "1 condition away" near-miss hints
• Document Readiness Tracker & Printable Master Checklist
• Scam Link & Fake Message Checker (flags phishing URLs, OTP/fee scams & viral forwards)
• Compare up to 3 schemes side-by-side & WhatsApp summary share
• Grounded Bilingual AI Coach & Read-Aloud (TTS)
• Privacy First: Never asks for Aadhaar number, PAN, bank account number, or OTP

Official Primary Sources:
• PM-KISAN: https://pmkisan.gov.in/
• Ladli Behna Yojana (MP): https://cmladlibahna.mp.gov.in/
• Ladli Laxmi Yojana (MP): https://ladlilaxmi.mp.gov.in/
• CM Kisan Kalyan (MP): https://www.saara.mp.gov.in/
• Ayushman Bharat PM-JAY: https://beneficiary.nha.gov.in/
• PM Ujjwala Yojana: https://www.pmuy.gov.in/
• e-Shram: https://eshram.gov.in/
• PM Vishwakarma: https://pmvishwakarma.gov.in/
• PM Awas Yojana (Gramin): https://pmayg.nic.in/
• PM Awas Yojana (Urban): https://pmay-urban.gov.in/
• PM Surya Ghar: https://pmsuryaghar.gov.in/
• PM Fasal Bima Yojana: https://pmfby.gov.in/
• JanSuraksha (PMJJBY / PMSBY): https://jansuraksha.gov.in/
• NSAP Pensions: https://nsap.nic.in/
• Maandhan (PM-SYM / PM-KMY): https://maandhan.in/
• Atal Pension Yojana: https://www.npscra.nsdl.co.in/
• JanSamarth (Mudra / KCC): https://www.jansamarth.in/
• PMKVY: https://www.pmkvyofficial.org/
• Sambal (MP): https://sambal.mp.gov.in/
• MMVY (MP): https://medhavikalyan.mp.gov.in/
• MP Higher Education Scholarships: https://hescholarship.mp.gov.in/
• MP Tribal Scholarships: https://www.tribal.mp.gov.in/
• PMMVY: https://pmmvy.wcd.gov.in/
• Sukanya Samriddhi: https://www.nsiindia.gov.in/

Privacy Policy & Account Deletion: https://<YOUR-FRONTEND-DOMAIN>/#/privacy
Support & Corrections: https://github.com/shivam171006/schemesetu/issues
```
