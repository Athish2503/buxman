# Buxman Refactor Manual QA Smoke Checklist

Run at **360px viewport width** (and on Android at **130%–150% font scale**) before and after each refactor phase to verify zero regressions.

## 1. Add Expense
- [ ] Tap the center **Quick-Add FAB** → select **Expense**.
- [ ] Enter an amount using the Numpad, add a title/vendor (e.g., `Swiggy`, `450`), verify category prediction, and tap **Save**.
- [ ] Verify the new expense appears in **Home** recent activity and **Money → Expenses** with the correct amount and category icon.
- [ ] Reload the app and verify the expense persists.

## 2. Edit & Delete Expense
- [ ] Open or swipe an existing expense in **Money → Expenses** to edit it.
- [ ] Change the amount and title, save, and verify the updated values render immediately and persist across reload.
- [ ] Delete an expense (via swipe or edit flow), confirm deletion, and verify it is removed from the list and totals.

## 3. Claim Status Change
- [ ] Create or mark an expense as **Reimbursable** (`pending`).
- [ ] Open **Money → Claims** (`ReimbursementsModule`) and verify the item appears under pending claims.
- [ ] Transition the claim status (e.g., `pending` → `approved` → `reimbursed`) via swipe or action control.
- [ ] Verify the status badge/totals update and persist across reload.

## 4. Split Creation
- [ ] Create an expense with **Split Bill** enabled (`equal`, `exact`, or `percentage`), selecting at least one contact.
- [ ] Open **Money → Splits** (`SplitsModule`) and verify the split balance and participant breakdown appear accurately.
- [ ] Verify the split persists across reload.

## 5. Theme Switch
- [ ] Navigate to **You** (`SettingsPage`) → Appearance.
- [ ] Switch between **Light**, **Dark**, and **True Black** OLED modes.
- [ ] Verify surfaces, text contrast, status colors, and `<meta name="theme-color">` update cleanly.
- [ ] Reload the app and verify the selected theme and True Black preference persist.

## 6. Legacy Tab Deep Links
- [ ] In the browser console or via native bridge, dispatch:
  ```js
  window.dispatchEvent(new CustomEvent('app-navigate', { detail: 'reimbursements' }));
  window.dispatchEvent(new CustomEvent('app-navigate', { detail: 'food' }));
  window.dispatchEvent(new CustomEvent('app-navigate', { detail: 'analytics' }));
  window.dispatchEvent(new CustomEvent('app-navigate', { detail: 'settings' }));
  ```
- [ ] Verify each legacy tab ID routes to the corresponding Space / Sub-tab / Life module (`money/claims`, `life/food`, `money/charts`, `you`).
- [ ] Verify router redirects (`/dashboard`, `/expenses`, `/settings`) resolve to `/`.
