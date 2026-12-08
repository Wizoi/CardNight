"use strict";

// Real bug, reported directly: "during a game of pair of jacks trips to
// win, the game got stuck when there was no trips hand." The actual game
// got stuck regardless of whether a hand had a winner or ended as a
// no-Trips carry-forward -- session-draw-poker.js's dealNextHand() tried
// to reassign dealerIndex, but dealerIndex was declared `const`, so every
// single "Deal next hand" click threw `TypeError: Assignment to constant
// variable` under "use strict", leaving the UI stuck on the just-completed
// hand's result forever. Every OTHER session file that rotates its own
// dealerIndex (session-stud.js, session-mexican-sweat.js,
// session-midnight-baseball.js) already declares it `let` and wires it
// into resumeFrom/snapshot -- this file was the one inconsistent copy.
//
// This test drives the real SessionDrawPoker module (not a reimplemented
// stand-in), using two human players so processLoop() resolves immediately
// without needing real AI delays or timers.

const { load } = require("./harness");
const { makeChecker } = require("./check");

function run() {
  const { check, summary } = makeChecker();
  const { SessionDrawPoker } = load(
    [
      "deck.js",
      "hand-evaluator.js",
      "chip-economy.js",
      "betting-engine.js",
      "table-quips.js",
      "ai-profiles.js",
      "ai-draw-poker-profiles.js",
      "rules-draw-poker.js",
      "session-draw-poker.js",
    ],
    ["SessionDrawPoker"]
  );

  const players = [
    { id: "p0", name: "Kevin", isHuman: true, wallet: { chips: 10000, rebuys: [], buyIns: [] } },
    { id: "p1", name: "Marisol", isHuman: true, wallet: { chips: 10000, rebuys: [], buyIns: [] } },
  ];
  const settings = { anteDollars: 0.5, raiseIncrementDollars: 0.25, maxBetDollars: 2 };
  const orchestrator = SessionDrawPoker.create({ players, settings, dealerIndex: 0 });

  orchestrator.startFirstHand();
  let vs = orchestrator.getViewState();
  check("hand 1 dealt", vs.state != null && vs.handNumber === 1);
  check("dealerIndex starts at the configured seed", vs.dealerIndex === 0);

  // Force the exact reported shape: a showdown where nobody reached Trips
  // or better, same as rules-draw-poker.test.js's own no-opener/fold-out
  // checks construct a specific scenario directly on state.
  vs.state.status = "complete";
  vs.state.winnerIds = [];
  vs.state.winnerId = null;
  vs.state.noOpener = false;
  vs.state.potAtShowdown = vs.state.pot;

  check("can deal again (not blocked on chips)", orchestrator.canDealNextHand());

  let threw = false;
  try {
    orchestrator.dealNextHand();
  } catch (e) {
    threw = true;
  }
  check("dealNextHand() does not throw after a no-Trips showdown (the actual reported bug)", !threw);

  vs = orchestrator.getViewState();
  check("dealerIndex rotates on dealNextHand", vs.dealerIndex === 1);
  check("a second hand was actually dealt", vs.handNumber === 2 && vs.state != null);

  // The bug reproduced on ANY hand completion, not only the no-Trips case
  // -- confirm a normal winning showdown deals forward just as cleanly.
  vs.state.status = "complete";
  vs.state.winnerIds = ["p0"];
  vs.state.winnerId = "p0";
  vs.state.noOpener = false;
  vs.state.potAtShowdown = vs.state.pot;
  threw = false;
  try {
    orchestrator.dealNextHand();
  } catch (e) {
    threw = true;
  }
  check("dealNextHand() does not throw after a normal win either", !threw);
  vs = orchestrator.getViewState();
  check("dealerIndex keeps rotating across repeated deals", vs.dealerIndex === 0); // wraps back to 0 with 2 players
  check("a third hand was dealt", vs.handNumber === 3);

  return summary("session-draw-poker");
}

if (require.main === module) process.exit(run());
module.exports = { run };
