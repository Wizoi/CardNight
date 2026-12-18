# CardNight — Game Reference

A running reference of the dealer's-choice poker variants our group plays, collected as the seed data for a future "pick a game for poker night" app.

Field labels vary a bit by game since house rules differ, but recurring ones include Deal, Wildcards, Play/Betting, Winning, and Tie-breaker — kept consistent where they apply so this doc can eventually be parsed into structured data.

A web research pass (2026-08) cross-referenced each game against published home-poker rule sites (pagat.com, Wikipedia, pokermike.com, and others). Where a match or interesting relative was found, a **Research note:** bullet was added to that entry — these are informational only, not confirmed house rules, and several surfaced genuine open questions (see below). These notes are being reviewed and folded in one game at a time: settled findings move into the entry's actual rule fields (or a **Variants:** bullet for interesting alternatives we haven't adopted), and each entry's own **Sources:** bullet holds the links — there's no separate consolidated source list anymore.

## Game Categories

- **Guts:** Deeper Double Screw, 3 Buy 5 / 5 Buy 5, 3-5-7 Guts, Four-Two-Two, Wild in Your Hand (New)
- **Stud-based:** Follow the Queen, Free Enterprise, Mexican Sweat, Anaconda (New), Seven and What Makes It (New), The Good, the Bad and the Ugly (New)
- **Texas Hold'em variant:** Omaha / Seattle / Boise / Jersey Hold'em (New)
- **Baseball:** Daytime Baseball, Midnight Baseball, Rainy Day Baseball
- **Community Stud:** Cincinnati (New), Criss Cross (New)
- **Poker Scored:** Pair of Jacks, Trips to Win; Game of Life; 3 Buy 5 / 5 Buy 5 (also Guts); Four-Two-Two (also Guts)
- **Other:** 3-33, 5.5-21, 7-27, Acey Ducey, Blind Man's Bluff

One of these calls is still judgment-based (marked with `*` in its Category field below) — worth a quick confirm next session: Mexican Sweat is grouped as stud-based for its staged reveal-and-bet structure even though it's not classic poker-hand stud. 7-27 is Other — it's a press-your-luck target game (accept cards or stop to hit 7 or 27), not a staged up/down stud deal. Pair of Jacks and Game of Life get their own "Poker Scored" bucket since a standard poker-ranked hand decides the win in both (unlike the rest of "Other," which use custom scoring — target numbers, discard-matching, highest single card, etc. — instead of poker hand rankings). 3 Buy 5 / 5 Buy 5 and Four-Two-Two both carry a second tag — structurally Guts games (ante-only, escalating pot), but within each round the winner is a plain best-poker-hand comparison, so they're "Poker Scored" too. **Community Stud** is a new bucket for Cincinnati and Criss Cross — like the Texas Hold'em variants they deal private hole cards against a shared board, but they use ante-and-reveal-one-card-at-a-time stud betting instead of hold'em's blind/street structure, so they didn't fit that bucket either.

Entries marked **(New)** in their Category field aren't part of our original house list — they surfaced as siblings/relatives during the 2026-08 research pass and are documented here as candidates worth trying, not games we've actually played.

## Index

