# 🎨 Pixel Reimburse (Buxman) - System & Software Design Architecture

---

## 1. High-Level System Architecture

Pixel Reimburse is structured as a client-side single-page application (SPA) wrapped in a Capacitor hybrid native shell. The architecture follows a strict decoupled multi-tier pattern:

```
+-----------------------------------------------------------------------------------+
|                                 PRESENTATION LAYER                                |
|  React 18 | TypeScript | Tailwind CSS | Shadcn UI | Lucide Icons | Framer Motion |
|                                                                                   |
|  +--------------------+  +--------------------+  +-----------------------------+  |
|  |  Home Dashboard    |  |    Garage Pro      |  |  Dining / Trips / Watchlist |  |
|  |  (Index.tsx)       |  |  (Vehicle/Roadway) |  |   (Specialized Dashboards)   |  |
|  +---------+----------+  +---------+----------+  +--------------+--------------+  |
+------------|-----------------------|--------------------------|-------------------+
             |                       |                          |
             v                       v                          v
+-----------------------------------------------------------------------------------+
|                              BUSINESS & STATE SERVICES                            |
|                                                                                   |
|  +--------------------+  +--------------------+  +-----------------------------+  |
|  |  useTransactionStore|  |   nlpEngine.ts     |  |    pdf-generator.ts         |  |
|  |  (Zustand State)   |  |   smsParser.ts     |  |    (jsPDF + html2canvas)    |  |
|  +---------+----------+  +---------+----------+  +--------------+--------------+  |
|            |                       |                          |                   |
|            +-----------------------+--------------------------+                   |
|                                    |                                              |
|                                    v                                              |
|  +-----------------------------------------------------------------------------+  |
|  |                            STORAGE ENGINE ENGINE                            |  |
|  |                    storageEngine.ts (Dual Sync Layer)                       |  |
|  |   Synchronous localStorage  <=======>  Async Capacitor Preferences          |  |
|  +-----------------------------------------------------------------------------+  |
+------------------------------------+----------------------------------------------+
                                     |
                                     v
+-----------------------------------------------------------------------------------+
|                            NATIVE BRIDGE & HARDWARE LAYER                         |
|                                                                                   |
|  +-------------------------+  +----------------------+  +----------------------+  |
|  | FinancialNotification   |  | Capacitor Native     |  | Capacitor Hardware   |  |
|  | (Custom Android Plugin) |  | Biometrics           |  | Camera / Filesystem  |  |
|  +-------------------------+  +----------------------+  +----------------------+  |
+-----------------------------------------------------------------------------------+
```

---

## 2. Layered Component Hierarchy & Router Map

### 2.1 Navigation & Route Structure (`App.tsx`)
```
App.tsx
 ├── SplashScreen (Mount startup display)
 ├── Onboarding (Initial setup wizard if onboardingDone === false)
 ├── FinancialPermissionGuidance (Android permission prompt if required)
 └── QueryClientProvider & TooltipProvider
      ├── ThemeEngine (Dynamic CSS variable injector)
      ├── Sonner / Toaster (Toast notifications)
      └── BrowserRouter
           ├── Route "/" -> Index.tsx (Main Workspace)
           ├── Route "/diagnostics" -> Diagnostics.tsx (Debug Panel)
           └── Route "*" -> NotFound.tsx
```

### 2.2 Home Workspace Layout (`Index.tsx`)
`Index.tsx` acts as the central layout container, managing active tab navigation, floating action menus, and modal dialogs:

```
Index.tsx
 ├── Header Bar (Logo with triple-tap trigger, Theme Selector, Biometric Lock, Backup Button)
 ├── Navigation Bar (Tabs: Dashboard, Expenses, Garage Pro, Trips, Dining, Watchlist, Splits)
 ├── Active Module View:
 │    ├── DashboardModule.tsx (Summary Stats, Monthly Chart, Recent Activity)
 │    ├── ExpensesModule.tsx (Expense List, Category Filter, Receipt Viewer)
 │    ├── GarageProDashboard.tsx (Vehicle Log, Fuel Efficiencies, Roadway Timeline)
 │    ├── TripsModule.tsx (Travel Itineraries, Trip Expenses)
 │    ├── DiningDashboard.tsx (Culinary Log, Leaflet Map View)
 │    ├── MediaDashboard.tsx (Watchlist Catalog, OMDb Enrichment)
 │    └── SplitsModule.tsx (Bill Splits, Contact Directory, Debt Tallies)
 ├── FloatingAddMenu.tsx (Speed dial for manual entry, voice input, photo scan)
 └── Global Modals:
      ├── ExpenseForm (Create/Edit expense)
      ├── BiometricLock (Passcode & fingerprint guard)
      ├── PendingTransactionsModal (Unconfirmed native SMS entries)
      ├── ExportDialog (PDF / CSV report generation)
      └── SettingsDialog (App configuration)
```

