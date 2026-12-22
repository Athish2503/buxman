# 📋 Pixel Reimburse (Buxman) - Product Requirements Document (PRD)

---

## 1. Product Overview & Vision

**Pixel Reimburse** (codenamed **Buxman**) is an all-in-one, privacy-first personal finance workspace and reimbursement ecosystem. The application resolves the core pain points of modern expense trackers: privacy invasive cloud backends, forced subscriptions, tedious manual data entry, fragmented travel/vehicle tracking, and poor offline reliability.

By coupling luxury minimalist UI aesthetics with native device integration (Capacitor hybrid bridge, Android transaction interceptors, hardware biometrics, offline OCR, and NLP voice commands), Pixel Reimburse delivers a desktop-class financial hub operating 100% locally on the user's mobile device or desktop browser.

---

## 2. User Personas & Core Use Cases

### Persona A: The Frequent Business Traveler (Alex)
*   **Goal:** Track lodging, flight, client dinner, and rental car expenses during business trips; compile itemized, invoice-ready PDF reimbursement packages to submit to company finance.
*   **Pain Point:** Spending hours manually typing receipt values and organizing photos into spreadsheets after returning from trips.

### Persona B: The Privacy-Conscious Freelancer (Priya)
*   **Goal:** Maintain clean personal financial records without exposing sensitive bank transaction data to remote SaaS tracking platforms or ad networks.
*   **Pain Point:** Skeptical of cloud expense trackers reading bank accounts via third-party financial scrapers.

### Persona C: The Car Enthusiast & Road Tripper (Rahul)
*   **Goal:** Log fuel stop-offs, monitor vehicle fuel efficiency (km/L), track odometer growth, log service checkups, and record visual road trip logs.
*   **Pain Point:** Existing expense apps treat fuel logs as generic text items without mileage math, odometer progression, or visual journey timelines.

### Persona D: Social Roommates & Group Event Organizers (Sam)
*   **Goal:** Split shared restaurant bills, apartment supplies, and trip costs with friends, maintain balance tallies, send settlement reminders, and generate UPI payment QR codes.
*   **Pain Point:** Third-party split apps requiring all participants to create online accounts and constantly ping cloud servers.

---

## 3. Functional Requirements Matrix

### FR-1: Core Expense Management & Reimbursements
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-1.1** | Transaction Logging | Create, edit, and delete expense entries with amount, date, vendor, category, payment method, tax rates, tags, notes, and sub-items. | Critical |
| **FR-1.2** | Multi-Category Engine | Support default and custom expense categories (Meals, Travel, Fuel, Lodging, Supplies, Communication, Healthcare, Entertainment, Utilities, Clothing). | High |
| **FR-1.3** | Receipt Photo Attachments | Capture receipt photos directly via device camera (`@capacitor/camera`) or photo library and associate images with specific transaction records. | High |
| **FR-1.4** | Advanced Filtering & Search | Instant search and filter across expenses by vendor, category, date range, payment method, reimbursement status, and custom tags. | High |
| **FR-1.5** | Monthly & Category Analytics | Interactive charts (Recharts) displaying monthly spending distribution, category breakdown rings, and temporal trend comparisons. | Medium |

### FR-2: Offline Machine Intelligence (OCR & NLP Engine)
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-2.1** | Offline OCR Receipt Scan | Process receipt photos locally using WebAssembly `tesseract.js` worker thread to automatically extract amount, date, and merchant vendor name. | High |
| **FR-2.2** | Voice Dictation Interface | Web Speech API integration (`voice-input.tsx`) allowing natural speech dictation converted instantly into structured text. | Medium |
| **FR-2.3** | Heuristic NLP Parser | Pattern-matching engine (`nlp-engine.ts`) to parse natural language strings (e.g., *"Spent 1200 rupees on petrol yesterday at Shell"*), extracting amount, date, vendor, category, and split details. | High |
| **FR-2.4** | Worded Number Conversion | Convert spoken number words ("twelve hundred", "five thousand", "1.5k", "lakh") into accurate floating-point numbers. | Medium |

### FR-3: Native Financial Transaction Interception (Android Bridge)
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-3.1** | Native SMS/Push Listener | Background Android service (`FinancialNotification`) intercepting incoming bank SMS/push notifications (HDFC, SBI, ICICI, Axis, Paytm, PhonePe, GPay). | High |
| **FR-3.2** | Bank Message Regex Parser | Extract debit transaction details (`sms-parser.ts`), handling currency symbols (`Rs.`, `INR`, `₹`), merchant names, VPA IDs, and transaction dates. | High |
| **FR-3.3** | Ambient Floating System Overlay | Trigger Android "draw over other apps" floating popups allowing instant 1-tap saving, editing, or dismissal of detected bank transactions without switching apps. | High |
| **FR-3.4** | Financial Guidance & Permissions | System permission onboarding flow (`financial-permission-guidance.tsx`) directing users to grant Android Notification Listener and Overlay display permissions. | Critical |

