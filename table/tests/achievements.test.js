"use strict";

// Achievements (1.1): the trigger logic in achievements.js, plus one
// end-to-end check that table-night.js builds the hand context, persists
// progress to localStorage and publishes the newly earned ids for the
// UI's toast.

const { createSandbox, loadFiles, exportsFrom } = require("./harness");
const { makeChecker } = require("./check");

function memoryStorage() {
  const data = {};
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    removeItem: (k) => {
      delete data[k];
    },
  };
}

function run() {
  const { check, summary } = makeChecker();

  const sandbox = createSandbox({ localStorage: memoryStorage() });
  loadFiles(sandbox, ["deck.js", "hand-evaluator.js", "chip-economy.js", "achievements.js"]);
  const { Achievements, HandEvaluator } = exportsFrom(sandbox, ["Achievements", "HandEvaluator"]);
  const C = HandEvaluator.CATEGORY;

  const base = (over) =>
    Object.assign(
      {
        nightId: "n1",
        gameId: "omaha",
        gameCategory: "Texas Hold'em variant",
        humanDealt: true,
        humanWon: false,
        gainDollars: 0,
        nightNetDollars: 0,
        bestHand: null,
        foldOut: false,
        boughtWild: false,
        wonHighAndLow: false,
        kitchenSink: false,
        loneWolf: false,
        opponentPersonIds: [],
        allGameIds: ["omaha", "cincinnati"],
        allCategories: ["Texas Hold'em variant", "Community Stud"],
      },
      over || {}
    );

  check("there are exactly 20 achievements", Achievements.DEFS.length === 20);
  check("achievement ids are unique", new Set(Achievements.DEFS.map((d) => d.id)).size === 20);

  // --- First Blood and Heater ---
  {
    const p = Achievements.emptyProgress();
    check("a loss earns nothing", Achievements.evaluateHand(p, base()).length === 0);
    const e1 = Achievements.evaluateHand(p, base({ humanWon: true }));
    check("first win earns First Blood", e1.includes("firstBlood"));
    Achievements.evaluateHand(p, base({ humanWon: true }));
    check("two wins in a row is not yet a Heater", !p.earned.heater);
    const e3 = Achievements.evaluateHand(p, base({ humanWon: true }));
    check("three wins in a row earns Heater", e3.includes("heater"));
    check("First Blood is only earned once", !e3.includes("firstBlood"));

    const q = Achievements.emptyProgress();
    Achievements.evaluateHand(q, base({ humanWon: true }));
    Achievements.evaluateHand(q, base({ humanWon: true }));
    Achievements.evaluateHand(q, base({ humanWon: false }));
    Achievements.evaluateHand(q, base({ humanWon: true }));
    check("a loss resets the streak", !q.earned.heater);
  }

  // --- Hand-based ---
  const winWith = (bestHand, extra) => {
    const p = Achievements.emptyProgress();
    return Achievements.evaluateHand(p, base(Object.assign({ humanWon: true, bestHand }, extra || {})));
  };
  check("royal flush earns Royalty", winWith({ category: C.STRAIGHT_FLUSH, tiebreakers: [14] }).includes("royalty"));
  check("a king-high straight flush is not Royalty", !winWith({ category: C.STRAIGHT_FLUSH, tiebreakers: [13] }).includes("royalty"));
  check("four of a kind earns Quads", winWith({ category: C.QUADS, tiebreakers: [9, 2] }).includes("quads"));
  check("five of a kind earns Five of a Kind", winWith({ category: C.FIVE_OF_A_KIND, tiebreakers: [9] }).includes("fiveOfAKind"));
  check("aces and eights earns Dead Man's Hand", winWith({ category: C.TWO_PAIR, tiebreakers: [14, 8, 5] }).includes("deadMansHand"));
  check("aces and kings is not Dead Man's Hand", !winWith({ category: C.TWO_PAIR, tiebreakers: [14, 13, 5] }).includes("deadMansHand"));
  check("a fold-out win on high card earns Bluff Master", winWith({ category: C.HIGH_CARD, tiebreakers: [13] }, { foldOut: true }).includes("bluffMaster"));
  check("a showdown win on high card is not Bluff Master", !winWith({ category: C.HIGH_CARD, tiebreakers: [13] }).includes("bluffMaster"));
  check("a fold-out win with a pair is not Bluff Master", !winWith({ category: C.PAIR, tiebreakers: [5] }, { foldOut: true }).includes("bluffMaster"));
  check("a hand-strength achievement needs a win", Achievements.evaluateHand(Achievements.emptyProgress(), base({ bestHand: { category: C.QUADS, tiebreakers: [9] } })).length === 0);

  // --- Context flags ---
  check("bought a 3/9 and won earns Bought the Farm", winWith(null, { boughtWild: true }).includes("boughtTheFarm"));
  check("both halves earns Split the Difference", winWith(null, { wonHighAndLow: true }).includes("splitTheDifference"));
  check("7 and 27 earns Kitchen Sink", winWith(null, { kitchenSink: true }).includes("kitchenSink"));
  check("solo Guts win earns Lone Wolf", winWith(null, { loneWolf: true }).includes("loneWolf"));
  check("a $20 hand earns Monster Pot", winWith(null, { gainDollars: 20 }).includes("monsterPot"));
  check("a $19.75 hand is not a Monster Pot", !winWith(null, { gainDollars: 19.75 }).includes("monsterPot"));

  // --- Cross-hand collections ---
  {
    const p = Achievements.emptyProgress();
    const games = ["a", "b", "c", "d"];
    for (const g of games) Achievements.evaluateHand(p, base({ gameId: g }));
    check("4 games in a night is not Dealer's Choice", !p.earned.dealersChoice);
    check("Dealer's Choice at 5 games in one night", Achievements.evaluateHand(p, base({ gameId: "e" })).includes("dealersChoice"));

    const q = Achievements.emptyProgress();
    for (const g of games) Achievements.evaluateHand(q, base({ gameId: g, nightId: "n1" }));
    Achievements.evaluateHand(q, base({ gameId: "e", nightId: "n2" }));
    check("5 games across two nights is not Dealer's Choice", !q.earned.dealersChoice);
  }
  {
    const p = Achievements.emptyProgress();
    for (let i = 1; i <= 4; i++) Achievements.evaluateHand(p, base({ nightId: "night" + i }));
    check("4 nights is not yet Regular", !p.earned.regular);
    check("5 nights earns Regular", Achievements.evaluateHand(p, base({ nightId: "night5" })).includes("regular"));
  }
  {
    const p = Achievements.emptyProgress();
    Achievements.evaluateHand(p, base({ gameId: "omaha" }));
    check("Tour of the Table needs every game", !p.earned.tourOfTheTable);
    check("Tour of the Table once every game is played", Achievements.evaluateHand(p, base({ gameId: "cincinnati" })).includes("tourOfTheTable"));
  }
  {
    const p = Achievements.emptyProgress();
    Achievements.evaluateHand(p, base({ gameCategory: "Community Stud" }));
    check("playing a family without winning doesn't count for Family Reunion", p.familiesWon.length === 0);
    Achievements.evaluateHand(p, base({ humanWon: true, gameCategory: "Texas Hold'em variant" }));
    check("Family Reunion needs a win in every family", !p.earned.familyReunion);
    check("Family Reunion after a win in each family", Achievements.evaluateHand(p, base({ humanWon: true, gameCategory: "Community Stud" })).includes("familyReunion"));
  }
  {
    const p = Achievements.emptyProgress();
    const people = Array.from({ length: 30 }, (_, i) => "person" + i);
    Achievements.evaluateHand(p, base({ humanWon: true, opponentPersonIds: people.slice(0, 29) }));
    check("29 of 30 regulars is not Know Your Enemy", !p.earned.knowYourEnemy);
    Achievements.evaluateHand(p, base({ humanWon: false, opponentPersonIds: people.slice(29) }));
    check("losing to the last regular doesn't count", !p.earned.knowYourEnemy);
    check("beating the last regular earns Know Your Enemy", Achievements.evaluateHand(p, base({ humanWon: true, opponentPersonIds: people.slice(29) })).includes("knowYourEnemy"));
  }

  // --- Night end ---
  {
    const p = Achievements.emptyProgress();
    check("+$30 earns Big Night", Achievements.evaluateNightEnd(p, { nightId: "n1", netDollars: 30, rebuys: 1, handsPlayed: 3 }).includes("bigNight"));
    const q = Achievements.emptyProgress();
    check("+$29 is not a Big Night", !Achievements.evaluateNightEnd(q, { nightId: "n1", netDollars: 29, rebuys: 1, handsPlayed: 3 }).includes("bigNight"));
  }
  {
    const p = Achievements.emptyProgress();
    Achievements.evaluateHand(p, base({ nightNetDollars: -16 }));
    Achievements.evaluateHand(p, base({ nightNetDollars: 4 }));
    check("down $16 then cashing out ahead earns Comeback Kid", Achievements.evaluateNightEnd(p, { nightId: "n1", netDollars: 4, rebuys: 1, handsPlayed: 2 }).includes("comebackKid"));
    const q = Achievements.emptyProgress();
    Achievements.evaluateHand(q, base({ nightNetDollars: -10 }));
    check("only down $10 is not a comeback", !Achievements.evaluateNightEnd(q, { nightId: "n1", netDollars: 4, rebuys: 0, handsPlayed: 2 }).includes("comebackKid"));
    const r = Achievements.emptyProgress();
    Achievements.evaluateHand(r, base({ nightNetDollars: -20 }));
    check("down $20 and still behind is not a comeback", !Achievements.evaluateNightEnd(r, { nightId: "n1", netDollars: -1, rebuys: 0, handsPlayed: 2 }).includes("comebackKid"));
  }
  {
    const p = Achievements.emptyProgress();
    check("10 hands without a rebuy earns Iron Stack", Achievements.evaluateNightEnd(p, { nightId: "n1", netDollars: -5, rebuys: 0, handsPlayed: 10 }).includes("ironStack"));
    const q = Achievements.emptyProgress();
    check("a rebuy rules out Iron Stack", !Achievements.evaluateNightEnd(q, { nightId: "n1", netDollars: 5, rebuys: 1, handsPlayed: 20 }).includes("ironStack"));
    const r = Achievements.emptyProgress();
    check("cashing out after 3 hands is too short for Iron Stack", !Achievements.evaluateNightEnd(r, { nightId: "n1", netDollars: 5, rebuys: 0, handsPlayed: 3 }).includes("ironStack"));
  }

  // --- Persistence ---
  {
    const p = Achievements.emptyProgress();
    Achievements.evaluateHand(p, base({ humanWon: true }));
    Achievements.save(p);
    const loaded = Achievements.load();
    check("earned achievements survive a save/load", !!loaded.earned.firstBlood);
    check("progress counters survive a save/load", loaded.gamesPlayed.includes("omaha"));
  }

  // --- bestHandFor: fallback path and non-poker games ---
  {
    const player = { id: "human", hand: [{ rank: "A", suit: "S" }, { rank: "A", suit: "H" }, { rank: "8", suit: "C" }, { rank: "8", suit: "D" }, { rank: "5", suit: "S" }] };
    const h = Achievements.bestHandFor("unknownGame", { players: [player] }, player);
    check("bestHandFor reads aces and eights as two pair, aces over", h && h.category === C.TWO_PAIR && h.tiebreakers[0] === 14 && h.tiebreakers[1] === 8);
    check("bestHandFor returns null for target-sum games", Achievements.bestHandFor("fiveFiveTwentyOne", { players: [player] }, player) === null);
  }

  // --- End to end through table-night.js ---
  {
    let captured = null;
    const fakeState = { players: [], status: "complete" };
    const extra = { localStorage: memoryStorage() };
    const STUBS = [
      "SessionMidnightBaseball", "SessionMexicanSweat", "SessionCommunityStud", "SessionGuts", "SessionWildInYourHand",
      "SessionStud", "SessionPressYourLuck", "Session333", "SessionBlindMansBluff", "SessionGameOfLife",
      "SessionDrawPoker", "SessionAnaconda", "SessionHoldem", "SessionAceyDucey",
    ];
    for (const name of STUBS) {
      extra[name] = {
        create: (config) => {
          captured = config;
          return { getViewState: () => ({ state: fakeState, pending: null }), snapshot: () => ({}) };
        },
      };
    }
    const sb = createSandbox(extra);
    loadFiles(sb, [
      "deck.js", "hand-evaluator.js", "ai-profiles.js", "chip-economy.js", "target-sum-evaluator.js", "betting-engine.js",
      "baseball-family-wildcards.js", "rules-stud.js", "game-configs-stud.js",
      "rules-mexican-sweat.js", "game-configs-mexican-sweat.js",
      "rules-community-stud.js", "game-configs-community-stud.js",
      "rules-guts.js", "game-configs-guts.js",
      "rules-wild-in-your-hand.js", "game-configs-wild-in-your-hand.js",
      "rules-holdem.js", "game-configs-holdem.js",
      "rules-press-your-luck.js", "game-configs-press-your-luck.js",
      "game-registry.js", "history-store.js", "table-people-data.js", "table-people.js", "table-quips.js",
      "achievements.js", "table-night.js",
    ]);
    const { TableNight, Achievements: A2 } = exportsFrom(sb, ["TableNight", "Achievements"]);
    TableNight.init({ humanName: "Kevin", seatCount: 5, dealMode: "humanChoice" }, () => {});
    TableNight.chooseNextGame("daytimeBaseball", {});
    const vs = TableNight.getViewState();
    const human = vs.players.find((p) => p.isHuman);
    fakeState.players = vs.players;
    human.hand = [{ rank: "9", suit: "S", isWild: true, bought: true }, { rank: "K", suit: "H" }];
    for (const p of vs.players) if (!p.isHuman) p.folded = true;
    fakeState.winnerId = human.id;
    check("table-night handed the orchestrator an onHandComplete", captured && typeof captured.onHandComplete === "function");
    captured.onHandComplete({ winnerId: human.id, rainedOut: false, potChips: 0 });
    const ev = TableNight.getViewState().lastAchievementEvent;
    check("a human win publishes First Blood for the toast", ev && ev.ids.includes("firstBlood"));
    check("a bought 9 plus a win publishes Bought the Farm", ev && ev.ids.includes("boughtTheFarm"));
    const stored = A2.load();
    check("table-night persisted the earned achievements", !!stored.earned.firstBlood);
    check("table-night recorded the AI regulars as beaten", stored.beatPeople.length === vs.players.length - 1);

    captured.onHandComplete({ winnerId: human.id, rainedOut: false, potChips: 0 });
    const ev2 = TableNight.getViewState().lastAchievementEvent;
    check("a second win doesn't re-announce First Blood", ev2.id === ev.id || !ev2.ids.includes("firstBlood"));
  }

  return summary("achievements");
}

if (require.main === module) process.exit(run());
module.exports = { run };