---

## 3. Core Data Schemas & TypeScript Types

### 3.1 Expense Schema (`src/types/expense.ts`)
```typescript
export type ExpenseCategory = 
  | 'meals' | 'travel' | 'fuel' | 'lodging' | 'supplies' 
  | 'communication' | 'healthcare' | 'entertainment' | 'home' | 'clothing' | 'other';

export type PaymentMethod = 'upi' | 'credit_card' | 'debit_card' | 'cash' | 'net_banking';

export interface ExpenseItem {
  id: string;
  amount: number;
  currency: string;
  vendor: string;
  category: ExpenseCategory;
  date: string; // ISO format: YYYY-MM-DD
  paymentMethod: PaymentMethod;
  description?: string;
  receiptUri?: string;
  isReimbursable: boolean;
  isReimbursed: boolean;
  tags?: string[];
  tripId?: string;
  splitId?: string;
  createdAt: number;
  updatedAt: number;
}
```

### 3.2 Vehicle & Fuel Log Schema (`src/types/modules.ts`)
```typescript
export interface Vehicle {
  id: string;
  name: string;
  make: string;
  model: string;
  licensePlate: string;
  fuelType: 'petrol' | 'diesel' | 'cng' | 'electric';
  initialOdometer: number;
  currentOdometer: number;
}

export interface FuelLog {
  id: string;
  vehicleId: string;
  date: string;
  odometer: number;
  fuelAmount: number; // Liters or Gallons
  pricePerUnit: number;
  totalCost: number;
  stationName?: string;
  isFullTank: boolean;
  calculatedEfficiency?: number; // km/L
}
```

### 3.3 Peer-to-Peer Split Schema (`src/types/split.ts`)
```typescript
export interface Contact {
  id: string;
  name: string;
  avatar?: string;
  phone?: string;
  upiId?: string;
}

export interface SplitMember {
  contactId: string;
  amount: number;
  paid: boolean;
}

export interface ExpenseSplit {
  totalAmount: number;
  splitType: 'equal' | 'custom' | 'percentage';
  members: SplitMember[];
}
```

---

## 4. Storage Architecture (`storageEngine.ts`)

Pixel Reimburse employs a hybrid **Dual-Layer Persistence Pattern** designed to overcome mobile browser storage eviction while maintaining instant synchronous UI rendering:

```
                      +-----------------------------+
                      |   Application Startup       |
                      |   storageEngine.init()      |
                      +--------------+--------------+
                                     |
                                     v
                      +-----------------------------+
                      | Reads all 'reimburse_*'     |
                      | keys from Capacitor         |
                      | Preferences (Native OS)     |
                      +--------------+--------------+
                                     |
                                     v
                      +-----------------------------+
                      | Hydrates browser memory     |
                      | (localStorage)              |
                      +--------------+--------------+
                                     |
                                     v
+------------------------------------+------------------------------------+
|  READ OPERATIONS                   |  WRITE OPERATIONS                  |
|                                    |                                    |
|  Reads instantly from              |  1. Writes synchronously to        |
|  localStorage memory               |     localStorage (Instant UI)    |
|  (0 async wait overhead)           |  2. Async write to Capacitor       |
|                                    |     Preferences (Native Storage)   |
+------------------------------------+------------------------------------+
```

---

## 5. Native Integration Deep-Dive

### 5.1 Android Financial Notification Listener
On Android devices, Pixel Reimburse utilizes a custom native plugin (`FinancialNotification`) implemented in Java/Kotlin:

