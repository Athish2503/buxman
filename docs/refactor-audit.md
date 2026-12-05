# Buxman Refactor Baseline Audit (Phase 0)

> Baseline snapshot taken on branch `refactor/phase-0-baseline` before any behavior changes.

---

## 1. Baseline Tooling & Health

| Check | Command | Baseline Result | Notes |
| :--- | :--- | :--- | :--- |
| TypeScript | `npx tsc --noEmit` | **Pass** (0 errors) | — |
| ESLint | `npm run lint` | **Fail** (306 problems: 268 errors, 38 warnings) | Includes `@typescript-eslint/no-explicit-any`, `no-useless-escape`, `react-hooks/exhaustive-deps`, and unignored `android/app/build/.../native-bridge.js` |
| Automated Tests | — | **None configured** | No `vitest`, `jest`, or `playwright` in `package.json`; covered via [qa-checklist.md](file:///d:/pixel-reimburse/docs/qa-checklist.md) |

---

## 2. Routes, Spaces & Deep-Link Compatibility

### 2.1 React Router (`src/App.tsx`)
| Path | Target | Notes |
| :--- | :--- | :--- |
| `/` | `<Index />` | Hosts the 4-space shell, sheets, and guards |
| `/diagnostics` | `<Diagnostics />` | Diagnostics page |
| `/dashboard` | `<Navigate to="/" replace />` | Legacy redirect |
| `/expenses` | `<Navigate to="/" replace />` | Legacy redirect |
| `/settings` | `<Navigate to="/" replace />` | Legacy redirect |
| `*` | `<NotFound />` | Fallback |

### 2.2 Shell Spaces & Sub-Modules (`src/lib/nav-config.ts`, `src/pages/Index.tsx`)
| `AppSpace` | Label | Sub-tabs / Modules | Container |
| :--- | :--- | :--- | :--- |
| `home` | Home | `DashboardModule` | `Screen` |
| `money` | Money | `MoneySubTab`: `expenses`, `claims`, `splits`, `charts` | `MoneySpace` (`SegmentedControl`) |
| `life` | Life | `LifeModuleId`: `vehicle` (Garage), `trips` (Trips), `food` (Dining), `gym` (Gym), `media` (Watchlist) | `LifeSpace` launcher → `FullScreenSheet` |
| `you` | You | `SettingsPage` (lazy-loaded) | `Screen` |

### 2.3 Legacy Tab Mapping (`resolveLegacyTab(tab)`)
- `dashboard` → `{ space: 'home' }`
- `expenses` → `{ space: 'money', moneyTab: 'expenses' }`
- `reimbursements` → `{ space: 'money', moneyTab: 'claims' }`
- `splits` → `{ space: 'money', moneyTab: 'splits' }`
- `analytics` → `{ space: 'money', moneyTab: 'charts' }`
- `vehicle`, `trips`, `food`, `gym`, `media` → `{ space: 'life', lifeModule: tab }`
- `settings` → `{ space: 'you' }`

Triggered via `navigateToLegacyTab()` and `window.addEventListener('app-navigate', ...)` in `src/pages/Index.tsx`.

---

## 3. Storage Keys & `localStorage` / `storageEngine` Usage

### 3.1 `storageEngine` Architecture (`src/lib/storage-engine.ts`)
- **Reads:** Services read synchronously via `localStorage.getItem(...)`.
- **Writes:** `storageEngine.set(key, value)` writes synchronously to `localStorage` and asynchronously mirrors to `@capacitor/preferences`.
- **Hydration Caveat:** `storageEngine.init()` only hydrates Preferences keys starting with `reimburse_`. Keys prefixed with `pixel_gym_`, `pixel_wrapped_`, `google_drive_`, or `manual_perm_` are **not** hydrated from Preferences on boot and mostly bypass `storageEngine.set()`.

### 3.2 Complete Key Inventory

#### Domain Records (Phase 2 SQLite/IndexedDB + Filesystem Candidates)
| Key | Service / File | Read | Write |
| :--- | :--- | :--- | :--- |
| `reimburse_expenses_v2` | `src/lib/storage.ts` | `localStorage.getItem` | `storageEngine.set` / `remove` |
| `reimburse_reports_v1` | `src/lib/reimbursement-service.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_categories_v1` | `src/lib/category-service.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_contacts` | `src/lib/contact-service.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_trips` | `src/lib/trip-service.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_food_v1` | `src/lib/food-service.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_food_recommendations_v1` | `src/lib/food-service.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_media_recommendations_v1` | `src/lib/media-service.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_media_custom_lists_v1` | `src/lib/media-service.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_vehicles_v1` | `src/lib/modules-storage.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_mileage_v1` | `src/lib/modules-storage.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_wallet_v1` | `src/lib/modules-storage.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_fuel_v1` | `src/lib/modules-storage.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_recurring_v1` | `src/lib/recurring.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_templates_v1` | `src/lib/recurring.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_sync_queue` | `src/lib/sync.ts` | `localStorage.getItem` | `storageEngine.set` |
| `pixel_gym_exercises` | `src/lib/gym-storage.ts` | `localStorage.getItem` | `localStorage.setItem` (direct) |
| `pixel_gym_routines` | `src/lib/gym-storage.ts` | `localStorage.getItem` | `localStorage.setItem` (direct) |
| `pixel_gym_workout_logs` | `src/lib/gym-storage.ts` | `localStorage.getItem` | `localStorage.setItem` (direct) |
| `pixel_gym_active_workout` | `src/lib/gym-storage.ts` | `localStorage.getItem` | `localStorage.setItem` / `removeItem` |
| `pixel_gym_body_metrics` | `src/lib/gym-storage.ts` | `localStorage.getItem` | `localStorage.setItem` (direct) |
| `pixel_gym_progress_photos` | `src/lib/gym-storage.ts` | `localStorage.getItem` | `localStorage.setItem` (direct) |

#### Settings, Preferences, Auth & Transient State
| Key | File | Read | Write |
| :--- | :--- | :--- | :--- |
| `reimburse_settings_v2` (+ legacy `reimbursement_settings`) | `src/lib/settings.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_meta_v1` | `src/lib/recurring.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_theme` | `src/hooks/useTheme.ts` | `localStorage.getItem` | `storageEngine.set` |
| `reimburse_true_black` | `src/hooks/useTheme.ts` | `localStorage.getItem` | `storageEngine.set` |
| `pixel_gym_unit_pref` | `src/lib/gym-storage.ts` | `localStorage.getItem` | `localStorage.setItem` |
| `pixel_gym_target_weight` | `src/lib/gym-storage.ts` | `localStorage.getItem` | `localStorage.setItem` / `removeItem` |
| `pixel_wrapped_seen_<key>` | `src/lib/wrapped-service.ts` | `localStorage.getItem` | `localStorage.setItem` / `removeItem` |
| `manual_perm_notifications`, `manual_perm_sms`, `manual_perm_overlay` | `src/components/settings/SmartFeaturesModule.tsx` | `localStorage.getItem` | `localStorage.setItem` |
| `google_drive_access_token`, `google_drive_token_expiry`, `google_drive_oauth_state`, `google_drive_pending_action`, `google_drive_pending_restore_data` | `src/lib/google-drive.ts`, `DataManagementModule.tsx` | `localStorage.getItem` | `localStorage.setItem` / `removeItem` |
| `pixel_gym_spotify_token`, `_refresh_token`, `_expires`, `_client_id`, `_user`, `_verifier` | `src/lib/spotify-service.ts` | `localStorage.getItem` | `localStorage.setItem` / `removeItem` |

> Also note `src/lib/data-migration.ts` reads all domain/settings keys via `localStorage.getItem` for JSON export and writes via `storageEngine.set` on import, and `src/components/settings-page.tsx` reads/writes `localStorage` directly when clearing/filtering items.

---

## 4. `window.CustomEvent` Bus Inventory

### 4.1 App & Data Events
| Event Name | Producers | Consumers |
| :--- | :--- | :--- |
| `expenses-updated` | `storage.ts`, `DashboardModule.tsx`, `sms-inbox-scanner.ts`, `sms-inbox-scanner-modal.tsx`, `useTransactionListener.ts`, `data-migration.ts` | `Index.tsx`, `SplitsModule.tsx`, `TripsModule.tsx`, `MediaDashboard.tsx` |
| `settings-updated` | `settings.ts`, `data-migration.ts` | `Index.tsx`, `ThemeEngine.tsx`, `floating-add-menu.tsx`, `DataManagementModule.tsx` |
| `theme-changed` | `useTheme.ts` | `useTheme.ts` |
| `storage-hydrated` | `storage-engine.ts` | `useTheme.ts`, `ThemeEngine.tsx` |
| `categories-updated` | `category-service.ts` | `expense-form.tsx`, `settings-page.tsx` |
| `contacts-updated` | *(no `new CustomEvent` found in `src/`)* | `ContactSelector.tsx` |
| `reimburse-reports-updated` | `reimbursement-service.ts` | `sent-reports-list.tsx` |
| `dining-updated` | `floating-add-menu.tsx` | `DiningDashboard.tsx` |
| `dining-recommendations-updated` | `food-service.ts` | `DiningDashboard.tsx` |
| `gym-updated` | `gym-storage.ts`, `floating-add-menu.tsx`, `data-migration.ts` | `GymDashboard.tsx`, `GlobalLiveWorkoutBar.tsx` |
| `start-live-workout` | `GymDashboard.tsx`, `floating-add-menu.tsx` | `GlobalLiveWorkoutBar.tsx` |
| `media-updated` | `media-service.ts`, `floating-add-menu.tsx` | `MediaDashboard.tsx` |
| `media-lists-updated` | `media-service.ts` | `MediaDashboard.tsx`, `MediaEntryForm.tsx`, `ManageListsModal.tsx` |
| `wrapped-status-changed` | `wrapped-service.ts` | `DashboardModule.tsx` |
| `spotify-auth-changed` | `spotify-service.ts` | `SpotifyGymWidget.tsx`, `SpotifySettingsModule.tsx` |
| `google-drive-status-updated` | `google-drive.ts` | `DataManagementModule.tsx` |
| `google-drive-restore-ready` | `google-drive.ts` | `DataManagementModule.tsx` |
| `google-drive-open-restore-modal` | `google-drive.ts` | `DataManagementModule.tsx` |

### 4.2 Navigation, Action & Native Bridge Events
| Event Name | Producers | Consumers |
| :--- | :--- | :--- |
| `app-navigate` | *(external / widgets / modules)* | `Index.tsx` (calls `navigateToLegacyTab`) |
| `app-deep-link` | *(native Capacitor bridge)* | `Index.tsx`, `useTransactionListener.ts` |
| `trigger-add-menu` | `useTransactionListener.ts` | `floating-add-menu.tsx` |
| `trigger-sms-scan` | `ExpensesModule.tsx`, `SmartFeaturesModule.tsx` | `Index.tsx` |
| `simulate-sms` | `SmartFeaturesModule.tsx` | `sms-expense-nudge.tsx` |
| `notification-transaction` | *(native Android listener)* | `sms-expense-nudge.tsx` |
| `upi-payment-result` | *(native Android bridge)* | `PaymentAppChooserModal.tsx` |
| `sms-permission-result` | *(native Android bridge)* | `permissions.ts` |
| `file-picked` | *(native Android bridge)* | `data-migration.ts` |
