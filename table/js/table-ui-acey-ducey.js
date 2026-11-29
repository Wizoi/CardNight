"use strict";

// Table-view rendering for Acey Ducey. One active player at a time; no
// hands to speak of (no player ever holds cards) -- the "board" IS the
// game: the two shown cards, and the third card once a bet resolves.
const TableUIAceyDucey = (function () {
  function money(dollars) {
    return `$${dollars.toFixed(2)}`;
  }

  function renderSeats(el, gvs) {
    const activeId = gvs.state ? AceyDuceyRules.currentActivePlayerId(gvs.state) : null;
    el.seats.innerHTML = gvs.players
      .map((p) => {
        const isTurn = p.id === activeId;
        const profileBadge = p.isHuman
          ? ""
          : `<span class="profile-badge">${p.archetypeLabel || AIProfiles.profileFor(p.profileName).label}</span>`;
        const avatarMarkup = !p.isHuman && p.avatarSpec ? `<div class="seat-avatar">${Avatar.render(p.avatarSpec, 40)}</div>` : "";
        const lastLine =
          gvs.state && gvs.state.lastResult && gvs.state.lastResult.playerId === p.id
            ? `<div class="seat-status">${describeOutcome(gvs.state.lastResult)}</div>`
            : "";
        return `
          <div class="seat ${isTurn ? "seat-active" : ""}">
            ${avatarMarkup}
            <div class="seat-name">${p.name}${profileBadge}</div>
            <div class="seat-chips">${money(ChipEconomy.chipsToDollars(p.wallet.chips))}</div>
            ${lastLine}
          </div>
        `;
      })
      .join("");
  }

  function describeOutcome(result) {
    if (result.outcome === "pass") return "Passed";
    if (result.outcome === "win") return `Won $${result.betDollars.toFixed(2)} bet`;
    if (result.outcome === "post") return `Hit the post — lost $${(result.betDollars * 2).toFixed(2)}`;
    return `Lost $${result.betDollars.toFixed(2)}`;
  }

  function renderHumanHand(el) {
    el.humanHand.innerHTML = "";
  }

  function renderActionPanel(el, gvs, humanId, orchestrator) {
    if (!gvs.state) {
      el.actionPanel.innerHTML = `<button id="deal-first-hand-btn">Deal first hand</button>`;
      return;
    }
    if (gvs.state.status === "complete") {
      const canDeal = orchestrator.canDealNextHand();
      el.actionPanel.innerHTML = `
        <div>Hand over.</div>
        ${canDeal ? `<button id="deal-next-hand-btn">Deal next hand</button>` : `<div>You're out of chips for this hand. Buy more chips or cash out to continue.</div>`}
      `;
      return;
    }
    if (gvs.pending && gvs.pending.kind === "continue") {
      const result = gvs.state.lastResult;
      const player = result ? AceyDuceyRules.getPlayer(gvs.state, result.playerId) : null;
      const thirdCardLabel = gvs.state.thirdCard ? Deck.cardLabel(gvs.state.thirdCard) : "";
      el.actionPanel.innerHTML = `
        <div>${player ? player.name : "Someone"} drew ${thirdCardLabel} — ${result ? describeOutcome(result) : ""}.</div>
        <button data-acey-continue>Continue &rarr;</button>
      `;
      return;
    }
    if (gvs.pending && gvs.pending.kind === "bet" && gvs.pending.playerId === humanId) {
      const info = AceyDuceyRules.gapInfo(gvs.state.shownCards);
      const potDollars = ChipEconomy.chipsToDollars(gvs.state.pot);
      // The bet can never exceed the pot OR what's actually in the human's
      // wallet (rules-acey-ducey.js's resolveBet already clamps to both --
      // this just makes the UI's own displayed ceiling and the input's
      // max= attribute match that reality, instead of only reflecting the
      // pot. Without this, a bigger pot than the player's own stack showed
      // an affordable-looking "Max bet" that wasn't actually affordable,
      // and the plain <input max=...> attribute alone never blocks
      // submission anyway (there's no <form>/validity check here), so a
      // player really could type and submit more than they had -- reported
      // directly: it silently resolved as an all-in instead, which is the
      // right outcome mechanically, just a surprising one with no warning.
      const humanPlayer = gvs.players.find((p) => p.id === humanId);
      const maxBetDollars = Math.min(potDollars, ChipEconomy.chipsToDollars(humanPlayer.wallet.chips));
      const noGapNote = info.gap === 0 ? " (no possible winning bet — adjacent ranks or a pair)" : "";
      el.actionPanel.innerHTML = `
        <div>Bet that the next card falls between your two shown cards${noGapNote}. Max bet: ${money(maxBetDollars)}.</div>
        <input type="number" id="acey-bet-input" min="0" max="${maxBetDollars}" step="0.25" value="0" />
        <button data-bet-submit>Bet</button>
        <button data-bet-pass>Pass</button>
      `;
      return;
    }
    el.actionPanel.innerHTML = `<div>Waiting for other players...</div>`;
  }

  function wireActions(el, orchestrator) {
    el.humanHand.onclick = null;
    el.actionPanel.onclick = (e) => {
      if (e.target.id === "deal-first-hand-btn") return orchestrator.startFirstHand();
      if (e.target.id === "deal-next-hand-btn") return orchestrator.dealNextHand();
      if (e.target.hasAttribute("data-acey-continue")) return orchestrator.humanContinue();
      if (e.target.hasAttribute("data-bet-pass")) return orchestrator.humanBet(0);
      if (e.target.hasAttribute("data-bet-submit")) {
        const input = el.actionPanel.querySelector("#acey-bet-input");
        const value = input ? Number(input.value) || 0 : 0;
        return orchestrator.humanBet(value);
      }
    };
  }

  return { renderSeats, renderHumanHand, renderActionPanel, wireActions };
})();
