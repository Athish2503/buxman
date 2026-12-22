# 🌌 Pixel Reimburse (Buxman) - System Scope & Boundaries

---

## 1. Executive Summary

**Pixel Reimburse** (codenamed **Buxman**) is a privacy-first, offline-first personal finance workspace and expense reimbursement management application built with React, TypeScript, Vite, Tailwind CSS, and Capacitor. 

Designed with a luxury-minimalist aesthetic, Pixel Reimburse enables individuals, freelancers, business travelers, and car enthusiasts to track financial transactions, manage vehicle logs, organize multi-day itineraries, log culinary experiences, catalog media watchlists, split group bills, parse bank SMS notifications in real-time, perform offline OCR receipt extractions, and produce invoice-grade PDF reimbursement sheets—all without depending on third-party cloud servers or proprietary databases.

---

## 2. System Scope & Boundaries

### 2.1 In-Scope Capabilities

#### Core Personal Finance & Expense Management
*   **Transaction Logging:** Manual and automated expense logging with full metadata (vendor, amount, date, category, payment method, tax details, tags, notes, and multi-currency support).
*   **Invoice-Grade PDF Generation:** Client-side generation of itemized reimbursement reports using `jsPDF` and `html2canvas`, complete with summary stats, company headers, item tables, attached receipt photo grids, and dynamic UPI payment QR codes.
*   **Digital Receipt Wallet:** Local file storage and indexing of receipt photos using `@capacitor/camera` and `@capacitor/filesystem`.
*   **Category & Budget Management:** Custom expense category definitions, budget caps, color-coded visual progress indicators, and spending distribution charts.

#### Native Android Transaction Interception (Native Bridge)
*   **Real-time SMS & Push Notification Interception:** Background listener powered by a custom Capacitor Android plugin (`FinancialNotification`) that listens to transactional notifications from Indian financial institutions (e.g., HDFC, SBI, ICICI, Axis, Paytm, PhonePe, GPay).
*   **Ambient System Overlays:** Immediate "draw over other apps" floating cards on mobile screens enabling users to confirm, edit, or dismiss auto-parsed transactions with one tap.
*   **Diagnostics Engine:** Hidden diagnostics route (`/diagnostics`) triggered by triple-tapping the app logo, offering real-time log inspection, notification simulation, and device overlay configuration testing.

#### Offline Machine Intelligence (AI/OCR/NLP)
*   **Offline Tesseract OCR:** On-device WebAssembly-based optical character recognition (`tesseract.js`) for reading receipt receipts and extracting merchant name, date, and total amount without sending photos to external APIs.
*   **Offline Natural Language Processing (NLP):** Regex and heuristic-based text parser (`nlp-engine.ts`) capable of extracting expense parameters from spoken or typed sentences (e.g., *"Spent 450 rupees on dinner yesterday at Starbucks with John"*).
*   **Voice Input Interface:** Built-in Web Speech API voice capture interface (`voice-input.tsx`) converting speech to text for instant NLP parsing.

#### Specialized Life & Utility Modules
*   **Garage Pro (Vehicle Logger):** Comprehensive vehicle management suite to log mileage, fuel fill-ups, fuel efficiency (km/L or MPG), odometer readings, maintenance logs, and an animated interactive road timeline with visual checkpoints.
*   **Trips Module:** Multi-destination itinerary organizer that bundles trip expenses, tracks budget limits, maps stops, and provides localized trip financial breakdowns.
*   **Dining Dashboard & Culinary Map:** Culinary journal tracking meal logs, food categories, ratings, calorie estimates, rich-text experience notes, and interactive geographic coordinates powered by Leaflet maps.
*   **Watchlist (Media Module):** Entertainment tracker for movies, TV series, and anime, featuring online metadata retrieval via the OMDb API, friend recommendations, custom lists, and rating logs.
*   **Peer-to-Peer Bill Splitter:** Debt tracking module supporting equal and custom bill splits, friend contact lists, settlement status, and automated split reminder notifications.

