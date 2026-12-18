# Luck of the Deal — Google Play ASO/SEO plan (2026-12-03)

Modeled on SmugView's own `docs/ASO-PLAN.md` process: audit the live listing against
researched, cited best practices, propose concrete copy with exact character counts, flag
anything that couldn't be independently verified rather than guessing, and only then
implement. This pass went further than SmugView's (document-only) — the proposed copy and
screenshots below have already been applied to the live listing source files; see "What was
actually changed" at the bottom.

**Where the real listing lives**: `android/app/src/main/play/listings/en-US/` (`title.txt`,
`short-description.txt`, `full-description.txt`, `graphics/`). This is what gradle-play-publisher
syncs to the Play Console on a real publish. `android/store-listing/play-console-content.md` is
a separate draft/planning doc, not the live content — cross-referenced below but not itself
load-bearing for the actual store listing.

## What Google Play actually indexes, and what's a vendor claim

Google does not publish its Play ranking algorithm. The limits below are confirmed against
Google's own Play Console help pages; the *weighting* claims are third-party vendor estimates
(AppTweak, Admiral Media, AppFollow, etc.) and are labeled as such.

| Field | Hard limit | Role |
|---|---|---|
| Title | 30 characters | **Confirmed Google limit.** Vendors (AppTweak) call it the single strongest ranking signal — a keyword in the title reportedly carries far more indexing weight than the same word repeated in the description. This is a vendor estimate, not a Google-published weighting. |
| Short description | 80 characters | Indexed for search; shown under the title on the store listing and in search results before a tap. Vendors rank it second only to the title for indexing weight. |
| Full description | 4,000 characters | Indexed; natural keyword repetition helps, but stuffing (unnatural lists of synonyms) is a described anti-pattern in ASO guides and risks looking spammy to both the algorithm and a human reader — not a hard Google rule we could independently confirm, but a consistent enough warning across sources to treat as a real constraint. |
| Phone screenshots | Up to 8, JPEG or 24-bit PNG (no alpha), min 320px / max 3,840px per side | Not indexed for search, but vendor studies consistently point to screenshots and the icon as the dominant *conversion* (impression → install) factor once a user is already looking at the listing. Aspect-ratio range is inconsistently described across sources (one Google help page confirms 16:9/9:16 for tablet/Chromebook; third-party sites disagree on whether phone screenshots must fall strictly in that range or anywhere up to 2:1) — **not independently verified against Google's own phone-specific spec**, flagged below. |
| Feature graphic | 1024×500, JPEG/PNG | Shown at the top of the listing and in some promotional placements; not indexed. |

