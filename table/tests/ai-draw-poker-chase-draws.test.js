"use strict";

// Pair of Jacks, Trips to Win (1.1): decideDraw chases 4-card flush and
// straight draws. Trips-or-better is needed to win, so a 4-flush or an
// open-ended straight draw reaches a winner more often than drawing to a
// pair; the loose archetypes (Live Wire, Subversive) also sometimes chase
// a gutshot. A made straight or better always stands pat.

const { load } = require("./harness");
const { makeChecker } = require("./check");

function run() {
  const { check, summary } = makeChecker();
  const { AIProfiles, DrawPokerAIProfiles } = load(
    ["deck.js", "hand-evaluator.js", "chip-economy.js", "betting-engine.js", "ai-profiles.js", "rules-draw-poker.js", "ai-draw-poker-profiles.js"],
    ["AIProfiles", "DrawPokerAIProfiles"]
  );
  const c = (rank, suit) => ({ rank, suit });
  const ranksOf = (hand, idx) => idx.map((i) => hand[i].rank).sort().join(",");
  const balanced = AIProfiles.profileFor("balanced");
  const fortress = AIProfiles.profileFor("fortress");

  // --- Draw detection ---
  const flushHand = [c("2", "H"), c("7", "H"), c("9", "H"), c("K", "H"), c("4", "S")];
  const oesdHand = [c("5", "S"), c("6", "H"), c("7", "D"), c("8", "C"), c("K", "S")];
  const gutshotHand = [c("5", "S"), c("6", "H"), c("8", "D"), c("9", "C"), c("K", "S")];
  const wheelHand = [c("A", "S"), c("2", "H"), c("3", "D"), c("4", "C"), c("K", "S")];
  check("finds a 4-flush", DrawPokerAIProfiles.findFourCardDraw(flushHand).kind === "flush");
  check("finds an open-ended straight draw", DrawPokerAIProfiles.findFourCardDraw(oesdHand).kind === "openEnded");
  check("finds a gutshot", DrawPokerAIProfiles.findFourCardDraw(gutshotHand).kind === "gutshot");
  check("A-2-3-4 counts as a one-way (gutshot-like) draw, not open-ended", DrawPokerAIProfiles.findFourCardDraw(wheelHand).kind === "gutshot");
  check("no draw in a scattered hand", DrawPokerAIProfiles.findFourCardDraw([c("2", "S"), c("6", "H"), c("9", "D"), c("Q", "C"), c("K", "S")]) === null);

  // --- No pair: every profile chases a flush / open-ended draw ---
  {
    const p = { hand: flushHand.slice() };
    const d = DrawPokerAIProfiles.decideDraw(p, balanced);
    check("balanced keeps the 4 hearts, discarding the lone spade", d.length === 1 && p.hand[d[0]].suit === "S");
    const f = DrawPokerAIProfiles.decideDraw({ hand: flushHand.slice() }, fortress);
    check("even fortress chases a flush draw when there's no pair to protect", f.length === 1);
  }
  {
    const p = { hand: oesdHand.slice() };
    const d = DrawPokerAIProfiles.decideDraw(p, balanced);
    check("balanced keeps 5-6-7-8, discarding the King", d.length === 1 && p.hand[d[0]].rank === "K");
  }

  // --- With a pair: non-loss-averse breaks it for a flush draw; fortress keeps the pair ---
  const pairFlushHand = [c("J", "H"), c("J", "S"), c("4", "H"), c("8", "H"), c("Q", "H")];
  {
    const p = { hand: pairFlushHand.slice() };
    const d = DrawPokerAIProfiles.decideDraw(p, balanced);
    check("balanced breaks the Jacks for the heart flush draw", d.length === 1 && p.hand[d[0]].suit === "S");
    const pf = { hand: pairFlushHand.slice() };
    const df = DrawPokerAIProfiles.decideDraw(pf, fortress);
    check("fortress keeps the pair of Jacks (discards 3)", df.length === 3 && ranksOf(pf.hand, df) === "4,8,Q");
  }

  // --- Gutshot over a pair: only loose archetypes, and only sometimes ---
  const pairGutshotHand = [c("9", "S"), c("9", "H"), c("6", "D"), c("8", "C"), c("5", "H")];
  function gutshotRate(profile, trials) {
    let chased = 0;
    for (let t = 0; t < trials; t++) {
      const d = DrawPokerAIProfiles.decideDraw({ hand: pairGutshotHand.slice() }, profile);
      if (d.length === 1) chased++;
    }
    return chased / trials;
  }
  check("balanced never chases a gutshot over its pair", gutshotRate(balanced, 300) === 0);
  const liveWire = AIProfiles.profileFor("live-wire");
  const subversive = AIProfiles.profileFor("subversive");
  check("live-wire has a drawChaseRate", liveWire.drawChaseRate > 0);
  check("subversive has a drawChaseRate", subversive.drawChaseRate > 0);
  const lwRate = gutshotRate(liveWire, 1000);
  check("live-wire chases the gutshot sometimes but not always (" + lwRate + ")", lwRate > 0.3 && lwRate < 0.9);
  const svRate = gutshotRate(subversive, 1000);
  check("subversive chases the gutshot sometimes but not always (" + svRate + ")", svRate > 0.1 && svRate < 0.6);
  check("a forced chase rate of 1 always chases", gutshotRate(Object.assign({}, balanced, { drawChaseRate: 1 }), 50) === 1);

  // --- Stand pat on a made straight or flush ---
  check("a made straight stands pat", DrawPokerAIProfiles.decideDraw({ hand: [c("5", "S"), c("6", "H"), c("7", "D"), c("8", "C"), c("9", "S")] }, balanced).length === 0);
  check("a made flush stands pat", DrawPokerAIProfiles.decideDraw({ hand: [c("2", "H"), c("7", "H"), c("9", "H"), c("K", "H"), c("4", "H")] }, balanced).length === 0);

  // --- Unchanged cases ---
  check("trips ignore any draw", DrawPokerAIProfiles.decideDraw({ hand: [c("9", "H"), c("9", "S"), c("9", "D"), c("8", "H"), c("7", "H")] }, liveWire).length === 2);
  check("omitting profile keeps the old behavior (no chasing)", DrawPokerAIProfiles.decideDraw({ hand: flushHand.slice() }).length === 3); // keeps the King, max 3 discards without an Ace

  return summary("ai-draw-poker-chase-draws");
}

if (require.main === module) process.exit(run());
module.exports = { run };
