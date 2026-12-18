"use strict";

// Local-only achievements (1.1). Pure trigger logic plus a thin
// localStorage store -- no DOM. table-night.js builds a small "what just
// happened" context at the end of every hand (and at cash-out) and hands
// it to evaluateHand/evaluateNightEnd, which return the ids newly earned.
// table-ui.js shows a toast for those and renders the Achievements screen.
//
// Thresholds were scaled to this app's stakes ($20 default buy-in, $2 max
// bet in most games) where the original list's numbers were out of reach:
// Big Night is +$30 (not $50), Monster Pot is a $20 gain in one hand
// (rather than a "$25 pot", which a single hand's own chips can't be
// separated out of reliably), and Comeback Kid starts from -$15 (not -$30).
const Achievements = (function () {
  const STORAGE_KEY = "cardnight.table.achievements.v1";

  const BIG_NIGHT_DOLLARS = 30;
  const MONSTER_POT_GAIN_DOLLARS = 20;
  const COMEBACK_DOWN_DOLLARS = 15;
  const HEATER_STREAK = 3;
  const DEALERS_CHOICE_GAMES = 5;
  const REGULAR_NIGHTS = 5;
  const IRON_STACK_MIN_HANDS = 10;
  const TABLE_PEOPLE_COUNT = 30;

  const DEFS = [
    { id: "firstBlood", icon: "🩸", name: "First Blood", desc: "Win your first hand." },
    { id: "dealersChoice", icon: "🎲", name: "Dealer's Choice", desc: `Play ${DEALERS_CHOICE_GAMES} different games in one night.` },
    { id: "bigNight", icon: "💰", name: "Big Night", desc: `Cash out a night up $${BIG_NIGHT_DOLLARS} or more.` },
    { id: "monsterPot", icon: "🐋", name: "Monster Pot", desc: `Win $${MONSTER_POT_GAIN_DOLLARS} or more in a single hand.` },
    { id: "heater", icon: "🔥", name: "Heater", desc: `Win ${HEATER_STREAK} hands in a row.` },
    { id: "royalty", icon: "👑", name: "Royalty", desc: "Win with a royal flush." },
    { id: "quads", icon: "🀄", name: "Quads", desc: "Win with four of a kind." },
    { id: "fiveOfAKind", icon: "🖐️", name: "Five of a Kind", desc: "Win with five of a kind." },
    { id: "splitTheDifference", icon: "⚖️", name: "Split the Difference", desc: "Win both the high and the low half of a split pot." },
    { id: "tourOfTheTable", icon: "🗺️", name: "Tour of the Table", desc: "Play every game at least once." },
    { id: "regular", icon: "🪑", name: "Regular", desc: `Play on ${REGULAR_NIGHTS} different nights.` },
    { id: "knowYourEnemy", icon: "🎭", name: "Know Your Enemy", desc: `Win a hand against each of the ${TABLE_PEOPLE_COUNT} regulars.` },
    { id: "bluffMaster", icon: "🃏", name: "Bluff Master", desc: "Fold everyone out while holding only high card." },
    { id: "comebackKid", icon: "📈", name: "Comeback Kid", desc: `Be down $${COMEBACK_DOWN_DOLLARS} in a night, then cash out ahead.` },
    { id: "deadMansHand", icon: "💀", name: "Dead Man's Hand", desc: "Win holding aces and eights." },
    { id: "boughtTheFarm", icon: "🚜", name: "Bought the Farm", desc: "Buy a 3 or 9 wild and win that hand." },
    { id: "loneWolf", icon: "🐺", name: "Lone Wolf", desc: "Win a Guts pot as the only player who stayed in." },
    { id: "kitchenSink", icon: "🚰", name: "Kitchen Sink", desc: "Win both 7 and 27 in one hand of 7-27." },
    { id: "familyReunion", icon: "👪", name: "Family Reunion", desc: "Win a hand in every game family." },
    { id: "ironStack", icon: "🛡️", name: "Iron Stack", desc: `Play ${IRON_STACK_MIN_HANDS}+ hands in a night and cash out without buying more chips.` },
  ];

  function emptyProgress() {
    return {
      version: 1,
      earned: {}, // id -> earned-at ms
      gamesPlayed: [],
      familiesWon: [],
      beatPeople: [],
      nightIds: [],
      winStreak: 0,
      night: null, // {nightId, games: [], minNet}
    };
  }

  function normalize(p) {
    const base = emptyProgress();
    if (!p || typeof p !== "object") return base;
    return { ...base, ...p, earned: { ...(p.earned || {}) } };
  }

  function load() {
    try {
      if (typeof localStorage === "undefined") return emptyProgress();
      return normalize(JSON.parse(localStorage.getItem(STORAGE_KEY)));
    } catch (e) {
      return emptyProgress();
    }
  }

  function save(progress) {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (e) {
      // storage full or unavailable -- achievements are a nicety, never fatal
    }
  }

  function addUnique(arr, value) {
    if (value != null && !arr.includes(value)) arr.push(value);
  }

  function nightFor(progress, nightId) {
    if (!progress.night || progress.night.nightId !== nightId) {
      progress.night = { nightId, games: [], minNet: 0 };
    }
    return progress.night;
  }

  function award(progress, id, earnedNow, nowMs) {
    if (progress.earned[id]) return;
    progress.earned[id] = nowMs;
    earnedNow.push(id);
  }

  // ctx (built by table-night.js at the end of a hand):
  //   nightId, gameId, gameCategory, humanWon, humanDealt,
  //   gainDollars       -- the human's chip change this hand
  //   nightNetDollars   -- the human's net for the night so far
  //   bestHand          -- {category, tiebreakers} or null
  //   foldOut           -- every other dealt player folded
  //   boughtWild        -- the human bought a 3/9 wild this hand
  //   wonHighAndLow     -- the human took both halves of a split pot
  //   kitchenSink       -- 7-27: the human hit both 7 and 27
  //   loneWolf          -- Guts: the human was the only one to stay in, and won
  //   opponentPersonIds -- tablePersonIds of the AI players dealt in
  //   allGameIds, allCategories -- what "every game"/"every family" means
  // Mutates progress; returns the ids earned by this hand.
  function evaluateHand(progress, ctx, nowMs) {
    const now = nowMs || Date.now();
    const earnedNow = [];
    const C = typeof HandEvaluator !== "undefined" ? HandEvaluator.CATEGORY : null;

    if (ctx.humanDealt !== false) {
      addUnique(progress.gamesPlayed, ctx.gameId);
      addUnique(progress.nightIds, ctx.nightId);
      const night = nightFor(progress, ctx.nightId);
      addUnique(night.games, ctx.gameId);
      if (typeof ctx.nightNetDollars === "number") night.minNet = Math.min(night.minNet, ctx.nightNetDollars);
    }

    if (ctx.humanWon) {
      progress.winStreak = (progress.winStreak || 0) + 1;
      addUnique(progress.familiesWon, ctx.gameCategory);
      for (const id of ctx.opponentPersonIds || []) addUnique(progress.beatPeople, id);
      award(progress, "firstBlood", earnedNow, now);
      if (progress.winStreak >= HEATER_STREAK) award(progress, "heater", earnedNow, now);
      if (ctx.gainDollars >= MONSTER_POT_GAIN_DOLLARS) award(progress, "monsterPot", earnedNow, now);
      const h = ctx.bestHand;
      if (h && C) {
        if (h.category === C.STRAIGHT_FLUSH && h.tiebreakers && h.tiebreakers[0] === 14) award(progress, "royalty", earnedNow, now);
        if (h.category === C.QUADS) award(progress, "quads", earnedNow, now);
        if (h.category === C.FIVE_OF_A_KIND) award(progress, "fiveOfAKind", earnedNow, now);
        if (h.category === C.TWO_PAIR && h.tiebreakers && h.tiebreakers[0] === 14 && h.tiebreakers[1] === 8) award(progress, "deadMansHand", earnedNow, now);
        if (ctx.foldOut && h.category === C.HIGH_CARD) award(progress, "bluffMaster", earnedNow, now);
      }
      if (ctx.boughtWild) award(progress, "boughtTheFarm", earnedNow, now);
      if (ctx.wonHighAndLow) award(progress, "splitTheDifference", earnedNow, now);
      if (ctx.kitchenSink) award(progress, "kitchenSink", earnedNow, now);
      if (ctx.loneWolf) award(progress, "loneWolf", earnedNow, now);
    } else if (ctx.humanDealt !== false) {
      progress.winStreak = 0;
    }

    if (progress.night && progress.night.games.length >= DEALERS_CHOICE_GAMES) award(progress, "dealersChoice", earnedNow, now);
    if (progress.nightIds.length >= REGULAR_NIGHTS) award(progress, "regular", earnedNow, now);
    if (progress.beatPeople.length >= TABLE_PEOPLE_COUNT) award(progress, "knowYourEnemy", earnedNow, now);
    if (ctx.allGameIds && ctx.allGameIds.length && ctx.allGameIds.every((id) => progress.gamesPlayed.includes(id))) {
      award(progress, "tourOfTheTable", earnedNow, now);
    }
    if (ctx.allCategories && ctx.allCategories.length && ctx.allCategories.every((c) => progress.familiesWon.includes(c))) {
      award(progress, "familyReunion", earnedNow, now);
    }
    return earnedNow;
  }

  // nightCtx (at cash-out): {nightId, netDollars, rebuys, handsPlayed}
  function evaluateNightEnd(progress, nightCtx, nowMs) {
    const now = nowMs || Date.now();
    const earnedNow = [];
    const night = progress.night && progress.night.nightId === nightCtx.nightId ? progress.night : null;
    if (nightCtx.netDollars >= BIG_NIGHT_DOLLARS) award(progress, "bigNight", earnedNow, now);
    if (night && night.minNet <= -COMEBACK_DOWN_DOLLARS && nightCtx.netDollars > 0) award(progress, "comebackKid", earnedNow, now);
    if (nightCtx.rebuys === 0 && nightCtx.handsPlayed >= IRON_STACK_MIN_HANDS) award(progress, "ironStack", earnedNow, now);
    return earnedNow;
  }

  // The human's best poker hand at the end of a hand, using each family's
  // own wildness-aware evaluator (same dispatch as table-fx.js's live hand
  // badge). null for games scored by something other than a poker hand
  // (5.5-21, 7-27, 3-33, Blind Man's Bluff, Acey Ducey).
  function bestHandFor(gameId, state, player) {
    if (!state || !player || !player.hand || !player.hand.length || typeof HandEvaluator === "undefined") return null;
    const noPokerHand = ["fiveFiveTwentyOne", "sevenTwentySeven", "threeThirtyThree", "blindMansBluff", "aceyDucey"];
    if (noPokerHand.includes(gameId)) return null;
    const ok = (h) => (h && h.category >= 0 ? h : null);
    try {
      if (gameId === "midnightBaseball" && typeof MidnightBaseball !== "undefined") {
        return ok(MidnightBaseball.evaluateShowingHand(state, player.id));
      }
      if (gameId === "mexicanSweat" && typeof MexicanSweatRules !== "undefined") {
        return ok(MexicanSweatRules.evaluateShowingHand(state, player.id));
      }
      if (typeof StudRules !== "undefined" && state.gameConfig && state.gameConfig.streets) {
        const sw = state.gameConfig.selfDeterminedWild;
        return ok(
          sw && typeof HandEvaluator.bestHandWithSumWild === "function"
            ? HandEvaluator.bestHandWithSumWild(player.hand, sw.targetSum, sw.rankValue)
            : HandEvaluator.evaluatePartial(player.hand.map((c) => ({ ...c, isWild: StudRules.isCardWild(state, c) })))
        );
      }
      if ((gameId === "cincinnati" || gameId === "crissCross") && typeof CommunityStudRules !== "undefined") {
        return ok(CommunityStudRules.evaluateBestHand(state, player));
      }
      if (["omaha", "seattle", "boise", "jerseyHoldem"].includes(gameId) && typeof HoldemRules !== "undefined") {
        return ok(HoldemRules.bestHighHand(state, player)) || ok(HandEvaluator.evaluatePartial(player.hand));
      }
      if (["deeperDoubleScrew", "threeBuyFive", "fourTwoTwo", "threeFiveSeven"].includes(gameId) && typeof GutsRules !== "undefined") {
        return ok(GutsRules.evaluateHand(state, player));
      }
      if (gameId === "gameOfLife" && typeof RulesGameOfLife !== "undefined") {
        return ok(RulesGameOfLife.evaluatePlayerHand(state, player));
      }
      if (gameId === "wildInYourHand" && typeof WildInYourHandRules !== "undefined") {
        return ok(WildInYourHandRules.evaluateHand(state, player));
      }
      const mapped = player.hand.map((c) => ({
        rank: c.rank,
        suit: c.suit,
        isWild: !!(c.isWild || c.bought || c.rank === "JOKER" || (state.wildRank && c.rank === state.wildRank)),
      }));
      return ok(HandEvaluator.evaluatePartial(mapped));
    } catch (e) {
      return null;
    }
  }

  function def(id) {
    return DEFS.find((d) => d.id === id) || null;
  }

  return {
    STORAGE_KEY,
    DEFS,
    emptyProgress,
    load,
    save,
    evaluateHand,
    evaluateNightEnd,
    bestHandFor,
    def,
  };
})();
