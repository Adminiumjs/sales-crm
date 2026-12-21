# Sales CRM

A sales app for [Adminium](https://adminium.dev), for a team that sells: deals on a board, quotes a
customer accepts from a link, companies and contacts, the team's targets, cover and one-to-ones,
an inbox of enquiries, and the stock a deal waits for. It is for any business, in its own currency
and its own language: the install's currency, the business's time zone and working week, and each
person's language as they chose it in Adminium.

It runs inside Adminium: its screens read and write through the signed-in person's own session,
so every figure on them is what the server answers that person. It needs Adminium 0.3.99 or newer.

## What installs

| | |
| --- | --- |
| Key | `crm` (tables are named `crm_…`) |
| Parts | 11: Selling, Accounts and The team always; Inbox on; Quotes on with Invoices & Receipts; Supply on with Inventory; Surveys on with Forms; Showroom and samples, Jobs on site, After the job and Vehicles and crew off until switched on |
| Tables | 79 |
| Screens | The app's own screens (below), a customer's quote page, and a "Sales CRM" section in Adminium's own console |
| Roles | 9 |
| Shipped rules | 26: fifteen switched on (a deal's history, a won deal's job, the crew's day sheet, the aftercare call, and the three somebody must act on: an approval asked, a customer's yes on a lost deal, a sign-off refused), nine that tell people, switched off, the brochure an enquirer asks for and the survey after a sign-off, switched off |
| E-mails | 19, each in eight languages |
| Sample data | "Meridian", an office-furniture wholesaler in pounds: 704 rows in 70 tables, 16 people, three teams (sales and two crews); with Forms, five forms (none live: open one in Forms to use it), the fit-out survey's seven invitations and 21 answers; with Live chat, the website chat Veldt Studios' enquiry came from (nine lines: an automatic answer, a reply from Dana) and two answers; with Pages, four landing pages in the adding person's language (the showroom's open day, its thanks page and the acoustic booths, live; the spring open day, a draft) and the "Open day" funnel, linked to the brochure rule; with Lead finder, the four people it found at the sample's five architects' practices (one told, one waiting to be told, one whose mail bounced, one who agreed by phone) and where five of their details came from |
| Languages | English, German, French, Danish, Czech, Egyptian Arabic (right to left), Simplified and Traditional Chinese |
| Databases | Postgres, MySQL, SQLite |

### The parts

The install asks which parts to start with; each can be switched on or off later (the app's
settings in Studio → **Parts**). A part that is off has no screens, no menu lines, no console
cards and runs none of its rules; its records stay.

