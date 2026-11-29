"use strict";

// Real bug, reported directly with a screenshot (2026-11-29): 3 of 5 AI
// seats folded a 5.5-21 hand after just one voluntary hit (2 cards total,
// e.g. 6+6 -- busts the 5.5 low target outright, leaving the hand 9 away
// from the still-very-alive 21 high target) facing a 50-cent bet. Verified
// this blew EVERY profile's fold bar, not an outlier: roomToImprove
// (`4 - player.hand.length`) had already decayed to half its starting
// value after just one hit, in a game with no fixed card-count ceiling.
// The user's own framing: "we only got 2 cards, no way they should all be
// folding," plus missed strategies (riding a busted-low hand for the high
// side alone, calling a cheap bet to see who else drops rather than
// folding outright).

const { load } = require("./harness");
const { makeChecker } = require("./check");

function run() {
  const { check, summary } = makeChecker();
  const { PressYourLuckAIProfiles, FIVE_FIVE_TWENTYONE_CONFIG } = load(
    ["deck.js", "hand-evaluator.js", "chip-economy.js", "target-sum-evaluator.js", "betting-engine.js", "ai-profiles.js", "rules-press-your-luck.js", "ai-press-your-luck-profiles.js", "game-configs-press-your-luck.js"],
    ["PressYourLuckAIProfiles", "FIVE_FIVE_TWENTYONE_CONFIG"]
  );

  // The exact reported shape: two 6s (busts the 5.5 low target outright,
  // 9 away from the 21 high target), one hit already taken beyond the
  // automatic first card (initialDeal.faceUp has length 1).
  const player = { id: "p0", hand: [{ rank: "6", suit: "C" }, { rank: "6", suit: "D" }], standing: false };
  const state = {
    gameConfig: FIVE_FIVE_TWENTYONE_CONFIG,
    pot: 475,
    players: [player],
    bettingRound: { currentBetChips: 50, committed: { p0: 0 }, raiseCounts: {} },
    raiseIncrementDollars: 0.25,
  };

  // The tightest fold bar in the whole roster (threshold 0.25) is the
  // worst case -- if this one doesn't fold, nothing does.
  const tightestProfile = { name: "test-tight", pressYourLuckStandThreshold: 0.25, raiseWhenLeading: false, bluffFrequency: 0 };
  const decision = PressYourLuckAIProfiles.decideBet(player, state, tightestProfile);
  check("a 2-card, low-busted hand with real high-target distance no longer folds to a cheap bet", decision.action !== "fold");

  // The loosest fold bar (threshold 4) for good measure -- same scenario.
  const looseProfile = { name: "test-loose", pressYourLuckStandThreshold: 4, raiseWhenLeading: false, bluffFrequency: 0 };
  const looseDecision = PressYourLuckAIProfiles.decideBet(player, state, looseProfile);
  check("the loosest profile also doesn't fold the same early hand", looseDecision.action !== "fold");

  // The fold mechanism itself must still work -- a hand many hits deep
  // with a genuinely hopeless distance should still fold eventually, not
  // be rendered un-foldable by this fix.
  const deepPlayer = {
    id: "p0",
    hand: [{ rank: "6", suit: "C" }, { rank: "2", suit: "D" }, { rank: "2", suit: "H" }, { rank: "2", suit: "S" }, { rank: "2", suit: "C" }, { rank: "J", suit: "H" }, { rank: "J", suit: "D" }, { rank: "J", suit: "S" }],
    standing: false,
  };
  const deepState = { ...state, players: [deepPlayer] };
  const deepDecision = PressYourLuckAIProfiles.decideBet(deepPlayer, deepState, tightestProfile);
  check("a hand many hits deep with a genuinely hopeless distance still folds", deepDecision.action === "fold");

  return summary("ai-press-your-luck-early-fold");
}

if (require.main === module) process.exit(run());
module.exports = { run };
