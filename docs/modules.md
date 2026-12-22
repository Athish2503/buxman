# 🧩 Pixel Reimburse (Buxman) - Application Modules Specification

---

## 1. Executive Overview

Pixel Reimburse (Buxman) is designed as a modular personal finance and utility workspace. Each module is self-contained with its own visual dashboard components, domain data services, storage namespace, and hardware/native API hooks.

This document provides a detailed breakdown of all **11 core application modules**, detailing their purpose, components, data flow, user interactions, and native integrations.

---

## 2. Comprehensive Module Catalog

```
+-----------------------------------------------------------------------------------+
|                            PIXEL REIMBURSE MODULE ECOSYSTEM                       |
|                                                                                   |
|  +---------------------------+  +---------------------------+  +----------------+ |
|  | 1. Core Finance & PDF     |  | 2. Native SMS Interceptor |  | 3. Offline AI  | |
|  |    Reimbursement Engine   |  |    & System Overlay       |  |    OCR & NLP   | |
|  +---------------------------+  +---------------------------+  +----------------+ |
|                                                                                   |
|  +---------------------------+  +---------------------------+  +----------------+ |
|  | 4. Garage Pro Vehicle     |  | 5. Trips & Travel         |  | 6. Dining &    | |
|  |    & Fuel Logger          |  |    Itinerary Module       |  |    Culinary    | |
|  +---------------------------+  +---------------------------+  +----------------+ |
|                                                                                   |
|  +---------------------------+  +---------------------------+  +----------------+ |
|  | 7. Media Watchlist        |  | 8. Peer-to-Peer Bill      |  | 9. Analytics   | |
|  |    & OMDb Catalog         |  |    Splitter & Reminders   |  |    & Charts    | |
|  +---------------------------+  +---------------------------+  +----------------+ |
|                                                                                   |
|  +----------------------------------------------------------+  +----------------+ |
|  | 10. Security, Theme & Storage Engine                     |  | 11. Developer  | |
|  |     (Biometrics, Google Drive Sync, Themes)              |  |     Diagnostics| |
|  +----------------------------------------------------------+  +----------------+ |
+-----------------------------------------------------------------------------------+
```

---

### Module 1: Core Finance & PDF Reimbursement Engine

#### 1. Purpose & Scope
The foundational financial tracking module allows users to log, tag, filter, search, and manage personal and reimbursable expenses. It converts raw transaction records into client-ready, invoice-grade PDF reimbursement sheets with attached receipt photo galleries and dynamic UPI payment QR codes.

#### 2. Key Components & Code Architecture
*   **`src/components/dashboard/ExpensesModule.tsx`**: Main entry container for transaction listing and filter tabs.
*   **`src/components/expense-form.tsx`**: Comprehensive modal dialog to add or edit expenses, complete with amount inputs, vendor auto-completion, category picking, tags, and receipt attachment.
*   **`src/components/expense-list.tsx`**: Itemized feed of expenses supporting instant search, category filters, date range filters, and bulk selections.
*   **`src/components/ExpenseDetailView.tsx`**: Detailed view modal showing single transaction metadata, receipt image, split breakdown, and trip linkage.
*   **`src/components/receipt-wallet.tsx`**: Visual media gallery for inspecting, organizing, and managing stored receipt images.
*   **`src/components/export-dialog.tsx`**: Report generation launcher enabling PDF and CSV document exports.
*   **`src/lib/pdf-generator.ts`**: High-resolution `jsPDF` engine that builds vector PDF reports with company headers, transaction item tables, receipt appendix grids, and UPI QR code graphics (`qrcode`).
*   **`src/lib/useTransactionStore.ts`**: Zustand state management store for transaction CRUD operations.

#### 3. Data & State Model
*   **Primary Entity:** `ExpenseItem` (`src/types/expense.ts`)
*   **Storage Keys:** `reimburse_expenses`, `reimburse_categories`

#### 4. Native & Hardware Dependencies
*   **`@capacitor/camera`**: Captures physical receipt photos directly from device camera or photo library.
*   **`@capacitor/filesystem`**: Stores receipt image binaries locally on the device filesystem.

