# ROADMAP: Galmee Coffee

## M-polish: everyday details

- [x] Farmer card with a QR code: made for one farmer or a whole kebele, printed on the 80 mm roll or one per A6 page; a lost card is replaced and the old one stops working
- [x] Scan a farmer's card on Buy (also with no network, from the list on the phone) and on Farmers (opens the statement, where advances are given); the printed number F-0042 can be typed instead
- [x] Season start, end and next-opening days are picked in the Ethiopian calendar (day, month, year) with the shared day field instead of a Gregorian date box

## M-next: Tier 1 close-out

- [ ] SMS sender wiring for queued farmer receipts (shared Edge Function)
- [x] Offline queue for `cf_record_purchase` (client_ref exists)
- [x] Sync status indicator on buy screen
- [x] Logout warns before dropping unsent weighings, then clears the phone's queue
- [x] Buy screen opens offline from a cold start (farmers and grades kept on the phone)
- [x] Waiting/refused weighings shown on the Today screen too

## M-after: Tier 2 and 3

- [x] Collection-point field on purchases + per-point report: places in Setup, chosen once per phone, kept with weighings made offline, compared under Reports and in the full export
- [x] Season settlement sheet per farmer (print)
- [x] Owner evening Telegram summary: weighings, kilos, cash paid out, what is owed
- [x] Staff invite: owner or manager invites a clerk or manager by link, code or QR (Setup → People who work here); the person signs up or logs in and joins with the code
- [x] Per-clerk purchase report on Reports (weighings, kilos and money per clerk for today, this week or this Ethiopian month)
- [x] Lot dispatch: buyer, price realized, margin per lot (the sale is recorded or corrected on the Warehouse screen by the owner or a manager; weight difference and total margin shown; in the full export)
- [x] Reports: advances and payments per clerk, with a warning for advances to farmers who have never brought coffee
- [x] Reports: comparison by the farmers' kebele (kilos, farmers, average price, advances)
- [x] Export-all to Excel
- [x] Season opening letter per farmer (print): last season's kilos, bonus, advance available, opening day
- [x] Advance risk board (owner/manager): advances not yet covered by coffee, farmers quiet for more than 14 days first, recovery pace, tap through to the statement
- [x] Risk strip on the farmer page and before giving a new advance
- [x] Season-end forecast on the risk board: kilos still expected from last season's curve, who will still owe at season end listed first
- [x] Season dates and quiet-days setting per business (default Meskerem 1 to Yekatit 30, 14 days), used by the advances list and the farmer page

Out of scope: moisture-meter integrations and quality scoring beyond the free-text moisture note; a second calendar screen (the Ethiopian date is already shown everywhere).

## M-next: At the scale

- [x] Give money: pay a farmer right after the weighing or give an advance, by card, name or number; "Pay all"; warns above what is due
- [x] Money given without a connection waits on the phone behind the weighings and is sent once
- [x] Today shows the money given to farmers, cash apart from other ways, with each handover
- [x] Period CSV and season letters hold every row, also past 1,000 weighings or farmers
- [x] Forms keep what was typed when something is refused; a missing record keeps the navigation
- [x] Slip for each payment or advance (58 or 80 mm), with what is still due and a line for the farmer's signature or thumbprint
- [x] Cash given to a clerk in the morning and counted back in the evening
- [x] Several sacks on one weighing: each weight as the scale shows it, the empty sack taken off every time (remembered on the phone), and the kilos follow; also without network
- [x] Whom still to pay: the number of farmers and the total on the farmer list, one tap to see them, the biggest amount first
- [x] The season on one screen: kilos and average price week by week and per grade, against the season before until the same day, and what the season's lots brought in after the farmers' price
- [x] The margin on the Warehouse screen counts every sold lot; lots, farmers and cash handovers can all be shown in full

## M0: Foundation (shared pattern for all Galmee products)