### FR-4: PDF Invoice & QR Code Generation Engine
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-4.1** | Invoice-Grade PDF Builder | Generate client-side downloadable PDF reimbursement packages using `jsPDF` (`pdf-generator.ts`) with custom company letterheads, report IDs, and total cost summaries. | High |
| **FR-4.2** | Receipt Photo Grid Embedding | Automatically compile attached receipt photo thumbnails into formatted secondary pages inside generated PDF files. | Medium |
| **FR-4.3** | Dynamic Payment QR Generator | Render UPI payment QR codes (`qrcode`) on PDF reimbursement summaries allowing single-scan reimbursements directly to the user's UPI ID. | High |
| **FR-4.4** | Report History Log | Maintain local history of generated PDF reports (`sent-reports-list.tsx`) with status tracking (Draft, Sent, Reimbursed). | Medium |

### FR-5: Garage Pro (Vehicle & Fuel Tracking Module)
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-5.1** | Vehicle Profile Manager | Store vehicle profiles (make, model, license plate, fuel type, initial odometer reading). | High |
| **FR-5.2** | Fuel Log Entry | Log fuel fill-ups (price per liter/gallon, total cost, volume filled, odometer reading, fuel station vendor, full tank indicator). | High |
| **FR-5.3** | Fuel Efficiency Calculator | Compute real-time fuel consumption metrics (km/L, L/100km, MPG, cost per kilometer) based on delta odometer distance between fill-ups. | High |
| **FR-5.4** | Roadway & Journey Visualizer | Animated interactive road UI (`RoadwayView.tsx`, `RoadScene.tsx`) displaying fuel stop milestones, odometer nodes, and visual checkpoints along a styled highway spine. | High |

### FR-6: Multi-Destination Trips & Travel Itineraries
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-6.1** | Trip Creation & Tracking | Define trips with title, description, start/end dates, location, travel mode, and total budget cap. | High |
| **FR-6.2** | Expense Association | Link individual logged expenses to specific trips for localized travel expense accounting. | High |
| **FR-6.3** | Travel Itinerary & Checkpoints | Map multi-stage journey checkpoints (`TripDetailView.tsx`) with budget utilization status and remaining trip allocation. | Medium |

### FR-7: Dining Dashboard & Culinary Mapping
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-7.1** | Culinary Log Entry | Record restaurant visits, dishes ordered, rating scores, meal costs, calorie estimates, and rich text dining notes (`DiningEntryForm.tsx`). | Medium |
| **FR-7.2** | Interactive Leaflet Map | Render dining location coordinates on an interactive OpenStreetMap view (`CulinaryMap.tsx`). | Medium |
| **FR-7.3** | Culinary Experience Sharing | Export stylized culinary experience cards (`ShareExperienceModal.tsx`) using `html2canvas` for sharing on social platforms. | Low |

### FR-8: Watchlist & Media Catalog (OMDb Integration)
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-8.1** | Media Tracking | Catalog movies, TV series, and anime with viewing status (Want to Watch, Watching, Completed, Dropped), user rating, and platform tag. | Medium |
| **FR-8.2** | OMDb API Auto-Enrichment | Fetch poster images, release year, IMDb rating, plot summary, genre, and director automatically via OMDb API service (`omdb-service.ts`). | Medium |
| **FR-8.3** | Recommendation Log | Record media recommendations received from friends, linking contact names to media titles. | Low |

### FR-9: Peer-to-Peer Bill Splitting & Settlement Tracker
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-9.1** | Equal & Custom Bill Splits | Split transactions among multiple contacts equally or by custom individual amounts (`SplitBillSection.tsx`). | High |
| **FR-9.2** | Contact Book Manager | Manage offline contact directory (`contact-service.ts`) with avatar selection and settlement history. | High |
| **FR-9.3** | Debt Settlement Tracking | Track net balance owed to or by each contact, supporting partial and complete balance settlements. | High |
| **FR-9.4** | Local Notification Reminders | Schedule native device notifications (`@capacitor/local-notifications`) to send payment settlement reminders (`split-reminders.ts`). | Medium |