---

### Module 2: Native Financial Transaction Interception & System Overlay

#### 2. Purpose & Scope
Automates data entry by intercepting financial debit SMS messages and push notifications from Indian banks (HDFC, SBI, ICICI, Axis, Paytm, PhonePe, GPay) in real-time. It renders a system-level floating card over any Android app to let users confirm or edit detected expenses with 1 tap.

#### 2. Key Components & Code Architecture
*   **`src/hooks/useTransactionListener.ts`**: React hook that subscribes to native Capacitor listener events (`onFinancialNotification`).
*   **`src/lib/sms-parser.ts`**: High-performance regex parser that cleans bank notification strings, strips available balance clauses, and extracts amount, vendor/payee, and date.
*   **`src/components/pending-transactions-modal.tsx`**: Confirmation queue dialog displaying unconfirmed auto-parsed bank transactions.
*   **`src/components/financial-permission-guidance.tsx`**: Android permission setup flow directing users to grant Notification Listener and Overlay permissions.
*   **`src/components/sms-expense-nudge.tsx`**: Non-intrusive toast banner prompting users to log recently detected bank transactions.
*   **Native Plugin Bridge:** Custom Android Java/Kotlin plugin (`FinancialNotification`) utilizing `NotificationListenerService` and `WindowManager`.

#### 3. Data & State Model
*   **Primary Entity:** `PendingTransaction`
*   **Storage Key:** `reimburse_pending_transactions`

#### 4. Native & Hardware Dependencies
*   **Android `NotificationListenerService`**: Accesses incoming status bar notifications.
*   **Android `WindowManager` (`TYPE_APPLICATION_OVERLAY`)**: Renders draw-over-other-apps floating dialog windows.

---

### Module 3: Offline Machine Intelligence (OCR & NLP/Voice Engine)

#### 1. Purpose & Scope
Provides zero-cloud intelligent data extraction. Users can dictate expenses in natural spoken language or scan printed paper receipts offline using WebAssembly-based machine vision and heuristic text parsing.

#### 2. Key Components & Code Architecture
*   **`src/lib/ocr-service.ts`**: WebAssembly `tesseract.js` worker thread implementation that preprocesses images, performs OCR text recognition, and extracts total amount, date, and vendor.
*   **`src/lib/nlp-engine.ts`**: Rule-based natural language processing engine that converts spoken/typed phrases into structured expense objects. Features worded number conversion ("twelve hundred" -> `1200`), temporal date parsing ("yesterday", "last friday"), vendor extraction, category prediction, and split contact matching.
*   **`src/components/voice-input.tsx`**: Speech-to-text recording interface utilizing the browser/webview Web Speech API.
*   **`src/lib/intelligence.ts`**: Merchant-to-category machine learning predictor using frequency mapping and string similarity.

#### 3. Data & State Model
*   **Input:** Raw Image Base64 / Audio Stream / Natural Language String
*   **Output:** `ParsedNLPData` / `OCRResult`

#### 4. Native & Hardware Dependencies
*   **Web Speech API (`webkitSpeechRecognition`)**: Dictation processing.
*   **Tesseract.js WebWorker**: Multithreaded offline optical character recognition.

---

### Module 4: Garage Pro (Vehicle & Fuel Tracking Module)

#### 1. Purpose & Scope
A specialized module for car, motorcycle, and fleet owners. Garage Pro tracks vehicle profiles, fuel stop logs, odometer readings, and calculates fuel efficiency metrics (km/L, L/100km, MPG). It renders an interactive, animated roadway timeline displaying trip checkpoints and fuel stops along a highway spine.

