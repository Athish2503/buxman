# Buxman (`pixel-reimburse`) — Architecture, UI & Design System

> Comprehensive reference for **Buxman** (`com.pixel.reimburse`): a mobile-first, local-first React + TypeScript + Tailwind CSS + Capacitor 8 Personal OS for expenses, reimbursements, bill splits, garage, trips, dining, gym, and media.

---

## 1. Shell & Navigation Architecture

Buxman uses a **4-Space Mobile Dock + Central Quick-Add FAB** architecture defined in [nav-config.ts](file:///d:/pixel-reimburse/src/lib/nav-config.ts) and orchestrated by [Index.tsx](file:///d:/pixel-reimburse/src/pages/Index.tsx).

### 1.1 Spaces & Sub-Modules

| Dock Space (`AppSpace`) | Label | Icon | Implementation | Contents |
| :--- | :--- | :--- | :--- | :--- |
| `home` | Home | `Home` | [DashboardModule.tsx](file:///d:/pixel-reimburse/src/components/dashboard/DashboardModule.tsx) | Hero spend card, quick actions, recent activity, dining/gym/watchlist highlights |
| `money` | Money | `Wallet` | [MoneySpace.tsx](file:///d:/pixel-reimburse/src/components/shell/MoneySpace.tsx) | Pinned `SegmentedControl` switching `ExpensesModule`, `ReimbursementsModule`, `SplitsModule`, `AnalyticsModule` |
| `life` | Life | `Sparkles` | [LifeSpace.tsx](file:///d:/pixel-reimburse/src/components/shell/LifeSpace.tsx) | Module launcher cards opening `FullScreenSheet` for `GarageModule`, `TripsModule`, `DiningDashboard`, `GymDashboard`, `MediaDashboard` |
| `you` | You | `User` | [settings-page.tsx](file:///d:/pixel-reimburse/src/components/settings-page.tsx) | Profile, appearance/theme, budgets, categories, security, SMS/smart features, data export |

- **Floating Mobile Dock ([MobileDock.tsx](file:///d:/pixel-reimburse/src/components/shell/MobileDock.tsx)):** Fixed pill (`max-w-[410px]`, `h-16`, `rounded-dock`, `backdrop-blur-xl`) positioned above `var(--safe-area-bottom)` with 2 left tabs (`Home`, `Money`), central `fabSlot` ([FloatingAddMenu.tsx](file:///d:/pixel-reimburse/src/components/floating-add-menu.tsx)), and 2 right tabs (`Life`, `You`). Automatically hides on downward scroll via `Screen`'s `onScrollDirection` callback and dims when the FAB menu opens.
- **Legacy Tab Compatibility:** `resolveLegacyTab(tab)` in [nav-config.ts](file:///d:/pixel-reimburse/src/lib/nav-config.ts) maps legacy 11-tab IDs (`dashboard`, `expenses`, `reimbursements`, `splits`, `analytics`, `vehicle`, `trips`, `food`, `gym`, `media`, `settings`) to `(space, moneyTab, lifeModule)` so deep links and `app-navigate` events continue to work.
- **App-Level Guards & Overlays ([Index.tsx](file:///d:/pixel-reimburse/src/pages/Index.tsx)):**
  - `BiometricLock` ([biometric-lock.tsx](file:///d:/pixel-reimburse/src/components/biometric-lock.tsx)) — app lock via `@capgo/capacitor-native-biometric`
  - `PermissionGuard` ([permission-guard.tsx](file:///d:/pixel-reimburse/src/components/permission-guard.tsx)) — runtime permission checks
  - `SMSExpenseNudge` ([sms-expense-nudge.tsx](file:///d:/pixel-reimburse/src/components/sms-expense-nudge.tsx)) — detected bank/UPI SMS transaction prompts
  - `GlobalLiveWorkoutBar` ([GlobalLiveWorkoutBar.tsx](file:///d:/pixel-reimburse/src/components/gym/GlobalLiveWorkoutBar.tsx)) — persistent mini-bar during active gym sessions
  - **Android Hardware Back Stack:** `useBackHandler` ([useBackHandler.ts](file:///d:/pixel-reimburse/src/components/ui/m/useBackHandler.ts)) pops open sheets/full-screen modules first, then returns non-`home` spaces to `home`, then exits on `home`.

---

## 2. Design System: "Indigo Flow 2.0"

All design tokens live in [index.css](file:///d:/pixel-reimburse/src/index.css) and [tailwind.config.ts](file:///d:/pixel-reimburse/tailwind.config.ts).

### 2.1 Color Palette (Light, Dark & True Black OLED)

#### Core Surfaces & Text
| Token | Light (`:root` / `.light`) | Dark (`.dark`) | True Black (`.dark.true-black`) | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `--background` | `240 20% 97%` (`#F5F5F8`) | `240 18% 7%` (`#111116`) | `0 0% 0%` (`#000000`) | App canvas |
| `--surface-1` / `--card` | `0 0% 100%` (`#FFFFFF`) | `240 14% 14%` (`#1E1E28`) | `240 14% 8%` (`#121218`) | Primary cards & sheets |
| `--surface-2` / `--muted` | `240 17% 95%` (`#F0F0F4`) | `240 15% 11%` (`#181820`) | `240 14% 12%` (`#1A1A22`) | Nested wells, segmented tabs |
| `--surface-3` | `240 16% 92%` (`#E7E7EE`) | `240 14% 18%` (`#272734`) | `240 14% 16%` (`#23232E`) | Hover/elevated wells |
| `--surface-4` | `240 14% 88%` (`#DCDCE5`) | `240 14% 22%` (`#303040`) | `240 14% 20%` (`#2C2C3A`) | Strong surface contrast |
| `--foreground` | `240 11% 16%` (`#24242D`) | `240 25% 96%` (`#F3F3F8`) | Inherits `.dark` | Primary text |
| `--muted-foreground` | `240 6% 43%` (`#676773`) | `240 10% 66%` (`#9F9FB2`) | Inherits `.dark` | Secondary text |
| `--subtle-foreground` | `240 7% 54%` (`#818190`) | `240 8% 54%` (`#808093`) | Inherits `.dark` | Captions, axis labels |
| `--border` | `240 16% 93%` (`#EBEBF0`) | `240 13% 20%` (`#2D2D3A`) | Inherits `.dark` | Hairline borders |
| `--border-strong` | `240 14% 86%` (`#D7D7E0`) | `240 13% 27%` (`#3C3C4E`) | Inherits `.dark` | Active/focus borders |
| `--scrim` | `rgba(17, 17, 22, 0.45)` | `rgba(0, 0, 0, 0.6)` | Inherits `.dark` | Sheet/gesture backdrop |

#### Brand, Containers & Hero Gradient
| Token | Light | Dark | Usage |
| :--- | :--- | :--- | :--- |
| `--primary` | `239 76% 62%` (`#5659E8`) | `239 80% 67%` (`#686AF0`) | Primary CTAs, active indicators |
| `--primary-hover` | `239 70% 55%` (`#4447DF`) | `239 76% 62%` (`#5659E8`) | Hover/pressed primary |
| `--primary-deep` | `239 53% 46%` (`#383BB5`) | `239 53% 46%` (`#383BB5`) | High-contrast accent |
| `--primary-container` | `238 85% 95%` (`#E6E7FD`) | `239 33% 22%` (`#25264A`) | Tonal pills, active dock pill, icon badges |
| `--on-primary-container` | `238 54% 37%` (`#2B2D8F`) | `239 86% 89%` (`#C9CAFB`) | Text/icons on `--primary-container` |
| `--hero-surface` | `linear-gradient(135deg, #4346C8 0%, #5659E8 55%, #7374F0 100%)` | Same | `HeroCard` & Quick-Add FAB |

#### Financial Status & Module Identity Colors
| Semantic / Module | Light | Dark | Token / Usage |
| :--- | :--- | :--- | :--- |
| **Success / Approved** | `#36A66B` (`148 51% 43%`) | `#34C278` (`148 58% 48%`) | `--success` |
| **Warning / Pending** | `#E3A440` (`37 74% 57%`) | `#F39B2B` (`33 90% 56%`) | `--warning` |
| **Destructive / Rejected** | `#DC6666` (`0 63% 63%`) | `#E06666` (`0 68% 64%`) | `--destructive` |
| **Info** | `#5F8FDB` (`217 63% 62%`) | `#6B9AE3` (`217 70% 66%`) | `--info` |
| **Mint / Splits** | `#39AFA1` (`173 51% 45%`) | `173 51% 50%` | `--mint`, `--module-splits` |
| **Finance / Gym** | `#5659E8` | `#686AF0` | `--module-finance`, `--module-gym` |
| **Garage** | `#657FAD` (`218 31% 54%`) | — | `--module-garage` |
| **Trips** | `#479BCB` (`202 56% 54%`) | — | `--module-trips` |
| **Dining** | `#E9A13B` (`35 80% 57%`) | — | `--module-dining` |
| **Watchlist** | `#9255D8` (`268 63% 59%`) | — | `--module-watchlist` |

### 2.2 Theme Engine, Transitions & Persistence

- **[useTheme.ts](file:///d:/pixel-reimburse/src/hooks/useTheme.ts):**
  - Supports `ThemePreference` (`'dark' | 'light' | 'system'`) and `trueBlack` OLED toggle.
  - Persists `reimburse_theme` and `reimburse_true_black` via `storageEngine` (`localStorage` + native `@capacitor/preferences` mirror) and syncs `<meta name="theme-color">`.
  - **`runThemeTransition(origin, applyChange)`:** Uses the **View Transitions API** (`document.startViewTransition` + `flushSync`) to animate a circular `clipPath` reveal (`0px` → `endRadius` over `460ms` `cubic-bezier(0.22, 1, 0.36, 1)`) radiating from the user's tap coordinates, with automatic fallback under `prefers-reduced-motion` or unsupported browsers.
- **[ThemeEngine.tsx](file:///d:/pixel-reimburse/src/components/ThemeEngine.tsx):** Side-effect component listening to `settings-updated`, `storage-hydrated`, and root `class` mutations to convert custom `settings.accentColor` hex values into `--primary`, `--ring`, `--primary-hover`, and `--primary-light` HSL tokens.

### 2.3 Typography, Spacing & Radii

- **Fonts:** `Plus Jakarta Sans` (display/headings), `Inter` (UI/body), `JetBrains Mono` (`.tabular-nums` currency/metrics).
- **Type Scale (`src/index.css`):**
  - `.type-hero` (`40px / 44px`, `700`, `-0.03em`)
  - `.type-title-l` (`28px / 34px`, `700`, `-0.025em`)
  - `.type-title-m` (`20px / 26px`, `600`, `-0.015em`)
  - `.type-title-s` (`17px / 22px`, `600`, `-0.01em`)
  - `.type-body` (`15px / 22px`, `400`)
  - `.type-label` (`13px / 18px`, `500`)
  - `.type-micro` (`11px / 14px`, `500`)
- **Radii (`tailwind.config.ts` & `src/index.css`):**
  - `rounded-card`: `24px` | `rounded-tile`: `16px` | `rounded-input`: `14px` | `rounded-sheet`: `28px` (top corners) | `rounded-dock`: `28px`
- **Safe Areas:** `--safe-area-top/bottom/left/right` combine `--native-safe-area-*` (Capacitor bridge) with `env(safe-area-inset-*)`.

---

## 3. Mobile UI Primitives (`src/components/ui/m/`)

Exported from [index.ts](file:///d:/pixel-reimburse/src/components/ui/m/index.ts):

| Primitive | File | Purpose & Design |
| :--- | :--- | :--- |
| `Screen` | [Screen.tsx](file:///d:/pixel-reimburse/src/components/ui/m/Screen.tsx) | Full-height (`min-h-[100dvh]`) scroll container with `LargeTitleHeader`, optional `pinned` slot (e.g. `SegmentedControl`), dock clearance, and scroll-direction reporting |
| `LargeTitleHeader` | [LargeTitleHeader.tsx](file:///d:/pixel-reimburse/src/components/ui/m/LargeTitleHeader.tsx) | Collapsing mobile large title with safe-area top padding, optional back button, and trailing actions |
| `Card`, `HeroCard`, `SectionHeader`, `ListRow` | [Card.tsx](file:///d:/pixel-reimburse/src/components/ui/m/Card.tsx) | `Card` (`surface-1` / `surface-2` / `primary-container`, `rounded-card`), `HeroCard` (`bg-hero-surface` + `shadow-glow`), `SectionHeader` (`48px` tap target action), `ListRow` (icon badge, title/subtitle, mono amount, status dot, swipe left/right) |
| `Sheet` | [Sheet.tsx](file:///d:/pixel-reimburse/src/components/ui/m/Sheet.tsx) | Bottom drawer (`rounded-sheet`, drag-to-dismiss, scrim backdrop, `useBackHandler` integration) |
| `FullScreenSheet` | [FullScreenSheet.tsx](file:///d:/pixel-reimburse/src/components/ui/m/FullScreenSheet.tsx) | Full-screen modal sheet for multi-field/multi-step forms and `LifeSpace` modules (`headerRight`, sticky `footer`, `useBackHandler`) |
| `SegmentedControl` | [SegmentedControl.tsx](file:///d:/pixel-reimburse/src/components/ui/m/SegmentedControl.tsx) | Animated pill switcher (`layoutId` spring indicator) used in `MoneySpace` and sub-views |
| `Chip`, `ChipRow` | [Chip.tsx](file:///d:/pixel-reimburse/src/components/ui/m/Chip.tsx) | Horizontal scrollable filter/selector pills |
| `AmountInput`, `Numpad` | [AmountInput.tsx](file:///d:/pixel-reimburse/src/components/ui/m/AmountInput.tsx) | Large tabular currency input paired with an optional custom mobile numeric keypad |
| `FormField`, `MobileInput` | [FormField.tsx](file:///d:/pixel-reimburse/src/components/ui/m/FormField.tsx) | Label + error wrapper and `rounded-input` (`14px`) touch-friendly inputs (`min-h-[48px]`) |
| `Stepper`, `RatingInput` | [Stepper.tsx](file:///d:/pixel-reimburse/src/components/ui/m/Stepper.tsx), [RatingInput.tsx](file:///d:/pixel-reimburse/src/components/ui/m/RatingInput.tsx) | Increment/decrement controls and star rating selectors |
| `StatTile`, `EmptyState`, `Skeleton` | [StatTile.tsx](file:///d:/pixel-reimburse/src/components/ui/m/StatTile.tsx), [EmptyState.tsx](file:///d:/pixel-reimburse/src/components/ui/m/EmptyState.tsx), [Skeleton.tsx](file:///d:/pixel-reimburse/src/components/ui/m/Skeleton.tsx) | KPI summary tiles, empty state prompts with CTAs, and loading placeholders |
| `useBackHandler` | [useBackHandler.ts](file:///d:/pixel-reimburse/src/components/ui/m/useBackHandler.ts) | LIFO hardware back button stack for Capacitor Android |

---

## 4. Interaction Components & Gestures

- **Quick-Add FAB & Radial Gesture Arc ([floating-add-menu.tsx](file:///d:/pixel-reimburse/src/components/floating-add-menu.tsx)):**
  - **Tap:** Opens a bottom `Sheet` listing enabled quick actions (`Expense`, `Wallet` camera snap, `Fuel`, `Dining`, `Watchlist`, `Workout`).
  - **Hold & Drag (`> 220ms` or `> 12px` drag):** Opens a full-screen portal radial arc centered on `fabRef.getBoundingClientRect()`. Arc buttons use `-ml-6 -mt-6` centering (avoiding Framer Motion `x`/`y` transform collisions with Tailwind `-translate-*`) and trigger `haptics.selection()` on hover/release.
- **Swipeable Expense & List Rows ([expense-item.tsx](file:///d:/pixel-reimburse/src/components/expense-item.tsx), [Card.tsx](file:///d:/pixel-reimburse/src/components/ui/m/Card.tsx)):**
  - `ListRow` and `ExpenseItem` support Framer Motion horizontal drag gestures (`threshold = 100px`) with dynamic background reveal (`Approve` / `Reimbursed` for claims, `Update` / `Delete` for standard expenses) and haptic feedback.
- **Voice-to-Expense ([voice-input.tsx](file:///d:/pixel-reimburse/src/components/voice-input.tsx)):**
  - Uses `SpeechRecognition` / `webkitSpeechRecognition` (`en-IN`, `continuous: true`, `interimResults: true`) with runtime mic permission checks, `isListeningRef` 4s silence auto-stop, and accumulated `transcriptRef` parsing via `nlpEngine.parse()`.
- **Pull-to-Refresh ([pull-to-refresh.tsx](file:///d:/pixel-reimburse/src/components/pull-to-refresh.tsx)):** Touch pull gesture to re-sync local state and pending transactions.

---

## 5. Form Design & Input Flows

| Form | Container | Key Capabilities |
| :--- | :--- | :--- |
| [expense-form.tsx](file:///d:/pixel-reimburse/src/components/expense-form.tsx) | `FullScreenSheet` | `AmountInput` + `Numpad`, `VoiceInput` NLP prefill, Tesseract OCR receipt scan, `localIntelligence` category prediction, recurring vendor suggestions, `SplitBillSection` (`equal` / `exact` / `percentage`), trip linking, reimbursement toggle |
| [DiningEntryForm.tsx](file:///d:/pixel-reimburse/src/components/food/DiningEntryForm.tsx) | 3-step `FullScreenSheet` | Step 1 (Restaurant, cuisine chips, price tier, `LocationPicker`), Step 2 (`DishEditor` with liked/neutral/not-recommended status, notes, price, photos), Step 3 (`RatingInput` + review notes), plus **Scan Bill** in `headerRight` |
| [vehicle-log-form.tsx](file:///d:/pixel-reimburse/src/components/vehicle-log-form.tsx) | `FullScreenSheet` / `Sheet` | Odometer, fuel volume/price, automatic km/L economy calculation, optional expense creation |
| [GymEntryForm.tsx](file:///d:/pixel-reimburse/src/components/gym/GymEntryForm.tsx) | `FullScreenSheet` | Routine selection, `ActiveWorkoutLogger`, sets/reps/weight, `MuscleHeatmap` |
| [MediaEntryForm.tsx](file:///d:/pixel-reimburse/src/components/media/MediaEntryForm.tsx) | `FullScreenSheet` | OMDB lookup (`omdb-service.ts`), platform/status/rating tracking |

---

## 6. List Cards & Module Views

- **Finance (`ExpensesModule`, `ReimbursementsModule`, `SplitsModule`):** Built on `Card`, `StatTile`, and `ListRow` (`40px` tinted category icon chip, title + vendor/date subtitle, right-aligned `.tabular-nums` amount, and semantic status dot).
- **Dining (`DiningDashboard`, [ExperienceCard.tsx](file:///d:/pixel-reimburse/src/components/food/ExperienceCard.tsx), [RecommendationCard.tsx](file:///d:/pixel-reimburse/src/components/food/RecommendationCard.tsx)):** Expandable restaurant visit cards with dish sentiment badges, `CulinaryMap` (Leaflet), `ShareExperienceModal` (exportable visual cards), and **Snap Bill** OCR entry in the Dining header.
- **Garage (`GarageModule`):** Frosted `.garage-glass` telemetry cards, fuel economy charts, and maintenance reminders.
- **Gym (`GymDashboard`):** Weekly streak tracker, `MuscleHeatmap`, `ProgressPhotoGallery`, and `WorkoutShareCard`.
- **Watchlist (`MediaDashboard`):** Poster cards with platform badges (`platformConfig.tsx`), `to_watch` / `watched` filters, and `MediaDetailModal`.

---

## 7. Local-First Intelligence, OCR & Data Layer

### 7.1 Hybrid Storage & Event Bus
- **[storage-engine.ts](file:///d:/pixel-reimburse/src/lib/storage-engine.ts):** Synchronous `localStorage` cache mirrored asynchronously to Capacitor `Preferences` on native Android/iOS. Hydrates on boot and dispatches `storage-hydrated`.
- **Window Event Bus:** Modules stay decoupled via `window.CustomEvent` notifications (`expenses-updated`, `settings-updated`, `theme-changed`, `dining-updated`, `dining-recommendations-updated`, `trigger-add-menu`, `start-live-workout`, `app-navigate`).

### 7.2 Offline AI, NLP & OCR
- **[intelligence.ts](file:///d:/pixel-reimburse/src/lib/intelligence.ts) (`localIntelligence`):** Matches vendor history (`e.vendor`) and keyword rules mapped directly to `categoryService` IDs (`meals`, `travel`, `fuel`, `lodging`, `supplies`, `communication`, `healthcare`, `entertainment`, `home`, `clothing`, `other`), plus recurring detection and spending forecasts.
- **[nlp-engine.ts](file:///d:/pixel-reimburse/src/lib/nlp-engine.ts) (`nlpEngine`):** Extracts amounts (numeric, `k`-notation, Indian/English worded numbers), relative/weekday dates, vendors, payers, equal bill splits, and delegates category fallback to `localIntelligence`.
- **[ocr-service.ts](file:///d:/pixel-reimburse/src/lib/ocr-service.ts) (`ocrService`):** Offline `tesseract.js` v7 Wasm OCR providing:
  - `scanReceipt` / `parseRawText` — vendor, date, comma-aware total amount, tax/GST (excluding `GSTIN`/`FSSAI` IDs), and predicted category.
  - `scanRestaurantReceipt` / `parseRestaurantReceipt` — extracts restaurant name, visit date, address, inferred cuisine & `PriceRange`, total/tax, and itemized dishes (`name`, `qty`, `unitPrice`, `price`) to prefill `DiningEntryForm` directly from **Snap Bill** / **Scan Bill**.
- **[sms-parser.ts](file:///d:/pixel-reimburse/src/lib/sms-parser.ts) & [sms-inbox-scanner.ts](file:///d:/pixel-reimburse/src/lib/sms-inbox-scanner.ts):** Offline regex parser for Indian bank/UPI debit alerts.
