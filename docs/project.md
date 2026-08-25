# 🛠️ Pixel Reimburse (Buxman) - Project & Developer Guide

---

## 1. Project Overview & Quick Reference

*   **Repository Name:** `pixel-reimburse` (Buxman)
*   **Primary Framework:** React 18 + TypeScript + Vite
*   **Hybrid Native Framework:** Capacitor 8
*   **Styling Engine:** Tailwind CSS + Shadcn UI (Radix Primitives)
*   **State Management:** Zustand + React Hooks + Custom Storage Engine
*   **Primary License:** MIT License

---

## 2. Directory Structure Map

```text
pixel-reimburse/
├── .agents/                   # Workspace custom skills and rules
├── android/                   # Native Android Studio Project (Gradle, Java/Kotlin)
├── assets/                    # Graphic branding resources and logos
├── docs/                      # Technical Documentation Suite
│   ├── scope.md               # System Scope & Boundaries Document
│   ├── prd.md                 # Product Requirements Document
│   ├── design.md              # System Architecture & Design Specification
│   └── project.md             # Developer & Maintenance Guide (This File)
├── public/                    # Static Web Assets (Favicons, Web App Manifest)
├── src/                       # Application Source Code
│   ├── components/            # UI Components & Specialized Modules
│   │   ├── dashboard/         # Dashboard Widgets (Analytics, Splits, Trips, Garage)
│   │   ├── food/              # Culinary Map, Dining Dashboard, Dish Editor
│   │   ├── gym/               # Gym Workout Logger & Exercise Library
│   │   ├── media/             # Watchlist Dashboard & Platform Configs
│   │   ├── nfc/               # Contactless Exchange Modal
│   │   ├── settings/          # App Settings & Preference Panels
│   │   ├── split/             # Bill Splitter, Contact Selector
│   │   ├── trips/             # Multi-day Trip Detail Views
│   │   ├── ui/                # Shadcn Custom Components (Button, Dialog, Sheet, Toast, etc.)
│   │   ├── vehicle/           # Garage Pro Roadway Timeline, Fuel Stop Sheets
│   │   ├── biometric-lock.tsx # Hardware Biometric Guard Overlay
│   │   ├── expense-form.tsx   # Transaction Creation & Edit Modal
│   │   ├── expense-list.tsx   # Itemized Transaction Feed & Filters
│   │   ├── onboarding.tsx     # First-Launch Guided Onboarding Wizard
│   │   ├── receipt-wallet.tsx # Receipt Photo Gallery & Storage
│   │   ├── splash-screen.tsx  # Animated Startup Splash Component
│   │   └── ThemeEngine.tsx    # Dynamic CSS Variable Injector
│   ├── hooks/                 # React Custom Hooks
│   │   ├── use-mobile.tsx     # Mobile Viewport Breakpoint Detector
│   │   ├── use-toast.ts       # Toast Notification Controller
│   │   ├── useLongPress.ts    # Long-press Touch Event Handler
│   │   ├── useTheme.ts        # Active Visual Theme Controller
│   │   └── useTransactionListener.ts # Native SMS / Notification Listener Hook
│   ├── lib/                   # Business Logic & Infrastructure Services
│   │   ├── audio.ts           # Speech Synthesis & Audio Feedback
│   │   ├── biometrics.ts      # Native Hardware Biometric Bridge
│   │   ├── categories.ts     # Category Data Definitions & Icons
│   │   ├── google-drive.ts    # Google OAuth2 Cloud Sync Engine
│   │   ├── nlp-engine.ts      # Offline Natural Language Expense Parser
│   │   ├── ocr-service.ts     # Tesseract.js WebAssembly OCR Scan Engine
│   │   ├── omdb-service.ts    # OMDb API Movie Metadata Client
│   │   ├── pdf-generator.ts   # jsPDF Invoice & Payment QR Code Generator
│   │   ├── permissions.ts    # Platform Permission Manager
│   │   ├── sms-parser.ts      # Indian Bank Transaction SMS Parser Rules
│   │   ├── storage-engine.ts  # Dual-Sync Memory & Native Storage Engine
│   │   └── useTransactionStore.ts # Centralized Zustand Expense Store
│   ├── pages/                 # Main Top-Level Application Routes
│   │   ├── Index.tsx          # Main Workspace Page Layout
│   │   ├── Diagnostics.tsx    # Hidden Developer Debug Dashboard
│   │   └── NotFound.tsx       # 404 Route Fallback
│   ├── types/                 # Shared TypeScript Type Interfaces
│   │   ├── expense.ts         # Expense, Category, Payment Types
│   │   ├── food.ts            # Dining & Culinary Types
│   │   ├── gym.ts             # Gym & Workout Types
│   │   ├── media.ts           # Media Watchlist Types
│   │   ├── modules.ts         # Vehicle & Fuel Log Types
│   │   └── split.ts           # Split & Contact Types
│   ├── App.tsx                # React Router & Core Provider Shell
│   └── main.tsx               # Application DOM Entry Point
├── capacitor.config.ts        # Capacitor Hybrid App Configuration
├── components.json            # Shadcn UI CLI Configuration
├── package.json               # Node Package Dependencies & Build Scripts
├── tailwind.config.ts         # Tailwind CSS Visual Theme Tokens & Keyframes
├── tsconfig.json              # TypeScript Compiler Rules
└── vite.config.ts             # Vite Bundler Plugins & Path Aliases
```

