# RAJVISION — Mobile-only reference-matched UI redesign

## 1. Mandatory scope

Implement the mobile UI redesign in the existing application. The ten supplied November 30 mobile screenshots are the visual source of truth for mobile. The previous SV2 desktop specification (`Pasted text(4).txt`, or its equivalent in the repository) remains the desktop reference. This new instruction supersedes its mobile adaptation rules only.

**Do not change the existing desktop UI, even slightly.** Preserve desktop layout, tables, sidebar, typography, colors, spacing, dialogs, controls and responsive behavior outside the mobile range. Do not redesign desktop to match the mobile screenshots. Do not repeat the earlier application-wide CSS migration as part of this task.

Preserve all existing features, routes, APIs, Supabase schema and policies, authentication, permissions, payment and GST calculations, WAHA messaging, queues, imports/exports, validation, state and persistence. Do not add reference-only features or remove existing features. Never hardcode customer names, phone numbers, IDs, subscriptions, counts or balances from screenshots. Use live application data.

## 2. Reference assets

Copy the original November 30 JPEGs into `design-references/mobile/` and keep their filenames. Keep previous desktop assets separately in `design-references/desktop/` or their existing location. Inspect all ten mobile images before coding. The screenshots include repeated views of the same screens; use all of them to verify consistency.

Reference files (all 716 × 1600):

- `WhatsApp Image 2026-11-30 at 2.03.57 PM (1).jpeg`
- `WhatsApp Image 2026-11-30 at 2.03.57 PM (2).jpeg`
- `WhatsApp Image 2026-11-30 at 2.03.57 PM.jpeg`
- `WhatsApp Image 2026-11-30 at 2.03.58 PM (1).jpeg`
- `WhatsApp Image 2026-11-30 at 2.03.58 PM (2).jpeg`
- `WhatsApp Image 2026-11-30 at 2.03.58 PM.jpeg`
- `WhatsApp Image 2026-11-30 at 2.03.59 PM (1).jpeg`
- `WhatsApp Image 2026-11-30 at 2.03.59 PM (2).jpeg`
- `WhatsApp Image 2026-11-30 at 2.03.59 PM.jpeg`
- `WhatsApp Image 2026-11-30 at 2.07.32 PM.jpeg`

The reference views are Customer List, Customer Filter & Sort, Navigation Drawer, Customer Details popup, Edit Customer and Add Payment. Identify each by its visible heading rather than assuming filename order. If assets are missing, report the limitation; do not claim pixel-perfect matching.

## 3. Responsive isolation and implementation

- Inspect the repository, current styling, package manager, existing breakpoints, routes and feature inventory. Record git status and preserve unrelated changes.
- Use the existing Tailwind CSS setup. If the earlier migration is incomplete, do not migrate desktop styles in this task. Use mobile-scoped Tailwind utilities and narrowly scoped styles where necessary. Never change shared global tokens, resets, fonts or component defaults in a way that affects desktop.
- Proposed mobile range: viewport width below 768 CSS px; 768px and above retain existing UI. Inspect existing breakpoints first and report any necessary adjustment. This breakpoint is a proposed implementation choice, not a measurement from the images.
- Prefer separate mobile presentational components sharing existing hooks, data, actions and validation. Do not mount duplicate active forms, queries or subscriptions. Preserve desktop component markup and classes wherever possible.
- Use responsive visibility or a reliable existing viewport mechanism without hydration mismatch. Keep navigation, focus and scroll behavior correct when resizing.
- Capture baseline desktop screenshots before editing. Implement mobile screens, then compare desktop before/after at identical viewport, data and state. Fix all unintended desktop differences.
- Do not stop at a plan: implement and verify the changes.

## 4. Mobile visual system

The screenshots are Android app captures, not raw CSS. Their 716px width corresponds approximately to a 360–400 CSS px phone. Scale dimensions proportionally; do not use screenshot pixels directly as CSS pixels. Do not recreate Android status bar, notification icons, battery or system navigation bar. Respect actual browser/PWA safe areas.

Use these approximate mobile-only tokens and refine against the images:

| Token | Starting value |
|---|---|
| Header / primary | #A82360 |
| Drawer header gradient | #A82360 to #EF1261 |
| Customer card | #505B6C |
| List/payment background | #D7DFEC |
| White surface | #FFFFFF |
| Neutral screen | #F7F7F7 |
| Text | #171717 |
| Muted text/icons | #888888 |
| Active indicator | #4CAF50 |
| Outstanding on dark card | #FFEB3B |
| Floating add button | #FF2675 |
| Payment blue | #404FAE |
| Complaint purple | #9C27B0 |
| Outstanding on white | #EF4444 |
| Footer gradient | #ED1460 to #6335A7 |

Use rounded, friendly sans-serif typography resembling the reference, with Tamil-capable fallback (Noto Sans Tamil or existing equivalent). Exact font is not known. Body approximately 15–17px; app bar title 21–23px; customer name 18–20px bold. Keep the classic mobile app appearance, not a modern SaaS reinterpretation. Use modest corner radii (5–8px), visible soft shadows, white panels, and thin grey separators. Reserve pill shapes for the reference action buttons.

## 5. Customer list

- Full-width maroon app bar, approximately 56–60px high: hamburger left, Customers title, search, refresh and filter icons right. Wire existing actions. Search should expose existing search functionality and clear/close control; preserve search semantics.
- Replace the desktop table presentation on mobile only with vertically stacked dark slate cards. Approximate outer margin 5px, gap 6px, padding 10–12px, minimum height 86–96px. Allow wrapping for long Tamil names and addresses.
- First row: green active dot and bold white customer name. Second row: white `ID : ...` left, yellow outstanding amount right. Third row: address in white/light grey, aligned toward the right as in reference. Inactive status must reflect actual data.
- Entire card opens existing customer details. Keep all existing actions and data accessible through the appropriate mobile detail or action interface; do not silently discard desktop columns or bulk actions.
- Fixed/sticky bottom gradient summary with two equal columns: customer count and outstanding total, white bold values and smaller labels. Preserve actual totals/filter semantics. Never hardcode screenshot totals.
- Pink circular floating add button with white plus, approximately 56px, bottom right above summary. Opens existing Add Customer workflow. Add sufficient list bottom padding so last card remains reachable.
- Keep pagination/loading/error/empty states and existing selection behavior. Do not load unnecessary records or replace real data with mocks.

## 6. Navigation drawer

- Left overlay drawer approximately 84–85% of viewport width, full available app height, with dark translucent backdrop over current screen.
- Header: maroon-to-pink gradient, circular avatar, existing product name and actual role. Reference reads RAJVISION / Admin; preserve actual branding and authenticated role.
- White navigation body with grey icons on left, dark labels and grey right chevrons. Rows approximately 56–62px high; vertically scrollable.
- Reference order: Dashboard, Add Customer, Customers List, Add Payment, Payments List, Invoices List, Add Complaint, Complaints List, Internet Expiry Report, Collection Summary, Printer Settings, Logout. Map only existing authorized routes and retain other existing modules, including messaging/broadcast if present. Do not create missing modules.
- Close on backdrop, Escape or navigation; restore focus and prevent background scrolling. Keep logout behavior unchanged.

## 7. Customer Filter & Sort

- Right-side overlay drawer approximately 84–85% viewport width; dim the underlying customer list. Header gradient and white `Customer Filter & Sort` title, approximately 52–56px high.
- Light neutral background, single-column vertically scrollable form. Each field has label above current value, dropdown chevron right, thin bottom divider. Approximately 76–84px per field group.
- Reference order: Sort By (Customer ID shown), sort direction icon, Customer Status (Active shown), Connection Type, Resident Type, Street, Area, Collection Agent, Outstanding Amount. Other values shown as All. Preserve actual defaults, operators and all existing filter fields, including those not pictured. Do not force Active if the existing default differs.
- Sticky white footer with equal-width outlined Reset Filter (maroon) and Apply Filter (green) buttons, slight shadow and 4–6px radius. Keep buttons visible while scrolling. Preserve draft/apply/reset semantics and existing query behavior.

## 8. Customer details popup