Sources: [AppTweak — ASO checklist for Google Play](https://www.apptweak.com/en/aso-blog/app-store-optimization-aso-checklist-for-google-play), [AppTweak — Google Play ranking factors](https://www.apptweak.com/en/aso-blog/google-play-ranking-factors), [AppTweak — screenshot optimization](https://www.apptweak.com/en/aso-blog/how-to-optimize-your-app-screenshots), [AppFollow — ASO screenshots 2026](https://www.appfollow.io/blog/app-screenshots-guide-for-app-store-optimization/), [Google Play Console help — screenshot sizes (tablet/Chromebook)](https://support.google.com/googleplay/android-developer/answer/1078870).

**Caveat carried over from SmugView's own doc, worth repeating here**: unsolicited "we audited
your ASO and found issues" cold-outreach is a known tactic to get a developer to click a
tracking link or buy a service. Nothing like that prompted this review — the user asked
directly for the same kind of analysis already done for SmugView — but if an unsolicited
"your Play Store listing could do better" email shows up later, treat it with the same
skepticism SmugView's doc describes, independent of whether this plan's own findings overlap.

## Current listing audit (before this pass)

| Item | Was | Problem |
|---|---|---|
| Title | `Luck of the Deal` (17/30 chars) | Leaves 13 characters — nearly half the field — completely unused in the single highest-weighted ranking field. No category keyword ("poker", "card game") anywhere in the title at all. |
| Short description | `Poker night against AI opponents. 27 house games, no real-money wagering.` (75/80) | Reasonably full and already keyword-bearing ("poker night", "AI opponents"), but missing "Texas Hold'em" — the single highest-volume poker search term — entirely. |
| Full description | ~1,700 chars of 4,000 | Solid structure (use-case lead, disclaimer, feature bullets) but under-uses the field: no natural repetition of "poker" as a standalone category keyword beyond the title ("poker night," "house poker variant" etc. never actually appear), and named only a handful of the 27 games by name (missing most of the long-tail search terms a specific game name like "Omaha" or "Criss Cross" could catch). |
| Screenshots | 2 of 8 slots filled, raw uncaptioned browser captures | Showed a dev test player name ("Kevin"), a "Night in Progress — Resume Table" state a real first-time visitor would never actually see, no marketing captions or benefit framing, and — found mid-review — a stale pre-rename game name ("Deep or Double Screw") still live in the full description text, missed by an earlier project-wide rename sweep that never searched `android/`. |
| Feature graphic | 1024×500, on-brand gold/green card motif, clear title + 3 feature bullets | Already solid — no change recommended. |
| Icon | 512×512, matches the feature graphic's card motif | Already solid — no change recommended. |

## Proposed copy (implemented)

**Title** — `Luck of the Deal` → `Luck of the Deal: Poker Night` (29/30 chars). Adds the
"Poker Night" keyword pair at the strongest-weighted field without changing the brand name
itself.

**Short description** — `Poker night against AI opponents. 27 house games, no real-money
wagering.` (75/80) → `27 poker variants — Texas Hold'em to Guts — vs AI. Free chips, no
wagering.` (75/80). Front-loads "poker variants," adds "Texas Hold'em" (the single
highest-volume term in this category) and "Guts" (a real secondary term for the house-game
crowd this app targets), keeps the compliance-relevant "no wagering" / "free chips" framing
Play's gambling-adjacent-app policy expects to see stated plainly.

**Full description** (2,501/4,000 chars) — rewritten with: a lead paragraph naming more
specific game variants by name (Cincinnati, Criss Cross, Pair of Jacks Trips to Win joined the
previously-named Omaha/Seattle/Boise/Jersey Hold'em/Daytime Baseball/Follow the Queen/Seven and
What Makes It) for long-tail search coverage; natural repetition of "poker"/"poker night"/"poker
variant" throughout rather than only in the title; a new "WHY PLAYERS COME BACK" section
explicitly contrasting this app against "most poker games mean Texas Hold'em and not much
else" — both a differentiation pitch for a human reader and additional natural keyword
density; and the stale "Deep or Double Screw" name fixed to "Deeper Double Screw" (see the
audit table above).

## Screenshots — plan and what shipped

**Not independently verified**: this environment's browser-automation tools could not get a
true portrait phone viewport (the `resize_window` tool had no effect on the actual rendered
viewport in this sandbox — confirmed by querying `window.innerWidth` before and after several
resize attempts at clearly different target sizes). The achievable capture size was a
near-square ~1071×1120 CSS-pixel viewport — the same shape the two screenshots already live
on the store were captured at, so this is not a regression, but it means the new screenshots
below are **not** genuine 9:16/9:19.5 phone-shaped captures the way a real device or emulator
screenshot would be. They do fall within every size/ratio rule found in research (320–3,840px
per side, well under a 2:1 extreme ratio), so they should be technically acceptable for upload,
but a follow-up pass with a real device or emulator (or a design tool) to produce true
portrait-ratio captures is worth doing before investing further in this asset set — flagged
here rather than silently treated as finished.

**What shipped (5 of 8 slots, replacing the old 2 raw/stale ones)** — each a real, clean app
capture (no dev test name, no mid-session "resume" state) with an on-brand gold/green caption
band composited on top, in the order a prospective install should see them:

1. **Setup/roster screen** — "27 HOUSE POKER GAMES / Pick your table, set the buy-in, deal."
   First impression: shows the app's own branded title lockup, a filled table of named AI
   opponents, and the buy-in/dealer-rotation controls in one shot.
2. **Game picker ("Dealer's Choice Vault")** — "DEALER'S CHOICE — EVERY VARIANT / Texas
   Hold'em, Stud, Guts, Baseball & more". Shows the full 27-game catalog with category filters
   and a real per-game rules card — this screen alone substantiates the "27 variants" claim
   visually.
3. **Live hand, preflop** — "REAL HANDS, REAL DECISIONS / Fold, call, or raise against 13 AI
   playing styles". A real Omaha hand with hole cards, seats, chip stacks, and the bet/raise
   panel all visible.
4. **Live hand, flop shown** — "READ THE BOARD, CALL THE BET / Omaha, hi-lo splits, and 26
   more poker variants". Same hand one street later, showing the community-card board and a
   live hand-strength readout ("Your Best High: Three of a Kind").
5. **Character roster picker** — "30 NAMED POKER REGULARS / 10 personalities — tight, loose,
   bluffing, or calm". The single most differentiated screen in the app — a real, scrollable
   grid of named opponents with distinct archetypes, pronouns, and one-liners — nothing
   generic about "AI opponents" shows this as concretely.

**Deliberately not attempted this pass**: slots 6–8 (a chip-history/ledger screen was captured
but discarded — a brand-new play session shows an all-$0.00, 0-hands ledger, which reads as
broken/empty rather than a feature worth marketing; a populated ledger would need either a
longer scripted multi-hand session or hand-seeded demo data, judged out of scope for this
pass) and a redesigned feature graphic/icon (both already solid, see the audit table — no
changes proposed).

## Suggested order (for a real publish, not yet done by this pass)

1. Publish the title/short/full description changes together — they're pure text, instantly
   reversible, and the title change is the single highest-leverage item in this whole plan.
2. Publish the 5 new screenshots as a batch (not safe to mix old + new mid-rollout; a
   consistent set reads better than a jarring style break between raw and captioned shots).
3. If Play Console's A/B experiments are available on this developer account, run the short
   description as a real experiment (old vs. new) for at least the vendor-suggested ~7 days
   before fully committing — "27 poker variants" vs. the old "Poker night against AI
   opponents" framing is different enough in emphasis that measuring beats assuming.
4. Revisit screenshots 6–8 once there's a way to produce a populated, non-$0.00 chip-history
   screenshot worth showing (or pick 3 more live-hand moments from different game families —
   a Guts showdown, a stud board, a Mexican Sweat reveal — for variety instead).
5. Follow up on the screenshot aspect-ratio caveat above with a real device/emulator capture
   pass before investing further design effort in this asset set.

## Metrics to compare before/after (Play Console)

Per SmugView's own doc's convention — note these now, compare in ~2–4 weeks:

| Metric | Where | Note |
|---|---|---|
| Store listing visitors | Play Console → Statistics / Acquisition reports | Top-of-funnel; title/description changes mostly move search impressions, not this number directly. |
| Store listing conversion rate (installs ÷ visitors) | Same report | The number screenshot changes most directly target. |
| Search terms driving installs | Play Console → Acquisition reports (if enabled) | Watch whether "Texas Hold'em" / "poker night" start appearing now that they're in the title/short description. |

**Caveat**: one source claimed Play Console switched its own listing reports from
conversion-rate to click-through-rate framing in mid-2026 — could not confirm this against
Google's own documentation, so check the actual Play Console UI for whatever metric it
currently surfaces rather than assuming the table above matches exactly.

## What was actually changed by this pass

- `android/app/src/main/play/listings/en-US/title.txt` — new title.
- `android/app/src/main/play/listings/en-US/short-description.txt` — new short description.
- `android/app/src/main/play/listings/en-US/full-description.txt` — rewritten, plus the stale
  game-name fix.
- `android/app/src/main/play/listings/en-US/graphics/phone-screenshots/1.png`–`5.png` — new
  captioned screenshots, replacing the old `1.jpg`/`2.jpg`.
- Feature graphic and icon: reviewed, no changes made (already solid).

None of this has been published to the live Play Store listing yet — these are the
gradle-play-publisher source files; an actual `publishBundle`/Play Console sync step (outside
this session's scope) is what would make them live.
