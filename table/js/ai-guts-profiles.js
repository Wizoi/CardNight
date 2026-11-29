"use strict";

// AI decisions for the open-loop Guts engine. Genuinely simpler than every
// other family's AI: a guts hand is fully known to its owner the moment
// it's dealt (nothing hidden, nothing still to be revealed), so there's no
// "gap vs. remaining unknowns" reasoning here — just a flat per-profile
// bar (AIProfiles.PROFILES[*].gutsMinCategoryToStay) the hand's category
// has to clear to be worth risking the ante on.
const GutsAIProfiles = (function () {
  // Aggressive's bar (HandEvaluator.CATEGORY.HIGH_CARD) is deliberately the
  // lowest category that exists, but treating that as "always stay" would
  // make an escalating cycle with 2+ aggressive seats mathematically unable
  // to ever reach a solo winner. So a bare High Card still needs a genuinely
  // strong top card (Jack or better) to clear the bar — every other
  // category threshold is unaffected by this.
  //
  // A fixed category bar also doesn't scale with hand size: a pair is
  // unremarkable in a 7-card hand (most random 7-card hands have one) but a
  // real signal in a 3-4 card hand. `gameConfig.categoryShift` (Deeper
  // Double Screw's 6-7 card hands use +2) raises every profile's bar so
  // "stay in" stays a genuine, discriminating decision regardless of deal
  // size — without it, an escalating cycle with several bigger-handed
  // seats could statistically almost never reach a solo winner.
  // Staying in and losing doesn't cost the ante that was already paid --
  // it costs matching whatever the pot has ALREADY escalated to (games.md:
  // every non-winning stayer matches the just-contested pot). A flat
  // category bar was blind to that: a hand just barely worth an ante's
  // worth of risk in round 1 is a much worse bet once the pot is already
  // 8+ antes deep, since a loss now costs many times more than it did a
  // couple of rounds ago. Reported directly: AI seats kept staying in
  // against a big pot with nothing more than they'd have needed to stay in
  // round 1.
  //
  // Deliberately CAPPED at +2: this is additive on top of
  // gameConfig.categoryShift (Deeper Double Screw's own escalating-cycle
  // convergence already depends on that shift being right, and 3-5-7
  // Guts's shift=6 was only just empirically re-tuned for its own
  // wildness) -- an uncapped pot-risk term would create a genuine new
  // failure mode: a stalled cycle (nobody stays, so the pot just grows
  // every round from fresh antes with no resolution) would make THIS
  // term climb without bound too, permanently locking every profile out
  // of ever clearing the bar again and guaranteeing the cycle can never
  // resolve -- the same class of "cycle mathematically can't reach a
  // solo winner" bug this project has hit before, just from a different
  // cause. Scaled in "ante units" (pot / ante) rather than raw dollars so
  // it behaves the same regardless of a game's own ante size.
  //
  // Scaled per-profile by `gutsPotRiskSensitivity` (2026-11-23, design
  // review finding #5) -- this used to apply the same tightening to
  // every archetype regardless of temperament, which was a big part of
  // why the whole family collapsed ten archetypes into three behaviors
  // (the review's own framing). Fortress-like profiles (sensitivity 1.5)
  // feel a growing pot more than the flat shift used to credit them for;
  // Live Wire-like profiles (0) don't feel it at all. The +2 cap is still
  // applied AFTER scaling, so this can't itself create the stalled-cycle
  // failure mode the cap exists to prevent.
  function potRiskShift(state, profile) {
    const anteChips = ChipEconomy.dollarsToChips(state.anteDollars || 0.5);
    if (anteChips <= 0) return 0;
    const potInAntes = state.pot / anteChips;
    const sensitivity = profile.gutsPotRiskSensitivity == null ? 1 : profile.gutsPotRiskSensitivity;
    return Math.min(2, Math.floor((potInAntes / 4) * sensitivity));
  }

  function decideStayIn(player, state, profile) {
    const hand = GutsRules.evaluateHand(state, player);
    // categoryShift is usually a flat number, but Deeper Double Screw's
    // optional flip-up wildcards need it to scale with how many got
    // called (see game-configs-guts.js) -- support both shapes rather
    // than forcing every other Guts config to wrap an unchanging number
    // in a function too.
    const baseShift = typeof state.gameConfig.categoryShift === "function" ? state.gameConfig.categoryShift(state.gameConfig) : state.gameConfig.categoryShift;
    const shift = (baseShift || 0) + potRiskShift(state, profile);
    let staying;
    if (hand.category > HandEvaluator.CATEGORY.HIGH_CARD || shift > 0) {
      staying = hand.category >= profile.gutsMinCategoryToStay + shift;
    } else if (profile.gutsMinCategoryToStay > HandEvaluator.CATEGORY.HIGH_CARD) {
      staying = false;
    } else {
      const topRankValue = hand.tiebreakers && hand.tiebreakers[0];
      staying = topRankValue >= Deck.RANK_VALUES.J;
    }
    // A small per-profile chance to stay in anyway on a hand that doesn't
    // actually clear the bar -- this IS how you bluff in Guts (2026-11-23,
    // design review finding #5): there's no raise to size, just the in/out
    // declare itself, so the existing bluffFrequency knob (Subversive,
    // Live Wire) is reused rather than adding a parallel field for the
    // same underlying trait. Only ever upgrades a fold into a stay, never
    // the reverse.
    if (!staying && AIProfiles.shouldBluff(profile)) return true;
    return staying;
  }

  // 3 Buy 5 / 5 Buy 5's optional one-card exchange: worth it only if there's
  // a non-wild card actually worth upgrading (the weakest one in hand) and
  // the player can afford it. A disciplined profile skips the gamble
  // outright — a fresh random card is exactly as likely to hurt as help.
  // Reuses buyWildOnlyOnCategoryGain (the baseball family's own "skip a
  // marginal gamble unless it's clearly worth it" flag) rather than a
  // profile-name check. This used to read `profile.name === "cautious"`,
  // which worked fine when Fortress was the one archetype mapped straight to
  // the literal "cautious" profile -- but the 2026-08-28 archetype-profile
  // expansion (every archetype gets its own dedicated profile, named after
  // itself) meant no real archetype's profile.name is "cautious" anymore,
  // which would have silently broken this check for everyone. Caught and
  // fixed in the same pass, not left as a surprise for later.
  function decideBuyExchange(player, state, profile) {
    if (profile.buyWildOnlyOnCategoryGain) return -1;
    if (!state.gameConfig.exchangePriceDollars) return -1;
    if (player.wallet.chips < ChipEconomy.dollarsToChips(state.gameConfig.exchangePriceDollars)) return -1;
    let worstIdx = -1;
    let worstValue = Infinity;
    player.hand.forEach((c, i) => {
      if (GutsRules.isCardWild(state, c)) return;
      const v = Deck.RANK_VALUES[c.rank];
      if (v < worstValue) {
        worstValue = v;
        worstIdx = i;
      }
    });
    return worstIdx;
  }

  return { decideStayIn, decideBuyExchange };
})();