| Part | Starts | What it holds |
| --- | --- | --- |
| Selling | always on | Today, This week, the board, a deal's room, site visits, saved views and searches, handing a deal over, Closed, Why we lose; the manager's Team view, Stage health, Nudges and Activity feed |
| Quotes | on, with Invoices & Receipts | Quotes and their versions, Approvals, the customer's quote page |
| Accounts | always on | Companies, contacts, a company's timeline, Territory (a map), Paste a list, Renewals, Repeat orders, Referrals |
| The team | always on | Messages, Targets, the Weekly meeting, One-to-one notes, Coaching, New starter, Cover |
| Inbox | on | The team inbox (an enquiry typed in by whoever takes the call, or left in the website chat), Trade-show leads with a pasted list |
| Supply | on, with Inventory | Stock and lead times, the Supplier scorecard |
| Showroom and samples | off | Showroom bookings and follow-ups, the Sample library and returns, Display stock; the front desk's home |
| Jobs on site | off | A won deal's job, Deliveries, the Day sheet, the Route, Sign-off, Snags, Delivery notes, Recycling; the field crew's phone (My day, ticks, signing a job off with the customer's signature and photos, snags) |
| After the job | off | Aftercare calls (one booked when a job is signed off), What customers said, Complaints, Warranty claims |
| Vehicles and crew | off | Vehicles and their checks and faults, Fuel, Time sheets, Training and certificates, Subcontractors, Insurance claims; on the crew's phone My vehicle, My hours, My certificates |

### Add-ons

The app needs none. **Invoices & Receipts** (1.0.14 or newer) is ticked at install: a quote is one
of its documents, so it numbers the quote, works out its tax and prints it. Installed without it,
the Quotes part is left out (no quote tables, screens or links) and comes in when the add-on is
connected. **Inventory** (1.0.14 or newer) keeps the stock: without it Supply's menu lines open a
page that says what Supply waits for and who connects it. **Offers** (a reward for a customer who
refers another) is suggested and not ticked. **Forms** (1.0.15 or newer) is ticked: an answer to a website form becomes an enquiry in the Team inbox, with the form's name on it, and a survey fills customer feedback. **Live chat** (1.0.30 or newer) is suggested and not ticked: a question a visitor leaves in the website chat outside hours becomes an enquiry in the Team inbox ("Chat", no company yet: claiming it asks for one), staff answering a chat in hours make one with "Make an enquiry", and the enquiry's card has "Read the chat" for the inbox's roles (the admin, the sales manager, the rep, the marketer and the front desk; Read-only reads no chat). Without Live chat there is no button. **Pages** (landing pages, 1.0.31 or newer) is suggested and not ticked: the marketer's home shows each funnel's views per step this month, and she reads the pages and funnels without changing them (an admin builds them in Pages). **Lead finder** (1.0.32 or newer) is suggested and not ticked: it finds companies in the public registers by trade and town and adds them to Companies with their number, phone, address, what they do and a few words about them, owned by whoever adds them, and fills in an empty detail of a company already here.

### The roles

Each is installed as `crm-<key>`. A person's menu is their role's; what they read in it is what
the server gives them. A person with two roles gets both menus, the first role's home leading. The
install's owner, who holds none, gets the CRM admin's menu.

| Role | Key | Lands on | In short |
| --- | --- | --- | --- |
| Sales rep | `rep` | Today | Their own deals and what hangs on them (a helper or a cover reaches a colleague's); companies and contacts |
| Sales manager | `sales-manager` | Team view | The deals of the people they lead; approves a discount (not their own); targets, cover, one-to-ones, coaching |
| CRM admin | `admin` | Team view | Everything but the private one-to-ones and coaching; the app's settings |
| Account manager | `account-manager` | Home | Companies and contacts; a deal once it is won, and an open one while he is on it; renewals, repeat orders, referrals; after the job |
| Marketer | `marketer` | Home | Enquiries and trade-show leads; companies; this month's campaigns, form answers, funnels and website chats, read only; no deal, no amount |
| Front desk | `front-desk` | Team inbox (Home with the showroom) | Types in an enquiry; the showroom's bookings and samples; no deal |
| Operations manager | `ops-manager` | Stock (Home with Jobs on site) | Supply; jobs, deliveries, crews; vehicles and time sheets; a won deal's name to make its job, no amount |
| Field crew | `crew` | My day | His crew's visits and snags, signing a job off, his vehicle, hours and certificates; no amount anywhere |
| Read-only | `read-only` | Team view | Reads everything but what is private; writes nothing, and the server refuses a write |

Every "may not" is the server's: a screen without a button is never the only thing in the way.

The CRM admin and the sales manager may also give back money a customer paid online for a quote
(the install asks the owner to allow it, as Adminium's "may refund online payments").

### Paying for an accepted quote

A customer can pay online once they accept a quote: a deposit (a whole percentage of the quote,
tax included) or the whole amount, as Settings → Selling → **Payments** says. Nothing is asked
at install, and the card shows only once someone who manages payments has switched the CRM on in
Adminium's **Studio → Payments** (it arrives switched off). The CRM admin and the sales manager
set it. A quote takes the setting when it is made, so a change never moves what a quote already
asks.

- **The customer** sees "Pay {amount} now" on their quote page after they accept, and a button
  in the "quote accepted" e-mail. They pay on the Stripe or PayPal page, through Adminium's pay
  page, and come back to the quote, which then says what was paid, or how the payment stands:
  the bank still confirming it (some ways take days; the page says not to pay again, and the
  quote says so each time it is opened until then), didn't finish, or the time on that page ran
  out (nothing was taken, and "Pay now" is there again). They can always wait for a call
  instead. A quote accepted on a deal that was lost reads as before: nothing is taken for
  work the business has written off.
- **The office** sees a Payments block on the quote, under the totals: what was asked, each
  payment (online, with the service, or one recorded by hand in Adminium's payment panel),
  each refund (with who asked for it, why and their note, for those who may see payments or
  refund them), and what is still to pay when the work is done; "Copy pay link" while
  something is due; "Refund" for the two roles that may. The deal room's Quote card says what was paid.
- **Paying moves nothing.** The quote stays accepted, and the deal stays where it is until
  somebody closes it, won or lost. A refunded deposit is due again: the customer's page offers
  "Pay now" again, and the business withdraws the quote if the work is off.
- **Who keeps the money.** Adminium is never a party to a payment: the business's own Stripe
  or PayPal account takes it, and Adminium writes each payment once into the quote's payments
  (`quote_payments`), with its reference, its service and its currency. Nobody types one there.
- **Payments off** (no service connected, a server customers cannot reach, the desktop app, or
  the CRM not switched on): every screen and e-mail reads exactly as before.
- **Trying it first.** While someone who manages payments rehearses in Adminium, the quote page
  they open shows a test band and takes test payments only, on sample quotes.

### What Adminium keeps for you

- **A deal's amount** is its newest sent quote's total before tax, else the figure typed on it.
  Its weighted value is that amount at its stage's odds.
- **A discount needs approval** when a quote stands further under list than the setting allows (5 %
  at install) or a line has no list price; it cannot be sent until a sales manager approves it,
  and a quote made cheaper afterwards is asked again.
- **A deal's history**: each stage move, who made it and when, the amount each quote was sent at.
- **A closed deal is locked**, but for its closing note and its lost reason.
- **The customer's link** opens one quote and nothing else: accepted once, with a name, or declined.

### The rules

Fifteen are switched on at install: a deal's mark and first history line; a line for each stage
move (two rules, so that a deal moved several times before the rules run keeps every move); the
amount a quote was sent at; "approval asked" to the deal owner's team lead and the CRM admin; the
deal owner told when a customer accepts a quote on a lost deal; a won deal's job (Jobs on site);
six that tell a crew at once that today's or tomorrow's day sheet changed (a new start, another
crew, another day, and the crew a visit left); the operations manager told when a sign-off sent
from a phone without signal is refused; and an aftercare call booked 28 days after a job is signed
off, for the person Settings names, else the rep who sold it (After the job). A rule of a part that
is off does not run.

Two more are switched off. An enquiry that asked for the brochure on a website form is e-mailed the brochure's link from Settings (none while no link is set, nor to an address on the do-not-email list or a person who said no to the newsletter: anyone can type an address into a form), and two days on, if no deal was made of it and it was not set aside, the person who claimed it, else the person Settings names, gets a follow-up to call them the next day at 09:00. And two days after a job is signed off, its contact is sent the Forms survey whose web address ends `fit-out` (the sample brings one, closed like every sample form: open it in Forms before switching the rule on, as the rule sends only a live survey), as marketing mail: only to whoever may be e-mailed for surveys (Surveys, which waits for Forms). Their answer becomes the job's customer feedback, marked "From the survey"; the aftercare call says when the survey went and whether it came back. A job with no answer can still have one typed in by hand.

Nine tell people and are switched off: a deal gone quiet, stuck in its stage, or closing soon and
not agreed (the days are the app's settings); a follow-up due; a quote running out; a deal handed
over; a discount approved or refused (one rule); and two weekly e-mails, a rep's and account manager's own
week and a manager's team's. Each person sets their quiet hours and their weekly e-mail's day and
time, or switches it off.

### The e-mails

A quote sent (with the button that opens the customer's page) and accepted (with what is to pay and a pay button, only while the quote can be paid online); a site visit confirmed,
moved and cancelled, naming the rep who comes; an introduction thanked; the handover introduction;
approval asked; the two weekly e-mails; a showroom booking and a delivery confirmed, moved and
cancelled; the customer's signed copy of a sign-off, with what is still to put right; a
subcontractor asked for their insurance certificate; the brochure an enquirer asked for on a website form. Each in eight languages, in the recipient's.

### The console

Adminium's own sidebar gets a "Sales CRM" section: an Overview of cards (open pipeline, weighted,
won this year, target cover, unclaimed enquiries, pipeline by stage, the forecast, the reps, the
deals sitting longest), the Pipeline as a board, Deals, Companies, Contacts, Quotes, Approvals and
Enquiries, and for the owner the app's Rules, E-mails and Sample data. Each card's words are in the
reader's language; a card of a part that is off is not drawn.

## The sample data

"Add sample data" brings Meridian's pipeline: 40 deals (14 open, 8 won, 18 lost), nine quotes, ten
site visits, seventeen enquiries, fourteen companies (five of them architects' practices Lead finder found, nobody's yet), the team's targets, one-to-ones, coaching and a cover; the
showroom's bookings and samples; eight jobs with their visits, sign-offs and snags; aftercare calls,
complaints and claims; two vans and a hired one, their fuel and checks, the crews' time sheets and certificates;
704 rows in 70 tables, and sixteen people in the nine roles, with the team "Sales" and two crews. The sample's people cannot sign in; they are there
so every deal, target and follow-up has a name on it. Dates are written as days from the day the
sample is added, so its late follow-ups are late on any day. Where Inventory is installed, the
sample also brings ten stock lines, six suppliers and four orders on their way into it, posted by
Inventory itself. With Lead finder installed, the sample also brings the people it found at those practices and where some of their details came from. "Remove sample data" takes all of it away again.

## Running it

```bash
npm install
npm test            # the manifest, the screens' logic, the sample's figures (no browser)
npm run typecheck
npm run build       # the staff side, to dist/
```

### The stand: a real Adminium with the app and its sample

The browser specs and the proofs need a **built** Adminium checkout (`ADMINIUM_REPO`) and the
add-ons' checkout with Invoices & Receipts and Inventory built (`ADD_ONS_REPO`). When the checkout's
own version is older than the app's floor (a lane ahead of a release), stand it in with
`CRM_STAND_VERSION=0.3.38`.

```bash
ADD_ONS_REPO=~/path/to/add-ons npm run stand:up   # leave one running
npm run stand:down
```

The stand starts Adminium on `CRM_STAND_PORT` (4774 unless set), connects a database
(`CRM_STAND_ENGINE`: `sqlite`, `postgres` or `mysql`, with `TEST_POSTGRES_URL` / `TEST_MYSQL_URL`),
installs the app with every part on and loads the sample at its ledger's moment, Tuesday 28 July
2026, 09:35 London. It gives each sample person a password (`<name>@crm.test`; the password is in
`e2e/.stand/state.json`), which the product never does. `CRM_STAND_ADD_ONS=none` installs it without
Invoices and Inventory; `CRM_STAND_STAGE=3` installs a later stage. `CRM_STAND_MAIL=1` keeps every
mail the stand sends in a catcher (SMTP on the stand's port + 100; the mails as JSON at port + 101,
read by `mailbox()` in `e2e/stand.mjs`). Adminium never mails a `.example` or `.test` address, so in
mail mode the people are `<name>@crm.stand` and the sample's addresses end `.stand`.

### Specs and proofs

| | |
| --- | --- |
| `npm run e2e` | The staff side in a real browser on a fresh stand, signed in as the sample's people: every screen, its figures against what the server answers that person, the server's refusals, live updates between two people, Arabic, 390 wide, dark. `e2e/x-walk.e2e.ts` walks every menu line of every role the stand's stage offers (from stage 2 the field crew too), follows every link, asks the server to refuse each screen to somebody it is not for, and runs axe. Add `-- e2e/<file>.e2e.ts` for one file. |
| `npm run proofs` | The app installed on a whole Adminium server on SQLite, Postgres and MySQL, tried as each sample person: roles, rules, e-mails, the sample, the console. They run inside the Adminium checkout; see `proofs/README.md`. |
| `node scripts/untranslated.mjs --check` | No string waits for a translation. |
| `scripts/e2e-docker.sh` | `npm run e2e` on Linux, in Microsoft's Playwright image at this repo's Playwright version, as `contract.yml` runs it (`CI=1`, Node 22, the engine and add-ons built in the container at the refs the workflow names). Needs Docker, `ADMINIUM_REPO` and `ADD_ONS_REPO`; takes Playwright's arguments. For a spec that fails on the CI runner and never on a Mac: one CPU (`DOCKER_CPUS`, default 1) is closest to the runner, and is where a mouse drag that landed a column off on CI did so too. The first run builds (about 15 minutes); later runs reuse a Docker volume. A whole run needs about 6 GB free on Docker's disk (the builds, and the traces Playwright keeps while it runs). |

The tests check the manifest against Adminium's own validator, a copy of which is in
`src/testing/manifest/`; `node scripts/sync-manifest-validator.mjs` takes a fresh copy from
`ADMINIUM_REPO`.

## Updating to 0.2.14

0.2.14 needs Adminium 0.3.99 or later, as 0.2.13 did. It updates an install of 0.2.13 in place, changes no table, asks
the owner to allow nothing and keeps every row, setting and skin as it was.

- Licensed under MIT from this version (earlier versions stay AGPL-3.0); built on Adminium's MIT packages 0.4.4.

## Updating to 0.2.13

0.2.13 needs Adminium 0.3.99 or later (0.2.12 needed 0.3.93): update Adminium first, then the app. It updates an install
of 0.2.12 in place, changes no table, asks the owner to allow nothing and keeps every row, setting and skin as it was.
Every word reads as it did.

- **The app's words can be changed on the server.** In Studio › Translations, any word the staff screens, the customer's
  quote page or the app's labels show can be changed, for this install or for every install, and the change stays when
  the app is updated. A label that reads differently in two places, such as a table's name in the plural or a menu link,
  is changed in each place on its own.
- **The server's languages.** A language the server adds is offered on the staff screens and on the customer's quote
  page, and a person who chose it in Adminium opens the app in it. A word nobody has written in that language yet reads
  in English.
- **The box for texts stays as written.** The words a customer says yes to texts by ("Text me about my enquiry") cannot
  be changed in the app's eight languages, because the yes is kept with them; in a language the server adds they read
  what was written there.
- **The legal lines stay the law's.** The accept button, the guarantee, the no-withdrawal line, the model withdrawal
  form and the "Cancel a contract" buttons keep their wording in the app's eight languages. In a language the server
  adds they read the words written there, else English, as do the steps to a contract and the legal pages' names.
- **Words that count in French and Czech.** They take the forms each language uses for a number (three in French, four
  in Czech), so a translator writes each one; every count shows as it did.
- **A lighter quote page.** The customer's quote page no longer carries the staff screens' words, so it loads less.

## Updating to 0.2.12

0.2.12 needs Adminium 0.3.93: update Adminium first, then the app. It changes no table, asks the owner to allow nothing
and keeps every row.

- **Any licence for a skin.** A skin that uses only the published skin contract may be under any licence (an additional
  permission under AGPL section 7). Each built-in skin's token, face-list and word files are MIT.
- **The quote page's settings say who chose the skin package.** When a skin package is worn, or the server's admin chose
  it, Settings › Quote page says so over the look.
- **Skin contract 1.2.** The contract minor pins the accept button's corner and tints the accent per theme, and lists the
  built-in looks (the app's own, Editorial and Ledger), so a skin package can name them. A skin written for 1.1 fits as it
  is.
- **A built-in look named by the server.** When the served configuration names one of the built-in looks, the customer's
  quote page wears it for that load.

## Updating to 0.2.11

0.2.11 needs Adminium 0.3.91. The update asks the owner to allow two things: the CRM admin's right to write and
publish the legal texts, and the quote link's wider read (the page's look, the consumer switch and "Cancel a
contract"). Every row is kept as it was, "Sells to consumers in the EU" arrives off, and the customer's quote page
looks as it did until the business writes its legal texts or picks a look:

- **Legal texts in Adminium.** The legal notice, privacy notice, terms and withdrawal information are written and
  published in Studio › Legal texts, per install, as numbered versions. The quote page names the seller (the business
  and its address, from Studio, else Settings › Quote page) under its header, links the pages written in a band at its
  foot, and opens each at `legal/<page>`. Settings › Quote page lists the texts still needed.
- **Accept and pay.** The press that accepts a quote is Adminium's locked contract button with the law's words ("Accept
  and pay" / "Angebot zahlungspflichtig annehmen"), for every customer. The typed name, its hint and Decline stay.
  "Before you accept, read" links the terms and privacy notice, and "How your contract is made" says the steps. A quote
  keeps the number of the legal texts version its page showed when it was accepted.
- **Selling to consumers in the EU** (Settings › Quote page), off as shipped. On: the withdrawal information with the
  EU's model form, the legal guarantee, "Cancel a contract" on every customer page (with a receipt by e-mail and a
  Cancellations page for the CRM admin and the sales manager), and the acceptance e-mail carries the terms, the
  withdrawal information and the model form. A quote can be marked as made to the customer's specification (no right
  of withdrawal); a company can be marked as a private person, and its quotes warn the sender while the switch is off.
- **Looks.** Settings › Quote page picks the page's look (the app's own, Editorial or Ledger), a line under the name,
  a logo and an accent per theme (held so its words stay readable), previewed in a new tab before saving. A business's
  own skin package (skin contract 1.1) can draw the page's header and footer; `skins/fernlight/` is a sample.
- **The surface's gate.** A customer surface switched off, or open to signed-in or invited customers only, says so;
  the legal pages and "Cancel a contract" stay open.

## Updating to 0.2.10

0.2.10 needs Adminium 0.3.76 and, where Forms is installed, Forms 1.0.37 (its forms, answers and invitations are
readable by the app's roles again from that release). The update asks nothing, and every row is kept as it was:

- **Send a text.** Beside "Log the call", in a deal's room and in its call notes: a short text to one of the customer's
  people with a mobile number on file, through the business's own text account (Studio → Texts). It goes only to
  someone who said yes to this app's texts, or who texted the business in the last 7 days; Adminium adds the line that
  says how to stop. A text that goes is kept on the deal's timeline as a "Text"; one that cannot go says why, and nothing
  is logged. With no text account set up, the button waits and says so.
- **Their answer to texts.** Each contact with a number on the deal's people, and the text dialog, show where they stand
  for this app's texts, and let whoever works the deal record the yes or no they gave in person, on the phone, on paper
  or by e-mail, after reading them the form's words. A STOP is never lifted from here.
- **The website form's box.** Enquiries gain one column, the form's own box for texts ("Text me about my enquiry"),
  unticked and never required, drawn under any website form that asks for a phone. It is empty on every enquiry there
  before.
- **Who.** The CRM admin, the sales manager and the rep may text from a deal and answer this app's conversations in
  Studio → Texts; the account manager reads them.

## Updating to 0.2.9

0.2.9 needs Adminium 0.3.66 and suggests Lead finder 1.0.32 (not ticked). The update asks nothing, and
every row is kept as it was:

- **A company's details.** Companies gain three columns, each empty on every company there before:
  the company number (its number in the register, looked up by but never unique: the customer
  number stays the CRM's own), a phone and a few words about what it does (up to 1,000 characters).
  The company sheet asks for them under the website, and the company's page shows them under its
  name. The rep and the account manager write them as they write the website.
- **Where Lead finder writes.** The app tells Adminium which of Companies' columns hold a found
  company's number, website, phone, address (lines, town, region, postal code, country), what it
  does (the sector), the few words about it and its owner. Without Lead finder nothing reads that.

## Updating to 0.2.8

0.2.8 needs Adminium 0.3.65 and suggests Pages 1.0.31 (landing pages, not ticked). No table,
column, part or rule changes, and every row is kept as it was:

- **The update asks you to allow one thing:** the marketer reads Forms' forms (their names, kind
  and state) and answers (when each came, never what it says), and Pages' pages (name, address,
  state and language, never the page itself) and funnels. She changes none of them. Allow it and
  the update goes; refuse and nothing changes. It is asked even before Pages is installed.
- **The marketer's home.** Under the enquiries: this month's campaigns (each one's latest send),
  the answers each form had, each funnel's views step by step (with "Counting started on …" when
  Adminium began counting inside the month), and the website chats with the questions left outside
  hours. A group whose add-on is not installed is not shown.
- **The sample**, with Pages: the open day's landing page, its thanks page, the acoustic booths'
  page and the spring open day (not yet live), each in the language of whoever adds the sample,
  and the "Open day" funnel (the open day, the showroom form, the thanks page), linked to the
  brochure rule.

## Updating to 0.2.7

0.2.7 needs Adminium 0.3.64 and suggests Live chat 1.0.30 (not ticked). No table, column, part or
rule changes, and every row is kept as it was:

- **The update asks you to allow one thing:** the admin, the sales manager, the rep, the marketer
  and the front desk read Live chat's conversations (when one started, whether it was left outside
  hours, and which enquiry it became; never the visitor's name or address) and their lines. Allow
  it and the update goes; refuse and nothing changes. It is asked even before Live chat is
  installed.
- **The website chat.** With Live chat installed, a question left outside hours arrives in the Team
  inbox as an enquiry from the chat, open, with the visitor's name, address and question and no
  company yet; claiming it asks for the company's name.

## Updating to 0.2.6

0.2.6 needs Adminium 0.3.62: customers pay online and are told how a payment stands, and the
quote's Payments block says who asked for each refund and why. The add-ons stay as they are.
Every row is kept as it was, and nothing is switched on for you:

- **The update asks you to allow two things:** the customer's quote link shows, of their own
  quote only, what is asked on acceptance, what was paid and given back, and what is left
  (a wider public entry: allow it as someone who may manage API keys); and the CRM admin and
  the sales manager may refund the CRM's online payments. Allow both and the update goes; refuse
  and nothing changes.
- **Payments arrive switched off.** The quote is payable through Adminium only once someone who
  manages payments switches the CRM on in Studio → Payments, and the Settings card asks nothing
  until somebody chooses a deposit or the whole amount.
- **New:** the table `quote_payments`; on quotes, what is asked and how it stands (`pay_ask`,
  `pay_pct`, `pay_amount`, `pay_paid`, `pay_refunded`, `pay_due`, `pay_paid_at`,
  `pay_provider`, `pay_open`); in Settings, `pay_ask` (off) and `pay_deposit_pct` (20). A quote
  made before the update asks nothing.

## Updating to 0.2.4

0.2.4 needs Adminium 0.3.42 and suggests the add-ons at 1.0.15, Forms among them (ticked). Update
Invoices and Inventory first; Forms can come before or after the CRM. Every row is kept as it was,
and nothing is switched on for you:

- **The update asks you to allow one thing:** the admin, the sales manager, the rep, the account
  manager and the read-only role read when a job's survey went and whether it came back (Forms'
  invitations; never the address it went to). Allow it and the update goes; refuse and nothing
  changes. It is asked even before Forms is installed.
- **Website forms.** An answer to a Forms form whose answers become enquiries arrives in the Team
  inbox as an enquiry, carrying the form's name ("Website form · …"), the day the person wants and
  whether they asked for the brochure. New columns `from_form`, `wanted_on`, `brochure` and
  `brochure_link` on enquiries, and `enquiry_id` on the outbox; every row there before holds none.
- **The brochure.** Settings has an Inbox tab: the brochure's link, and who rings an enquirer
  nobody claimed. The rule "An enquiry asks for the brochure" arrives **off**. Switched on, it
  e-mails the link (service mail for the newsletter's purpose: an address on the do-not-email
  list, or a person who said no to the newsletter, gets none) and books the call two days on.
- **Surveys** is a new part that waits for Forms: it is on once Forms is installed. The rule "A
  job is signed off: the fit-out survey 2 days later" arrives **off**, so no survey goes until you
  switch it on. An answer becomes the job's customer feedback,
  marked "From the survey" (`from_survey`); the aftercare call says when the survey went and
  whether it came back.
- **What still goes:** quotes, bookings, deliveries and signed copies are service mail with no
  purpose, and still reach an address on the do-not-email list.

## Updating to 0.2.3

0.2.3 needs Adminium 0.3.38, the release that e-mails a business's contacts (newsletters, the
do-not-email list, a person's data on request). The add-ons stay at 1.0.14, and the update asks
nothing. Every row is kept as it was; what changes:

- **Who the app's people are.** Contacts and the people of enquiries are declared to Adminium:
  their address, their name, the company they work for, and every copy of them the CRM keeps on
  a quote, a sign-off, a delivery note or a showroom booking. Adminium finds, exports and erases
  a person by that. Sign-offs, refused sign-offs and delivery notes are kept by law (signed
  records of a contract): an erasure leaves them whole.
- **"May be emailed" is the newsletter's yes**, kept in Adminium's consent log from now on. The
  contact's sheet reads it there: who ticked it and when, an unsubscribe, a no at a send's review,
  and whether the address is on the do-not-email list.
- **The old "unsubscribed" moment is carried once**: each contact that had one goes on the
  do-not-email list. The column stays this release, read by nothing, and goes in the next.
- **Who counts as a customer:** a contact with a won deal (`won_deals`, worked out by Adminium and
  filled for every contact by the update). The rep, the sales manager and the account manager
  reach only some deals, so they do not read that count.
- **The line where the CRM takes an address.** The contact sheet, "Add an enquiry" and the
  new-deal sheet say what to tell the person ("we may e-mail you now and then; you can say no now,
  or at any time from any e-mail"), and the save marks them as offered a way to say no; a claimed
  enquiry hands its mark to the contact made of it. "They said no" puts the address on the
  do-not-email list instead. Rows brought in from a file carry no mark, and the paste pages say
  so. Only marked contacts with a won deal may be mailed as existing customers.
- **Marketing or service.** Every e-mail is service (a quote, a booking, a delivery, a signed copy)
  and goes whatever the do-not-email list says, except the code for a next order: the referral's
  thank-you is now two e-mails, the thanks (service, always sent) and the code (marketing, sent
  only to whom it may go, when the referral holds one). The approval e-mail nothing ever sent is
  gone; the notice to the approving manager stays.
- **Names copied from a person are personal data:** a quote's recipient, who
  signed a job off or would not, a showroom visitor, an enquiry's person and whom a customer
  introduced us to. They are read in clear by the roles whose screens show them (the crew and the
  operations manager a signer, the front desk and the rep a visitor, the account manager a
  referral) and masked to the others. The marketer now reads a contact's address.
- **The showroom's settings** say that a booking's note goes into the visitor's e-mail: practical
  notes only.

## Updating to 0.2.2

0.2.2 needs Adminium 0.3.36 and the add-ons at 1.0.14 (Invoices & Receipts for the signed copy,
Inventory for lateness). Update the add-ons first. The update asks the install's owner once to let
the app's roles read more of Inventory's tables (receipts for the CRM admin, the operations
manager and Read-only; stock items for the field crew), whichever is updated first. Every row is
kept as it was; what changes:

- **A deal's helpers read and comment only.** They no longer change the deal, its quotes and
  lines, log on it, book its visits or add follow-ups on it; the follow-ups and visits they made
  before stay theirs. A rep covering for a colleague still writes. The server holds this, not
  only the screens.
- **A quote's approval threshold is the settings' value**, and no role writes it on a quote.
- **Refused on arrival:** a sign-off with a blank signer, a crew note with a web address in it,
  and a photo the server will not take (a HEIC, for one), which is refused when it is picked.
- **The signed copy** also goes to an address the crew types, if they type one; the job's contact
  always gets it. An Arabic customer's copy is the HTML print copy. A sign-off whose e-mail is
  still queued cannot be removed while it waits; only the install's owner removes a sign-off.
- **The two approval notices are one rule** ("approval given", which also says refused). An owner
  who had switched on only the "refused" one switches the new one on again.
- **New rules, switched on:** the deal owner is told when a customer accepts a quote on a lost
  deal; a crew is told when a visit leaves its today or tomorrow; the operations manager is told
  when a sign-off sent from a phone without signal is refused.
- **Stricter saves:** a row valid under 0.2.1 is refused on its next save of a guarded column,
  which the refusal names: Settings pairs that are equal, a cover longer than 365 days, a deal
  name that is not plain text.
- **The supplier scorecard** counts deliveries posted after the Inventory update; for older ones
  it says "since" the day it starts counting.

## The app by stage

The app was released in stages: 0.2.0 was stage 1 (the first six parts); 0.2.1 was stage 3, every
part, and updated a 0.2.0 install with its data in place (the four new parts arrive switched off).
0.2.2 finishes the app (below) and updates a 0.2.0 or 0.2.1 install the same way; 0.2.3 updates any of the three, and 0.2.4 any of the four. `whole/` is the app with every stage, and the only place to edit a table, a
role, a page or the sample; `stage.json` says which parts each stage brings. After a change there:

```bash
npm run stage          # writes manifest.json and seeds/ for the released stage
npm run stage:check    # fails if they are not what whole/ derives
npm run manifest       # writes whole/'s labels from translations/, then the stage
```

The sample is generated, never edited by hand: its rows come from the plan's generator, and the
figures the specs check are that generator's ledger.

## This app's words

Every word the app shows is in `translations/`, the folder Adminium reads from 0.3.99 (format
`adminium-translations/1`), in eight languages: English (US), German, French, Danish, Czech, Egyptian
Arabic and Chinese (Simplified and Traditional). On a server, the people who run it can change any of
these words, add a language of their own, and switch one off; the app reads what they wrote over its
own words, offers the server's languages on the staff side and on the customer's quote page, and shows
English for a word nobody wrote in a language. Adminium is updated first: an older one never names a
change, and the app's own words stand.

- **The parts.** `translations/staff/<tag>.json` holds every staff screen's words,
  `customer/` the quote page's and its payments' (`customer.*`), `shared/` the few both sides draw
  (`base.*`), and `manifest/` the manifest's labels, keyed by their
  English. A key is in one part only. The customer's build carries `customer` and `shared` and nothing
  of `staff`.
- **Changing a word.** Edit it in every language's file and run `npm test`.
- **A new key.** Add it to every language's file of its part, then run `npm run words -- --check`,
  which says whether the folder is in order (`npm run words` writes it back).
- **The manifest's labels.** `whole/manifest.json` keeps each label with its languages, as Adminium
  reads them, and they are written there from `translations/manifest` (`npm run words`, which `npm run
  manifest` runs first in `build` and `build:surface`, then `npm run stage` cuts `manifest.json`). So a
  label's word is changed in `translations/manifest/<tag>.json`, never in the manifest: a test fails
  when the two differ. A new label needs only its English (`{ "en-US": "…" }`) where the English is
  known; a new English brings its words with it and the next run files them. Where one English needs
  another word in one place, and Adminium reads that place by where it sits (a nav link, a nav group, a
  part, a rule's name, a table's plural label), the folder keys it `English#id`: `Quotes#table:quotes`,
  `Emails#link:emails`, and an edit made on a server reaches that place alone. Any other place ("Sent"
  of a text's column, not of a quote's) is read by its English only, and keeps its own words in
  `whole/manifest-places.json`, by the path to the label. A place whose English changes, or an
  `English#id` whose label is gone, stops the run until its words are written again.
- **Plurals.** A word that counts is written `{count} deal|{count} deals`: one form for each of the
  language's plural categories as `Intl` names them, in the order zero, one, two, few, many, other.
  English, German and Danish take two forms, French three, Czech four, Arabic six and Chinese one.
- **Locked words.** The box a customer says yes to texts by (`text.box`) is listed in `locked` in
  `translations/index.json`: whoever works the deal reads them those words and their yes is kept with
  them, and the enquiry form's box says the same, so no server may change it in the eight languages the
  app ships. The form's own box is the consent log's, and is not one of the folder's labels.
- **The legal words.** The "Accept and pay" button, the line that no right of withdrawal applies, the
  legal guarantee, the model withdrawal form and the "Cancel a contract" buttons are the legal kit's,
  locked in its eight languages. In a language the server added they read the words written there for
  the kit, else the English. How the contract is made, the legal pages' names and what Studio still
  needs are the kit's too, and read English in such a language.
- **The e-mails' words** stay in `whole/manifest.json`, with each e-mail template.
- **Checking it.** `adminium words check .` reads the folder as a server does;
  `src/i18n/translations-folder.test.ts` runs a copy of the server's reader over it.

The scripts in `scripts/words/` are generic: `config.mjs` says where this app's words were kept before
the folder (area modules, and rows of a key and its languages in the app's own order) and which part
each old area went to.

## Project structure

```
whole/            the app with every stage: manifest.json and seeds/ (edit HERE), manifest-places.json
translations/     every word the app shows, by part and language
stage.json        which parts each stage brings, and which stage is released
manifest.json     the released stage, cut from whole/ (do not edit by hand)
seeds/            the released stage's sample, cut the same way
src/
  app/ shell/     the staff side's start, the frame, the menus and who may open what
  screens/        one folder a screen group
  selling/ ui/    shared dialogs and parts
  customer/       the customer's quote page
  staffSession.ts the one client every screen reads and writes through
  lib/format.ts   every figure, day and time, in the reader's language and the install's currency
  i18n/           the runtime: the folder's words, the server's edits and languages
  testing/        the manifest's tests, and the vendored validator
e2e/              the stand, and the browser specs
proofs/           the app on a whole server, on three engines
reference/        the screens of the app's earlier version, kept to read; nothing builds them
scripts/          release, staging, validator sync, the translation ledger, the proofs' runner, words/
```

## License

[MIT](LICENSE) © 2026 Sales CRM. A demo shipped with Adminium.

## Building on this app with a coding agent

The Adminium skills teach Claude Code, Codex and other agents to build and change an app:
`npx skills add Adminiumjs/skills` — https://github.com/Adminiumjs/skills