1. **`NotificationListenerService`**: Registers an OS-level background service listening to `StatusBarNotification` events emitted by apps (HDFC Bank, Google Pay, PhonePe, Paytm, SMS apps).
2. **Text Extraction & Filter**: Extracts notification title, body, and timestamp. Filters non-financial messages using transactional regex strings.
3. **Native Window Manager Overlay**: If enabled, invokes `WindowManager` to render a top-level native system window displaying the parsed transaction amount, merchant name, and quick-action buttons ("Add Expense", "Dismiss").
4. **JS Bridge Communication**: Transmits captured transaction payloads to the React webview via Capacitor bridge events (`window.addEventListener('onFinancialNotification')`).

### 5.2 Capgo Native Biometrics
*   **Hardware Interface**: Invokes `@capgo/capacitor-native-biometric` to trigger Android FingerprintManager / BiometricPrompt or iOS FaceID / TouchID.
*   **Fallback Logic**: If biometric hardware returns failure or is unsupported, the app defaults to an in-app 4-digit PIN lock view (`biometric-lock.tsx`).

---

## 6. PDF Generation & Canvas Render Pipeline

The reimbursement report generator (`pdf-generator.ts`) creates document-grade PDF files purely client-side:

```
+---------------------+     +----------------------+     +---------------------+
| Filtered Expenses   | --> | DOM Canvas Renderer  | --> | jsPDF Document      |
| & Metadata          |     | (html2canvas)        |     | Vector Layout       |
+---------------------+     +----------------------+     +---------------------+
                                                                    |
                                                                    v
+---------------------+     +----------------------+     +---------------------+
| Downloadable PDF    | <-- | Attached Receipts    | <-- | UPI QR Code Builder |
| (Client Machine)    |     | Image Grid Render    |     | (qrcode library)    |
+---------------------+     +----------------------+     +---------------------+
```

1. **Summary Page**: Builds header with company/employee info, date ranges, total claim amount, category sub-totals, and payment QR code.
2. **Itemized Table**: Renders vector-aligned transaction tables detailing dates, vendors, descriptions, category labels, and amounts.
3. **Receipt Attachment Appendix**: Iterates through referenced local receipt image URIs, converts base64/blob streams to canvas elements, and embeds optimized receipt photo grids into secondary PDF pages.

---

## 7. Visual Design System & Styling Architecture

### 7.1 Design Tokens & CSS Variables (`src/index.css`)
Pixel Reimburse utilizes a dark-mode-first HSL token model, allowing fluid theme dynamic swapping via CSS variables:

```css
:root {
  --background: 225 22% 5%;       /* Obsidian Dark #090B10 */
  --foreground: 210 40% 98%;      /* Ice White */
  --card: 225 20% 8%;             /* Deep Slate Card */
  --card-foreground: 210 40% 98%;
  --primary: 263 70% 58%;         /* Vivid Purple Accent */
  --primary-foreground: 210 40% 98%;
  --accent: 190 90% 50%;          /* Neon Cyan Highlight */
  --muted: 215 15% 15%;
  --border: 220 15% 16%;
}
```

### 7.2 Glassmorphism & Micro-Animations
*   **Glass Styling**: UI panels use backdrop filter blur (`backdrop-blur-md`), semi-transparent background tints (`bg-background/80`), and subtle sub-pixel border highlights (`border-white/10`).
*   **Motion Architecture**: UI transitions utilize `framer-motion` spring dynamics for tab switching, modal slide-ins, and animated category progress rings.


---

## Architecture & Design Updates (December 2026)

- **Hybrid Storage Layer**: `storageEngine` (`src/lib/storage-engine.ts`) routes heavy keys to `sqliteStorage` (`src/lib/sqlite-storage.ts`, `@capacitor-community/sqlite`) and lightweight keys to `Capacitor Preferences`, hydrating into `localStorage` at boot for synchronous UI reads.
- **Settings Navigation**: `OverviewModule.tsx` and `settings-page.tsx` expose **Spotify**, **OMDb API**, and **Organization & Billing** under **Integrations**.
- **Public Web Presence**: `docs/index.html`, `docs/privacy.html`, and `docs/terms.html` mirror the **Indigo Flow** palette (`#5659E8`, `#F5F5F8` / `#14141B`) and typography (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`).