- [x] Next.js App Router + TS + Tailwind + shadcn/ui scaffold; `npm run build` passes
- [x] PWA manifest, icons, offline shell; installs from Android Chrome
- [x] Supabase client (`@supabase/ssr`) with `.env.example` values; middleware session refresh
- [x] Auth: sign up, log in, log out; after first signup call `create_tenant` (vertical `coffee`)
- [x] next-intl with `am`, `om`, `en`; language switcher; Ethiopic-friendly font (Noto Sans Ethiopic)
- [x] Ethiopian calendar date display helper + tests
- [x] App shell: bottom navigation on mobile, sidebar on desktop, tenant name and logo
- [x] Staff management (owner only): invite staff, set role, switch someone off
- [x] Generated Supabase TypeScript types committed (core and this app's tables only; the data layer is typed by them)

## M1: Core screens

- [x] Customers (the farmers): list, search by name/phone/number, detail with balance
- [x] Items and stock: grades and prices in Setup, each weighing goes into the open lot, stock by grade
- [x] Payments and credit: payments and advances to farmers, statement with running balance
- [x] Reports: today / this week / this Ethiopian month; export CSV
- [x] Offline queue for weighings and for money given to farmers, sent in order, with a waiting/refused indicator

## M2: Galmee Coffee features

- [x] Farmer register
- [x] Purchase entry (farmer, kg, grade, price/kg, moisture note)
- [x] Advances to farmers
- [x] Farmer statement
- [x] Daily purchases by grade
- [x] Warehouse stock by grade
- [x] Migration: cf_farmers
- [x] Migration: cf_grades
- [x] Migration: cf_purchases
- [x] Migration: cf_advances
- [x] Migration: cf_lots
- [x] Payment due = kg x price - advances
- [x] Lot totals by grade

## M3: Notifications

- [ ] SMS receipt to the farmer after each purchase
- [x] Edge Function reads the `notifications` queue and sends the Telegram messages, every minute
- [ ] The same queue sends SMS (needs the key of the SMS service)

## M4: Demo ready

- [x] Demo tenant "Galmee Coffee Demo" with data: 50 fictional farmers in five kebeles, 4 grades, last season complete and this one until the day it was loaded, with lots, sales, advances and payments (`supabase/demo/coffee_demo_data.sql`)
- [x] Demo login for the demo business (the password is handed over privately, never committed)
- [x] The main action works in airplane mode: the weighing screen opens cold from its kept copy, a purchase waits on the phone and is recorded once when the internet is back (checked in a real browser at phone size with the network cut)
- [ ] Amharic and Afaan Oromo text reviewed list in the decision log for Alpha (native speaker)

## M5: Client ready

- [x] Receipt printing (58/80 mm thermal): each weighing, from the "recorded" note on Buy
- [x] Telegram receipt: the receipt as a text through any app that shares, from the clerk's own phone
- [x] Data import from Excel/CSV (farmer list: name, kebele, phone; Amharic, Afaan Oromo or English headers; people already in the book skipped)
- [x] Export all tenant data to Excel (see M-after)
- [x] Error monitoring hook (Sentry, DSN via env): server errors from pages, routes and actions
- [x] README: setup, env vars, deploy steps

## Q: Quality and security baseline (do these inside M0 and M1, not after)

- [x] `docs/DESIGN.md` written per the frontend guidelines (palette, type with Ethiopic support, layout wireframes, reviewed against generic defaults)
- [x] Tailwind theme tokens and `next/font` fonts from DESIGN.md
- [x] `server-only` Data Access Layer in `src/server/dal/`; every Server Action validates with zod and re-checks auth + role
- [x] Security headers and CSP with nonce (the security guidelines section 5)
- [x] Cross-tenant RLS test extended to this product's tables and passing
- [x] Playwright screenshot script for 360 px and 1280 px
- [x] `npm audit` clean, Dependabot active
- [x] Self-audit (the security guidelines section 9) recorded in the dev log
- [x] Public "Your data and Galmee" page (`/trust`, am/om/en): whose data it is, who sees it, weighings and advances that cannot be edited or deleted, weighing without network, leaving with your data, how to report a problem; each sentence is shown only when the feature behind it has shipped here (claims checklist checked by tests). `/.well-known/security.txt`; link on the login and sign-up pages
- [x] Screen theme: Light, Dark or follow the phone (at the end of home on a phone, in the side bar on wide screens); kept per browser and painted by the server, so there is no flash; dark colours pass WCAG AA (contrast test, and axe in both themes in the screenshots script)
- [x] The phone's address bar follows the chosen screen theme (the header colour in light and in dark, both with media queries when following the phone)

## M-offline: a phone that opens anywhere, and a phone that is shared

- [x] Every screen a person opened by tapping also opens without a network, with its scripts, and so do the weighing and payment screens, even if nobody opened them; until now only a screen loaded whole was kept, so a tapped one could answer "no internet" during a power cut
- [x] Log out removes the kept screens from the phone, also those of anyone who was logged in there before, and waits until everything recorded without a network is sent, so it never goes out under the next person's name
- [x] A broken connection never throws away what was typed in a form: the text stays, and the screen says whether it was sent or may already be saved

## M-payday: paying and telling farmers without extra tools

- [x] Pay day: everyone who is still owed, by kebele, with the notes to bring so that nobody needs change, a sheet to sign or thumbprint, and all payments recorded in one go; without a connection the payments wait on the phone, nobody is paid twice, and a payment the book refuses says so on its row
- [x] The receipt of a weighing and the slip of a payment as a text: an SMS from the clerk's own phone, or any app that shares; no paid message service needed
- [x] The receipt of a cancelled weighing can no longer be printed as if it were good
- [x] Today's prices per grade on one page, to print for the wall at the scale or to send to the farmers
- [x] A percentage taken off for damp or dirty coffee: the kilos to pay follow, and the receipt says what was taken off and from what weight. Weights and prices typed with a comma are understood
- [x] What a lot must bring: the lowest price for a kilo without a loss, with transport and the weight that is lost on the way (from the business's own sold lots), and what is left at the price a buyer offers
- [x] A farmer's account as a text, in season and off season: the coffee of the season, loans and payments, and a friendly line about what is still open or still to be paid
- [x] A warning when the same farmer, grade and weight is written down a second time on one day, also when the first one still waits on the phone

## M-buyer: what the exporter and the driver ask for

- [x] A page for each lot: the kebeles and farmers the coffee comes from, with kilos and shares, on paper or as an Excel file without prices or phone numbers
- [x] A delivery note for the driver of a lot: buyer, driver, plate, bags and weight, with room for the weight at arrival and three signatures
- [x] Messages to farmers from the clerk's own phone, by kebele: money that is waiting, today's prices, advances still open; one tap each, and the list remembers who was written to
- [x] Reports go back: any earlier day, week or Ethiopian month, not only the current one
- [x] The days of a report for the accountant as an Excel file: coffee bought beside advances and payments per day, every weighing, and every advance and payment with who gave it

## M-drawer: expenses, and what a season really leaves

- [x] Expenses (transport, wages, sacks, rent and others), what the owner took, what went to the bank and change put in are written down when they happen; a wrong one is struck out with a reason (owner and managers); in the Excel export
- [x] The season report takes the expenses off what the sold lots left, by kind of expense

## M-words: in the farmer's own language

- [x] Receipts, slips, letters, settlements, cards, the price sheet and texts in the farmer's language, whatever the clerk's screen is in; the phone remembers the choice
- [x] Settlement sheets for a whole kebele in one print job, one farmer to a page, for the last day of the season
- [x] Cash for the next buying day: what a usual and the biggest of the last days took, what farmers are still owed and what the clerks still hold
- [x] A proforma for an exporter or a roaster from a lot in the warehouse: kilos and the last price of that grade filled in, VAT, conditions and TIN, on A4 or as a text
- [x] A lot weighed again in the warehouse: how much is gone since the book, with day and name, louder when it is more than drying.
- [x] The fields of a farmer: found by the phone in the field, also without a network, or typed, and for each lot how much of the coffee has a known field, with a GeoJSON file for buyers who sell to Europe.
- [x] Who stays away this season: farmers who brought coffee last season and little or nothing until the same day of this one, the biggest gap first, to call or to write to
- [x] The season's bonus paid out like coffee: put on every account in one go when the season is over, then due on pay day, in balances and on receipts; a wrong one is taken back with a reason.
- [x] What waits on the phone goes out even when the network comes back in the middle of a failing try, and is tried again every half minute while the phone believes it is online

## M-subscription: paying for Galmee

- [x] Subscription page for owner and manager: state, the price of a harvest season (counted as six months), how to pay, "I have paid" and the payments sent; a note under the header when a payment is due, and read-only screens that say so once the days are over