#### 2. Key Components & Code Architecture
*   **`src/components/dashboard/GarageModule.tsx`**: Main entry dashboard widget displaying active vehicle summaries, average fuel costs, and odometer trends.
*   **`src/components/vehicle/GarageProDashboard.tsx`**: Comprehensive vehicle management center.
*   **`src/components/vehicle/RoadwayView.tsx` & `RoadScene.tsx`**: Animated CSS/SVG highway timeline depicting journey progress, milestone signs, and checkpoint nodes.
*   **`src/components/vehicle/FuelStopSheet.tsx`**: Bottom-sheet modal for logging fuel fill-ups (price/liter, total cost, volume, odometer, full-tank toggle).
*   **`src/components/vehicle-form.tsx`**: Dialog for creating and updating vehicle profiles.
*   **`src/components/vehicle-log-form.tsx`**: Form for recording detailed vehicle maintenance and service logs.
*   **`src/components/vehicle/roadway-utils.ts`**: Mathematical utility for computing fuel efficiency deltas and highway node positioning.

#### 3. Data & State Model
*   **Primary Entities:** `Vehicle`, `FuelLog`, `VehicleServiceLog` (`src/types/modules.ts`)
*   **Storage Keys:** `reimburse_vehicles`, `reimburse_fuel_logs`, `reimburse_service_logs`

#### 4. Native & Hardware Dependencies
*   None (Pure client-side mathematical calculations and canvas/SVG animations).

---

### Module 5: Multi-Destination Trips & Travel Itineraries

#### 1. Purpose & Scope
Organizes travel expenses under dedicated multi-day trip containers (e.g., "Tokyo Tech Summit 2026"). It allows business travelers to set trip budget caps, track daily travel expenditure, log checkpoints, and generate trip financial summaries.

#### 2. Key Components & Code Architecture
*   **`src/components/dashboard/TripsModule.tsx`**: Card grid showing active, upcoming, and past travel itineraries with budget progress bars.
*   **`src/components/trips/TripDetailView.tsx`**: Comprehensive trip control view showing mapped checkpoints, linked expenses, remaining budget cap, and daily spending velocity.
*   **`src/lib/trip-service.ts`**: Storage and retrieval service for trip profiles and expense associations.
*   **`src/lib/geocoder.ts`**: Geocoding helper service for looking up travel destination coordinates.

#### 3. Data & State Model
*   **Primary Entity:** `Trip` (`src/types/modules.ts`)
*   **Storage Key:** `reimburse_trips`

#### 4. Native & Hardware Dependencies
*   Optional device geolocation integration.

---

### Module 6: Dining Dashboard & Culinary Mapping

#### 1. Purpose & Scope
A lifestyle journal for foodies and social diners. Users can record restaurant visits, dishes ordered, meal costs, calorie estimates, ratings, and rich-text experience notes. Locations are rendered on an interactive Leaflet map, and culinary cards can be exported as images for social sharing.

#### 2. Key Components & Code Architecture
*   **`src/components/food/DiningDashboard.tsx`**: Main culinary workspace with tab filters (All Experiences, Map View, Dishes, Recommendations).
*   **`src/components/food/DiningEntryForm.tsx`**: Form for logging dining visits, uploading dish photos, and adding rich-text notes.
*   **`src/components/food/CulinaryMap.tsx`**: Interactive OpenStreetMap container rendered via Leaflet, plotting restaurant markers with popup details.
*   **`src/components/food/DishEditor.tsx`**: Itemized food item editor for rating specific dishes.
*   **`src/components/food/ShareExperienceModal.tsx`**: Social image generator utilizing `html2canvas` to capture styled culinary cards.
*   **`src/lib/food-service.ts`**: Domain storage engine for culinary entries.

#### 3. Data & State Model
*   **Primary Entities:** `DiningExperience`, `DishItem`, `DiningRecommendation` (`src/types/food.ts`)
*   **Storage Key:** `reimburse_dining_experiences`

#### 4. Native & Hardware Dependencies
*   **Leaflet / OpenStreetMap**: Web map tile rendering.
*   **`html2canvas`**: DOM-to-Image rendering for social card sharing.

---

### Module 7: Media Watchlist & OMDb Catalog

#### 1. Purpose & Scope
An entertainment media tracker for cataloging movies, TV shows, and anime. Users can track watchlist status (Want to Watch, Watching, Completed), rate titles, record friend recommendations, and automatically enrich media records with posters, IMDb scores, and plot summaries via the OMDb API.