- Centered white modal approximately 91% viewport width with small corner radius, shadow and dimmed backdrop. Scroll content on short screens. Separate circular black close button with white X below modal, above bottom safe area; ensure it remains reachable.
- Header: orange circular initial avatar with green border, bold customer name, green status dot and grey ID, pink circular edit button at right. Address below, followed by divider.
- Contact row: phone icon and actual number; circular WhatsApp green, SMS cyan and call blue actions. Use existing supported actions and safe links; do not send automatically. Wrap if necessary without clipping.
- Centered Number of Connections row with dividers. Collapsible Subscription Details section with blue/purple TV icon and chevron.
- Blue VC Number panel with copy action when supported. Show MSO below. Compact bordered subscription table: Subscription, MRP, GST, Total; bold total row. Preserve actual package breakdown and calculations. Support multiple connections if already supported.
- Two-column financial summary: Monthly Subscription in pink and Outstanding Amount in red, smaller grey labels below.
- Bottom equal-width pill buttons: purple `+ Complaint`, blue `+ Payment`. Open existing workflows with selected customer. Do not add unsupported actions. Preserve all other existing detail actions in accessible mobile locations.

## 9. Edit Customer

- Maroon app bar with back arrow and `Edit Customer` title.
- Dark slate customer summary card with active status, name, ID and address, matching list style.
- Four white full-width section rows separated by approximately 14–16px neutral gaps, with soft shadow. Rows about 60–66px high, colored circular icon left, dark label, grey pencil right.
- Customer Details: cyan user icon. Contact Details: orange contact icon. Cable Details: purple monitor icon. Internet Details: yellow network icon.
- Open existing edit fields in corresponding sections; retain every field, validation, save/cancel action and permission. The reference does not show the expanded forms, so use consistent mobile styling for them without inventing behavior. Keep unsaved-change handling.

## 10. Add Payment

- Maroon app bar with back arrow and Add Payment title; light blue-grey page background.
- Dark customer summary card at top. White segmented tab panel immediately below, active tab maroon with white text; inactive white with dark text. Reference tabs Cable and Others; preserve actual supported payment categories.
- White rounded form panel with shadow, padding approximately 10–12px. Use two-column label/value layout when space permits; stack at narrow widths if necessary to avoid clipping.
- Reference order: Payment For (dropdown), Bill To (contact), Outstanding (red bold amount), Amount Paid (numeric input), Payment Mode (dropdown), Comment (full-width multiline field), Add Discount (checkbox). Use existing field types, defaults, discount controls and validation; preserve any additional fields. Do not infer business rules from the example values.
- Inputs use simple bottom borders, dark text, grey dropdown chevrons. Large maroon pill SUBMIT button centered near bottom, about 78–82% panel width and 42–46px high, white text and soft shadow.
- Preserve existing submit handler, loading/disabled state, duplicate payment prevention, success/error feedback and all payment calculations. Do not create test payments in production.

## 11. Other mobile pages

Dashboard, Add Customer, Payments List, Invoices, Complaints, Reports, Messaging, Broadcast and Settings (where present) should use the same mobile-only app bar, cards, compact forms and drawer styling. No exact screenshots were supplied for these pages; use the shared visual language rather than claiming exact replication. Keep all current functionality and accessibility. Desktop versions remain untouched.

## 12. Verification and acceptance

- Compare mobile screenshots at 360, 390, 412 and 430 CSS px widths; also check 320px and breakpoint boundaries. Use proportional reference comparisons excluding OS chrome. Check Tamil and English, long text, keyboard open, scrolling, safe areas and landscape.
- Compare all six pictured screen types against references, including drawer open, modal open, filter scroll, edit sections and payment form.
- Compare desktop baseline and final screenshots at 1222×871, 1366×768, 1600×757, 1600×761, 1600×769 and 1600×825 where applicable. Desktop should have no intentional visual differences; investigate screenshot differences caused by dynamic content separately.
- Verify existing routes, customer search/filter/sort, add/edit, contact actions, payment and discount flow, permissions, messaging and imports/exports. Use mocks or test environment for side-effecting actions; never send real messages or alter production data for testing.
- Verify keyboard focus, accessible names, modal focus management, reduced motion, touch targets (aim for 44px), no horizontal page overflow, no hidden controls or clipped footers.
- Run available lint, typecheck, tests and production build. Inspect git diff for unrelated changes. Do not deploy, commit or push without separate authorization.

### Final report required from Codex

Report changed files, mobile screens implemented, desktop screenshot comparison results, functional checks, test/build results, remaining visual differences, missing features/assets and blockers. Explicitly state whether desktop was verified unchanged; do not claim pixel-perfect fidelity or successful checks without evidence. If screenshot fidelity conflicts with existing functionality or accessibility, preserve functionality/accessibility and report the deviation.

**Final priority: Existing functionality unchanged; existing desktop UI unchanged; mobile UI matches the supplied screenshots as closely as possible.**
