"use strict";

// Persists for a whole sitting ("night") instead of resetting per game: the
// roster/wallets, seat order, chip history, and cross-game hand tallies, plus
// the new game-selection ceremony (cut-for-deal, picker rotation). Only an
// explicit cash-out ends the night; changing games mid-sitting keeps wallets
// and seats exactly as they are. Owns whichever per-game orchestrator
// (SessionMidnightBaseball / SessionStud) is currently active, created via
// GameRegistry.
const TableNight = (function () {
  let players = [];
  let seatOrder = []; // player ids in physical seating order, fixed for the night
  let settings = null;
  let history = null;
  let today = null;
  // Generated once in init() (or restored unchanged in restore()) and
  // carried through this sitting's whole lifetime, identifying its history
  // row by sitting rather than by calendar date -- see history-store.js's
  // generateNightId() for the two real bugs this fixes.
  let nightId = null;
  let nightStartedAtMs = null;
  let handsWonByPlayerId = {}; // across every game played this whole night
  let nightHandsPlayed = 0; // never resets; what actually lands in history
  // How many times each gameId has been picked so far THIS night (human or
  // AI picker, both count) -- used only to weight autoPickForAI's own
  // choice away from games that have already come up a lot (see there).
  // Deliberately in-memory/per-night only, not written to history-store.js
  // -- the user explicitly didn't want game-pick history persisted across
  // nights (2026-11-23), just less lopsided picks within one.
  let gamePickCounts = {};
  // Genuine cross-hand opponent modeling (2026-08-29) -- the first real
  // exception to "every AI decision is a pure function of current game
  // state" anywhere in this project. Tracks every fold/call/raise decision
  // (human or AI, across every game played this whole night, not reset
  // between hands or games) so an "adaptive" archetype's decideBet can read
  // how loose or tight the table has actually been playing rather than
  // judging every hand in a vacuum. Deliberately just {decisions, folds,
  // calls, raises} counters, not anything reconstructing WHICH hands or
  // WHAT was held -- see ai-profiles.js's opponentLoosenessAdjustment for
  // how this gets turned into an actual behavior nudge.
  let playerBettingStats = {};
  // Genuine cross-hand RESULT tracking (2026-11-23, design review finding
  // #3): the last ~5 hands' outcomes per player (won / lostAtShowdown /
  // folded, plus net chips), across every game this whole night, exactly
  // the same "live reference, not a snapshot" shape playerBettingStats
  // already established -- this is what lets the Storm's tilt-after-a-
  // bad-beat and the Streak Chaser's hot/cold streak belief be genuinely
  // state-dependent instead of the fixed baselines ai-profiles.js's file
  // header has documented as a known approximation since 2026-08-28. Read
  // `player.folded` directly off the shared `players` array the instant
  // onHandComplete fires -- every rules engine mutates those SAME player
  // objects in place, so that flag is already correct for this exact hand
  // without needing any session to report it separately.
  let recentResultsByPlayerId = {};
  // Chips as of the end of the PREVIOUS hand this player was dealt into,
  // so onHandComplete can compute this hand's own net delta. A manual
  // rebuy between hands shows up as part of the NEXT hand's "net" rather
  // than its own event -- a known, accepted imprecision (the review's own
  // framing only needs net chips as a rough magnitude signal for "was
  // this a significant loss," not an exact ledger).
  let lastKnownChipsByPlayerId = {};
  const RECENT_RESULTS_LIMIT = 5;
  // Reaction quips (2026-11-23, design review finding #9): "No archetype
  // can react to another player, so the Diplomat's compliments and the
  // Steady Hand's reassurance never happen." A seat that WASN'T involved
  // reacts in character to an opponent's big win or the human's own bad
  // beat, computed right alongside recentResultsByPlayerId above (same
  // per-hand netChips signal, already available there for free) and shown
  // via the exact same speech-bubble mechanism every per-hand quip
  // already uses (table-ui.js's activeQuip) -- not a new UI surface, just
  // a second id stream feeding the same one. Purely transient/cosmetic,
  // so deliberately not persisted through snapshot()/restore() the same
  // way autoPickForAI's own one-shot quip isn't either.
  let lastReactionQuip = null;
  let reactionQuipSeq = 0;
  // Achievements (1.1): the most recent batch of newly-earned ids, for the
  // UI's toast (seq lets it tell a new batch from one already shown), and
  // the human's net at the end of the previous hand, so a hand's own gain
  // isn't inflated by a rebuy in between. null = unknown (just resumed).
  let lastAchievementEvent = null;
  let achievementSeq = 0;
  let lastHumanNetForAchievements = null;
  const REACT_BIG_WIN_THRESHOLD_CHIPS = 8; // $2.00 at the default 25-cent chip
  // Reuses the exact same "significant loss" bar Storm's own tilt trigger
  // already established (#3) -- one consistent definition of "that was a
  // real bad beat," not two different ones invented for two different
  // features.
  const REACT_BAD_BEAT_THRESHOLD_CHIPS = -4;
  // "Big raise" is measured in raise INCREMENTS, not dollars, since the
  // capped families (25-cent increments, $2 max) and hold'em (uncapped, $1
  // increments) have nothing in common dollar-wise -- 4+ increments is the
  // same yardstick AIProfiles.scaledRaiseDollars already uses for its own
  // tier-3 "near-nuts/overbet" sizing, so a "big raise" here means exactly
  // what the AI itself would call an all-in-style value bet. Only fires
  // once per hand (bigRaiseReactedHand), the same throttle the hand-end
  // reactions get for free by only running once per onHandComplete.
  const BIG_RAISE_MIN_INCREMENTS = 4;
  let bigRaiseReactedHand = null;
  // Whoever holds the dealer button for the upcoming game is also the picker
  // for it -- games.md doesn't document a picker mechanic at all (it's an
  // app-only meta-layer), but "the next dealer picks" is the natural fit,
  // and used to NOT be true: an earlier version tracked a separate
  // currentPickerSeatIndex that just advanced one seat per game-end,
  // completely independent of the dealer button. There is deliberately no
  // separate picker-seat variable anymore -- currentPickerSeatId() below
  // just reads dealerIndex directly.
  let dealerIndex = 0; // continuous across game changes -- advanced in rotatePickerAfterGameEnds, BEFORE the picker screen shows (not in chooseNextGame, which only consumes the already-current value)
  // "dealersChoice" (default): after every hand, the picker screen shows
  // again automatically so the next dealer picks fresh -- real dealer's-
  // choice play, where a hand's dealer and its game-choice privilege are
  // the same thing. "continuous": the old behavior -- pick once, then
  // "Deal next hand" keeps dealing the same game (same orchestrator,
  // same gameMemory) until "Change game" is clicked. table-ui.js is
  // responsible for actually swapping the "Deal next hand" button for a
  // "Next dealer picks" one in dealersChoice mode; this flag is just data.
  let dealMode = "dealersChoice";
  let cutForDealState = null; // stepwise reveal state for the cut-for-deal screen, once per night -- see beginCutForDeal
  let activeGameId = null;
  let activeOrchestrator = null;
  let gameMemoryByGameId = {}; // fresh {} each time a game is (freshly) started
  // A rained-out hand's pot is meant to carry into that SAME game's next
  // hand -- but if the table switches away before that game comes back
  // around, the orchestrator holding it in memory gets discarded outright.
  // Stashing it here (rather than losing it) keeps those already-collected
  // ante chips from silently dropping out of the tracked total; it's handed
  // back to the game as its next carriedPotChips whenever it's next chosen.
  let carriedPotByGameId = {};
  // The variantChoices a human/AI picker actually chose for the CURRENTLY
  // active game -- chooseNextGame previously threaded this straight into
  // createOrchestrator without keeping a copy anywhere, which worked fine
  // until resume needed to know what to pass when recreating the same
  // orchestrator later. Reset alongside activeGameId.
  let activeVariantChoices = null;
  let onUpdate = () => {};
  // Whether there's a night worth persisting -- true from init()/restore()
  // until cashOut() ends it. Deliberately NOT just "players.length > 0":
  // cashOut() leaves `players` populated (other code still reads wallets
  // off it right up until the view switches away), so that alone can't
  // tell saveSnapshot() "stop persisting" -- without this flag, the
  // notify() cashOut() itself triggers would immediately re-write the very
  // snapshot clearSnapshot() just deleted.
  let nightActive = false;

  const SAVE_KEY = "cardnight.table.activeNight.v1";

  // A handful of rules-*.js state trees embed real `Set` objects (every
  // betting-engine.js round's `responded`/`allIn`, and rules-holdem.js's
  // own hand-built first round) -- plain JSON.stringify silently turns a
  // Set into `{}` with no error, and JSON.parse has no way to know it was
  // ever supposed to be one, which crashed the very first bet submitted
  // after a resumed hold'em resume (round.allIn.has was suddenly `{}`.has,
  // not a function) the first time this was tested live. A generic
  // replacer/reviver pair fixes this for every current AND future Set
  // anywhere in a session's state, not just today's two call sites.
  function jsonReplacer(key, value) {
    if (value instanceof Set) return { __type: "Set", values: [...value] };
    if (value === Infinity) return { __type: "Infinity" };
    return value;
  }

  function jsonReviver(key, value) {
    if (value && typeof value === "object") {
      if (value.__type === "Set") return new Set(value.values);
      if (value.__type === "Infinity") return Infinity;
    }
    return value;
  }

  // Full-night persistence (2026-08-29, user's explicit request after
  // losing an in-progress night to a page refresh): every notify() also
  // writes a snapshot of the whole night -- roster/wallets, seat order,
  // cut-for-deal state, which game's active and with what variants, and
  // (via activeOrchestrator.snapshot()) exactly where that game's current
  // hand is, down to an open betting round or a pending human decision.
  // restore() below is the exact inverse, recreating the orchestrator with
  // resumeFrom instead of starting a fresh hand. Wrapped in try/catch since
  // localStorage can throw (quota, private browsing) -- a failed save just
  // means a refresh loses progress, same as before this feature existed,
  // not a crash.
  function saveSnapshot() {
    try {
      if (!nightActive) {
        localStorage.removeItem(SAVE_KEY);
        return;
      }
      localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot(), jsonReplacer));
    } catch (err) {
      console.error("Failed to save night snapshot", err);
    }
  }

  function hasSavedSnapshot() {
    try {
      return localStorage.getItem(SAVE_KEY) != null;
    } catch (err) {
      return false;
    }
  }

  function loadSnapshot() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw, jsonReviver) : null;
    } catch (err) {
      console.error("Failed to read saved night snapshot", err);
      return null;
    }
  }

  function clearSnapshot() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (err) {
      // ignore
    }
  }

  // Settles a saved-but-never-cashed-out night's history row before it's
  // abandoned -- walking away without cashing out used to leave that row
  // showing "(in progress)" forever, since only an explicit cashOut() ever
  // set cashedOutDollars (a real bug, caught by live design review, not
  // guessed at). Treats "abandoned" the same way a real poker night would:
  // whatever's still on the table when you walk away is what you walked
  // away with. Reads the raw saved snapshot directly rather than this
  // closure's own state, since this needs to work whether or not that
  // snapshot was ever actually restore()'d into memory first (e.g. hitting
  // "Sit Down" straight past the resume banner never restores the old
  // night at all). A no-op if there's no saved snapshot, or if it somehow
  // already has a recorded cash-out.
  function finalizeAbandonedSnapshot() {
    let saved;
    try {
      saved = loadSnapshot();
    } catch (err) {
      return;
    }
    if (!saved || !Array.isArray(saved.players)) return;
    const human = saved.players.find((p) => p.isHuman);
    if (!human || !human.wallet || human.wallet.cashedOutDollars != null) return;
    try {
      const h = HistoryStore.load();
      const savedNightId = saved.nightId;
      const savedDate = saved.today;
      const existing = savedNightId
        ? h.days.find((d) => d.nightId === savedNightId)
        : savedDate
          ? h.days.find((d) => d.date === savedDate && !d.nightId)
          : null;
      if (!existing) return;
      HistoryStore.upsertDay(h, {
        ...existing,
        cashedOutDollars: ChipEconomy.chipsToDollars(human.wallet.chips),
        abandoned: true,
        endedAtMs: Date.now(),
      });
    } catch (err) {
      console.error("Failed to settle an abandoned night's history row", err);
    }
  }

  // Player objects (including AI seats' avatarSpec, a modest-sized embedded
  // SVG string) are persisted as plain data straight through -- an earlier
  // version of this tried to strip avatarSpec out and re-derive AI identity
  // from tablePersonId on restore, but state.players (inside
  // orchestratorSnapshot below) is the SAME array as this one, and the
  // per-hand fields it carries (.hand, mid-hand .folded) can't be
  // reconstructed from tablePersonId at all -- restoring those from a
  // stripped-down copy silently lost the human's own hole cards on resume
  // (a real bug caught live, not guessed at). Measured well under 40KB for
  // a full 6-player hand including every avatar, nowhere near a practical
  // localStorage concern, so the simpler, correct, un-stripped approach
  // wins outright -- see restore() below for how state.players, not this
  // array, ends up as the actual source of truth once a hand is active.
  function snapshot() {
    return {
      version: 1,
      players,
      seatOrder,
      settings,
      nightId,
      today,
      nightStartedAtMs,
      dealerIndex,
      dealMode,
      handsWonByPlayerId,
      nightHandsPlayed,
      gamePickCounts,
      playerBettingStats,
      recentResultsByPlayerId,
      lastKnownChipsByPlayerId,
      cutForDealState,
      activeGameId,
      activeVariantChoices,
      gameMemoryByGameId,
      carriedPotByGameId,
      orchestratorSnapshot: activeOrchestrator ? activeOrchestrator.snapshot() : null,
    };
  }

  // The exact inverse of snapshot() -- rebuilds every closure variable, then
  // (if a hand was in progress) recreates that game's orchestrator with
  // resumeFrom set instead of calling startFirstHand/dealNextHand.
  function restore(saved, updateCallback) {
    nightActive = true;
    lastAchievementEvent = null;
    lastHumanNetForAchievements = null;
    onUpdate = updateCallback || (() => {});
    dealMode = saved.dealMode;
    settings = saved.settings;
    history = HistoryStore.load();
    // The sitting's own date/id, carried through from when it actually
    // started -- NOT recomputed here. Recomputing used to split one
    // sitting's history across two different date rows whenever it was
    // resumed after midnight (a real bug, caught by live design review,
    // not guessed at). Only a pre-migration snapshot (saved before
    // nightId existed) falls back to a fresh value here, as a one-time
    // best-effort for data already in flight when this shipped.
    nightId = saved.nightId || HistoryStore.generateNightId();
    today = saved.today || HistoryStore.todayDateString();
    nightStartedAtMs = saved.nightStartedAtMs || Date.now();

    players = saved.players;
    seatOrder = saved.seatOrder;
    dealerIndex = saved.dealerIndex;
    nightHandsPlayed = saved.nightHandsPlayed;
    handsWonByPlayerId = saved.handsWonByPlayerId;
    gamePickCounts = saved.gamePickCounts || {};
    playerBettingStats = saved.playerBettingStats || {};
    recentResultsByPlayerId = saved.recentResultsByPlayerId || {};
    lastKnownChipsByPlayerId = saved.lastKnownChipsByPlayerId || {};
    cutForDealState = saved.cutForDealState;
    activeGameId = saved.activeGameId;
    activeVariantChoices = saved.activeVariantChoices;
    gameMemoryByGameId = saved.gameMemoryByGameId || {};
    carriedPotByGameId = saved.carriedPotByGameId || {};
    activeOrchestrator = null;

    if (activeGameId && saved.orchestratorSnapshot) {
      const entry = GameRegistry.get(activeGameId);
      if (entry) {
        // state.players (full fidelity: hand, mid-hand folded, wallet,
        // everything) becomes the ACTUAL `players` array from here on,
        // rather than the other way around -- table-night.js's own
        // top-level `players` copy is only ever the source of truth
        // between hands, when there's no state.players to defer to. Either
        // way there is exactly ONE array shared by both from this point,
        // so wallet mutations during the resumed hand stay in sync with
        // whatever the header/seat rendering reads.
        if (saved.orchestratorSnapshot.state && saved.orchestratorSnapshot.state.players) {
          players = saved.orchestratorSnapshot.state.players;
        }
        activeOrchestrator = entry.createOrchestrator({
          players,
          settings,
          dealerIndex,
          handNumber: 0, // overridden by resumeFrom.extra.handNumber inside the session, where that family tracks one
          gameMemory: gameMemoryByGameId[activeGameId] || (gameMemoryByGameId[activeGameId] = {}),
          carriedPotChips: 0, // unused on resume -- state already reflects the live pot
          variantChoices: activeVariantChoices,
          resumeFrom: saved.orchestratorSnapshot,
          onUpdate: () => notify(),
          onHandComplete,
          opponentStats: playerBettingStats,
          recentResults: recentResultsByPlayerId,
          onBettingAction: recordBettingAction,
        });
      }
    }
    notify();
  }

  function notify() {
    saveSnapshot();
    onUpdate(getViewState());
  }

  function getHuman() {
    return players.find((p) => p.isHuman);
  }

  function init(config, updateCallback) {
    // Settle any PREVIOUS sitting's saved snapshot before starting a new
    // one over it -- whether the user explicitly discarded it or just hit
    // "Sit Down" straight past the resume banner, that old night's history
    // row used to stay stuck showing "(in progress)" forever (a real bug,
    // caught by live design review). Reads raw localStorage directly, not
    // this closure's own state, so it's correct regardless of whether the
    // abandoned night was ever actually restore()'d first.
    finalizeAbandonedSnapshot();

    nightActive = true;
    onUpdate = updateCallback || (() => {});
    dealMode = config.dealMode === "continuous" || config.dealMode === "humanChoice" ? config.dealMode : "dealersChoice";
    settings = {
      anteDollars: 0.5,
      raiseIncrementDollars: 0.25,
      maxBetDollars: 2,
      initialBuyInDollars: config.buyInDollars || 20,
      rebuyCapDollars: config.rebuyCapDollars || 60,
    };
    history = HistoryStore.load();
    nightId = HistoryStore.generateNightId();
    today = HistoryStore.todayDateString();
    nightStartedAtMs = Date.now();

    const humanWallet = ChipEconomy.createWallet({
      initialBuyInDollars: settings.initialBuyInDollars,
      rebuyCapDollars: settings.rebuyCapDollars,
      isTracked: true,
    });
    players = [{ id: "human", name: config.humanName || "You", isHuman: true, wallet: humanWallet, profileName: null, folded: false }];

    const seatCount = config.seatCount || 6;
    const usedPersonIds = [];
    for (let i = 1; i < seatCount; i++) {
      const assignedId = config.aiSeatAssignments && config.aiSeatAssignments[i - 1];
      let person = assignedId ? TablePeople.getById(assignedId) : null;
      if (!person) person = TablePeople.randomUnused(usedPersonIds);
      usedPersonIds.push(person.id);
      players.push({
        id: `ai-${i}`,
        name: person.name,
        isHuman: false,
        wallet: ChipEconomy.createWallet({ initialBuyInDollars: settings.initialBuyInDollars, rebuyCapDollars: 0, isTracked: false }),
        profileName: TablePeople.profileFor(person.archetypeId),
        folded: false,
        tablePersonId: person.id,
        pronouns: person.pronouns,
        archetypeId: person.archetypeId,
        archetypeLabel: person.archetypeLabel,
        avatarSpec: person.avatar,
      });
    }

    seatOrder = players.map((p) => p.id);
    dealerIndex = 0;
    nightHandsPlayed = 0;
    handsWonByPlayerId = {};
    gamePickCounts = {};
    playerBettingStats = {};
    recentResultsByPlayerId = {};
    lastKnownChipsByPlayerId = {};
    lastReactionQuip = null;
    reactionQuipSeq = 0;
    bigRaiseReactedHand = null;
    lastAchievementEvent = null;
    lastHumanNetForAchievements = 0;
    cutForDealState = null;
    activeGameId = null;
    activeVariantChoices = null;
    activeOrchestrator = null;
    gameMemoryByGameId = {};
    carriedPotByGameId = {};
    clearSnapshot();
    recordDayProgress();
    notify();
  }

  // The WHOLE shuffled 52-card deck is spread face down as one shared fan --
  // not just one anonymous slot per seat -- and each seat draws by picking
  // any single card out of the full spread. Most of the 52 never get
  // picked at all; that's fine, this is a cut, not a deal. Each fan
  // position IS a specific, already-shuffled card (`deck[slotIndex]`), so
  // claiming position K always reveals `deck[K]` -- no separate draw-order
  // cursor needed, unlike an actual per-hand deal. 2026-08-29 redesign, at
  // the user's explicit request ("fan out the cards of the entire deck
  // (52) and we select one of those") after an earlier, smaller-scoped
  // version of this same redesign only fanned out one anonymous card per
  // seat -- the point was picking a card out of the full deck, not out of
  // a pile already trimmed to the seat count. Claims don't have to happen
  // in seat order -- the human can click any open card whenever they like,
  // and AI seats claim a random remaining card on their own pace, in
  // random order, not strictly one-by-one by seat. Highest card picks the
  // first game. A tie reshuffles a fresh full 52-card fan for just the
  // tied seats to draw from again (closer to a physical re-cut than
  // narrowing to a tiny pile).
  function beginCutForDeal() {
    const deck = Deck.shuffle(Deck.buildDeck());
    cutForDealState = {
      deck,
      eligibleSeatIds: seatOrder.slice(),
      currentRound: deck.map((_, slotIndex) => ({ slotIndex, seatId: null, card: null, revealed: false })),
      tieBreakInProgress: false,
      status: "revealing",
      winnerSeatId: null,
    };
    notify();
    return cutForDealState;
  }

  // Claims one specific open card in the fan for a seat -- a no-op if that
  // card's already taken, or if this seat already claimed a different one
  // this round, or once the cut is decided. Safe to call repeatedly /
  // redundantly.
  function claimCutForDealSlot(seatId, slotIndex) {
    if (!cutForDealState || cutForDealState.status === "complete") return;
    if (!cutForDealState.eligibleSeatIds.includes(seatId)) return;
    if (cutForDealState.currentRound.some((e) => e.seatId === seatId)) return;
    const entry = cutForDealState.currentRound[slotIndex];
    if (!entry || entry.revealed) return;
    entry.card = cutForDealState.deck[slotIndex];
    entry.revealed = true;
    entry.seatId = seatId;
    notify();
    maybeResolveCutForDealRound();
  }

  // AI seats don't pick a specific card on purpose -- they reach for a
  // random still-open one out of the whole spread, same as a human just
  // grabbing whichever card is convenient from a real fan.
  function autoClaimCutForDealSlot(seatId) {
    if (!cutForDealState) return;
    const openSlots = cutForDealState.currentRound.filter((e) => !e.revealed);
    if (!openSlots.length) return;
    const slot = openSlots[Math.floor(Math.random() * openSlots.length)];
    claimCutForDealSlot(seatId, slot.slotIndex);
  }

  // With the full 52-card deck as the fan, most of `currentRound` is never
  // claimed at all -- the "everyone's drawn" check is against
  // `eligibleSeatIds` (who still needs to draw this round), not against
  // every fan position being revealed.
  function maybeResolveCutForDealRound() {
    const claimed = cutForDealState.currentRound.filter((e) => e.seatId != null);
    if (claimed.length < cutForDealState.eligibleSeatIds.length) return;
    const maxValue = Math.max(...claimed.map((e) => Deck.RANK_VALUES[e.card.rank]));
    const winners = claimed.filter((e) => Deck.RANK_VALUES[e.card.rank] === maxValue);
    if (winners.length === 1) {
      cutForDealState.status = "complete";
      cutForDealState.winnerSeatId = winners[0].seatId;
      // High card both deals AND picks the night's first game -- the two
      // were already meant to be the same seat, just tracked separately
      // before.
      dealerIndex = seatOrder.indexOf(winners[0].seatId);
    } else {
      cutForDealState.tieBreakInProgress = true;
      cutForDealState.eligibleSeatIds = winners.map((w) => w.seatId);
      // A fresh full 52-card fan for the tied seats to draw from again --
      // not just a tiny pile sized to the tied count, same as the first
      // round.
      const freshDeck = Deck.shuffle(Deck.buildDeck());
      cutForDealState.deck = freshDeck;
      cutForDealState.currentRound = freshDeck.map((_, slotIndex) => ({ slotIndex, seatId: null, card: null, revealed: false }));
    }
    notify();
  }

  // "My choice" mode (2026-08-29, user's explicit request): the human
  // picks every game, every time -- the dealer button itself still rotates
  // normally hand to hand (it's a separate concept from who's choosing the
  // game), so this deliberately does NOT touch dealerIndex, just overrides
  // who's asked on the picker screen.
  function currentPickerSeatId() {
    if (dealMode === "humanChoice") return getHuman().id;
    return seatOrder[dealerIndex];
  }

  function currentPickerIsHuman() {
    return currentPickerSeatId() === getHuman().id;
  }

  // action: "fold" | "call" | "raise". Called by every session-*.js
  // orchestrator right after a betting decision resolves (human or AI),
  // for whichever families actually have a fold/call/raise loop -- the
  // ante-only Guts family and Acey Ducey's single bet-up-to-the-pot
  // decision don't report here at all, matching the same scope boundary
  // the rest of the AI betting-flavor work already drew.
  function recordBettingAction(playerId, action, round) {
    // round.lastSubmit (betting-engine.js) holds the REAL action, after any
    // raise-capped-to-call or forced-fold downgrade -- prefer it over the
    // caller's own requested `action` so stats and the big-raise check both
    // reflect what actually happened, not what was attempted.
    const last = round && round.lastSubmit && round.lastSubmit.playerId === playerId ? round.lastSubmit : null;
    const actualAction = last ? last.action : action;
    const stats = playerBettingStats[playerId] || { decisions: 0, folds: 0, calls: 0, raises: 0 };
    stats.decisions += 1;
    if (actualAction === "fold") stats.folds += 1;
    else if (actualAction === "raise") stats.raises += 1;
    else stats.calls += 1;
    playerBettingStats[playerId] = stats;

    if (
      actualAction === "raise" &&
      last &&
      (last.wentAllIn || (last.incrementChips > 0 && last.raiseChips / last.incrementChips >= BIG_RAISE_MIN_INCREMENTS)) &&
      bigRaiseReactedHand !== nightHandsPlayed &&
      typeof TableQuips !== "undefined"
    ) {
      const reaction = TableQuips.pickReaction(players, playerId, "reactBigRaise", recentResultsByPlayerId);
      if (reaction) {
        bigRaiseReactedHand = nightHandsPlayed;
        reactionQuipSeq += 1;
        lastReactionQuip = { id: reactionQuipSeq, ...reaction };
      }
    }
  }

  // One entry per player for the hand that just ended: "won" (this
  // player was the reported winner -- a back-compat single-winner field
  // every family already sets the same way handsWonByPlayerId above
  // does, so a split-pot hand's OTHER winners are read as
  // lostAtShowdown here, a known, accepted simplification matching that
  // same pre-existing convention), "folded" (player.folded is true --
  // read directly off the shared players array, which every rules engine
  // already mutates in place, so it's correct for THIS hand without any
  // session needing to report it separately), or "lostAtShowdown"
  // (stayed in, wasn't folded, wasn't the winner). netChips is this
  // hand's own chip delta since the last hand this player was part of.
  function recordHandOutcomes(winnerId) {
    let reactionQuip = null;
    for (const p of players) {
      const prevChips = lastKnownChipsByPlayerId[p.id];
      const currentChips = p.wallet.chips;
      const netChips = prevChips == null ? 0 : currentChips - prevChips;
      const outcome = p.id === winnerId ? "won" : p.folded ? "folded" : "lostAtShowdown";
      const arr = recentResultsByPlayerId[p.id] || [];
      arr.push({ result: outcome, netChips });
      if (arr.length > RECENT_RESULTS_LIMIT) arr.shift();
      recentResultsByPlayerId[p.id] = arr;
      lastKnownChipsByPlayerId[p.id] = currentChips;

      // At most one reaction per hand -- whichever qualifying player the
      // loop reaches first wins, a deliberate simple tie-break, not a
      // priority judgment between the two event types.
      if (!reactionQuip && typeof TableQuips !== "undefined") {
        if (!p.isHuman && outcome === "won" && netChips >= REACT_BIG_WIN_THRESHOLD_CHIPS) {
          reactionQuip = TableQuips.pickReaction(players, p.id, "reactOpponentBigWin", recentResultsByPlayerId);
        } else if (p.isHuman && outcome === "lostAtShowdown" && netChips <= REACT_BAD_BEAT_THRESHOLD_CHIPS) {
          reactionQuip = TableQuips.pickReaction(players, p.id, "reactHumanBadBeat", recentResultsByPlayerId);
        }
      }
    }
    return reactionQuip;
  }

  function publishAchievements(ids) {
    if (!ids || !ids.length) return;
    achievementSeq += 1;
    lastAchievementEvent = { id: achievementSeq, ids };
  }

  // Builds the "what just happened" context Achievements.evaluateHand needs
  // from the finished hand's own state. Never allowed to break a hand:
  // any failure just skips achievements for it.
  function recordAchievementsForHand(result) {
    if (typeof Achievements === "undefined") return;
    try {
      const human = getHuman();
      const gvs = activeOrchestrator && activeOrchestrator.getViewState ? activeOrchestrator.getViewState() : null;
      const state = gvs && gvs.state;
      const dealt = state && state.players ? state.players : players;
      const humanInHand = dealt.find((p) => p.id === human.id) || null;
      const ids = (arr) => (Array.isArray(arr) ? arr : []);
      const results = (state && state.results) || {};
      const highIds = ids(state && state.highWinnerIds).concat(ids(results.highWinners));
      const lowIds = ids(state && state.lowWinnerIds).concat(ids(results.lowWinners));
      const winners = new Set(
        [result.winnerId, state && state.winnerId]
          .concat(ids(state && state.winnerIds), ids(state && state.outrightWinnerIds), ids(results.winnerIds), highIds, lowIds)
          .filter(Boolean)
      );
      const humanWon = winners.has(human.id);
      const wonHighAndLow = highIds.includes(human.id) && lowIds.includes(human.id);
      const entry = GameRegistry.get(activeGameId);
      const category = entry ? entry.category : null;
      const netNow = ChipEconomy.netDollars(human.wallet);
      const gainDollars = lastHumanNetForAchievements == null ? 0 : netNow - lastHumanNetForAchievements;
      lastHumanNetForAchievements = netNow;
      const stays = state && state.stayDecisions ? Object.values(state.stayDecisions).filter((v) => v === true).length : 0;
      const handCards = (humanInHand && humanInHand.hand) || [];

      const progress = Achievements.load();
      const earned = Achievements.evaluateHand(progress, {
        nightId,
        gameId: activeGameId,
        gameCategory: category,
        humanDealt: !!humanInHand,
        humanWon,
        gainDollars,
        nightNetDollars: netNow,
        bestHand: humanWon ? Achievements.bestHandFor(activeGameId, state, humanInHand) : null,
        foldOut: humanWon && dealt.filter((p) => p.id !== human.id).every((p) => p.folded),
        boughtWild: handCards.some((c) => c && c.bought && (c.rank === "3" || c.rank === "9")),
        wonHighAndLow,
        kitchenSink: activeGameId === "sevenTwentySeven" && humanWon && (results.kitchenSink || wonHighAndLow),
        loneWolf: category === "Guts" && humanWon && stays === 1 && !!(state && state.stayDecisions && state.stayDecisions[human.id]),
        opponentPersonIds: dealt.filter((p) => !p.isHuman && p.tablePersonId).map((p) => p.tablePersonId),
        allGameIds: GameRegistry.list().map((g) => g.id),
        allCategories: [...new Set(GameRegistry.list().map((g) => g.category))],
      });
      Achievements.save(progress);
      publishAchievements(earned);
    } catch (e) {
      // achievements are a nicety -- never let them break a hand
    }
  }

  function onHandComplete(result) {
    nightHandsPlayed += 1;
    if (result.winnerId) {
      handsWonByPlayerId[result.winnerId] = (handsWonByPlayerId[result.winnerId] || 0) + 1;
    }
    recordAchievementsForHand(result);
    const reactionQuip = recordHandOutcomes(result.winnerId);
    if (reactionQuip) {
      reactionQuipSeq += 1;
      lastReactionQuip = { id: reactionQuipSeq, ...reactionQuip };
    }
    // Mirror the outgoing orchestrator's own "carry to next hand" state
    // against the game it belongs to (see carriedPotByGameId above) -- an
    // overwrite, not an accumulator, so it always reflects "what's currently
    // outstanding for this game," not a running total. potChips > 0 covers
    // every game's own reason for carrying a pot forward (a stud rain-out,
    // a guts family cycle nobody's won outright yet, draw poker's "nobody
    // qualified" redeal, etc.) -- not just rainedOut, which only guts' own
    // hi-lo-style sibling games ever actually set.
    carriedPotByGameId[activeGameId] = result.potChips || 0;
    recordDayProgress();
  }

  // Switching games abandons whatever hand is currently in progress (via
  // "Change game" between hands, or the debug "Jump to game" control mid-hand
  // -- see the note on that control below). A hand that already finished
  // (status === "complete") is left alone -- it's already been paid out (or,
  // for a rain-out/no-contest/cycle-continues completion, its outstanding
  // pot is already tracked via carriedPotByGameId through onHandComplete).
  // A genuinely UNFINISHED hand, though, can be sitting on real ante/bet
  // chips already taken out of players' wallets with nobody ever awarded
  // them -- discarding the orchestrator would let those chips silently drop
  // out of the tracked total. Refunding state.pot evenly back to every
  // dealt player is an approximation (it doesn't reconstruct exactly who
  // contributed how much through folds/raises), but it keeps the total chips
  // in the system conserved, which is the substantive part of "as though
  // this hand never started."
  function refundAbandonedHand(vs) {
    const state = vs.state;
    if (!state || state.status === "complete" || !state.pot) return;
    const share = Math.floor(state.pot / vs.players.length);
    const remainder = state.pot - share * vs.players.length;
    vs.players.forEach((p, i) => {
      ChipEconomy.award(p.wallet, share + (i < remainder ? 1 : 0));
    });
  }

  // variantChoices is an optional {key: value} object matching whatever the
  // chosen game's own variantOptions declare (see game-registry.js) -- a
  // dealer's-choice pick made before the hand starts, e.g. Deeper Double
  // Screw's extra flip-up wildcard count. Games with no variantOptions just
  // ignore an omitted/empty object (createOrchestrator's applyVariants is a
  // no-op without one).
  function chooseNextGame(gameId, variantChoices) {
    const entry = GameRegistry.get(gameId);
    if (!entry) return;
    // dealerIndex for the upcoming game is already current by this point --
    // rotatePickerAfterGameEnds() advances it (from wherever the outgoing
    // game's own per-hand dealer rotation landed) BEFORE the picker screen
    // ever shows, since the picker IS the upcoming dealer and needs to be
    // known before anyone (human or AI) picks. Calling chooseNextGame
    // directly without going through that first -- only the debug "Jump to
    // game" shortcut does this, bypassing the whole ceremony on purpose --
    // just leaves dealerIndex wherever it already was.
    if (activeOrchestrator) {
      refundAbandonedHand(activeOrchestrator.getViewState());
    }
    gamePickCounts[gameId] = (gamePickCounts[gameId] || 0) + 1;
    activeGameId = gameId;
    activeVariantChoices = variantChoices || null;
    gameMemoryByGameId[gameId] = {};
    // Hand back whatever carried pot this game left outstanding last time it
    // was played (e.g. a Rainy Day rain-out that never got revisited before
    // the table switched games) -- see carriedPotByGameId above. Cleared
    // once consumed so it isn't re-applied a second time if this game is
    // picked again later without ever completing a hand in between.
    const carriedPotChips = carriedPotByGameId[gameId] || 0;
    carriedPotByGameId[gameId] = 0;
    // Reset every per-hand transient status flag on the shared roster the
    // moment a new game is picked, not just whenever its own
    // createHandState eventually runs (every family already resets these
    // itself once dealt -- this just closes the gap in between). Reported
    // directly, three times now: a stale BUSTED badge, a stale "I folded"
    // status, and a stale hand description all carried over from the end of
    // a PREVIOUS game's last hand into a freshly picked, not-yet-dealt game,
    // because most table-ui-<family>.js seat renderers read
    // player.folded/.busted/.hand unconditionally rather than gating on
    // gvs.state existing (table-ui-press-your-luck.js is the one family that
    // already got every one of these guards right -- the others didn't,
    // repeatedly, which is exactly why this is fixed centrally here instead
    // of chasing each missed guard one at a time). .hand matters here too,
    // not just the status flags: a game with no hand concept of its own
    // (Acey Ducey) never assigns player.hand at all, so without this reset
    // table-fx.js's generic human-hand-live-badge fallback (which doesn't
    // know which games have no hand to describe) kept rendering whatever
    // cards the PREVIOUS game had dealt, well after that hand was over.
    for (const p of players) {
      p.folded = false;
      p.busted = false;
      p.standing = false;
      p.bestShowingHand = null;
      p.hand = null;
    }
    activeOrchestrator = entry.createOrchestrator({
      players,
      settings,
      dealerIndex,
      handNumber: 0,
      gameMemory: gameMemoryByGameId[gameId],
      carriedPotChips,
      variantChoices,
      onUpdate: () => notify(),
      onHandComplete,
      // A live reference, not a snapshot -- playerBettingStats is mutated
      // in place by recordBettingAction, so every hand (this one and every
      // later one, even in a different game) sees the same always-current
      // object without needing to be re-handed a fresh copy each time.
      opponentStats: playerBettingStats,
      // Same live-reference shape as opponentStats just above --
      // recordHandOutcomes mutates recentResultsByPlayerId in place, so
      // every hand (this one and every later one, even a different game)
      // sees the always-current last-5-hands history.
      recentResults: recentResultsByPlayerId,
      onBettingAction: recordBettingAction,
    });
    notify();
  }

  // AI pickers used to choose uniformly at random among all 27 registered
  // games -- reported directly (2026-11-23) as feeling lopsided: Omaha came
  // up repeatedly in one night while Midnight Baseball and Seattle never
  // did. Confirmed by reading the old code (not assumed) that this was
  // genuinely uniform, not a bug -- it's just what uniform random looks
  // like at realistic sample sizes: over ~15-20 picks across 27 equally-
  // likely games, most games are expected to come up zero times by chance
  // alone, while a couple "happen" to repeat.
  //
  // Fixed with inverse-frequency weighting, scoped to just this night
  // (gamePickCounts resets in init(), isn't persisted -- the user didn't
  // want pick history saved across nights, just corrected within one). A
  // "shuffle bag" approach (never repeat until every game's had a turn,
  // the same technique Tetris's 7-bag randomizer uses to avoid clustering)
  // was considered and rejected: the user explicitly didn't want full
  // uniqueness forced, just a table that doesn't feel so lopsided. Inverse-
  // frequency weighting gives that instead -- a game's odds shrink every
  // time it's picked, but never to zero, so a repeat is still possible,
  // just increasingly unlikely until other games catch up.
  const PICK_WEIGHT_EXPONENT = 1.5; // higher = stronger anti-repeat pull; tune against how lopsided a real night still feels

  // A second weighting layer on top of the anti-repeat one above
  // (2026-11-23, user's follow-up idea): a picker with a known archetype
  // leans toward games.md categories that genuinely suit its documented
  // psychology (see each profile's own gameCategoryAffinity in
  // ai-profiles.js, e.g. The Live Wire favoring Guts' chaos, The Wall
  // favoring hold'em's deep concealable hole cards). `pickerPlayer` is
  // optional and missing/unaffiliated players (no profileName, or a
  // category the profile's affinity table doesn't mention) just fall back
  // to 1 -- no lean, same as today -- so this never breaks for a player
  // with no archetype data.
  function categoryAffinityWeight(game, pickerPlayer) {
    if (!pickerPlayer || !pickerPlayer.profileName || typeof AIProfiles === "undefined") return 1;
    const profile = AIProfiles.profileFor(pickerPlayer.profileName);
    if (!profile || !profile.gameCategoryAffinity) return 1;
    const affinity = profile.gameCategoryAffinity[game.category];
    return affinity == null ? 1 : affinity;
  }

  function weightedRandomGame(list, pickerPlayer) {
    const weights = list.map(
      (g) => (1 / Math.pow((gamePickCounts[g.id] || 0) + 1, PICK_WEIGHT_EXPONENT)) * categoryAffinityWeight(g, pickerPlayer)
    );
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    let roll = Math.random() * totalWeight;
    for (let i = 0; i < list.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return list[i];
    }
    return list[list.length - 1]; // floating-point rounding fallback
  }

  // An AI dealer also gambles on a random variant option per game
  // (2026-08-29, user's explicit request -- previously always played each
  // option's own default/standard rule) -- table-ui.js is responsible for
  // showing the human what was picked, including any variants, before the
  // table view appears.
  // Small extension to the in-progress gameCategoryAffinity work
  // (2026-11-23, design review suggested-order step 5): an AI dealer now
  // announces its choice in its own voice whenever one fires, via the new
  // "pickGame" quip moment -- reusing TableQuips.pickQuip exactly the way
  // every session-*.js's own maybeQuip already does (no lines were ever
  // classified into this moment specifically, since it's a meta/table-
  // night event rather than an in-hand one, so it always falls back to
  // `general`, same as any other moment with nothing bucketed for it).
  function autoPickForAI() {
    const list = GameRegistry.list();
    const pickerPlayer = players.find((p) => p.id === currentPickerSeatId());
    const choice = weightedRandomGame(list, pickerPlayer);
    const variantChoices = GameRegistry.randomVariantChoices(choice);
    chooseNextGame(choice.id, variantChoices);
    const quip = typeof TableQuips !== "undefined" && pickerPlayer ? TableQuips.pickQuip(pickerPlayer, "pickGame") : null;
    return { choice, variantChoices, quip };
  }

  // Called once the "Change game" button is clicked (only enabled between
  // hands, per its own gating in table-ui.js) to end the current game and
  // show the picker for the next one. The dealer button keeps rotating
  // continuously across the whole night, ignoring game boundaries -- seed it
  // one seat past wherever the outgoing game's own per-hand dealer rotation
  // landed. Since the picker for the upcoming game IS the upcoming dealer
  // (currentPickerSeatId() just reads dealerIndex), this has to happen here,
  // before the picker screen shows -- not in chooseNextGame, which only
  // runs once someone's already made their choice.
  function rotatePickerAfterGameEnds() {
    if (activeOrchestrator) {
      const vs = activeOrchestrator.getViewState();
      dealerIndex = (vs.dealerIndex + 1) % players.length;
    }
    activeGameId = null;
    activeVariantChoices = null;
    activeOrchestrator = null;
    notify();
  }

  function recordDayProgress() {
    const human = getHuman();
    const wallet = human.wallet;
    const day = {
      nightId,
      date: today,
      startedAtMs: nightStartedAtMs,
      initialBuyInDollars: wallet.initialBuyInDollars,
      rebuys: wallet.rebuys,
      currentChipsDollars: ChipEconomy.chipsToDollars(wallet.chips),
      cashedOutDollars: wallet.cashedOutDollars,
      net: ChipEconomy.netDollars(wallet),
      handsPlayed: nightHandsPlayed,
      tablePeople: players
        .filter((p) => !p.isHuman)
        .map((p) => ({
          id: p.tablePersonId,
          name: p.name,
          archetypeLabel: p.archetypeLabel,
          pronouns: p.pronouns,
          handsWon: handsWonByPlayerId[p.id] || 0,
          netDollars: ChipEconomy.netDollars(p.wallet),
        })),
    };
    history = HistoryStore.upsertDay(history, day);
  }

  function canRebuy(dollars) {
    return ChipEconomy.canRebuy(getHuman().wallet, dollars);
  }

  function rebuy(dollars) {
    const ok = ChipEconomy.rebuy(getHuman().wallet, dollars, Date.now());
    if (ok) recordDayProgress();
    notify();
    return ok;
  }

  function cashOut() {
    ChipEconomy.cashOut(getHuman().wallet);
    recordDayProgress();
    if (typeof Achievements !== "undefined") {
      try {
        const wallet = getHuman().wallet;
        const progress = Achievements.load();
        const earned = Achievements.evaluateNightEnd(progress, {
          nightId,
          netDollars: ChipEconomy.netDollars(wallet),
          rebuys: wallet.rebuys.length,
          handsPlayed: nightHandsPlayed,
        });
        Achievements.save(progress);
        publishAchievements(earned);
      } catch (e) {
        // never let achievements break cashing out
      }
    }
    nightActive = false;
    clearSnapshot();
    notify();
  }

  function exportHistory() {
    HistoryStore.downloadExport(history);
  }

  function peekHistory() {
    if (!history) {
      history = HistoryStore.load();
      today = HistoryStore.todayDateString();
    }
    return history;
  }

  function getViewState() {
    return {
      players,
      seatOrder,
      humanId: "human",
      settings,
      history,
      today,
      currentPickerSeatIndex: dealerIndex, // the picker IS the upcoming dealer -- see currentPickerSeatId() -- EXCEPT in "humanChoice" mode; use currentPickerSeatId below, not this, to find who's actually picking
      currentPickerSeatId: currentPickerSeatId(),
      dealMode,
      cutForDealState,
      activeGameId,
      gameList: GameRegistry.list(),
      orchestratorViewState: activeOrchestrator ? activeOrchestrator.getViewState() : null,
      lastReactionQuip,
      lastAchievementEvent,
    };
  }

  return {
    init,
    restore,
    hasSavedSnapshot,
    loadSnapshot,
    clearSnapshot,
    finalizeAbandonedSnapshot,
    beginCutForDeal,
    claimCutForDealSlot,
    autoClaimCutForDealSlot,
    currentPickerSeatId,
    currentPickerIsHuman,
    chooseNextGame,
    autoPickForAI,
    rotatePickerAfterGameEnds,
    canRebuy,
    rebuy,
    cashOut,
    exportHistory,
    peekHistory,
    getViewState,
    get orchestrator() {
      return activeOrchestrator;
    },
  };
})();
