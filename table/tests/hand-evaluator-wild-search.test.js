"use strict";

// HandEvaluator.bestHand's wild-identity search was rewritten 2026-11-29 to
// fix a known, previously-flagged performance limitation: searching every
// (rank x suit) combination per wild slot blows up combinatorially with 3+
// simultaneously-wild ranks (reachable via Deeper Double Screw's 2-flip-up
// variant, Wild in Your Hand's pyramid-plus-Joker stack, and 3-5-7 Guts'
// three-always-wild ranks) -- reported directly as the game "bogging down
// to a crawl" with an escalating, never-resolving pot.
//
// The rewrite splits the search into two passes instead of a full cross
// product: Pass A fixes every wild slot to one arbitrary representative
// suit and only varies rank (exact for any non-flush category, since no
// non-flush category's score depends on a wild's suit at all); Pass B
// tries every candidate suit with all wild slots sharing it (exact for any
// flush/straight-flush, since its suit must be some candidate suit and
// trying "every wild takes that suit, every rank combo" reproduces the one
// true assignment the old full search would also have tried). Taking the
// best across both passes is mathematically identical to the old brute-
// force cross product, not an approximation -- verified here by actually
// re-running the OLD algorithm (reconstructed inline, since nothing else
// in this codebase needs it anymore) against the new one across many
// randomized wild-heavy hands and requiring byte-identical results.

const fs = require("fs");
const vm = require("vm");
const path = require("path");
const { load, createSandbox, JS_DIR } = require("./harness");
const { makeChecker } = require("./check");

function buildOldHandEvaluator() {
  const src = fs.readFileSync(path.join(JS_DIR, "hand-evaluator.js"), "utf8");
  const oldBestHand = `
  function bestHand(cards) {
    if (!cards || cards.length === 0) {
      return { category: -1, categoryName: "No cards", tiebreakers: [] };
    }
    if (cards.length < 5) {
      const evaluated = evaluateGroupsOnly(cards);
      return { ...evaluated, categoryName: CATEGORY_NAMES[evaluated.category] };
    }
    const nonWild = cards.filter((c) => !c.isWild);
    const wildCount = cards.length - nonWild.length;
    if (wildCount === 0) {
      const k = Math.min(5, nonWild.length);
      return bestFromCombos(nonWild, k);
    }
    let candidateRanks = Deck.RANKS;
    let candidateSuits = Deck.SUITS;
    if (wildCount > 2) {
      candidateRanks = [...new Set(nonWild.map((c) => c.rank))];
      if (candidateRanks.length === 0) candidateRanks = Deck.RANKS;
      candidateSuits = [...new Set(nonWild.map((c) => c.suit))];
      if (candidateSuits.length === 0) candidateSuits = Deck.SUITS;
    }
    const identityPool = [];
    for (const rank of candidateRanks) {
      for (const suit of candidateSuits) identityPool.push({ rank, suit });
    }
    const baseSize = Math.max(0, Math.min(nonWild.length, 5 - wildCount));
    const baseCombos = baseSize > 0 ? combinations(nonWild, baseSize) : [[]];
    let best = null;
    for (const base of baseCombos) {
      const slotsNeeded = 5 - base.length;
      const wildAssignments = slotsNeeded > 0 ? combinationsWithRepetition(identityPool, slotsNeeded) : [[]];
      for (const assignment of wildAssignments) {
        const evaluated = evaluateFixedFive(base.concat(assignment));
        if (!best || isBetter(evaluated, best)) {
          best = { ...evaluated, categoryName: CATEGORY_NAMES[evaluated.category] };
        }
      }
    }
    return best || { category: -1, categoryName: "No cards", tiebreakers: [] };
  }
  `;
  const startMarker = "function bestHand(cards) {";
  const startIdx = src.indexOf(startMarker);
  let depth = 0;
  let endIdx = -1;
  for (let i = startIdx + startMarker.length - 1; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}") {
      depth--;
      if (depth === 0) {
        endIdx = i + 1;
        break;
      }
    }
  }
  const patched = src.slice(0, startIdx) + oldBestHand.trim() + src.slice(endIdx);
  const renamed = patched.replace("const HandEvaluator = (function", "const HandEvaluatorOld = (function");

  const sandbox = createSandbox();
  vm.runInContext(fs.readFileSync(path.join(JS_DIR, "deck.js"), "utf8"), sandbox, { filename: "deck.js" });
  vm.runInContext(renamed, sandbox, { filename: "hand-evaluator-old.js" });
  vm.runInContext("var __old = HandEvaluatorOld;", sandbox);
  return sandbox.__old;
}

function run() {
  const { check, summary } = makeChecker();
  const { Deck, HandEvaluator } = load(["deck.js", "hand-evaluator.js"], ["Deck", "HandEvaluator"]);
  const HandEvaluatorOld = buildOldHandEvaluator();

  function randomCard() {
    const rank = Deck.RANKS[Math.floor(Math.random() * Deck.RANKS.length)];
    const suit = Deck.SUITS[Math.floor(Math.random() * Deck.SUITS.length)];
    return { rank, suit };
  }

  function randomWildHand(size, wildCount) {
    const cards = [];
    for (let i = 0; i < size; i++) {
      const c = randomCard();
      cards.push({ rank: c.rank, suit: c.suit, isWild: i < wildCount });
    }
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }

  function sameResult(a, b) {
    return a.category === b.category && JSON.stringify(a.tiebreakers) === JSON.stringify(b.tiebreakers);
  }

  let mismatches = 0;
  let trials = 0;
  for (const size of [6, 7]) {
    for (const wildCount of [2, 3, 4, 5]) {
      if (wildCount >= size) continue;
      for (let t = 0; t < 15; t++) {
        trials++;
        const hand = randomWildHand(size, wildCount);
        const oldResult = HandEvaluatorOld.bestHand(hand);
        const newResult = HandEvaluator.bestHand(hand);
        if (!sameResult(oldResult, newResult)) mismatches++;
      }
    }
  }
  check(`the rewritten wild-identity search matches the old brute-force algorithm exactly across ${trials} randomized wild-heavy hands`, mismatches === 0);

  // A real, concrete speed check -- not just correctness. A 7-card hand
  // with 5 wild cards (3 simultaneously-wild ranks, each appearing
  // roughly twice, is exactly the shape Deeper Double Screw's 2-flip-up
  // variant produces) should now resolve comfortably fast.
  const heavyHand = randomWildHand(7, 5);
  const t0 = Date.now();
  for (let i = 0; i < 50; i++) HandEvaluator.bestHand(heavyHand);
  const elapsedMs = Date.now() - t0;
  check(`50 evaluations of a 7-card/5-wild hand complete in under 500ms (took ${elapsedMs}ms)`, elapsedMs < 500);

  return summary("hand-evaluator-wild-search");
}

if (require.main === module) process.exit(run());
module.exports = { run };