(Alphabetical order — numbers-first names sort before letters. Entries link to their section below; if your markdown viewer doesn't support jump-to-heading navigation, search or scroll to find a game by name instead.)

- [3 Buy 5 / 5 Buy 5](#3-buy-5--5-buy-5)
- [3-33 (333)](#3-33-333)
- [3-5-7 Guts](#3-5-7-guts)
- [5.5-21](#55-21)
- [7-27](#7-27)
- [Acey Ducey](#acey-ducey)
- [Anaconda (Pass the Trash)](#anaconda-pass-the-trash) *(New)*
- [Blind Man's Bluff](#blind-mans-bluff)
- [Cincinnati](#cincinnati) *(New)*
- [Criss Cross (Iron Cross)](#criss-cross-iron-cross) *(New)*
- [Daytime Baseball](#daytime-baseball)
- [Deeper Double Screw](#deeper-double-screw)
- [Follow the Queen](#follow-the-queen)
- [Four-Two-Two](#four-two-two) *(New)*
- [Free Enterprise](#free-enterprise)
- [Game of Life](#game-of-life)
- [Mexican Sweat](#mexican-sweat)
- [Midnight Baseball](#midnight-baseball)
- [Omaha / Seattle / Boise / Jersey Hold'em](#omaha--seattle--boise--jersey-holdem)
- [Pair of Jacks, Trips to Win](#pair-of-jacks-trips-to-win)
- [Rainy Day Baseball](#rainy-day-baseball)
- [Seven and What Makes It](#seven-and-what-makes-it) *(New)*
- [The Good, the Bad and the Ugly](#the-good-the-bad-and-the-ugly) *(New)*
- [Wild in Your Hand](#wild-in-your-hand) *(New)*

---

## 3 Buy 5 / 5 Buy 5

- **Category:** Guts, Poker Scored
- **Deal:** 3 or 5 cards, face down (two variants). (Fine at a full 8-player table — the 5-card version only needs 40 cards, well under a 52-card deck.)
- **Wildcards:** 5s are always wild, plus optional additional wildcards (dealer's choice).
- **Buying:** Players can buy/exchange cards for a dealer-set price.
- **Ending:** Guts game — ante only, no raise/max-bet structure. Pot escalates hand over hand: any player who loses must match the lost pot to play again. Ends only when one player bets and wins outright. (See "House rule: chips & betting.")

## 3-33 (333)

- **Category:** Other
- **Deal:** 3 cards to each player.
- **Betting:** Standard betting (50¢ ante, 25¢ raise increment, $2 max bet per person, house default) — a round right after the deal, then another after each of the 5 community-card reveals.
- **Play:** Dealer flips 1 community card per round for 5 rounds total. Any player holding a matching card must discard it. If the flipped card's rank has already come up (and been discarded) in an earlier round, it's set aside and a new card is drawn in its place.
- **Card values:** Aces = 1 or 11, face cards = 10.
- **Winning:** Best high hand AND best low hand both win (split), or a player wins outright by discarding all of their cards.
- **Special:** Being dealt AAA — called "Ultima," or just "three aces" — wins the entire pot outright.
- **Tie-breaker:** None — if multiple players tie for the high or low side, they split that side of the pot evenly among themselves. If two or more players empty their hand on the same flip (the outright-win condition), it's also a split pot between them, not a race to claim it first.
- **Sources:** ["333" – pokermike.com](https://www.pokermike.com/poker/other.html)

## 3-5-7 Guts

- **Category:** Guts
- **Corrected 2026-08-30:** this entry originally described a researched "(New)" candidate (three escalating deal-and-decide rounds, with the wild rank changing out from under anyone still holding earlier cards) — not what the group actually plays. Flagged directly: escalating wildness across a fold is confusing, since a player who folded when 3s were wild has no bearing on a later round where 7s are wild instead. The real house rule is structurally a sibling of Deeper Double Screw (same shared engine: one deal, real passing, an escalating-pot stay/fold cycle with no fixed round count) rather than its own bespoke fixed-3-round shape.
- **Deal:** 7 cards to each player at once (6 at a full 8-player table, same deck-size scaling every other game in this family uses) — not dealt in escalating rounds.
- **Wildcards:** 3s, 5s, AND 7s are all wild together, for the whole hand, known from the very first look at your cards — not escalating round to round. Optional dealer's-choice: add 1-2 additional flip-up wildcard(s) on top, same as Deeper Double Screw — revealed only **after passing**, so the flip-up rank never factors into what anyone chooses to pass away.
- **Passing:** Before the stay/fold decision, everyone passes cards left and right, same as Deeper Double Screw (2 left / 1 right at the 7-card size, 1 left / 1 right at 6).
- **Betting:** Guts game — ante only, no raise/max-bet structure. Every stay/fold decision that isn't a solo winner escalates the pot; every non-winning stayer must match it to keep the cycle going. Optional dealer's-choice: a dummy hand (games.md's shared Guts variant) that everyone staying in has to beat too.
- **Ending:** Same as every other Guts game in this family — the cycle only ends once exactly one player stays in and wins outright.
- **Sources:** ["3-5-7 Guts" – coololdgames.com](https://www.coololdgames.com/card-games/gambling/guts/3-5-7/) (the documented, NOT the house, structure)

## 5.5-21

- **Category:** Other
- **Goal:** Split pot — best hand closest to 5.5 wins half, best hand closest to 21 wins the other half. A player can aim for either target (target game, blackjack-style).
- **Going over:** Players CANNOT go over either target — going over busts you out of contention for that half. (Contrast with 7-27, where going over is allowed.)
- **Card values:** Face cards = 0.5, Ace = 1. All cards dealt face down.
- **Betting:** Standard betting (50¢ ante, 25¢ raise increment, $2 max bet per person, house default) — a round right after the first card is dealt, then another after each full round where everyone gets to take a card or stand. A player who's busted on both sides has nothing left to play for and should fold rather than keep calling.
- **Play:** Start with 1 card. Each round, players may take another card or pass.
- **End condition:** Once a full round passes with nobody taking a card, one more complete round of no-takers is required before dealing ends.
- **Tie-breaker:** If two or more players tie for the low (5.5) or high (21) side, the tied player holding the fewest cards wins that side of the pot.
- **Sources:** None found — appears to be a local invention (closest in spirit to the 7-27 family, but with a 21 high target and a stricter bust-on-either-side rule).

## 7-27

- **Category:** Other
- **Goal:** Split pot — best hand closest to 7 wins the low half, best hand closest to 27 wins the high half (same split-pot structure as 5.5-21).
- **Ante:** 25¢ — half the usual 50¢ house default (see "House rule: chips & betting").
- **Going over:** Players CAN go over either target and still win — going over does not disqualify a hand. (Contrast with 5.5-21, where going over busts you out.)
- **Deal:** 1 card down, then 1 card up (with the option to buy the up-card back so it's hidden again).
- **Betting:** Standard betting (25¢ ante as above, 25¢ raise increment, $2 max bet per person) — a round right after the initial deal (down + up), then another after each round where everyone gets to take another card or stand. Ends after just ONE round of nobody taking a card (unlike 5.5-21's two). Players can fold at any time, even though nobody can bust in this game.
- **Additional cards:** Optional extra card each round after the initial deal.
- **Card values:** Face cards = 0.5, Ace = 1 or 11 (free choice). A 10 counts as 10 by default; paying $1 gives it the flexible 0-or-10 choice instead. No fee for being dealt a card face up.
- **Buy-back ("down the river"):** Escalating cost per card replaced, up to 3 total: $1 to replace a first card, $2 to replace a second card — those two can chain back-to-back within the SAME turn, but that's the limit for one turn, even with a third buy-back still available overall. The third and final one only becomes available on a genuinely later, separate turn, priced at $3 regardless. After 3 total, the player is done, no more buy-backs allowed. "Use it or lose it" — must decide immediately when offered.
- **Winning:** Closest to the target number wins, regardless of how many cards a player holds.
- **Optional rule — Kitchen Sink:** Dealer's choice whether this is in play. A hand that reads as exactly 7 for low AND exactly 27 for high at the same time (using the flexible ace value and/or a paid-flexible 10) is a "Kitchen Sink" — the best possible hand on both sides at once, since it can't be beaten or tied out of either half. Unlike 3-33's "Ultima" (an instant win off the initial deal alone, no play involved), a Kitchen Sink is normally something a player builds toward DURING the hand — hitting, and paying for buy-backs and the flexible-10 option to reshape a hand into the exact combination — and it's only checked at showdown, after all betting and hitting is done, not at deal time. If this rule is on, a Kitchen Sink wins the entire pot outright instead of splitting it. If more than one player has one, they split the pot evenly between themselves, per the usual tie rule.
- **Tie-breaker:** If multiple players tie for the high or low side, they split that side of the pot evenly among themselves — one of several house choices seen for this game; some groups use "fewest cards wins" instead.
- **Variants:** Also known as "Seven Twenty-Seven" — our "no bust on going over" ruleset is the traditional default ("bust on 27" is a named variant, not the base game). Other variants worth knowing about: secretly declaring low/high/both instead of qualifying automatically at showdown, and an "under always beats over" scoring rule.
- **Sources:** [pagat.com](https://www.pagat.com/vying/7-27.html); [oinc.net](https://www.oinc.net/poker/727.html); [pokermike.com](https://www.pokermike.com/poker/other.html); [2+2 forum](https://forumserver.twoplustwo.com/24/home-poker/7-27-a-1589286/)

## Acey Ducey

- **Category:** Other
- **Deal:** Two cards shown/dealt to the active player.
- **Play:** Player may bet up to the full pot that the next card dealt will fall between the two shown cards (or pass entirely). Aces are low, Kings are high — a specific house choice; most published rules default to Aces high.
- **Losing:** If the player loses, their bet goes into the pot. If the third card matches the rank of either shown card ("hitting the post"), the player loses double their bet instead.
- **End condition:** The hand only ends once some bet clears the whole pot outright. If the deck runs dry before that happens, reshuffle the discards and keep going — running out of cards isn't itself an ending, just something that happens along the way.
- **Sources:** ["In Between" – pagat.com](https://www.pagat.com/banking/in-between.html); ["Acey Deucey" – gambiter.com](https://gambiter.com/cards/Acey_deucey_card_game.html)

## Anaconda (Pass the Trash)

- **Category:** Stud-based (New)
- **Deal:** 7 cards dealt face down to each player, all at once, before any discarding. Needs the full 7 up front, so it doesn't trim the way other stud games do — at a full 8-player table that's 56 cards, more than a deck holds. Comfortably plays 5–7 players; an 8-player table needs a second deck or one player sitting out that hand.
- **Passing:** Round 1 — everyone discards 3 unwanted cards face down; the sets are passed to the next active player on the left; betting round. Round 2 — everyone discards 2 more unwanted cards from what they're now holding, then arranges their remaining 5 cards in a chosen order, face down; betting round.
- **Play ("roll your own"):** Turn over the top card of your 5-card stack one at a time, with a betting round after each of the first 4, until all 5 are face up. No betting round after the 5th/last card — by then every hand at the table is already fully revealed, so (absent a secret hi-lo declare, which we don't play with) there's nothing left hidden to bet on; play goes straight to showdown instead. (Corrected 2026-11-23 — the original text called for a bet after every reveal including the last, copied from the rest of the stud family's own pattern without accounting for Anaconda's own "your whole hand ends up face up" wrinkle.)
- **Optional:** Often played hi-lo — before showdown, everyone secretly declares going for high, low, or both. No wildcard by default; dealer's choice to add 1-2 Jokers per "House rule: playing with Jokers."
- **Winning:** Best 5-card hand wins (or splits hi-lo if that's in play).
- **Sources:** [Pass the Trash / Anaconda – pagat.com](https://www.pagat.com/poker/variants/passthetrash.html)

## Blind Man's Bluff

- **Category:** Other (also commonly called "Indian Poker")
- **Deal:** 1 card per player, dealt face down.
- **Play:** Players place their card on their forehead without looking at it — you can only see everyone else's card. Betting is blind.
- **Betting:** Continues in rounds until no more raises/bets are made.
- **Winning:** Highest exposed card wins the pot outright at showdown.
- **Variants:** "Forehead Stud" applies the same hidden-from-owner mechanic to a full stud hand instead of one card.
- **Sources:** [Wikipedia](https://en.wikipedia.org/wiki/Blind_man's_bluff_(poker)); [gambiter.com](https://gambiter.com/poker/Blind_mans_bluff_poker.html)

## Cincinnati

- **Category:** Community Stud (New)
- **Deal:** 5 hole cards face down to each player, plus 5 community cards face down to the table. (At 8 players, that's 45 hole cards + 5 community = 50 of 52 — fits comfortably.)
- **Play:** Dealer turns the 5 community cards face up one at a time, with a betting round after each.
- **Wildcards:** None in the base game. A common house variant makes the last-revealed community card — and every card of that rank — wild; dealer's choice whether to add it.
- **Winning:** Best 5-card hand from any combination of hole and community cards. High hand only — no hi-lo split documented for the base game.
- **Related variants worth knowing about:** "Round the World" is the same game with 4 hole + 4 community cards instead of 5 each. "Lame Brain Pete" deals 3 hole cards with a betting round, then 4 community cards revealed one at a time (bet after each) — its wildcard is whatever the *lowest* of the 4 community cards turns out to be, so it's a mystery wildcard discovered progressively rather than fixed in advance.
- **Sources:** [Cincinnati – pagat.com](https://www.pagat.com/poker/variants/cincinnati.html)

## Criss Cross (Iron Cross)

- **Category:** Community Stud (New)
- **Deal:** 5 hole cards face down to each player, plus 5 community cards dealt face down to the table in a cross/plus shape — a center card shared by a horizontal arm of 3 and a vertical arm of 3. (At 8 players, that's 45 hole cards + 5 community = 50 of 52 — fits comfortably.)
- **Play:** Betting round, then the community cards are turned face up one at a time in order, with a betting round after each.
- **Hand construction:** At showdown, each player combines 2 or more of their hole cards with cards from ONE arm of the cross only — horizontal or vertical, not mixed.
- **Wildcards:** Optional, dealer's choice — the center card's rank is wild, everywhere it shows up (in anyone's hand, or the center card itself, which is already part of the cross — not a separate flip-up addition).
- **Optional:** Playable hi-lo. A player declaring "both" must use the same single arm for both their high and low hands, not a different arm for each.
- **Winning:** Best hand (by the arm-restricted construction above) wins; splits hi-lo if that's in play.
- **Sources:** [Iron Cross / Criss Cross – pagat.com](https://www.pagat.com/poker/variants/ironcross.html)

## Daytime Baseball

- **Category:** Baseball
- **Family:** Part of the baseball family, along with Midnight Baseball and Rainy Day Baseball. All three share the same wildcard/extra-card rule (see below); each has its own deal/play twist.
- **Deal:** 2 cards dealt face down to start, then each round 1 more card is dealt face up, going around the table (same deal structure as Rainy Day Baseball). Number of up-rounds scales with tonight's player count so the deal stays within a single 52-card deck: 5 up-rounds (7 cards total) at typical table sizes (5–7 players), dropping to 4 up-rounds (6 cards total) at a full 8-player table.
- **Wildcards:** 3s and 9s are wild.
  - A 3 is only wild if the player buys it for $3 — required to stay in the game.
  - A 9 is only wild if the player buys it for $2.
- **Extra cards:** Dealing a 4 lets the player buy an extra card for $1.
- **Variants:** Standard Baseball also has 3s and 9s wild, matching us — but ties the 3's cost to matching the current pot rather than our flat $3, and usually doesn't charge for the 9 at all. Paying for the bonus 4-card is also usually optional elsewhere, not default. Our flat fees are house customizations.
- **Sources:** [pagat.com](https://www.pagat.com/poker/variants/baseball.html); [Wikipedia](https://en.wikipedia.org/wiki/Baseball_(poker))

## Deeper Double Screw

- **Category:** Guts
- **Deal:** 6 or 7 cards, face down — pick the version based on tonight's player count, not a fixed choice: fewer players plays the 7-card version, a fuller table switches to the 6-card version so total cards dealt stays within a single 52-card deck (e.g., at 8 players the 7-card version would need 56 cards, more than a deck holds, so 8 plays the 6-card version instead). A dummy hand adds another full hand's worth of cards on top of the real players, so it needs the same per-player-count check.
- **Passing:** Follows whichever deal size is in use — 6-card version passes 1 left / 1 right; 7-card version passes 2 left / 1 right. Each player chooses which of their own cards go left and which go right — not dealt or assigned automatically.
- **Betting:** Guts game — ante only, no raise/max-bet structure. Pot escalates hand over hand: any player who loses (including losing against a dummy hand) must match the lost pot to play again. Ends only when one player bets and wins outright. (See "House rule: chips & betting.")
- **Wildcards:** The lowest card in each player's hand is always wild. Dealer's choice to also flip up 1 or 2 additional wildcards after passing — those stack on top of the lowest-card rule, they don't replace it.
- **Variants:** Other published wildcard schemes exist for this game and aren't part of our default: 3s, 5s, and 7s all wild; "red royals" (all red face cards wild).
- **Sources:** [Guts (card game) – Wikipedia](https://en.wikipedia.org/wiki/Guts_(card_game)); [Guts variants – pagat.com](https://www.pagat.com/poker/variants/guts.html); [3-5-7 Guts – coololdgames.com](https://www.coololdgames.com/card-games/gambling/guts/3-5-7/)

## Follow the Queen

- **Category:** Stud-based
- **Family:** Part of the stud-based games, along with Free Enterprise and Mexican Sweat. Matches the family's usual "2 down, then rest up" default (see "House rule: the stud family") — confirmed as the standard/documented deal, not a house departure.
- **Deal:** 2 down, then up-cards one per round, then a final down card — 7 cards total (2 down, 4 up, 1 down) at 5–7 players, scaling down to 6 (2 down, 3 up, 1 down) at a full 8-player table, same deck-size scaling every other stud-family game uses.
- **Wildcards:** Queens are wild. The card immediately following an exposed Queen is also wild — but only the card after the MOST RECENTLY shown Queen. If a later Queen is exposed, the earlier "follow" wildcard is cancelled; only the new one applies going forward.
- **Betting:** Highest showing hand starts the betting.
- **Notes:** Low Chicago (best low spade in the hole) is encouraged as a companion side-pot rule — only concealed (hole-card) spades count toward it.
- **Tie-breaker:** When played with Low Chicago, ties on that side pot split evenly among the tied players.
- **Variants:** Some published rules have players declare high/Chicago/both at showdown instead of it being automatic — not something we do.
- **Sources:** [Chicago/Follow the Queen – pagat.com](https://www.pagat.com/poker/variants/chicago.html)

## Four-Two-Two

- **Category:** Guts, Poker Scored (New)
- **Deal:** 4 cards dealt face down to each player.
- **Wildcards:** 2s are wild.
- **Betting:** Guts game — ante only, no raises. Players declare simultaneously whether they're in (traditionally by holding a coin in a closed fist, revealed together on a signal).
- **Extra cards:** Players who are in receive 2 more cards, dealt face up — still each player's own private hand, just visible to the table, not shared community cards. Everyone who stayed in now holds 6 cards.
- **Winning:** Best 5-card poker hand from the 6 held wins, among players who stayed in. Anyone who stayed in and lost must match the pot to play again. Ends only when one player stays in alone and wins outright.
- **Optional rule:** Dealer's choice to agree a max loss per deal (e.g. $5) — if the pot exceeds that amount, losers only have to pay the capped amount instead of matching the full pot.
- **Sources:** [Guts variants (Four-Two-Two) – pagat.com](https://www.pagat.com/poker/variants/guts.html)

## Free Enterprise

- **Category:** Stud-based
- **Family:** Part of the stud-based games, along with Follow the Queen and Mexican Sweat. Starts like the family's usual "2 down" default, but every card after that comes from the Enterprise pile below rather than a normal per-player deal, and its face-up/face-down status is decided by HOW it's acquired rather than a fixed street-by-street schedule — see "House rule: the stud family."
- **Deal:** 2 down cards dealt normally to start. From then on, players don't get a card dealt directly — each round is a turn at the Enterprise pile (below), one per player, for as many rounds as the table's player count allows (5 more rounds/7 cards total at 5–7 players, 4 more rounds/6 cards total at a full 8-player table, same scaling as the rest of the stud family).
- **The Enterprise pile:** A shared spread of 3 face-up cards sits on the table, dealt from the top of the deck. On their turn, a player does exactly one of:
  - **Buy** one of the 3 showing cards — priced by its position in the spread: $1 / $2 / $3 (dealer's choice of a cheaper $0.50 / $1 / $1.50 scale instead). Stays face up — it was already visible in the pile.
  - **Wipe** the pile for a flat $1 — always $1, regardless of which position-price scale is in play (dealer's-choice cheap scale or not) and unaffected by the final round's doubled buy prices — discard all 3 showing cards and deal 3 fresh ones from the deck, then immediately buy one of the *new* 3, or take a free card instead (see next).
  - **Take a free card** off the top of the deck, skipping the pile (and its price) entirely. Dealt face down — nobody's seen it.

  The pile is topped back up to 3 (from the deck) the moment any card leaves it, so it's always showing exactly 3 between turns. Wiped-out cards and any folded players' cards go into a shared discard pool, reshuffled into a fresh deck only once the top-of-deck supply actually runs out.
- **Last round:** The pile's three prices double on the final round.
- **Betting:** Based on highest showing card(s).
- **Sources:** [Buy Your Card – pagat.com](https://www.pagat.com/poker/variants/buyyourcard.html); [Free Enterprise (unrelated game) – poker.com](https://poker.com/game/stud-poker-games/free-enterprise/)

## Game of Life

- **Category:** Poker Scored
- **Deal:** 5 cards to each player.
- **Setup:** Two rows of 5 cards are placed face down on the table — one "good" row (shared community cards) and one "bad" row (cards are discarded and poison their rank).
- **Play:** Players take turns flipping a card from the rows (alternating good/bad after the first player's initial row choice).
- **Bad-card effect:** Flipping a bad-row card poisons its rank for the rest of the hand. Every player immediately loses any card of that rank from their hand (reducing their hand size). Any card of that rank in the good row (flipped earlier or later) is also poisoned and canceled out of play. Best 5-card hand combining your remaining hole cards with the active, unpoisoned good-row community cards wins at showdown.
- **Wildcards:** None by default; dealer's choice to add 1-2 Jokers per "House rule: playing with Jokers."
- **Sources:** None found for this mechanic — appears to be original to our group. (A same-named-theme game turned up — ["The Good, the Bad and the Ugly" – poker.com](https://poker.com/game/stud-poker-games/good-bad-ugly/), a seven-card stud variant with three community "reveal" cards that trigger wildcards/discards/eliminations — but it's mechanically unrelated to our face-down good/bad row draft.)

## Mexican Sweat

- **Category:** Stud-based*
- **Family:** Part of the stud-based games, along with Follow the Queen and Free Enterprise. Doesn't really follow the family's usual "2 down, then rest up" default — all cards start down and players reveal their own choice of card each round rather than the dealer dealing new up cards (see "House rule: the stud family").
- **Deal:** All down, no looking at your hand! Card count adjusts to tonight's player count rather than being fixed — 7 cards each is the target at typical table sizes, dropping to fewer at a fuller table so the deal stays within a single 52-card deck (e.g., 7 cards × 8 players would need 56, more than a deck holds).
- **Kill card:** Dealer's choice to flip 1 reference card at the start of the hand. Flipping a card of that same rank at any point eliminates that player instantly (an immediate fold) — not a wildcard. Every published source for this game (see Sources) describes exactly this dead-card mechanic, not a substitutable wild rank; our version previously used a wild rank here as its own house departure, but switched to match the documented rule once the actual sources were checked.
- **Play:** Each round, every player flips 1 card from their hand face up, then a betting round follows. This simultaneous reveal is a deliberate house choice, not an oversight — the standard/documented version instead has players reveal one at a time in turn, stopping once they beat the current best showing hand, but that's the same "beat the card" structure Midnight Baseball already uses, so we keep this one simultaneous to stay distinct.
- **Sources:** [denexa.com](https://www.denexa.com/blog/mexican-sweat/); [pokerhouserules.com](https://pokerhouserules.com/mexican-sweat.html); ["No Peek" – pagat.com](https://www.pagat.com/poker/variants/baseball.html)

## Midnight Baseball

- **Category:** Baseball
- **Family:** Part of the baseball family, along with Daytime Baseball and Rainy Day Baseball. Shares the same wildcard/extra-card rule (see below), but has a distinct "beat the card" turn structure instead of a standard stud deal.
- **Deal:** All cards dealt face down to each player — no up cards during the deal itself.
- **Wildcards:** 3s and 9s are wild.
  - A 3 is only wild if the player buys it for $3 — required to stay in the game.
  - A 9 is only wild if the player buys it for $2.
- **Extra cards:** Dealing a 4 lets the player buy an extra card for $1.
- **Play ("beat the card"):** An initial reference card is flipped that the first player must try to beat. On a player's turn, they turn their face-down cards over one at a time (building their best baseball hand) until either they beat the current highest showing hand, or they run out of cards to turn. Once a player stops, everyone bets — even if that player ran out without beating the board and is thereby eliminated, the betting round still happens. The next player in turn order must then beat the new highest showing hand before they can stop turning cards and force another betting round.
- **End condition:** Continues until only one player holds the top hand after everyone has gone through their cards, or the rest have folded because the odds are no longer in their favor to win.
- **Variants:** Standard/documented rule ("Night Baseball") instead skips the betting round entirely when a player is eliminated without beating the board — we bet regardless.
- **Sources:** ["Night Baseball" – pagat.com](https://www.pagat.com/poker/variants/baseball.html)

## Omaha / Seattle / Boise / Jersey Hold'em

- **Category:** Texas Hold'em variant
- **Deal:** Texas Hold 'Em variant, board cards shared communally. Omaha, Seattle, and Boise deal 4 hole cards face down to each player; Jersey Hold'em deals 5. The variant name sets the hand construction rule.
- **Hand construction (5 cards shown total, always):**
  - **Omaha:** 2 cards from hand + 3 from the board. Matches the documented standard exactly.
  - **Seattle:** 3 cards from hand + 2 from the board. A local variant — not documented anywhere online under this name, likely specific to our group.
  - **Boise:** Flexible — either 2 from hand / 3 from board, or 3 from hand / 2 from board, player's choice at showdown. Attested as a real pagat-listed variant name (a shared/community-card hi-lo game), though its detailed rules weren't confirmable from available sources.
  - **Jersey Hold'em** (also known as "Cosmic Poker") **(New):** Same flexible 2-or-3 construction as Boise, but dealt 5 hole cards instead of 4 — the closest verified documented relative of Boise. Not currently part of our rotation.
- **Hi-lo:** On by default for all four variants. Low hand: five unpaired cards, each ranked 8 or under — straights and flushes don't count against it, only rank matters. Aces count low, so A-2-3-4-5 ("the wheel") is the best possible low, and can double as a straight for high. Built with the same hand/board split as the high hand, but not necessarily the same five actual cards. If nobody has a qualifying low, the high hand takes the whole pot; a hand can also scoop both halves if it's best on both sides.
- **Blinds:** $0.50 small blind / $1 big blind. No cap on bet size — standard Texas Hold'em raise rules apply (e.g., minimum raise = size of the previous bet/raise).
- **Tie-breaker:** None — if multiple players tie for a side of the pot, they split it evenly among themselves.
- **Sources:** [Wikipedia](https://en.wikipedia.org/wiki/Omaha_hold_%27em); [Omaha – pagat.com](https://www.pagat.com/poker/variants/omaha.html); [Invented shared-card variants (incl. Boise, Jersey Hold'em) – pagat.com](https://www.pagat.com/poker/variants/invented/shared.html)

## Pair of Jacks, Trips to Win

- **Category:** Poker Scored
- **Deal:** 5 cards, face down.
- **Opening:** Only a hand of Jacks-or-better may open the betting. If nobody can open, the hand is redealt.
- **Draw:** Players may exchange up to 3 cards (4 if holding an Ace) after opening.
- **Winning:** Requires trips (three of a kind) or better to win at showdown — a deliberate house tightening from the classic game ("Jackpots"/"Jacks or Better"), where any hand can win once opened. This minimum-hand requirement is the defining twist of our version.
- **Sources:** ["Jackpots" / Five Card Draw – pagat.com](https://www.pagat.com/poker/variants/5draw.html); [Jacks to Open – pokernews.com](https://www.pokernews.com/pokerterms/jacks-to-open.htm)

## Rainy Day Baseball

- **Category:** Baseball
- **Family:** Part of the baseball family, along with Daytime Baseball and Midnight Baseball. Shares the same wildcard/extra-card rule (see below); the "rain out" rule is what makes this variant distinct.
- **Deal:** Stud-style baseball variant — 2 cards down, 1 up, then a betting round, then 1 more card dealt.
- **Wildcards:** 3s and 9s are wild.
  - A 3 is only wild if the player buys it for $3 — required to stay in the game.
  - A 9 is only wild if the player buys it for $2.
- **Extra cards:** Dealing a 4 lets the player buy an extra card for $1.
- **"Rain out" rule:** A red queen rains out (kills) the hand — the pot carries forward to the next hand, same as the standard version. After the first rain-out, a second rain-out requires two red queens to trigger.
- **Optional rule:** "Once you're out, you're out" — a player eliminated by a rain-out doesn't return for the rest of that hand.
- **Variants:** Standard/documented version triggers on the Queen of Spades specifically rather than any red queen — our red-queen-with-escalation trigger is the deliberate house twist on the same "rain out" idea.
- **Sources:** [Baseball (poker) – Wikipedia](https://en.wikipedia.org/wiki/Baseball_(poker))

## Seven and What Makes It

- **Category:** Stud-based (New)
- **Deal:** 7 cards dealt in sequence — 2 down, 4 up (one per round), 1 down — standard 7-card stud shape. Number of up-rounds scales with tonight's player count so the deal stays within a single 52-card deck: 4 up-rounds (7 cards total) at typical table sizes (5–7 players), dropping to 3 up-rounds (6 cards total) at a full 8-player table.
- **Wildcards:** Any set of a player's own cards that adds up to exactly 7 is wild — a lone 7 counts too. Aces count as 1. A card can't be used in more than one combination at the same time.
- **Betting:** Standard stud betting — highest showing hand bets first each round.
- **Winning:** Best 5-card hand at showdown (using each player's self-determined wildcards). Best possible hand is five Aces.
- **Sources:** ["Seven and What Makes It" – pagat.com](https://www.pagat.com/poker/variants/invented/stud.html)

## The Good, the Bad and the Ugly

- **Category:** Stud-based (New)
- **Deal:** 7-card stud shape (2 down, 1 up to start, then up-cards, then a final down card), plus 3 separate cards dealt face down to the table — these are NOT shared/community cards and can't be used to complete a hand. At 5–7 players, the full 7-card shape plus 3 table cards fits one deck. At a full 8-player table, skip the final down card (2 down, 4 up — 6 cards per player) so the deal still fits; the Good/Bad/Ugly triggers are unaffected since they're tied to the up-cards, not the final one.
- **Reveals:** After each player's 4th card, the dealer turns up the first table card — "The Good": every player's cards matching that rank become wild. After the 5th card, the second table card turns up — "The Bad": every card matching that rank must be discarded. After the 6th card, the third table card turns up — "The Ugly": anyone whose *up* card matches that rank must fold immediately.
- **Betting:** Standard stud betting, a round after each card and after each of the three reveals.
- **Winning:** Best 7-card-stud hand at showdown among the players who survived The Ugly.
- **Sources:** [Baseball / "The Good, the Bad and the Ugly" – pagat.com](https://www.pagat.com/poker/variants/baseball.html)

## Wild in Your Hand

- **Category:** Guts (New)
- **Deal:** 7 cards face down to each player at 5–6 players, dropping to 6 at 7 players and 5 at a full 8-player table — a deck-size judgment call, since the 2 always-in-play Jokers (below) plus the shared 6-card pyramid have to fit alongside everyone's hand in one deck.
- **Passing:** Same real per-player choice as Deeper Double Screw — 2 left / 1 right at the 7-card size, 1 left / 1 right at 6 or 5 cards.
- **Wildcards:** 2 Jokers are always in the deck for this game (54 cards, not the usual 52) — a Joker dealt into a player's own hand is simply wild, like any other Joker. On top of that, a shared pyramid of 3 rows of face-down cards sits on the table (1 card, then 2, then 3 — 6 total), revealed one row at a time, each row right before its own betting round (see Betting). A revealed pyramid card's RANK becomes wild for anyone holding that rank in their own hand — the pyramid card itself is never added to anyone's hand, it's purely a wild-rank announcement. Exception: if a revealed pyramid card is itself a Joker, it becomes a real extra wild card every player at the table may use in their own hand — a Joker has no rank for others to match, so it works directly instead.
- **Betting:** Standard 50¢ ante (see "House rule: chips & betting"). After the deal and passing, there are 3 rounds of betting, one right after each pyramid row is revealed — each round is a flat call-or-fold: put in 50¢ (matching the ante) to stay in, or fold. No raising. Once all 3 rounds are done, everyone still in declares in or out simultaneously, same as every other Guts game.
- **Winning:** Among players who declared "in," best 5-card poker hand (using the wild ranks/Joker revealed so far) wins the whole pot outright. Anyone who declared "in" and lost must match the ante pool — everyone's ante added together (e.g. $3.50 at 7 players and the standard 50¢ ante), not the whole pot (which also includes everyone's row-betting contributions) — to play the next hand; the pot still escalates hand over hand the same way every other Guts game's cycle does, ending only once a single player is "in" alone and wins uncontested.
- **Tie-breaker:** Standard house default — ties split evenly (see "House rule: split-pot ties").

---

## Open questions / to confirm next session

None currently open — the last one (Follow the Queen's deal size) was resolved: it's the standard/documented 7-card deal (2 down, 4 up, 1 down), scaling down to 6 at a full 8-player table like every other stud-family game.

## House rule: table size

Every game in this doc is designed around a standard single poker table: **5–8 players**. Nobody's capped out of a game for having a full table — instead, a few entries adjust their deal shape to keep total cards dealt within a single 52-card deck (Deeper Double Screw, Free Enterprise, Follow the Queen, Mexican Sweat, 3-5-7 Guts, Seven and What Makes It, The Good the Bad and the Ugly, Wild in Your Hand — see each entry's Deal field). Player count is worth settling before dealing since it decides which version of these games is actually in play. **Anaconda is the one exception that can't adapt** — its full 7-card deal happens all at once before any discarding, so it genuinely doesn't fit at 8 players without a second deck; treat it as a 5–7 player game in practice.

## House rule: playing with Jokers

Dealer's choice to add 1 or 2 Jokers into the deck as extra wildcards for the night (53 or 54 cards instead of 52 — a small enough change that it doesn't meaningfully affect any of the player-count deck-math above). This fits games that don't already have their own dedicated wildcard mechanic — the Joker becomes the only source of wildness instead of doubling up on an existing one:

- **Pair of Jacks, Trips to Win** — our one 5-card draw game; a Joker in your dealt hand (or drawn later) is wild like any other card.
- **Cincinnati** and **Criss Cross** — both build a 5-card hand from hole cards plus a community spread, and neither has a fixed wildcard by default.
- **Anaconda** — no wildcard mechanic at all, just the pass-and-discard structure; a Joker slots in the same way it would in any other no-wild game.
- **Game of Life** — no wildcard rule (its "bad-card" effect discards/poisons ranks, it doesn't make anything wild); a Joker dealt into your hand or drafted from the good row is wild like any other card.

It doesn't fit games that already have a dedicated wildcard scheme baked in — the Guts games, the Baseball family, Follow the Queen, Mexican Sweat — since stacking a Joker on top would double up rather than cleanly slot in. **Wild in Your Hand is a separate case, not part of this optional list at all** — its 2 Jokers are a fixed part of the game's own base rule (see that entry), not a dealer's-choice add-on the way this whole section describes. **Free Enterprise** was reconsidered and dropped from this list too (2026-09-02) — its "wipe" mechanic has no fixed wildcard rule, technically leaving room for one, but the user's call was that a Joker doesn't belong there regardless. **Omaha / Seattle / Boise / Jersey Hold'em** also has no wildcard rule by default, but it's deliberately left off this list — the strict hand-construction ratios (exactly 2-from-hand-3-from-board, etc.) make a Joker in a hole card awkward to resolve cleanly, unlike the open "best 5 of what you're holding" evaluation the games above use. Worth revisiting if the group actually wants to try it.

## House rule: chips & betting

Chip denominations and betting limits are set by the dealer for each hand — no fixed rule across the whole group. For example gameplay, we're using these as the defaults:

- **Chips:** 25-cent chips. No limit on total chips a player can hold — players can buy more if they're running low.
- **No all-in:** A player who can't cover a bet can't call "all-in" for whatever they have left. They either buy more chips and call in full, or fold. This applies to every game, including the uncapped hold'em variants.
- **Standard betting (most games):** 50-cent ante, 25-cent raise increment, $2 max bet per person.
- **Guts games** (Deeper Double Screw; 3 Buy 5 / 5 Buy 5): Ante only — no raise/max-bet structure applies. The pot escalates hand over hand: any player who loses a hand (including losing against a dummy hand) must match the lost pot to play the next hand. This only ends once a single player bets and wins outright.
- **Wild in Your Hand:** The one Guts game with real betting rounds before the declare — 3 flat 50¢-or-fold rounds (matching the ante, no raising), then the usual simultaneous in/out declare. Its escalation is also gentler than the rest of the family: a declare-stage loser matches just the ante pool (everyone's ante added together) for the next hand, not the whole pot (see that entry).
- **Omaha / Seattle / Boise / Jersey Hold'em** (Hold'em variants): $0.50 small blind, $1 big blind, no cap on bet size — standard Texas Hold'em raise rules apply (e.g., minimum raise = size of the previous bet/raise).
- **7-27:** 25-cent ante — half the standard default (see that entry).

## House rule: split-pot ties

Default rule across all split-pot games: if multiple players tie for a side of the pot, they split that side evenly among themselves. **5.5-21 is the one exception** — there, a tie is broken by fewest cards held rather than split evenly (see that entry).

## House rule: the baseball family

Daytime Baseball, Midnight Baseball, and Rainy Day Baseball all share the same wildcard/extra-card rule: 3s and 9s are wild but must be bought ($3 for a 3, $2 for a 9) to count as wild, and dealing a 4 lets a player buy an extra card for $1. Each variant then layers on its own twist — Daytime is the standard deal, Midnight uses a "beat the card" turn structure, and Rainy Day adds the rain-out rule. **A face-down 3 or 9 is a free wild — no buying it, no charge.** The buy price is for changing what the table can *see*: a face-up 3/9 is already visible to every other player, so paying to make it count as wild is a real, public decision. A hole card is private information nobody else at the table can act on either way, so there's nothing to charge for — it's simply wild the moment it's dealt. (Same principle Follow the Queen's rolling wildcard already follows: a hidden queen or follow-card is wild regardless of whether it's ever shown.)

## House rule: the stud family

Typical deal shape for stud-based games: 2 cards dealt down to start, then the remaining cards are dealt face up, one per round, with a betting round in between rounds. Free Enterprise matches this default except its final card is dealt down again rather than up. Follow the Queen and Mexican Sweat both deviate further — see each entry's Deal field for specifics.