---

## 3. Technology Stack Reference

| Layer | Technology | Package Version | Description |
| :--- | :--- | :--- | :--- |
| **Core UI** | React | `^18.3.1` | Declarative component library |
| **Language** | TypeScript | `^5.8.3` | Type-safe JavaScript compiler |
| **Bundler** | Vite | `^5.4.19` | Next-generation ultra-fast frontend tooling |
| **Hybrid Shell** | Capacitor Core | `^8.3.1` | Native iOS and Android runtime container |
| **Styling** | Tailwind CSS | `^3.4.17` | Utility-first CSS framework |
| **UI Components** | Radix UI | Various | Accessible unstyled UI primitives |
| **Icons** | Lucide React | `^0.462.0` | Modern, clean open-source icon set |
| **Animations** | Framer Motion | `^12.38.0` | Production-ready motion engine |
| **Charts** | Recharts | `^2.15.4` | Composability-driven data visualization |
| **PDF Generation** | jsPDF | `^3.0.1` | Client-side document PDF builder |
| **HTML Canvas** | html2canvas | `^1.4.1` | DOM element to canvas snapshot renderer |
| **QR Codes** | qrcode | `^1.5.4` | QR Code generator for UPI payment links |
| **Offline OCR** | Tesseract.js | `^7.0.0` | WebAssembly-based optical character recognition |
| **Maps** | Leaflet | `^1.9.4` | Mobile-friendly interactive map renderer |
| **Native Biometrics** | Capgo Biometrics | `^8.4.2` | Native fingerprint and FaceID bridge |

---

## 4. Local Development Setup

### 4.1 Environment Prerequisites
Ensure your local machine has the following tools installed:
*   **Node.js**: v18.0.0 or higher (or **Bun** v1.0+)
*   **Git**
*   *(For Mobile Builds)* **Android Studio** with Android SDK 34+ / **Xcode** 15+ (macOS)

### 4.2 Installation & Startup
```bash
# 1. Clone the repository
git clone https://github.com/Athish2503/pixel-reimburse.git
cd pixel-reimburse

# 2. Install dependencies (npm or bun)
npm install
# or
bun install

# 3. Configure environment variables
cp .env.example .env
```

Open `.env` in your editor and supply the OMDb API key for media watchlist metadata lookup:
```env
VITE_OMDB_API_KEY=YOUR_OMDB_API_KEY_HERE
```

### 4.3 Launch Development Server
```bash
npm run dev
```
Navigate your browser to `http://localhost:5173`.

---

## 5. Build & Production Workflows

### 5.1 Compiling Web App (Vite)
To generate production-optimized web bundles inside `dist/`:
```bash
npm run build
```

To preview the compiled production build locally:
```bash
npm run preview
```

---

## 6. Mobile Native Build Workflows (Capacitor)

### 6.1 Syncing Web Code with Native Mobile Shells
Whenever changes are made to `src/` or `package.json`, compile the web assets and sync Capacitor plugins:
```bash
# Build web dist and sync native platforms
npm run build
npx cap sync
```

### 6.2 Generating Native Icons & Splash Screens
Use Capacitor Assets to automatically generate Android and iOS app icons and launch screens:
```bash
npx @capacitor/assets generate --iconBackgroundColor '#0A0B10' --splashBackgroundColor '#0A0B10'
```

### 6.3 Opening Native IDEs
```bash
# Open Android Studio Project
npx cap open android

# Open Xcode Project (macOS only)
npx cap open ios
```

From Android Studio or Xcode, press **Run** to launch Pixel Reimburse on a physical connected device or emulator.

---

## 7. Developer Diagnostics & Hidden Features

> [!TIP]
> **Accessing the System Diagnostics Dashboard:**
> 1. Launch Pixel Reimburse.
> 2. Locate the logo icon in the top header on the main home tab.
> 3. **Triple-tap** the logo in rapid succession.
> 4. A success haptic vibration will trigger, navigating the app to `/diagnostics`.

### Diagnostics Dashboard Capabilities (`src/pages/Diagnostics.tsx`)
*   **SMS & Notification Simulator:** Test natural language bank SMS parsing rules by pasting sample transactional text.
*   **Native Log Inspector:** View un-truncated output from the native Android `FinancialNotification` background listener.
*   **Overlay & Permission Verification:** Test floating overlay drawing height, test draw-over-apps permissions, and adjust battery optimization guidance for Xiaomi (MIUI), Samsung (OneUI), and OnePlus (OxygenOS) devices.

---

## 8. Development & Maintenance Guidelines

1. **Local-First Data Integrity:** Never add remote API dependencies for core finance storage. Ensure all data mutations update `storageEngine`.
2. **Schema Safety:** When updating data interfaces in `src/types/`, write incremental migration handlers inside `src/lib/data-migration.ts` to prevent data loss for existing app users.
3. **Optimized Canvas Renders:** Keep PDF generation canvases under 2048x2048 pixels during `html2canvas` conversion to avoid mobile WebGL out-of-memory crashes on low-spec Android hardware.