#### 2. Key Components & Code Architecture
*   **`src/components/media/MediaDashboard.tsx`**: Central media workspace featuring grid views, platform tags (Netflix, Prime, Cinema), status filters, and search.
*   **`src/components/media/MediaEntryForm.tsx`**: Modal for creating media entries with automatic OMDb title search & auto-fill.
*   **`src/components/media/MediaDetailModal.tsx`**: Modal displaying plot summaries, cast lists, IMDb scores, and recommendation notes.
*   **`src/components/media/ManageListsModal.tsx`**: Custom user list manager (e.g., "Weekend Binge", "Sci-Fi Favorites").
*   **`src/lib/omdb-service.ts`**: API client communicating with OMDb (`https://www.omdbapi.com/`) to fetch movie metadata and posters using `VITE_OMDB_API_KEY`.
*   **`src/lib/media-service.ts`**: Storage and filtering service for media catalog items.

#### 3. Data & State Model
*   **Primary Entities:** `MediaItem`, `Recommendation` (`src/types/media.ts`)
*   **Storage Keys:** `reimburse_media_items`, `reimburse_media_lists`

#### 4. Native & Hardware Dependencies
*   **OMDb Web API**: Online movie metadata retrieval.

---

### Module 8: Peer-to-Peer Bill Splitting & Reminders

#### 1. Purpose & Scope
Handles shared group finances, apartment bills, and friend debts. Supports equal and custom bill splits among contacts, maintains net balance tallies (who owes whom), tracks partial settlements, generates UPI payment QR codes, and schedules local device reminder notifications.

#### 2. Key Components & Code Architecture
*   **`src/components/dashboard/SplitsModule.tsx`**: Main split dashboard showing total net balance, contacts who owe you, contacts you owe, and recent split entries.
*   **`src/components/split/SplitBillSection.tsx`**: Sub-form integrated into expense creation for selecting split participants and calculating shares.
*   **`src/components/split/ContactSelector.tsx` & `FriendSearchSelector.tsx`**: Contact picker UI with avatar icons and instant search.
*   **`src/components/nfc/ContactlessExchangeModal.tsx`**: Contact exchange modal for sharing split details.
*   **`src/lib/contact-service.ts`**: Offline contact directory manager.
*   **`src/lib/split-reminders.ts`**: Reminder scheduling service using `@capacitor/local-notifications`.

#### 3. Data & State Model
*   **Primary Entities:** `Contact`, `ExpenseSplit`, `SplitMember` (`src/types/split.ts`)
*   **Storage Keys:** `reimburse_contacts`, `reimburse_splits`

#### 4. Native & Hardware Dependencies
*   **`@capacitor/local-notifications`**: Schedules native OS push notifications for payment reminders.

---

### Module 9: Analytics & Financial Reports

#### 1. Purpose & Scope
Provides financial visualization and spending insights. Renders monthly expense trends, category distribution rings, top merchant lists, budget progress indicators, and stat cards.

#### 2. Key Components & Code Architecture
*   **`src/components/dashboard/AnalyticsModule.tsx`**: Main analytics page compiling spending charts, category breakdowns, and month-over-month comparisons.
*   **`src/components/analytics-charts.tsx`**: Recharts visual engine rendering responsive Bar, Line, and Area charts.
*   **`src/components/category-rings.tsx`**: Custom SVG circular ring progress visualizer displaying category budget saturation.
*   **`src/components/monthly-summary.tsx`**: High-level statistical breakdown showing total spending, average daily spend, and reimbursable percentage.
*   **`src/components/stat-card.tsx`**: Reusable metric widget displaying key figures with percentage trend indicators.

#### 3. Data & State Model
*   Calculated dynamically from `useTransactionStore` in-memory state.

#### 4. Native & Hardware Dependencies
*   None (Pure React SVG/Recharts rendering).

---

### Module 10: Security, Theme Engine & Data Storage

#### 1. Purpose & Scope
The core platform infrastructure layer responsible for security, visual customization, and cloud backup. Includes Capgo hardware biometric authentication, dynamic theme palette engine, multi-step onboarding wizard, haptic feedback, and Google Drive OAuth2 backup/restore.

