# Buxman (`pixel-reimburse`) — Modules, Interactions & Design System

> Comprehensive architecture, data-model, interaction, and design-system reference for **Buxman** (Personal OS for expenses, reimbursements, splits, garage, trips, dining, gym, and media).

---

## 1. Shell & Navigation Architecture

Buxman is a **mobile-first** React + TypeScript + Tailwind CSS + Capacitor 8 application (`com.pixel.reimburse`).

### Navigation Layout
Defined in [nav-config.ts](file:///d:/pixel-reimburse/src/lib/nav-config.ts) and rendered in [Index.tsx](file:///d:/pixel-reimburse/src/pages/Index.tsx):

| Group | Tab ID | Label | Icon (`lucide-react`) | Module Component |
| :--- | :--- | :--- | :--- | :--- |
| **Finance** | `dashboard` | Home | `LayoutDashboard` | [DashboardModule.tsx](file:///d:/pixel-reimburse/src/components/dashboard/DashboardModule.tsx) |
| | `expenses` | Expenses | `Receipt` | [ExpensesModule.tsx](file:///d:/pixel-reimburse/src/components/dashboard/ExpensesModule.tsx) |
| | `reimbursements` | Claims | `Briefcase` | [ReimbursementsModule.tsx](file:///d:/pixel-reimburse/src/components/dashboard/ReimbursementsModule.tsx) |
| | `splits` | Splits | `Users` | [SplitsModule.tsx](file:///d:/pixel-reimburse/src/components/dashboard/SplitsModule.tsx) |
| | `analytics` | Charts | `BarChart3` | [AnalyticsModule.tsx](file:///d:/pixel-reimburse/src/components/dashboard/AnalyticsModule.tsx) |
| **Personal OS** | `vehicle` | Garage | `Car` | [GarageModule.tsx](file:///d:/pixel-reimburse/src/components/dashboard/GarageModule.tsx) |
| | `trips` | Trips | `Plane` | [TripsModule.tsx](file:///d:/pixel-reimburse/src/components/dashboard/TripsModule.tsx) |
| | `food` | Dining | `Utensils` | [DiningDashboard.tsx](file:///d:/pixel-reimburse/src/components/food/DiningDashboard.tsx) |
| | `gym` | Gym | `Dumbbell` | [GymDashboard.tsx](file:///d:/pixel-reimburse/src/components/gym/GymDashboard.tsx) |
| | `media` | Watchlist | `Clapperboard` | [MediaDashboard.tsx](file:///d:/pixel-reimburse/src/components/media/MediaDashboard.tsx) |
| **System** | `settings` | Settings | `Settings` | [settings-page.tsx](file:///d:/pixel-reimburse/src/components/settings-page.tsx) |

- **Desktop (`sm+`):** Collapsible fixed sidebar (`w-64` expanded / `w-[72px]` collapsed, persisted in `buxman_sidebar_collapsed`) with grouped sections, active left-edge indigo indicator, quick `+` expense trigger, and theme toggle.
- **Mobile (`< sm`):** Floating **Liquid Glass Dock** (`.mobile-nav-bar`) pinned above `var(--safe-area-bottom)` with 2 left slots, 2 right slots, a central **Liquid Glass FAB** (`.liquid-glass-fab`), and a **More** sheet (`vaul` / drawer) for the remaining modules + **Sync SMS** shortcut.
- **Custom Tab Ordering:** Users can reorder `navOrder` in Settings; the first 4 items occupy the mobile dock's left/right slots.

---

## 2. Design System: "Indigo Flow"

All tokens live in [index.css](file:///d:/pixel-reimburse/src/index.css) and [tailwind.config.ts](file:///d:/pixel-reimburse/tailwind.config.ts).

### 2.1 Color Palette (Light & Dark)

#### Core Surfaces & Text
| Token | Light (`:root` / `.light`) | Dark (`.dark`) | Usage |
| :--- | :--- | :--- | :--- |
| `--background` | `240 20% 97%` (`#F5F5F8`) | `240 18% 7%` (`#111116`) | App canvas |
| `--surface-1` / `--card` | `0 0% 100%` (`#FFFFFF`) | `240 14% 14%` (`#1E1E28`) | Primary cards & sheets |
| `--surface-2` / `--muted` | `240 17% 95%` (`#F0F0F4`) | `240 15% 11%` (`#181820`) | Nested wells, segmented tabs |
| `--surface-3` | `240 16% 92%` (`#E7E7EE`) | `240 14% 18%` (`#272734`) | Hover/elevated wells |
| `--surface-4` | `240 14% 88%` (`#DCDCE5`) | `240 14% 22%` (`#303040`) | Strong surface contrast |
| `--foreground` | `240 11% 16%` (`#24242D`) | `240 25% 96%` (`#F3F3F8`) | Primary text |
| `--muted-foreground` | `240 5% 49%` (`#777783`) | `240 10% 62%` (`#9494A6`) | Secondary text |
| `--subtle-foreground` | `240 7% 66%` (`#A3A3AE`) | `240 8% 48%` (`#717184`) | Captions, axis labels |
| `--border` | `240 16% 93%` (`#EBEBF0`) | `240 13% 20%` (`#2D2D3A`) | Hairline borders |
| `--border-strong` | `240 14% 86%` (`#D7D7E0`) | `240 13% 27%` (`#3C3C4E`) | Hover / active borders |

#### Brand & Interactive Accents
| Token | Light | Dark | Usage |
| :--- | :--- | :--- | :--- |
| `--primary` | `239 76% 62%` (`#5659E8`) | `239 80% 67%` (`#686AF0`) | Primary CTAs, active tabs |
| `--primary-hover` | `239 70% 55%` (`#4447DF`) | `239 76% 62%` (`#5659E8`) | Button hover |
| `--primary-deep` | `239 53% 46%` (`#383BB5`) | `239 53% 46%` (`#383BB5`) | Deep contrast accent |
| `--selected-surface` | `240 100% 97%` (`#EEEEFF`) | `240 26% 22%` (`#2A2A48`) | Selected pills & nav rows |
| `--periwinkle` | `240 85% 74%` (`#8585F5`) | `240 85% 74%` (`#8585F5`) | Gradient highlight |
| `--soft-purple` | `242 84% 80%` (`#A5A2F7`) | `242 84% 80%` (`#A5A2F7`) | Soft chart accent |

#### Financial Status & Semantic Tokens
| Status | Light | Dark | CSS Class |
| :--- | :--- | :--- | :--- |
| **Success / Approved** | `#36A66B` (`148 51% 43%`) | `#34C278` (`148 58% 48%`) | `.status-approved` |
| **Warning / Pending** | `#E3A440` (`37 74% 57%`) | `#F39B2B` (`33 90% 56%`) | `.status-pending` |
| **Destructive / Rejected** | `#DC6666` (`0 63% 63%`) | `#E06666` (`0 68% 64%`) | `.status-rejected` |
| **Reimbursed / Primary** | `#5659E8` | `#686AF0` | `.status-reimbursed` |
| **Info** | `#5F8FDB` (`217 63% 62%`) | `#6B9AE3` (`217 70% 66%`) | — |
| **Mint** | `#39AFA1` (`173 51% 45%`) | `173 51% 50%` | — |

#### Module Identity Colors
| Module | Token | Hex |
| :--- | :--- | :--- |
| Finance / Gym | `--module-finance`, `--module-gym` | `#5659E8` (Indigo) |
| Garage | `--module-garage` | `#657FAD` (Steel Blue) |
| Trips | `--module-trips` | `#479BCB` (Travel Blue) |
| Dining | `--module-dining` | `#E9A13B` (Warm Amber) |
| Watchlist | `--module-watchlist` | `#9255D8` (Muted Lavender) |
| Splits | `--module-splits` | `#39AFA1` (Mint) |

#### Category Color Tokens
`--cat-food` (`#E9A13B`), `--cat-transport` (`#6567E9`), `--cat-shopping` (`#43A85B`), `--cat-entertainment` (`#D65BC9`), `--cat-bills` (`#9255D8`), `--cat-health` (`#39AFA1`), `--cat-travel` (`#479BCB`), `--cat-vehicle` (`#657FAD`), `--cat-personal` (`#DB8C83`).

#### Gradients
- `--gradient-brand` / `--gradient-primary`: `linear-gradient(115deg, #5558E6 0%, #6869ED 55%, #8585F5 100%)` (Dark: `#4346C8 → #5659E8 → #7374F0`)
- `--gradient-mint`: `#36A66B → #39AFA1`
- `--gradient-coral`: `#DC6666 → #E38076`

### 2.2 Typography, Spacing, Radii & Motion
- **Font Stack:** `Plus Jakarta Sans` (display/headings, `font-weight: 600`), `Inter` (UI body), `JetBrains Mono` (`.font-mono` with `tabular-nums` for currency, dates, and metrics).
- **Spacing Scale:** 4px grid (`--space-1: 4px` through `--space-12: 48px`).
- **Radius Scale:** Inputs/buttons `10px–12px`, cards `18px–24px` (`--radius-lg: 18px`, `--radius-xl: 20px`, `--radius-2xl: 24px`), mobile bottom sheets `rounded-t-3xl` (`24px`), dock `26px`.
- **Elevation:** Soft neutral shadows in light mode (`--shadow-xs` to `--shadow-xl`); dark mode relies on surface contrast and hairline borders (`--shadow-xs: none`).
- **Motion Language:** Unified crisp deceleration curve `cubic-bezier(0.22, 1, 0.36, 1)` (`140ms` fast, `200ms` base, `300ms` slow). Respects `@media (prefers-reduced-motion: reduce)`.

### 2.3 Mobile Safe-Area & Screen-Aware Toasts
- **Dynamic Native Insets:** [MainActivity.kt](file:///d:/pixel-reimburse/android/app/src/main/java/com/pixel/reimburse/MainActivity.kt) reads `WindowInsetsCompat.Type.systemBars() | displayCutout()`, converts pixels to `dp`, and injects `--native-safe-area-top/bottom/left/right` into `:root` (also synced at startup in [main.tsx](file:///d:/pixel-reimburse/src/main.tsx) via `NativeBridge.getSafeAreaInsets()`).
- **CSS Resolution:** `--safe-area-top: max(var(--native-safe-area-top, 0px), env(safe-area-inset-top, 0px))` (and matching bottom/left/right).
- **Dynaura Island Toasts:** Configured in [App.tsx](file:///d:/pixel-reimburse/src/App.tsx) and wrapped in [toast.ts](file:///d:/pixel-reimburse/src/lib/toast.ts). Overridden in [index.css](file:///d:/pixel-reimburse/src/index.css) so `.dynaura-root` offsets below `--safe-area-top`, constrains width to `calc(100vw - 24px - safe-area-left - safe-area-right)`, and wraps long titles (`white-space: normal; overflow-wrap: anywhere`) instead of overflowing off-screen.

---

## 3. Data Models & Persistence

### Dual-Layer Storage Engine
[storage-engine.ts](file:///d:/pixel-reimburse/src/lib/storage-engine.ts) combines synchronous `localStorage` reads (for zero-flicker UI) with asynchronous `@capacitor/preferences` persistence for all `reimburse_*` keys (`init()` hydrates `localStorage` before first render).

### Core Entities
- **`Expense`** ([expense.ts](file:///d:/pixel-reimburse/src/types/expense.ts)): `id`, `amount`, `currency`, `vendor`, `category` (system or custom `CategoryDefinition.id`), `date`, `description`, `receiptUrl`, `status` (`pending | approved | reimbursed | rejected`), `isReimbursement`, `type` (`debit | credit`), optional `tripId`, optional `split` (`ExpenseSplit` with `participants`, `userShare`, `mode`), `reimbursedDate`, `reportId`.
- **`CategoryDefinition`** ([category-service.ts](file:///d:/pixel-reimburse/src/lib/category-service.ts)): `id`, `label`, `iconName`, `color`, `bgColor`, `gradientFrom`, `gradientTo`, `isVisible`, `isSystem`.
- **`AppSettings`** ([expense.ts](file:///d:/pixel-reimburse/src/types/expense.ts)): `userProfile`, `billedTo`, `billedFrom`, `currency`, `theme`, `accentColor`, `budgets: BudgetGoal[]` (`category`, `limit`, `period`), `biometricLock`, `hapticsEnabled`, `navOrder`, `upiId`, `googleDrive*`, `omdbApiKey`, `fabActions`.
- **`FuelLog` / `MileageLog` / `Vehicle`** ([modules.ts](file:///d:/pixel-reimburse/src/types/modules.ts)): Odometer, liters, `totalCost`, `distanceSinceLast`, `economy`, `expenseId`, `isExpenseAdded`.
- **`Trip`** ([trip-service.ts](file:///d:/pixel-reimburse/src/lib/trip-service.ts)): `id`, `name`, `destination`, `startDate`, `endDate`, `budget`, `participants`.
- **`DiningExperience` / `DiningRecommendation` / `Dish`** ([food.ts](file:///d:/pixel-reimburse/src/types/food.ts)): `restaurantName`, `location` (`lat`, `lng`, `address`), `cuisine`, `priceRange`, `dishes[]` (with `status`, `rating`, `price`, `images`).
- **`WorkoutSession` / `WorkoutTemplate` / `BodyMetric`** ([gym.ts](file:///d:/pixel-reimburse/src/types/gym.ts)): Exercises, sets, reps, weight (kg/lbs), live timer state, progress photos.
- **`MediaItem` / `MediaList`** ([media.ts](file:///d:/pixel-reimburse/src/types/media.ts)): Movies/TV/Anime/Books, OMDb metadata, rating, watch status.

---

## 4. Modules & Cross-Module Interactions

1. **Dashboard (`DashboardModule`)**
   - Aggregates live spend (`calculateUserShare(e)`), monthly budget progress, category rings ([category-rings.tsx](file:///d:/pixel-reimburse/src/components/category-rings.tsx)), spending trend charts, recent activity feed, and quick-tab previews (Gym, Garage, Watchlist).
   - **Interactions:** Tapping a recent activity opens [ExpenseDetailView.tsx](file:///d:/pixel-reimburse/src/components/ExpenseDetailView.tsx), whose **Edit** action opens a prefilled [ExpenseForm](file:///d:/pixel-reimburse/src/components/expense-form.tsx) dialog. Surfaces the **Monthly Wrapped** banner ([MonthlyWrappedBanner.tsx](file:///d:/pixel-reimburse/src/components/wrapped/MonthlyWrappedBanner.tsx)).

2. **Expenses (`ExpensesModule`)**
   - Personal spending ledger (`Log`) + `ReceiptWallet` + `RecurringManager` ([recurring.ts](file:///d:/pixel-reimburse/src/lib/recurring.ts)) + **Sync SMS** trigger (`trigger-sms-scan` → [SmsInboxScannerModal](file:///d:/pixel-reimburse/src/components/sms-inbox-scanner-modal.tsx)).
   - **Interactions:** Supports Tesseract OCR receipt scanning ([ocr-service.ts](file:///d:/pixel-reimburse/src/lib/ocr-service.ts)), voice input ([voice-input.tsx](file:///d:/pixel-reimburse/src/components/voice-input.tsx)), NLP categorization ([nlp-engine.ts](file:///d:/pixel-reimburse/src/lib/nlp-engine.ts)), and CSV/PDF export.

3. **Claims / Reimbursements (`ReimbursementsModule`)**
   - Filters `isReimbursement === true` expenses; includes `ReceiptWallet` and `SentReportsList` ([sent-reports-list.tsx](file:///d:/pixel-reimburse/src/components/sent-reports-list.tsx)).
   - **Interactions:** Generates itemized PDF claim reports ([pdf-generator.ts](file:///d:/pixel-reimburse/src/lib/pdf-generator.ts)) using `billedTo`/`billedFrom` from `AppSettings` and tracks batch reimbursement status (`pending → approved → reimbursed`).

4. **Splits (`SplitsModule`)**
   - Group & peer bill splitting (`equal`, `exact`, `percentage`, `shares`) with contact management ([contact-service.ts](file:///d:/pixel-reimburse/src/lib/contact-service.ts)).
   - **Interactions:** Embedded inside `ExpenseForm` (`SplitBillSection`), updates individual participant settlement status inside `ExpenseDetailView`, generates UPI payment links/QR ([upi-service.ts](file:///d:/pixel-reimburse/src/lib/upi-service.ts)), and schedules native reminders via `FinancialNotification.scheduleReminder` ([split-reminders.ts](file:///d:/pixel-reimburse/src/lib/split-reminders.ts)).

5. **Charts (`AnalyticsModule`)**
   - Multi-period spending breakdowns, category comparisons, and trend visualizations (`recharts`).

6. **Garage (`GarageModule`)**
   - Multi-vehicle odometer, fuel fill-up (`FuelLog`), and mileage (`MileageLog`) tracking with fuel-economy trend charts.
   - **Interactions:** Logging fuel can automatically create a linked `Expense` (`expenseId`, `isExpenseAdded`) in `storageService`.

7. **Trips (`TripsModule`)**
   - Trip budgets, itineraries, and per-trip expense attribution (`expense.tripId`) with participant splitting.

8. **Dining (`DiningDashboard`)**
   - Restaurant visit journal, dish-level ratings/notes/prices (`DishEditor`), wishlist (`DiningRecommendation`), and interactive Leaflet/OpenStreetMap `CulinaryMap` ([CulinaryMap.tsx](file:///d:/pixel-reimburse/src/components/food/CulinaryMap.tsx)) with geocoding ([geocoder.ts](file:///d:/pixel-reimburse/src/lib/geocoder.ts)).

9. **Gym (`GymDashboard` + `GlobalLiveWorkoutBar`)**
   - Workout templates, exercise volume tracking, body metrics, and progress photo gallery.
   - **Interactions:** Starting a workout dispatches `start-live-workout`, mounting the persistent `GlobalLiveWorkoutBar` across all tabs.

10. **Watchlist (`MediaDashboard`)**
    - Media tracker with OMDb API enrichment ([omdb-service.ts](file:///d:/pixel-reimburse/src/lib/omdb-service.ts)), Spotify integration ([spotify-service.ts](file:///d:/pixel-reimburse/src/lib/spotify-service.ts)), and PDF export ([media-pdf.ts](file:///d:/pixel-reimburse/src/lib/media-pdf.ts)).

11. **Monthly Wrapped (`wrappedService` + `MonthlyWrappedModal`)**
    - Aggregates monthly data across **all** modules (Expenses, Categories via `categoryService`, Monthly Budgets via `AppSettings.budgets`, Gym volume, Dining dish totals, Media ratings, and Fuel `distanceSinceLast`) into a 6-slide interactive story + shareable card ([WrappedShareCard.tsx](file:///d:/pixel-reimburse/src/components/wrapped/WrappedShareCard.tsx)).

12. **Settings (`SettingsPage` + `ThemeEngine`)**
    - Theme (`light | dark | system`), custom accent color (`ThemeEngine`), custom categories, budget goals, nav/FAB customization, biometric lock, Google Drive backup/restore ([google-drive.ts](file:///d:/pixel-reimburse/src/lib/google-drive.ts)), JSON data migration ([data-migration.ts](file:///d:/pixel-reimburse/src/lib/data-migration.ts)), SMS/Notification diagnostics ([Diagnostics.tsx](file:///d:/pixel-reimburse/src/pages/Diagnostics.tsx)), and Smart Features.

---

## 5. Event Bus (Reactive Cross-Module Sync)

Components stay decoupled using `window` custom events:

| Event | Dispatched By | Consumed By |
| :--- | :--- | :--- |
| `expenses-updated` | `storageService`, `useTransactionListener`, `smsInboxScanner`, `data-migration` | `Index.tsx` (reloads `expenses` state) |
| `settings-updated` | `settingsService`, `data-migration` | `Index.tsx`, `ThemeEngine`, `FloatingAddMenu` |
| `categories-updated` | `categoryService` | `ExpenseForm`, `ExpenseList`, `CategoryRings` |
| `theme-changed` | `useTheme` | `ThemeEngine` |
| `trigger-sms-scan` | `ExpensesModule`, `Index.tsx`, `SmartFeaturesModule` | `Index.tsx` (opens `SmsInboxScannerModal`) |
| `trigger-add-menu` | `useTransactionListener` (widget/deep-link) | `FloatingAddMenu` |
| `app-deep-link` | `MainActivity` / `DashboardModule` | `Index.tsx` (opens `ExpenseForm`) |
| `start-live-workout` | `DashboardModule`, `FloatingAddMenu`, `GymDashboard` | `GlobalLiveWorkoutBar` |
| `gym-updated`, `dining-updated`, `dining-recommendations-updated`, `media-updated`, `media-lists-updated`, `reimburse-reports-updated` | Respective services & `FloatingAddMenu` | Respective module dashboards |
| `wrapped-status-changed` | `wrappedService` | `DashboardModule` (banner visibility) |
| `google-drive-status-updated`, `google-drive-open-restore-modal`, `google-drive-restore-ready` | `googleDriveService` | `DataManagementModule` |
| `notification-transaction`, `sms-permission-result`, `simulate-sms` | `MainActivity` / `SmartFeaturesModule` | `useTransactionListener` |

---

## 6. Native Android & Capacitor Architecture

- **Custom Plugin:** [FinancialNotificationPlugin.kt](file:///d:/pixel-reimburse/android/app/src/main/java/com/pixel/reimburse/FinancialNotificationPlugin.kt) (registered **before** `super.onCreate` in [MainActivity.kt](file:///d:/pixel-reimburse/android/app/src/main/java/com/pixel/reimburse/MainActivity.kt)) bridges:
  - `scanSmsInbox` (reads Android SMS inbox and parses bank/UPI debits/credits via `sms-parser.ts`)
  - `TransactionNotificationListener` (real-time notification capture + persistent queue flushed on resume)
  - `OverlayActivity` (floating transaction categorization popup)
  - `scheduleReminder` / `cancelReminder` (split payment notifications)
  - `getDiagnostics` / `clearDiagnostics`
  - Android home-screen widget updates & deep-links (`pixelreimburse://add-expense`)
- **Capacitor Plugins:** `@capacitor/app`, `@capacitor/browser`, `@capacitor/camera`, `@capacitor/filesystem`, `@capacitor/haptics`, `@capacitor/local-notifications`, `@capacitor/preferences`, `@capacitor/share`, `@capgo/capacitor-native-biometric`.

---

## 7. Key Interactive UX Patterns

1. **Hold-and-Swipe Radial FAB ([FloatingAddMenu.tsx](file:///d:/pixel-reimburse/src/components/floating-add-menu.tsx)):**
   - **Tap** opens an arc of up to 6 customizable quick actions (`Expense`, `Wallet`, `Fuel`, `Dining`, `Watchlist`, `Workout`) in a portal above a blurred backdrop.
   - **Long-press + drag** highlights the hovered arc action with haptic ticks and triggers it immediately on release.
2. **Mobile Bottom Sheets:** Forms (`ExpenseForm`, `SmsInboxScannerModal`) slide up as `rounded-t-3xl` sheets on `< sm` screens with drag-to-dismiss (`framer-motion` `drag="y"`) and `var(--safe-area-bottom)` clearance, switching to centered `rounded-[24px]` dialogs on desktop.
3. **Swipe-to-Add & Swipe-to-Dismiss:** [swipe-to-add.tsx](file:///d:/pixel-reimburse/src/components/ui/swipe-to-add.tsx) for tactile expense submission; Dynaura `swipe="edge"` for toast dismissal.
4. **Sensory Feedback:** Coordinated [haptics.ts](file:///d:/pixel-reimburse/src/lib/haptics.ts) (`impact`, `selection`, `success`, `medium`) and [audio.ts](file:///d:/pixel-reimburse/src/lib/audio.ts) micro-sounds unlocked on first user gesture.
5. **Security:** [BiometricLock.tsx](file:///d:/pixel-reimburse/src/components/biometric-lock.tsx) gates app access on launch/resume when `settings.biometricLock` is enabled.

---

## 8. Form Modules — How Each Form Works

Every creation/editing flow follows a dual-presentation pattern: **draggable bottom sheet** (`rounded-t-3xl`) on mobile (`< sm`) and **centered modal** (`rounded-[24px]`) on desktop, or an inline `Dialog` when invoked in edit mode.

### 8.1 `ExpenseForm` ([expense-form.tsx](file:///d:/pixel-reimburse/src/components/expense-form.tsx))
- **Validation & State:** `react-hook-form` + `zod` (`vendor`, `amount`, `date`, `category`, `description`, `isReimbursement`, `type`, `status`).
- **Smart Assistance:**
  - **Voice Input** ([voice-input.tsx](file:///d:/pixel-reimburse/src/components/voice-input.tsx)) + **NLP Engine** ([nlp-engine.ts](file:///d:/pixel-reimburse/src/lib/nlp-engine.ts)) parses spoken phrases into amount, vendor, and category.
  - **Local Intelligence** ([intelligence.ts](file:///d:/pixel-reimburse/src/lib/intelligence.ts)) + `vendorService` suggests categories from past vendor history.
  - **Receipt Attachment:** Camera/file upload with **Tesseract OCR** ([ocr-service.ts](file:///d:/pixel-reimburse/src/lib/ocr-service.ts)) to auto-extract totals and merchant names.
- **Sub-Flows:** Embeds [SplitBillSection.tsx](file:///d:/pixel-reimburse/src/components/split/SplitBillSection.tsx) when splitting a bill; schedules native split reminders via `scheduleSplitReminders` on save; uses [SwipeToAdd](file:///d:/pixel-reimburse/src/components/ui/swipe-to-add.tsx) on mobile for tactile submission.
- **Edit Mode:** When `isEdit` is true (from `ExpenseList` or `DashboardModule`), renders `FormBody` prefilled with `initialData` inside a `Dialog`.

### 8.2 `VehicleForm` ([vehicle-form.tsx](file:///d:/pixel-reimburse/src/components/vehicle-form.tsx))
- **Purpose:** Add or edit a `Vehicle` (name, make/model, type, fuel type, odometer baseline, tank capacity, default mileage rate).
- **Flow:** Persists via `mileageService`, triggers `onSuccess()`, and supports both controlled (`open`/`onOpenChange`) and trigger-button modes.

### 8.3 `VehicleLogForm` ([vehicle-log-form.tsx](file:///d:/pixel-reimburse/src/components/vehicle-log-form.tsx))
- **Purpose:** Log a fuel fill-up (`FuelLog`) or business mileage trip (`MileageLog`) for a selected vehicle.
- **Calculations:** Auto-computes `distanceSinceLast` and fuel `economy` (km/L) from previous odometer readings and `pricePerLiter × liters = totalCost`.
- **Cross-Module Link:** Optional toggle creates a corresponding `Expense` via `onAddExpense`, storing `expenseId` and `isExpenseAdded` on the `FuelLog`.

### 8.4 `DiningEntryForm` ([DiningEntryForm.tsx](file:///d:/pixel-reimburse/src/components/food/DiningEntryForm.tsx))
- **Purpose:** Create or edit a `DiningExperience` (restaurant name, visit date, cuisine, price range, overall rating/notes, location, and dishes).
- **Sub-Components:**
  - [LocationPicker.tsx](file:///d:/pixel-reimburse/src/components/food/LocationPicker.tsx): Interactive Leaflet map + Nominatim geocoder ([geocoder.ts](file:///d:/pixel-reimburse/src/lib/geocoder.ts)) to pin restaurant coordinates (`lat`, `lng`, `address`).
  - [DishEditor.tsx](file:///d:/pixel-reimburse/src/components/food/DishEditor.tsx) + [RichTextToolbar.tsx](file:///d:/pixel-reimburse/src/components/food/RichTextToolbar.tsx): Add multiple dishes with `liked | neutral | not-recommended` status, 1–5 rating, optional `price`, rich-text notes, and dish photos.
- **Output:** Saves via `foodService` and dispatches `dining-updated`.

### 8.5 `RecommendationEntryForm` ([RecommendationEntryForm.tsx](file:///d:/pixel-reimburse/src/components/food/RecommendationEntryForm.tsx))
- **Purpose:** Save a restaurant to the Dining Wishlist (`DiningRecommendation`) with `recommendedBy`, location, and must-try `dishes[]`.
- **Flow:** Persists via `foodService`, dispatches `dining-recommendations-updated`, and supports one-tap conversion to a visited `DiningExperience`.

### 8.6 `GymEntryForm` ([GymEntryForm.tsx](file:///d:/pixel-reimburse/src/components/gym/GymEntryForm.tsx))
- **Purpose:** Log or edit a completed `WorkoutSession` (title, date, duration, exercises, sets × reps × weight, notes).
- **Flow:** Picks exercises from `ExerciseLibraryModal` / `gymService`, computes total volume (kg/lbs), saves via `gymService`, and dispatches `gym-updated`. (Live in-progress workouts use `ActiveWorkoutLogger` instead.)

### 8.7 `MediaEntryForm` ([MediaEntryForm.tsx](file:///d:/pixel-reimburse/src/components/media/MediaEntryForm.tsx))
- **Purpose:** Add or edit a `MediaItem` (Movie, TV Series, Anime, Book, Documentary) with watch status, rating, platform, poster URL, and custom list assignment.
- **Enrichment:** Queries OMDb ([omdb-service.ts](file:///d:/pixel-reimburse/src/lib/omdb-service.ts)) by title/IMDb ID to auto-fill poster, year, genre, and runtime; dispatches `media-updated`.

### 8.8 `SmsInboxScannerModal` ([sms-inbox-scanner-modal.tsx](file:///d:/pixel-reimburse/src/components/sms-inbox-scanner-modal.tsx))
- **Purpose:** Retroactively scan Android SMS inbox for unlogged bank/UPI transactions.
- **Flow:** Checks/requests `READ_SMS` via `permissions`, lets the user pick timeframe (`Since last expense` or `1/3/7/14/30 days`) and mode (`Auto-save` vs `Add to pending`), invokes `smsInboxScanner.scanSmsInbox()`, displays summary counts (`Found`, `Logged`, `Duplicates`), and allows one-tap manual logging for skipped items.

---

## 9. Component Reference — How Each Component Works

### 9.1 Core Shell, Guards & Overlays
| Component | File | How It Works |
| :--- | :--- | :--- |
| `SplashScreen` | [splash-screen.tsx](file:///d:/pixel-reimburse/src/components/splash-screen.tsx) | Animated launch sequence (~2.5s) while `storageEngine.init()` hydrates native preferences. |
| `Onboarding` | [onboarding.tsx](file:///d:/pixel-reimburse/src/components/onboarding.tsx) | First-run walkthrough configuring profile, currency, and initial preferences. |
| `FinancialPermissionGuidance` | [financial-permission-guidance.tsx](file:///d:/pixel-reimburse/src/components/financial-permission-guidance.tsx) | Guided setup for Android Notification Listener, Overlay, and SMS permissions. |
| `PermissionGuard` | [permission-guard.tsx](file:///d:/pixel-reimburse/src/components/permission-guard.tsx) | Wraps the main shell; prompts or warns when critical native permissions are revoked. |
| `BiometricLock` | [biometric-lock.tsx](file:///d:/pixel-reimburse/src/components/biometric-lock.tsx) | Gates the UI behind native fingerprint/face unlock (`@capgo/capacitor-native-biometric`) when enabled. |
| `ThemeEngine` | [ThemeEngine.tsx](file:///d:/pixel-reimburse/src/components/ThemeEngine.tsx) | Listens to `theme-changed` and `settings-updated`; applies `.dark`/`.light` class and custom `--primary` accent overrides on `:root`. |
| `FloatingAddMenu` | [floating-add-menu.tsx](file:///d:/pixel-reimburse/src/components/floating-add-menu.tsx) | Portal-mounted radial arc FAB; supports tap-to-open and hold-and-swipe selection across up to 6 actions (`Expense`, `Wallet`, `Fuel`, `Dining`, `Watchlist`, `Workout`). |
| `PendingTransactionsModal` | [pending-transactions-modal.tsx](file:///d:/pixel-reimburse/src/components/pending-transactions-modal.tsx) | Lists queued SMS/notification transactions awaiting user review, edit, or approval. |
| `SMSExpenseNudge` | [sms-expense-nudge.tsx](file:///d:/pixel-reimburse/src/components/sms-expense-nudge.tsx) | Non-intrusive banner nudging the user when new unlogged SMS/notification transactions are detected. |
| `PullToRefresh` | [pull-to-refresh.tsx](file:///d:/pixel-reimburse/src/components/pull-to-refresh.tsx) | Touch gesture wrapper for refreshing mobile lists. |

### 9.2 Finance, Expenses & Analytics
| Component | File | How It Works |
| :--- | :--- | :--- |
| `ExpenseList` | [expense-list.tsx](file:///d:/pixel-reimburse/src/components/expense-list.tsx) | Searchable, filterable, grouped ledger with batch selection, status updates, PDF export (`ExportDialog`), receipt viewer (`ImageViewer`), and detail/edit modals. |
| `ExpenseItem` | [expense-item.tsx](file:///d:/pixel-reimburse/src/components/expense-item.tsx) | Individual expense row with category icon/color, user-share calculation, status pill, and swipe/tap actions. |
| `ExpenseDetailView` | [ExpenseDetailView.tsx](file:///d:/pixel-reimburse/src/components/ExpenseDetailView.tsx) | Full expense breakdown modal showing receipt, notes, split participant settlement toggles, and `Edit`/`Delete` triggers. |
| `ReceiptWallet` | [receipt-wallet.tsx](file:///d:/pixel-reimburse/src/components/receipt-wallet.tsx) | Gallery of captured receipt images (`walletService`) with OCR extraction and quick conversion into logged expenses. |
| `RecurringManager` | [recurring-manager.tsx](file:///d:/pixel-reimburse/src/components/recurring-manager.tsx) | Manages subscriptions/recurring bills and auto-generates due entries. |
| `SentReportsList` | [sent-reports-list.tsx](file:///d:/pixel-reimburse/src/components/sent-reports-list.tsx) | Tracks generated reimbursement PDF reports, totals, and submission status. |
| `BudgetTracker` | [budget-tracker.tsx](file:///d:/pixel-reimburse/src/components/budget-tracker.tsx) | Visualizes `AppSettings.budgets` progress bars with warning/over-budget thresholds. |
| `CategoryRings` | [category-rings.tsx](file:///d:/pixel-reimburse/src/components/category-rings.tsx) | SVG ring breakdown of top spending categories resolved via `categoryService`. |
| `AnalyticsCharts` | [analytics-charts.tsx](file:///d:/pixel-reimburse/src/components/analytics-charts.tsx) | `recharts` visualizations: `SpendingTrendChart`, `VehicleEfficiencyChart`, and `FuelCostChart`. |
| `MonthlySummary` / `StatCard` | [monthly-summary.tsx](file:///d:/pixel-reimburse/src/components/monthly-summary.tsx), [stat-card.tsx](file:///d:/pixel-reimburse/src/components/stat-card.tsx) | Reusable KPI cards with `tabular-nums` formatting and period deltas. |
| `ExportDialog` / `ImageViewer` | [export-dialog.tsx](file:///d:/pixel-reimburse/src/components/export-dialog.tsx), [image-viewer.tsx](file:///d:/pixel-reimburse/src/components/image-viewer.tsx) | PDF export configuration modal and full-screen zoomable receipt viewer. |

### 9.3 Splits, Trips & Contactless Exchange
| Component | File | How It Works |
| :--- | :--- | :--- |
| `SplitBillSection` | [SplitBillSection.tsx](file:///d:/pixel-reimburse/src/components/split/SplitBillSection.tsx) | Embedded in `ExpenseForm`; calculates `equal`, `exact`, `percentage`, or `shares` splits across contacts. |
| `ContactSelector` / `FriendSearchSelector` | [ContactSelector.tsx](file:///d:/pixel-reimburse/src/components/split/ContactSelector.tsx), [FriendSearchSelector.tsx](file:///d:/pixel-reimburse/src/components/split/FriendSearchSelector.tsx) | Search and pick saved contacts (`contactService`) or add new friends inline. |
| `PaymentAppChooserModal` | [PaymentAppChooserModal.tsx](file:///d:/pixel-reimburse/src/components/split/PaymentAppChooserModal.tsx) | Generates UPI intent links / QR codes (`upi-service.ts`) to settle split balances. |
| `TripDetailView` | [TripDetailView.tsx](file:///d:/pixel-reimburse/src/components/trips/TripDetailView.tsx) | Per-trip expense breakdown, budget burn, and participant settlement ledger. |
| `ContactlessExchangeModal` | [ContactlessExchangeModal.tsx](file:///d:/pixel-reimburse/src/components/nfc/ContactlessExchangeModal.tsx) | NFC/QR peer-to-peer expense & split exchange ([nfc-service.ts](file:///d:/pixel-reimburse/src/lib/nfc-service.ts)). |

### 9.4 Garage & Journey Visualization (`src/components/vehicle/`)
| Component | How It Works |
| :--- | :--- |
| `GarageProDashboard` | Main garage hub switching between vehicles, fuel/mileage logs, and journey timeline. |
| `FuelTracker` / `MileageTracker` | Tabular & card logs for fuel fill-ups and business mileage ([fuel-tracker.tsx](file:///d:/pixel-reimburse/src/components/fuel-tracker.tsx), [mileage-tracker.tsx](file:///d:/pixel-reimburse/src/components/mileage-tracker.tsx)). |
| `RoadwayView` / `RoadScene` / `RoadPath` / `RoadSpine` / `RoadEnvironment` | Interactive vertical road-journey visualization plotting fuel stops and milestones along an asphalt/lane spine. |
| `JourneyCheckpoint` / `CheckpointNode` / `MilestoneNode` / `MilestoneSign` | Interactive nodes along the road representing refuels, odometer milestones, and efficiency badges. |
| `JourneyHUD` / `JourneyFilters` / `JourneyPlayback` / `JourneyCarousel` | Floating HUD telemetry, date/vehicle filters, animated playback along the route, and card carousel. |
| `FuelActionButton` / `FuelStopSheet` / `JourneyStatsSheet` / `JourneyInsights` / `JourneyTimeline` / `JourneyVehicle` | Quick fuel-stop action, bottom-sheet stop details, aggregate efficiency insights, and vehicle selector. |

### 9.5 Dining (`src/components/food/`)
| Component | How It Works |
| :--- | :--- |
| `ExperienceCard` / `RecommendationCard` | Expandable cards displaying restaurant ratings, dish badges, photos, and formatted notes (`FormattedText`). |
| `CulinaryMap` | Interactive Leaflet map plotting visited restaurants and wishlist spots with custom markers and dark-mode tile inversion. |
| `ShareExperienceModal` | Generates a stylized shareable image/card of a dining experience. |

### 9.6 Gym & Fitness (`src/components/gym/`)
| Component | How It Works |
| :--- | :--- |
| `ActiveWorkoutLogger` | Full-screen live workout session with set/rep/weight logging, rest timer, and auto-save. |
| `GlobalLiveWorkoutBar` | Persistent floating mini-bar across all app tabs while a workout is active. |
| `RoutineManager` / `ExerciseLibraryModal` | Create reusable workout templates and browse/filter exercises by muscle group. |
| `MuscleHeatmap` | Visual body-map highlighting trained muscle groups by recent volume. |
| `ProgressPhotoGallery` / `WeightTrackerModal` | Before/after body progress photos and bodyweight trend modal. |
| `SpotifyGymWidget` / `WorkoutShareCard` | Now-playing Spotify controls (`spotify-service.ts`) and shareable post-workout summary card. |

### 9.7 Watchlist (`src/components/media/`)
| Component | How It Works |
| :--- | :--- |
| `MediaDetailModal` | Full synopsis, cast, rating editor, watch progress, and list assignment for a `MediaItem`. |
| `ManageListsModal` | Create, rename, and organize custom watchlists (`MediaList`). |
| `platformConfig` | Streaming platform badge colors and icons. |

### 9.8 Settings Sub-Modules (`src/components/settings/`)
- `OverviewModule`: Profile summary and quick-jump settings cards.
- `ProfileModule`: `UserProfile` (name, nickname, avatar icon, `billedTo` / `billedFrom` for PDF claims).
- `BudgetControlsModule`: Add/edit/remove `BudgetGoal` entries per category and period.
- `CategoryManagementModule`: Create, recolor, hide/show, or delete custom `CategoryDefinition` items.
- `NavigationSettingsModule`: Reorder `navOrder` (controls mobile dock slots) and customize `fabActions`.
- `SmartFeaturesModule`: Toggle SMS/Notification auto-capture, overlay popups, simulate test SMS, and launch `SmsInboxScannerModal`.
- `SecurityModule`: Toggle `biometricLock` and haptics.
- `DataManagementModule`: Google Drive OAuth backup/restore and local JSON export/import.
- `SpotifySettingsModule`: Connect/disconnect Spotify playback integration.
- `OrganizationModule` & `Common`: Shared settings section wrappers and row primitives.

### 9.9 Monthly Wrapped (`src/components/wrapped/`)
- `MonthlyWrappedBanner`: Dismissible dashboard card announcing the current/previous month's recap.
- `MonthlyWrappedModal` + `WrappedProgress` + `WrappedControls`: Story-style 6-slide viewer (`WrappedSlideCover`, `WrappedSlideSpending`, `WrappedSlideFitness`, `WrappedSlideFood`, `WrappedSlideLifestyle`, `WrappedSlideScore`) with tap/keyboard navigation.
- `WrappedShareCard`: Exportable summary card rendered with `html2canvas` for sharing.