#### System Security, Themes & Sync
*   **Capgo Native Biometric Shield:** Device-level fingerprint and facial recognition unlock mechanism utilizing `@capgo/capacitor-native-biometric`.
*   **Google Drive Cloud Backup:** Secure OAuth2 implicit token authorization allowing users to upload and restore encrypted/sandboxed JSON backup archives (`BuxmanBackup.json`) directly to their private Google Drive storage.
*   **Dynamic Theme Engine:** Multi-theme visual palette engine (`ThemeEngine.tsx`) with customizable primary accent colors, dark/light modes, and tactile haptic feedback.

---

### 2.2 Out-of-Scope Capabilities

*   **Remote SaaS Backend Services:** The application explicitly does *not* host user data on central web servers, cloud databases (e.g., Firebase, Supabase, AWS RDS), or proprietary analytics platforms.
*   **Third-Party Bank API Aggregation:** Pixel Reimburse does *not* connect directly to bank servers using Plaid, Yodlee, or Open Banking APIs. Transaction capture relies exclusively on local SMS/Notification parsing.
*   **Multi-User Real-time Cloud Sync:** Simultaneous multi-device real-time state synchronization via WebSockets or CRDTs is out of scope. Data transfer between users relies on manual split sharing or file export/import.
*   **Cloud-Based AI Processing:** Remote OCR or LLM API calls (such as OpenAI GPT-4 or Google Gemini API) for receipt scanning are intentionally excluded to enforce zero data-leakage privacy.

---

## 3. Integration & System Context

```
+-------------------------------------------------------------------------+
|                         Pixel Reimburse (Buxman)                        |
|                                                                         |
|  +--------------------+   +---------------------+   +----------------+  |
|  |   UI Layer (React) |   |  Business Services  |   | Storage Engine |  |
|  |  Shadcn UI / Tailwind  |   |  OCR/NLP/SMS/PDF    |   | Local/Native   |  |
|  +---------+----------+   +----------+----------+   +-------+--------+  |
+------------|-------------------------|----------------------|-----------+
             |                         |                      |
             v                         v                      v
+-----------------------+  +----------------------+  +--------------------+
|  Native Device Bridge |  |    External APIs     |  | Cloud Backup (User)|
|  - Android Listener   |  |  - OMDb API          |  |  - Google Drive    |
|  - System Overlays    |  |  - Leaflet Map Tiles |  |    (BuxmanBackup)  |
|  - Biometrics/Camera  |  |  - Web Speech API    |  |                    |
+-----------------------+  +----------------------+  +--------------------+
```

---

## 4. Platform Compatibility Matrix

| Platform / Operating System | Support Level | Execution Environment | Native Plugins Active |
| :--- | :--- | :--- | :--- |
| **Android (10.0+ / API 29+)** | **Primary Target** | Hybrid Native via Capacitor | Biometrics, Notifications, Overlay, Filesystem, Camera, SMS Listener |
| **iOS (14.0+)** | **Secondary Target** | Hybrid Native via Capacitor | Biometrics, Local Notifications, Filesystem, Camera |
| **Web Browser (Chrome/Firefox/Safari)** | **Supported (PWA)** | Web Application (Vite SPA) | LocalStorage fallback, Web Speech API, Leaflet Maps, OMDb API |

---

## 5. Security & Data Boundary Principles

1. **Zero External Telemetry:** No user analytics, crash reporting payloads, or tracking pixels are embedded in the source code.
2. **Local-First Precedence:** Primary application data lives inside `localStorage` and Capacitor native `Preferences`. In-memory state sync ensures sub-50ms render latency.
3. **Sandboxed Backup Scope:** Cloud sync communicates directly between the user's browser/device and Google Drive API endpoints using sandboxed application data scope (`https://www.googleapis.com/auth/drive.appdata`).


---

## Current Scope Updates (December 2026)

- **In Scope (Implemented)**:
  - Native Android/iOS SQLite storage for heavy/relational modules (`expenses`, `transactions`, `gym`, `media`) + `Capacitor Preferences` for lightweight settings/theme.
  - 1-tap Spotify & Google Drive OAuth (build-time `.env` Client IDs, no user-facing Client ID setup).
  - Standalone **OMDb API** settings under **Integrations**.
  - Static GitHub Pages site (`docs/index.html`, `docs/privacy.html`, `docs/terms.html`) for APK distribution and OAuth compliance.