#### 2. Key Components & Code Architecture
*   **`src/components/biometric-lock.tsx` & `src/lib/biometrics.ts`**: Hardware fingerprint / Face ID unlock controller with custom 4-digit PIN fallback.
*   **`src/components/ThemeEngine.tsx` & `src/hooks/useTheme.ts`**: Dynamic visual palette controller applying HSL CSS variable themes (Obsidian Dark, OLED Pure Black, Neon Cyberpunk, Slate).
*   **`src/components/onboarding.tsx`**: First-launch onboarding wizard introducing app capabilities and storage security.
*   **`src/components/splash-screen.tsx`**: Animated startup branding component.
*   **`src/lib/google-drive.ts`**: Google OAuth2 implicit token client that packages app state into `BuxmanBackup.json` and syncs with the user's private Google Drive application folder.
*   **`src/lib/storage-engine.ts`**: Dual-layer storage engine bridging browser `localStorage` with native Capacitor `Preferences`.
*   **`src/lib/haptics.ts`**: Tactile feedback manager using `@capacitor/haptics`.
*   **`src/lib/recurring.ts`**: Manager for recurring expenses and metadata persistence.

#### 3. Data & State Model
*   **Primary Entity:** `ApplicationMeta` (`onboardingDone`, `biometricEnabled`, `theme`, `lockTimeout`)
*   **Storage Keys:** `reimburse_meta`, `reimburse_theme`

#### 4. Native & Hardware Dependencies
*   **`@capgo/capacitor-native-biometric`**: Hardware biometrics.
*   **`@capacitor/preferences`**: Native OS key-value storage.
*   **`@capacitor/haptics`**: Device vibration motor.
*   **Google Drive REST API v3**: Cloud backup.

---

### Module 11: Developer Diagnostics & Debugging Engine

#### 1. Purpose & Scope
A hidden developer dashboard for inspecting native background logs, testing bank SMS parsing regex rules, simulating transactional notifications, and verifying Android overlay draw height settings.

#### 2. Key Components & Code Architecture
*   **`src/pages/Diagnostics.tsx`**: Hidden developer interface route accessible via triple-tapping the logo icon on the home header.
*   **Features:**
    *   *Notification Simulator:* Input test bank SMS messages to verify parsing outputs.
    *   *Native Log Console:* Stream live logs emitted by the native `FinancialNotification` Java service.
    *   *Overlay & Battery Testing:* Test Android `WindowManager` draw-over-apps overlay and review device-specific battery optimization settings (MIUI, OneUI, OxygenOS).

#### 3. Data & State Model
*   **Storage Key:** `reimburse_diag_logs`

#### 4. Native & Hardware Dependencies
*   Capacitor Native Event Bridge.


---

## Recent Updates (December 2026)

- **Native SQLite Storage (`src/lib/sqlite-storage.ts`, `src/lib/storage-engine.ts`)**: Heavy/relational datasets (`reimburse_expenses_v2`, `transaction-storage`, `gym`, `media`) are persisted in native SQLite (`@capacitor-community/sqlite`) with `heavy_kv` and indexed `expenses` tables, hydrated into memory at startup. Lightweight settings and theme remain in `Capacitor Preferences`.
- **Settings & Integrations (`src/components/settings/`)**:
  - **OMDb API (`OmdbSettingsModule.tsx`)**: Moved out of Data & Backup into its own **OMDb API** row under **Integrations**.
  - **1-Tap Spotify & Google Drive**: Removed developer Client ID configuration forms from the UI (`SpotifySettingsModule.tsx`, `DataManagementModule.tsx`); Client IDs are bundled via `.env` (`VITE_SPOTIFY_CLIENT_ID`, `VITE_GOOGLE_DRIVE_CLIENT_ID`) so users simply tap **Connect**.
- **GitHub Pages Site (`docs/index.html`, `docs/privacy.html`, `docs/terms.html`)**: Static landing page, Privacy Policy, and Terms of Service matching the Indigo Flow design system.