### FR-10: Native Biometric Security Shield
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-10.1** | Hardware Biometric Unlock | Authenticate user startup via Fingerprint scan or Face ID using `@capgo/capacitor-native-biometric` (`biometrics.ts`). | High |
| **FR-10.2** | Inactivity Lock Timer | Automatically lock app interface after configurable background idle duration (Instant, 1 min, 5 min, 15 min). | High |
| **FR-10.3** | PIN Passcode Fallback | Provide custom numerical PIN fallback (`biometric-lock.tsx`) if biometric hardware is unavailable or unconfigured. | High |

### FR-11: Google Drive Cloud Backup & Data Portability
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-11.1** | Google OAuth2 Implicit Flow | Authenticate with Google Drive API endpoints using client-side OAuth2 token flow (`google-drive.ts`). | High |
| **FR-11.2** | Cloud Data Export | Package and upload all application collections into a sandboxed JSON cloud file (`BuxmanBackup.json`). | High |
| **FR-11.3** | Cloud Data Import & Restore | Download and restore JSON backup packages from Google Drive with validation and conflict resolution. | High |
| **FR-11.4** | Local JSON & CSV Export | Export transactions, vehicle logs, and contacts to raw JSON or formatted CSV spreadsheets (`csv-exporter.ts`). | High |

### FR-12: Dynamic UI/UX Theme Engine & Customization
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-12.1** | Theme Palette Engine | Switch between predefined luxury visual themes (Obsidian Dark, OLED Pure Black, Neon Cyberpunk, Minimalist Slate) and custom accent colors (`ThemeEngine.tsx`). | Medium |
| **FR-12.2** | Haptic Feedback Integration | Trigger tactile haptic responses (`@capacitor/haptics`) on button taps, list item deletions, and form submissions. | Medium |
| **FR-12.3** | Onboarding Flow | Multi-step interactive tutorial (`onboarding.tsx`) introducing core modules, local storage security, and permissions setup. | High |

### FR-13: System Diagnostics & Debugging Engine
| ID | Requirement | Description | Severity |
| :--- | :--- | :--- | :--- |
| **FR-13.1** | Triple-Tap Hidden Activation | Access system diagnostics route (`/diagnostics`) by triple-tapping the app logo on the home header. | Low |
| **FR-13.2** | Native Notification Simulation | Inject simulated bank SMS strings to verify real-time parsing, toast alerts, and overlay triggers on physical devices. | Low |
| **FR-13.3** | Native Log Console | View un-truncated background service logs generated by the Capacitor native plugin. | Low |

---

## 4. Non-Functional Requirements (NFRs)

### NFR-1: Performance & Latency
*   **Startup Speed:** Initial app splash screen to interactive state render must complete within 2.5 seconds on cold launch.
*   **Memory Sync Latency:** Synchronous `localStorage` read latency must be under **50ms** upon app mount.
*   **OCR Execution Time:** Offline `tesseract.js` image OCR processing must complete under 4.0 seconds for standard smartphone receipt photos.

### NFR-2: Data Security & Privacy
*   **100% On-Device Data Storage:** Application state must remain contained inside device storage unless explicitly exported or synced to the user's personal Google Drive account.
*   **Zero Remote Telemetry:** No third-party network request may be issued without explicit user interaction (e.g., searching OMDb API or initiating Google Drive sync).

### NFR-3: Reliability & Offline Readiness
*   **Offline Operation:** All functional modules (Expenses, PDF Generation, Vehicle Log, OCR Scanning, NLP Parsing, Split Accounting) must run completely offline without an active internet connection.

### NFR-4: Design Standards & Usability
*   **Responsive Layout:** Fully responsive UI layout optimized for mobile screens (320px width minimum) up to desktop viewports.
*   **Accessibility:** High contrast text ratios, standard semantic HTML tags, dynamic screen reader labels, and touch targets conforming to minimum 44x44px dimensions.


---

## Recent Product & Technical Updates (December 2026)

- **Mobile-First SQLite Persistence**: Migrated heavy/relational data (expenses, transactions, gym, media) to `@capacitor-community/sqlite` using a cache-backed hydration pattern, with automatic one-time migration from `Capacitor Preferences` and full JSON/CSV backup & restore compatibility (`data-migration.ts`).
- **Zero-Config Integrations**: Spotify and Google Drive OAuth flows use bundled build-time Client IDs (`.env`) so non-technical users can connect in one tap without entering developer credentials.
- **Dedicated OMDb Integration**: Moved OMDb API key management under **Settings → Integrations → OMDb API**.
- **Public Landing & Legal Pages**: Added `docs/index.html`, `docs/privacy.html`, and `docs/terms.html` for GitHub Pages distribution and Google OAuth verification.
