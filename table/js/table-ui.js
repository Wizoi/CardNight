"use strict";

// Shell: setup, roster picker, cut-for-deal reveal, game-picker menu,
// header/history/regulars, and dispatch to whichever per-game-family module
// (table-ui-midnight-baseball.js / table-ui-stud.js) renders the actual
// table contents for whatever TableNight.orchestrator is currently active.
// Re-renders content on every update rather than diffing — simplest correct
// approach, same as before. View *navigation* (which section is visible) is
// deliberately kept separate from content rendering: render() always
// refreshes content regardless of which view is showing (so a background
// AI action doesn't yank the player out of the History view), and only
// explicit user actions (or the auto-pick timer) call showView().
(function () {
  const el = {};
  let lastViewState = null;
  let historyReturnView = "table"; // where "Back" from History goes -- wherever it was opened from
  let achievementsReturnView = "table"; // same idea for the Achievements screen

  // --- Achievements (1.1) ---
  function renderAchievements() {
    if (typeof Achievements === "undefined" || !el.achievementsList) return;
    const progress = Achievements.load();
    const earnedCount = Achievements.DEFS.filter((d) => progress.earned[d.id]).length;
    el.achievementsSummary.textContent = `${earnedCount} of ${Achievements.DEFS.length} earned`;
    el.achievementsList.innerHTML = Achievements.DEFS.map((d) => {
      const at = progress.earned[d.id];
      const when = at ? new Date(at).toLocaleDateString() : "";
      return `<div class="achievement-card ${at ? "earned" : "locked"}">
        <div class="achievement-icon" aria-hidden="true">${at ? d.icon : "🔒"}</div>
        <div class="achievement-text">
          <div class="achievement-name">${escapeHtmlForAchievements(d.name)}</div>
          <div class="achievement-desc">${escapeHtmlForAchievements(d.desc)}</div>
          ${at ? `<div class="achievement-when">Earned ${when}</div>` : ""}
        </div>
      </div>`;
    }).join("");
  }
  function escapeHtmlForAchievements(text) {
    return String(text).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
  }
  function openAchievements(returnTo) {
    achievementsReturnView = returnTo;
    el.achievementsBackBtn.textContent = returnTo === "setup" ? "Back to setup" : "Back to table";
    renderAchievements();
    showView("achievements");
  }

  // One toast at a time; a batch earned together queues up behind it.
  let lastShownAchievementEventId = 0;
  const achievementToastQueue = [];
  let achievementToastTimer = null;
  function queueAchievementToasts(event) {
    if (!event || event.id === lastShownAchievementEventId || typeof Achievements === "undefined") return;
    lastShownAchievementEventId = event.id;
    for (const id of event.ids) {
      const d = Achievements.def(id);
      if (d) achievementToastQueue.push(d);
    }
    showNextAchievementToast();
  }
  function showNextAchievementToast() {
    if (achievementToastTimer || !el.achievementToast) return;
    const d = achievementToastQueue.shift();
    if (!d) return;
    el.achievementToast.innerHTML = `<span class="achievement-toast-icon" aria-hidden="true">${d.icon}</span><span><strong>Achievement unlocked:</strong> ${escapeHtmlForAchievements(d.name)}<br><small>${escapeHtmlForAchievements(d.desc)}</small></span>`;
    el.achievementToast.hidden = false;
    achievementToastTimer = setTimeout(() => {
      el.achievementToast.hidden = true;
      achievementToastTimer = null;
      setTimeout(showNextAchievementToast, 250);
    }, 3500);
  }
  const SETUP_PREFS_KEY = "cardnight.table.setupPrefs.v1";
  const SEAT_ASSIGNMENTS_KEY = "cardnight.table.seatAssignments.v1";
  const MAX_AI_SEATS = 7; // 8-player table has 7 AI seats, the most any table size needs
  const MIN_AI_SEATS = 4; // games.md's house rule: table size is 5-8 players, including the human

  // seatAssignments[i] is the tablePersonId chosen for AI seat i (0-based: seat
  // i corresponds to game seat i+1). Every currently-visible seat (index <
  // activeAiSeatCount) always has a real assignment, filled in immediately
  // (see ensureSeatFilled) -- there's no more "random at deal time" state to
  // show on screen, per the user's request to drop that noise.
  let seatAssignments = new Array(MAX_AI_SEATS).fill(null);
  let activeAiSeatCount = 5; // 6 players total by default, matching the old dropdown's first option
  let rosterPickingSeatIndex = null;
  let rosterFilters = { archetypeId: "", pronouns: "", search: "" };

  const QUIP_DISPLAY_MS = 4200;
  let activeQuip = null;
  let lastShownQuipId = 0;
  // Design review finding #9 (2026-11-23): a reaction quip comes from
  // table-night.js itself (an opponent's big win, or the human's own bad
  // beat), not any one family's own orchestrator -- a separate id stream
  // from the per-hand lastQuip above, but shown through the exact same
  // activeQuip/speech-bubble mechanism every table-ui-<family>.js's
  // renderSeats already draws from, since it's still just "a quote above
  // a specific seat."
  let lastShownReactionQuipId = 0;
  let autoPickTimer = null;
  let cutForDealAutoTimer = null;
  // Human-picker variant-choice step: set while showing the "choose variants
  // for X" form instead of the game grid; null the rest of the time.
  let pendingVariantGameId = null;
  // Set once a game (+ variants) has actually been chosen -- by an AI
  // picker, or by the human via the grid/variant-form -- but the human
  // hasn't clicked "Continue" past the game-selected/instructions screen
  // yet. chooseNextGame() itself doesn't run until that click, so
  // activeGameId stays unset the whole time this is set -- see
  // maybeAutoPickForAI/renderPicker and the picker-menu click handler.
  let pendingConfirm = null;
  let humanOverridePick = false;

  function loadSetupPrefs() {
    try {
      const raw = localStorage.getItem(SETUP_PREFS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      console.error("Failed to read saved setup preferences", err);
      return null;
    }
  }

  function saveSetupPrefs(prefs) {
    localStorage.setItem(SETUP_PREFS_KEY, JSON.stringify(prefs));
  }

  function loadSeatAssignments() {
    try {
      const raw = localStorage.getItem(SEAT_ASSIGNMENTS_KEY);
      const arr = raw ? JSON.parse(raw) : null;
      if (Array.isArray(arr)) {
        seatAssignments = new Array(MAX_AI_SEATS).fill(null).map((_, i) => arr[i] || null);
      }
    } catch (err) {
      console.error("Failed to read saved seat assignments", err);
    }
  }

  function saveSeatAssignments() {
    localStorage.setItem(SEAT_ASSIGNMENTS_KEY, JSON.stringify(seatAssignments));
  }

  function cacheEls() {
    el.setupView = document.getElementById("setup-view");
    el.tableView = document.getElementById("table-view");
    el.historyView = document.getElementById("history-view");
    el.achievementsView = document.getElementById("achievements-view");
    el.achievementsList = document.getElementById("achievements-list");
    el.achievementsSummary = document.getElementById("achievements-summary");
    el.achievementsBackBtn = document.getElementById("achievements-back-btn");
    el.achievementsBtn = document.getElementById("achievements-btn");
    el.setupAchievementsBtn = document.getElementById("setup-achievements-btn");
    el.achievementToast = document.getElementById("achievement-toast");
    el.lifetimeSummary = document.getElementById("lifetime-summary");
    el.cutForDealView = document.getElementById("cutfordeal-view");
    el.pickerView = document.getElementById("picker-view");

    el.resumeBanner = document.getElementById("resume-banner");
    el.resumeNightBtn = document.getElementById("resume-night-btn");
    el.discardSavedNightBtn = document.getElementById("discard-saved-night-btn");

    el.setupName = document.getElementById("setup-name");
    el.setupSeatBoxes = document.getElementById("setup-seat-boxes");
    el.setupBuyIn = document.getElementById("setup-buyin");
    el.setupCap = document.getElementById("setup-cap");
    el.setupStart = document.getElementById("setup-start");

    el.rosterModal = document.getElementById("roster-modal");
    el.rosterModalTitle = document.getElementById("roster-modal-title");
    el.rosterArchetypeFilter = document.getElementById("roster-archetype-filter");
    el.rosterPronounFilter = document.getElementById("roster-pronoun-filter");
    el.rosterSearch = document.getElementById("roster-search");
    el.rosterCount = document.getElementById("roster-count");
    el.rosterGrid = document.getElementById("roster-grid");
    el.rosterCloseBtn = document.getElementById("roster-close-btn");

    el.gameBarIdentity = document.getElementById("game-bar-identity");
    el.gameIconDisplay = document.getElementById("game-icon-display");
    el.gameNameDisplay = document.getElementById("game-name-display");
    el.rulesLink = document.getElementById("rules-link");
    el.gameScriptDetails = document.getElementById("game-script-details");
    el.gameScriptBody = document.getElementById("game-script-body");
    el.gameScriptVariants = document.getElementById("game-script-variants");
    el.potDisplay = document.getElementById("pot-display");
    el.rebuyBtn = document.getElementById("rebuy-btn");
    el.cashoutBtn = document.getElementById("cashout-btn");
    el.historyBtn = document.getElementById("history-btn");
    el.changeGameBtn = document.getElementById("change-game-btn");
    el.moreMenuBtn = document.getElementById("more-menu-btn");
    el.moreMenu = document.getElementById("more-menu");

    el.seats = document.getElementById("seats");
    el.boardHand = document.getElementById("board-hand");
    el.humanHand = document.getElementById("human-hand");
    el.actionPanel = document.getElementById("action-panel");
    el.logFeed = document.getElementById("log-feed");

    el.historyList = document.getElementById("history-list");
    el.regularsList = document.getElementById("regulars-list");
    el.exportHistoryBtn = document.getElementById("export-history-btn");
    el.backToTableBtn = document.getElementById("back-to-table-btn");
    el.setupHistoryBtn = document.getElementById("setup-history-btn");
    el.setupTutorialBtn = document.getElementById("setup-tutorial-btn");
    el.tutorialMenuBtn = document.getElementById("tutorial-menu-btn");
    el.setupShareBtn = document.getElementById("setup-share-btn");
    el.shareAppBtn = document.getElementById("share-app-btn");
    el.feedbackBtn = document.getElementById("feedback-btn");

    el.cutForDealDraws = document.getElementById("cutfordeal-draws");
    el.cutForDealWinner = document.getElementById("cutfordeal-winner");
    el.cutForDealContinueBtn = document.getElementById("cutfordeal-continue-btn");

    el.pickerHeading = document.getElementById("picker-heading");
    el.pickerMenu = document.getElementById("picker-menu");
  }

  let currentView = "setup";
  function showView(name) {
    // A pending AI auto-pick timer is only valid while still on the picker
    // screen -- if something else (the picker menu, "Jump to game") already
    // chose a game and left this view, the stale timer must not fire later
    // and silently stomp that choice with an unrelated random pick.
    if (name !== "picker" && autoPickTimer) {
      clearTimeout(autoPickTimer);
      autoPickTimer = null;
    }
    if (name !== "cutfordeal" && cutForDealAutoTimer) {
      clearTimeout(cutForDealAutoTimer);
      cutForDealAutoTimer = null;
    }
    // A variant-choice form or AI-pick summary left mid-flow (e.g. "Jump to
    // game" interrupting the real picker ceremony) shouldn't linger and
    // resurface stale the next time the picker screen shows.
    if (name !== "picker") {
      pendingVariantGameId = null;
      pendingConfirm = null;
      humanOverridePick = false;
    }
    currentView = name;
    el.setupView.hidden = name !== "setup";
    el.tableView.hidden = name !== "table";
    el.historyView.hidden = name !== "history";
    if (el.achievementsView) el.achievementsView.hidden = name !== "achievements";
    el.cutForDealView.hidden = name !== "cutfordeal";
    el.pickerView.hidden = name !== "picker";
    if (name === "setup" && el.resumeBanner) {
      el.resumeBanner.hidden = !TableNight.hasSavedSnapshot();
    }
  }

  function closeExitPromptModal() {
    const modal = document.getElementById("exit-prompt-modal");
    if (modal) modal.hidden = true;
  }

  function ensureExitPromptModal() {
    let modal = document.getElementById("exit-prompt-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "exit-prompt-modal";
      modal.className = "exit-prompt-modal";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "exit-modal-title");
      document.body.appendChild(modal);

      modal.addEventListener("click", (e) => {
        if (e.target === modal || e.target.closest("[data-exit-modal-cancel]")) {
          closeExitPromptModal();
          return;
        }
        if (e.target.closest("[data-exit-modal-save]")) {
          closeExitPromptModal();
          showView("setup");
          return;
        }
        if (e.target.closest("[data-exit-modal-cashout]")) {
          closeExitPromptModal();
          TableNight.cashOut();
          showView("setup");
          return;
        }
        if (e.target.closest("[data-exit-modal-quit]")) {
          closeExitPromptModal();
          exitAppNow();
        }
      });
    }
    return modal;
  }

  // Tester feedback: "Pressing Back on the main screen exits immediately,
  // without any confirmation" -- with an option to turn the confirmation
  // off. Stored on its own key (not inside setup prefs, which are only
  // written on "Sit down") so the toggle takes effect the moment it's
  // changed. Default on: a missing or unreadable value means "ask".
  const CONFIRM_EXIT_KEY = "cardnight.table.confirmExit.v1";

  function confirmExitEnabled() {
    try {
      return localStorage.getItem(CONFIRM_EXIT_KEY) !== "off";
    } catch (err) {
      return true;
    }
  }

  function setConfirmExitEnabled(enabled) {
    try {
      localStorage.setItem(CONFIRM_EXIT_KEY, enabled ? "on" : "off");
    } catch (err) {
      console.error("Failed to save exit-confirmation setting", err);
    }
  }

  function exitAppNow() {
    const AppPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (AppPlugin) AppPlugin.exitApp();
  }

  // Back pressed on the setup screen (the app's top level). Nothing is lost
  // by exiting here -- a live night is already saved for "Resume" -- so this
  // is a plain yes/no, not the table's save-or-cash-out choice.
  function promptExitApp() {
    if (!confirmExitEnabled()) {
      exitAppNow();
      return;
    }
    const modal = ensureExitPromptModal();
    const resumeNote = TableNight.hasSavedSnapshot()
      ? "Your night in progress stays saved, so you can resume it next time."
      : "";
    modal.innerHTML = `
      <div class="exit-prompt-card">
        <div class="exit-prompt-header">
          <h2 id="exit-modal-title">Exit Luck of the Deal?</h2>
          ${resumeNote ? `<p class="exit-prompt-sub">${resumeNote}</p>` : ""}
        </div>
        <div class="exit-prompt-options">
          <button type="button" class="exit-option-btn exit-option-cashout" data-exit-modal-quit>
            <span class="exit-opt-icon">🚪</span>
            <span class="exit-opt-body"><strong>Yes, exit</strong></span>
          </button>
        </div>
        <div class="exit-prompt-footer">
          <button type="button" class="btn-action-call exit-cancel-btn" data-exit-modal-cancel>↩️ No, stay</button>
        </div>
        <p class="exit-prompt-sub">You can turn this question off on the main screen.</p>
      </div>
    `;
    modal.hidden = false;
  }

  function promptExitToMainScreen() {
    const modal = ensureExitPromptModal();
    const vs = lastViewState || (typeof TableNight !== "undefined" ? TableNight.getViewState() : null);
    const human = vs && vs.players ? vs.players.find((p) => p.isHuman) : null;
    const chipsDollars = human && human.wallet ? ChipEconomy.chipsToDollars(human.wallet.chips) : 0;
    const netDollars = human && human.wallet ? ChipEconomy.netDollars(human.wallet) : 0;
    const netSign = netDollars >= 0 ? "+" : "-";
    const netFormatted = `${netSign}$${Math.abs(netDollars).toFixed(2)}`;
    const activeEntry = vs && vs.activeGameId ? GameRegistry.get(vs.activeGameId) : null;
    const gameLabel = activeEntry ? activeEntry.name : "Dealer's Choice Selection";

    modal.innerHTML = `
      <div class="exit-prompt-card">
        <div class="exit-prompt-header">
          <span class="exit-prompt-eyebrow">TABLE NAVIGATION &middot; SITTING OPTIONS</span>
          <h2 id="exit-modal-title">Return to Main Screen or Exit?</h2>
          <p class="exit-prompt-sub">Choose whether to pause tonight's sitting (kept saved so you can resume anytime) or cash out your chips to the permanent ledger.</p>
        </div>

        <div class="exit-prompt-telemetry">
          <div class="exit-stat-pill">
            <span class="exit-stat-lbl">CURRENT TABLE</span>
            <strong>${gameLabel}</strong>
          </div>
          <div class="exit-stat-pill">
            <span class="exit-stat-lbl">YOUR CHIP STACK</span>
            <strong>$${chipsDollars.toFixed(2)}</strong>
          </div>
          <div class="exit-stat-pill ${netDollars >= 0 ? "exit-stat-pos" : "exit-stat-neg"}">
            <span class="exit-stat-lbl">TONIGHT'S NET</span>
            <strong>${netFormatted}</strong>
          </div>
        </div>

        <div class="exit-prompt-options">
          <button type="button" class="exit-option-btn exit-option-save" data-exit-modal-save>
            <span class="exit-opt-icon">💾</span>
            <span class="exit-opt-body">
              <strong>Return to Main Screen (Keep Night Saved)</strong>
              <small>Leaves the table for now — your chip stacks, seats, and hand stay saved on the Main Screen banner.</small>
            </span>
            <span class="exit-opt-arrow">&rarr;</span>
          </button>

          <button type="button" class="exit-option-btn exit-option-cashout" data-exit-modal-cashout>
            <span class="exit-opt-icon">💰</span>
            <span class="exit-opt-body">
              <strong>Cash Out &amp; End Tonight's Sitting</strong>
              <small>Records your final $${chipsDollars.toFixed(2)} stack (${netFormatted}) in the Chip Ledger and closes this sitting.</small>
            </span>
            <span class="exit-opt-arrow">&rarr;</span>
          </button>
        </div>

        <div class="exit-prompt-footer">
          <button type="button" class="btn-action-call exit-cancel-btn" data-exit-modal-cancel>↩️ Stay at the Table &amp; Keep Playing</button>
        </div>
      </div>
    `;
    modal.hidden = false;
  }

  // Android hardware back button. Capacitor's default (no listener) is to
  // navigate WebView history if any exists, otherwise exit the Activity --
  // but this app never pushes browser history at all (every screen switch
  // is in-memory JS, see showView()), so the default behavior exits the
  // whole app from literally any screen, not just the top-level one, the
  // moment the user presses back. Reported by a tester as "back exits
  // immediately from the main screen" -- confirmed via code to be worse
  // than that: it exits from a live hand, a modal, anywhere.
  //
  // Real in-app navigation instead: close whatever's open (a modal, the
  // "..." menu) first; otherwise step back one screen, reusing the same
  // return targets the UI's own buttons already use (historyReturnView,
  // and "does a game exist" for picker/cutfordeal); otherwise, from a live
  // table, reuse the existing "Return to Main Screen or Exit?" confirm
  // dialog rather than silently discarding the sitting; only at the true
  // top level (setup, nothing open, nothing to go back to) does a single
  // back press actually exit, matching normal Android root-screen behavior.
  function handleHardwareBack() {
    if (el.rosterModal && !el.rosterModal.hidden) {
      closeRosterModal();
      return;
    }
    const exitModal = document.getElementById("exit-prompt-modal");
    if (exitModal && !exitModal.hidden) {
      closeExitPromptModal();
      return;
    }
    const tutorialModal = document.getElementById("tutorial-modal");
    if (tutorialModal && !tutorialModal.hidden) {
      Tutorial.close();
      return;
    }
    if (el.moreMenu && !el.moreMenu.hidden) {
      el.moreMenu.hidden = true;
      el.moreMenuBtn.setAttribute("aria-expanded", "false");
      return;
    }
    if (currentView === "history") {
      showView(historyReturnView);
      return;
    }
    if (currentView === "achievements") {
      showView(achievementsReturnView);
      return;
    }
    if (currentView === "picker" || currentView === "cutfordeal") {
      const vs = typeof TableNight !== "undefined" ? TableNight.getViewState() : null;
      showView(vs && vs.activeGameId ? "table" : "setup");
      return;
    }
    if (currentView === "table") {
      promptExitToMainScreen();
      return;
    }
    // currentView === "setup", the true top level -- nothing open, nothing
    // to step back to. Asks before exiting unless the player turned that
    // off (see promptExitApp).
    promptExitApp();
  }

  // Tester-feedback request: a "Share App" option so a player who enjoys a
  // sitting can recommend it to friends without leaving the app to copy a
  // Play Store link by hand. Three tiers, picking whichever's actually
  // available: the native share sheet (Capacitor's Share plugin, Android/
  // iOS builds), the Web Share API (navigator.share -- mobile browsers on
  // the GitHub Pages deployment), or copy-to-clipboard as a last resort
  // (desktop browsers, where neither share surface exists) -- the button
  // itself briefly confirms the copy rather than silently doing nothing.
  const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.luckofthedeal.app";
  const SHARE_TEXT = "I'm playing Luck of the Deal — 27 house poker games against AI opponents. Check it out!";

  async function shareApp(triggerBtn) {
    const shareData = { title: "Luck of the Deal: Poker Night", text: SHARE_TEXT, url: PLAY_STORE_URL };
    const SharePlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
    const isNative = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
    try {
      if (isNative && SharePlugin) {
        await SharePlugin.share({
          title: shareData.title,
          text: shareData.text,
          url: shareData.url,
          dialogTitle: "Share Luck of the Deal",
        });
        return;
      }
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
    } catch (e) {
      // A user-cancelled share sheet rejects the promise -- not an error
      // worth falling through to the clipboard fallback for.
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
      if (triggerBtn) {
        const original = triggerBtn.textContent;
        triggerBtn.textContent = "✅ Link copied!";
        setTimeout(() => {
          triggerBtn.textContent = original;
        }, 2000);
      }
    }
  }

  // Tester-feedback request: an in-app way to report bugs or suggest
  // features. Opens an email draft to the same developer contact address the
  // Play listing and privacy policy publish (android/app/src/main/play/
  // contact-email.txt), pre-filled with the app version and device so a
  // report is useful without a back-and-forth. A mailto: link works in all
  // three places this app runs: Capacitor's WebView hands non-web URLs to an
  // Android intent (the user's mail app), and browsers open their mail
  // handler.
  const FEEDBACK_EMAIL = "kidzi+luckofthedeal@idzifamily.com";

  async function sendFeedback() {
    const AppPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    const isNative = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
    let version = "web";
    if (isNative && AppPlugin && AppPlugin.getInfo) {
      try {
        const info = await AppPlugin.getInfo();
        version = `${info.version} (${info.build})`;
      } catch (e) {
        // Fall back to "web" -- the version line is a convenience, not required.
      }
    }
    const platform = (window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform()) || "web";
    const subject = "Luck of the Deal feedback";
    const body = [
      "What happened, or what would you like to see?",
      "",
      "",
      "",
      "---",
      `App version: ${version}`,
      `Platform: ${platform}`,
      `Device: ${navigator.userAgent}`,
    ].join("\n");
    window.location.href = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function wireHardwareBackButton() {
    const AppPlugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    const isNative = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
    if (!isNative || !AppPlugin) return; // web deployment (GitHub Pages) -- no native back button to wire
    AppPlugin.addListener("backButton", handleHardwareBack);
    // The exit-confirmation toggle only means anything where there's a
    // hardware back button, so it's only shown on native builds.
    const toggleRow = document.getElementById("setup-confirm-exit-row");
    const toggle = document.getElementById("setup-confirm-exit");
    if (toggleRow && toggle) {
      toggleRow.hidden = false;
      toggle.checked = confirmExitEnabled();
      toggle.addEventListener("change", () => setConfirmExitEnabled(toggle.checked));
    }
  }

  function playStyleBadge(archetypeId) {
    const profileName = TablePeople.profileFor(archetypeId);
    const temperamentClass = TablePeople.temperamentClassFor(archetypeId);
    return `<span class="play-style-badge play-style-${temperamentClass}">Plays: ${AIProfiles.profileFor(profileName).label}</span>`;
  }

  // Every visible seat always shows a real person immediately -- no more
  // "random at deal time" placeholder state. Called whenever a seat becomes
  // visible with nothing assigned yet (initial load, or a freshly added "+"
  // seat) so there's never a gap to render.
  function ensureSeatFilled(seatIndex) {
    if (seatAssignments[seatIndex]) return;
    const takenElsewhere = seatAssignments.filter((id, i) => id && i !== seatIndex);
    seatAssignments[seatIndex] = TablePeople.randomUnused(takenElsewhere).id;
  }

  function renderSetupSeats() {
    for (let i = 0; i < activeAiSeatCount; i++) ensureSeatFilled(i);
    saveSeatAssignments();

    const boxes = [];
    for (let i = 0; i < activeAiSeatCount; i++) {
      const person = TablePeople.getById(seatAssignments[i]);
      const canRemove = activeAiSeatCount > MIN_AI_SEATS;
      boxes.push(`
        <div class="seat-box seat-box-v2" data-choose-seat="${i}" title="${person.name} — ${person.archetypeLabel}. Click to swap regular.">
          ${canRemove ? `<button type="button" class="seat-box-remove" data-remove-seat="${i}" title="Remove Seat ${i + 2}">×</button>` : ""}
          <div class="seat-box-seatnum">SEAT ${i + 2}</div>
          ${Avatar.render(person.avatar, 68)}
          <div class="seat-box-archetype">${person.archetypeLabel.toUpperCase()}</div>
          <div class="seat-box-name">${person.name} <span class="pronoun-tag">${person.pronouns}</span></div>
          ${playStyleBadge(person.archetypeId)}
          <div class="seat-box-oneliner">&ldquo;${person.oneLiner}&rdquo;</div>
        </div>
      `);
    }
    if (activeAiSeatCount < MAX_AI_SEATS) {
      boxes.push(`
        <button type="button" class="seat-box seat-box-add" data-add-seat title="Add another AI regular to the table">
          <span class="add-seat-plus">+</span>
          <span class="add-seat-label">Add Seat (${activeAiSeatCount + 1}/7 AI)</span>
        </button>
      `);
    }
    el.setupSeatBoxes.innerHTML = boxes.join("");
  }

  function renderRosterGrid() {
    const allMatches = TablePeople.filter(rosterFilters);
    const takenElsewhere = new Set(seatAssignments.filter((id, i) => id && i !== rosterPickingSeatIndex));
    const available = allMatches.filter((p) => !takenElsewhere.has(p.id));
    const taken = allMatches.filter((p) => takenElsewhere.has(p.id));
    const ordered = available.concat(taken);

    el.rosterCount.textContent = `${available.length} of ${allMatches.length} shown available (${taken.length} already seated)`;

    el.rosterGrid.innerHTML = ordered
      .map((p) => {
        const disabled = takenElsewhere.has(p.id);
        return `
          <button type="button" class="roster-card" data-pick-person="${p.id}" ${disabled ? "disabled" : ""}>
            ${Avatar.render(p.avatar, 56)}
            <div class="roster-card-name">${p.name} <span class="pronoun-tag">${p.pronouns}</span></div>
            <div class="roster-card-archetype">${p.archetypeLabel}</div>
            ${playStyleBadge(p.archetypeId)}
            <div class="roster-card-oneliner">${p.oneLiner}</div>
            ${disabled ? '<div class="roster-card-taken">Already seated</div>' : ""}
          </button>
        `;
      })
      .join("");
    if (!ordered.length) el.rosterGrid.innerHTML = `<div>No one matches those filters.</div>`;
  }

  function populateRosterFilterOptions() {
    const options = TablePeople.archetypeList()
      .map((a) => `<option value="${a.id}">${a.label}</option>`)
      .join("");
    el.rosterArchetypeFilter.innerHTML = `<option value="">Any archetype</option>${options}`;
  }

  function openRosterModal(seatIndex) {
    rosterPickingSeatIndex = seatIndex;
    el.rosterModalTitle.textContent = `Choose a player — Seat ${seatIndex + 2}`;
    el.rosterArchetypeFilter.value = rosterFilters.archetypeId;
    el.rosterPronounFilter.value = rosterFilters.pronouns;
    el.rosterSearch.value = rosterFilters.search;
    renderRosterGrid();
    el.rosterModal.hidden = false;
    // Focus the search box only with a real keyboard. On a touch screen,
    // focusing it pops the on-screen keyboard over half the roster before
    // the player has even looked at it (seen on an Android emulator).
    const touchOnly = window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    if (!touchOnly) el.rosterSearch.focus();
  }

  function closeRosterModal() {
    el.rosterModal.hidden = true;
    rosterPickingSeatIndex = null;
  }

  function money(dollars) {
    // Matches the exit modal's own sign convention ("-$3.50", not the
    // plain-toFixed "$-3.50" this used to produce) -- a real
    // inconsistency caught by live design review, not guessed at.
    return dollars < 0 ? `-$${Math.abs(dollars).toFixed(2)}` : `$${dollars.toFixed(2)}`;
  }

  const LOW_CHIPS_DOLLARS = 5; // "about to run out" threshold for showing the rebuy button

  function familyModuleFor(gameId) {
    const entry = GameRegistry.get(gameId);
    if (!entry) return TableUIMidnightBaseball;
    if (entry.uiFamily === "stud") return TableUIStud;
    if (entry.uiFamily === "mexicanSweat") return TableUIMexicanSweat;
    if (entry.uiFamily === "communityStud") return TableUICommunityStud;
    if (entry.uiFamily === "guts") return TableUIGuts;
    if (entry.uiFamily === "wildInYourHand") return TableUIWildInYourHand;
    if (entry.uiFamily === "holdem") return TableUIHoldem;
    if (entry.uiFamily === "pressYourLuck") return TableUIPressYourLuck;
    if (entry.uiFamily === "threeThirtyThree") return TableUI333;
    if (entry.uiFamily === "aceyDucey") return TableUIAceyDucey;
    if (entry.uiFamily === "blindMansBluff") return TableUIBlindMansBluff;
    if (entry.uiFamily === "gameOfLife") return TableUIGameOfLife;
    if (entry.uiFamily === "drawPoker") return TableUIDrawPoker;
    if (entry.uiFamily === "anaconda") return TableUIAnaconda;
    return TableUIMidnightBaseball;
  }

  // Maps table/'s per-game registry ids to app/'s rules-page ids, so the
  // in-game "Rules" link can open the matching detail view in the other
  // (independent, no-shared-code) app. The four hold'em variants all share
  // ONE combined app/ entry (matching games.md's single combined heading),
  // unlike every other game here which gets its own.
  const RULES_PAGE_ID_BY_GAME = {
    midnightBaseball: "midnight-baseball",
    daytimeBaseball: "daytime-baseball",
    rainyDayBaseball: "rainy-day-baseball",
    freeEnterprise: "free-enterprise",
    followTheQueen: "follow-the-queen",
    sevenAndWhatMakesIt: "seven-and-what-makes-it",
    goodBadUgly: "good-bad-ugly",
    mexicanSweat: "mexican-sweat",
    cincinnati: "cincinnati",
    crissCross: "criss-cross",
    deeperDoubleScrew: "deeper-double-screw",
    threeBuyFive: "3-buy-5-5-buy-5",
    fourTwoTwo: "four-two-two",
    threeFiveSeven: "3-5-7-guts",
    wildInYourHand: "wild-in-your-hand",
    omaha: "omaha-seattle-boise-jersey-holdem",
    seattle: "omaha-seattle-boise-jersey-holdem",
    boise: "omaha-seattle-boise-jersey-holdem",
    jerseyHoldem: "omaha-seattle-boise-jersey-holdem",
    fiveFiveTwentyOne: "5-5-21",
    sevenTwentySeven: "7-27",
    threeThirtyThree: "3-33",
    aceyDucey: "acey-ducey",
    blindMansBluff: "blind-mans-bluff",
    gameOfLife: "game-of-life",
    pairOfJacksTripsToWin: "pair-of-jacks-trips-to-win",
    anaconda: "anaconda",
  };

  // Looks up the matching app/games-data.js entry (icon, category, the
  // dealer's-read-aloud `script`) for a table/ game id, via the same
  // id-mapping the "Rules" link already uses -- app/ and table/ share no
  // code, but games-data.js is just a plain data file, loaded the same
  // deliberate-exception way the Rules link already reaches into app/.
  function gameDataFor(tableGameId) {
    const appId = RULES_PAGE_ID_BY_GAME[tableGameId];
    if (!appId || typeof GAMES === "undefined") return null;
    return GAMES.find((g) => g.id === appId) || null;
  }

  // The four hold'em variants' one combined games-data.js entry needs a
  // reverse lookup (table game id -> which of its script array entries is
  // actually THIS game) -- RULES_PAGE_ID_BY_GAME above only maps forward
  // (every one of the 4 ids -> the same shared app id).
  const HOLDEM_VARIANT_SCRIPT_LABEL_BY_GAME = {
    omaha: "Omaha",
    seattle: "Seattle",
    boise: "Boise",
    jerseyHoldem: "Jersey Hold'em",
  };

  // Every entry's `script` is a plain string EXCEPT the combined
  // Omaha/Seattle/Boise/Jersey Hold'em entry, whose one games-data.js
  // record covers 4 variants at once -- there it's an array of
  // {label, text} instead, one per variant (plus a hi-lo add-on). Shown in
  // full, this dumped every OTHER hold'em variant's instructions into the
  // box too regardless of which one was actually being played (reported
  // directly: "didn't want all the Texas Hold'em games... definitely saw
  // it there") -- now filtered down to just the matching variant's own
  // part, plus the always-relevant hi-lo add-on note. Shared by the
  // in-game "how to describe it" box and the game-selected transition
  // screen so both render dealer-script text identically.
  function scriptHtml(data, tableGameId) {
    if (!data) return "";
    if (Array.isArray(data.script)) {
      const wantedLabel = HOLDEM_VARIANT_SCRIPT_LABEL_BY_GAME[tableGameId];
      const parts = wantedLabel ? data.script.filter((part) => part.label === wantedLabel || part.label === "If hi-lo is on, add") : data.script;
      return parts.map((part) => `<p><strong>${part.label}:</strong> ${part.text}</p>`).join("");
    }
    return `<p>${data.script || "No dealer script written for this game yet."}</p>`;
  }

  // Collapsed by default, toggled open by clicking the "i" button next to
  // the game name (2026-08-29 -- previously always-expanded, deliberately
  // left undecided at the time). Reset to collapsed the moment the active
  // game actually changes, so a new game doesn't inherit the last one's
  // open/closed state.
  let gameScriptExpanded = false;
  let lastBannerGameId = undefined;

  // Reads the CURRENTLY ACTIVE value for one variantOptions key, for
  // whatever hand is live right now -- most families merge dealer's-choice
  // variantChoices straight into state.gameConfig (applyVariants), so
  // state.gameConfig[key] is authoritative there; the 3 families with no
  // gameConfig object of their own (Anaconda, Game of Life, Pair of Jacks
  // draw poker) expose the raw variantChoices object directly instead (see
  // each session-*.js's getViewState).
  function activeVariantValue(gvs, key) {
    if (gvs.state && gvs.state.gameConfig && key in gvs.state.gameConfig) return gvs.state.gameConfig[key];
    if (gvs.variantChoices) return gvs.variantChoices[key];
    return undefined;
  }

  // Populates the in-game info box's "what's actually in play this hand"
  // section (2026-08-31, per the user's request that variant choices not
  // just be silently "known" -- the game-selected transition screen
  // already surfaces them via variantSummaryLines; this reuses the same
  // describeVariantChoice lookup against the LIVE hand's resolved values
  // instead of a picker-time choice).
  function renderGameScriptVariants(entry, gvs) {
    if (!entry || !entry.variantOptions || !entry.variantOptions.length || !gvs || !gvs.state) {
      el.gameScriptVariants.innerHTML = "";
      return;
    }
    const lines = entry.variantOptions.map((opt) => `<div><strong>${opt.label}:</strong> ${describeVariantChoice(opt, activeVariantValue(gvs, opt.key))}</div>`);
    el.gameScriptVariants.innerHTML = lines.join("");
  }

  function renderGameBanner(vs) {
    const entry = GameRegistry.get(vs.activeGameId);
    el.gameNameDisplay.textContent = entry ? entry.name : "";
    if (vs.activeGameId !== lastBannerGameId) {
      lastBannerGameId = vs.activeGameId;
      gameScriptExpanded = false;
    }
    const rulesId = RULES_PAGE_ID_BY_GAME[vs.activeGameId];
    if (rulesId) {
      const prefix = (typeof window !== "undefined" && window.CARDNIGHT_ASSETS_PREFIX) || "";
      el.rulesLink.href = `${prefix}../app/index.html#/game/${rulesId}`;
      el.rulesLink.hidden = false;
    } else {
      el.rulesLink.hidden = true;
    }

    const data = entry ? gameDataFor(vs.activeGameId) : null;
    if (typeof TableFX !== "undefined" && typeof TableFX.getGameEmblemSvg === "function") {
      el.gameIconDisplay.innerHTML = TableFX.getGameEmblemSvg(vs.activeGameId, 38);
    } else {
      el.gameIconDisplay.textContent = data ? data.icon : "";
    }
    // The title itself is the toggle now (no separate (i) button -- see
    // the 2026-11-23 header redesign below), so there's no dedicated
    // element to hide when a game has no script; just gate the toggle's
    // own interactivity on whether there's anything to show.
    el.gameBarIdentity.disabled = !data;
    if (data) {
      el.gameScriptBody.innerHTML = scriptHtml(data, vs.activeGameId);
    }
    renderGameScriptVariants(entry, vs.orchestratorViewState);
    el.gameBarIdentity.setAttribute("aria-expanded", String(gameScriptExpanded));
    el.gameScriptDetails.hidden = !data || !gameScriptExpanded;
  }

  function renderHeader(vs) {
    renderGameBanner(vs);
    const human = vs.players.find((p) => p.id === vs.humanId);
    const gvs = vs.orchestratorViewState;
    // Once a hand's complete, several games zero out state.pot right after
    // payout (it's been awarded, not vanished) -- potAtShowdown, where a game
    // tracks it, is what was actually won/carried. Games that never zero the
    // pot at completion (stud, community stud, Mexican Sweat, Midnight
    // Baseball, Acey Ducey) don't set this field, so this falls back to the
    // always-accurate live state.pot for them.
    const potChips = gvs && gvs.state && gvs.state.status === "complete" && typeof gvs.state.potAtShowdown === "number" ? gvs.state.potAtShowdown : gvs && gvs.state ? gvs.state.pot : null;
    // The "Pot" label now lives in its own #pot-hero-label element, so this
    // is just the dollar figure -- avoids "Pot: Pot $4.50" once stacked.
    el.potDisplay.textContent = potChips != null ? money(ChipEconomy.chipsToDollars(potChips)) : "—";
    const rebuyRoom = human.wallet.isTracked ? vs.settings.rebuyCapDollars - ChipEconomy.totalRebuysDollars(human.wallet) : 0;
    el.rebuyBtn.disabled = rebuyRoom < ChipEconomy.BUY_IN_INCREMENT_DOLLARS;
    let needsChipsForAction = false;
    if (TableNight.orchestrator && typeof TableNight.orchestrator.canDealNextHand === "function" && (!gvs || !gvs.state || gvs.state.status === "complete")) {
      if (!TableNight.orchestrator.canDealNextHand()) needsChipsForAction = true;
    }
    if (gvs && gvs.state && gvs.state.bettingRound) {
      const br = gvs.state.bettingRound;
      const toCallChips = Math.max(0, br.currentBetChips - ((br.committed && br.committed[human.id]) || 0));
      const raiseStepChips = ChipEconomy.dollarsToChips(gvs.state.raiseIncrementDollars || vs.settings.raiseIncrementDollars || 0.25);
      if (human.wallet.chips < toCallChips + raiseStepChips) needsChipsForAction = true;
    }
    el.rebuyBtn.hidden = ChipEconomy.chipsToDollars(human.wallet.chips) > LOW_CHIPS_DOLLARS && !needsChipsForAction;
    // Only between hands -- switching games mid-hand would abandon the
    // outgoing orchestrator's still-running async turn loop (AI actions on
    // a sleep-based delay) rather than cleanly stopping it, letting a
    // stale hand-completion race with the new game.
    const canSwitchGames = !gvs || !gvs.state || gvs.state.status === "complete";
    el.changeGameBtn.disabled = !canSwitchGames;
  }

  // state.log itself resets every single hand (each createHandState/
  // createRoundState starts a fresh array), so there's no durable place in
  // it to remember what the dealer actually chose for this game -- the
  // in-game info box already shows that (renderGameScriptVariants), but
  // it's collapsed by default and easy to miss. Reusing the exact same
  // describeVariantChoice/activeVariantValue lookup here, computed fresh
  // every render rather than ever written into state.log, means these
  // lines can't go stale across a redeal the way a one-time logged line
  // would.
  function renderDealerChoiceLogLines(vs, gvs) {
    const entry = GameRegistry.get(vs.activeGameId);
    if (!entry || !entry.variantOptions || !entry.variantOptions.length) return "";
    return entry.variantOptions
      .map(
        (opt) =>
          `<div class="log-line log-line-dealer-choice"><strong>Dealer's choice — ${opt.label}:</strong> ${describeVariantChoice(opt, activeVariantValue(gvs, opt.key))}</div>`
      )
      .join("");
  }

  function renderLog(vs, gvs) {
    if (!gvs || !gvs.state) {
      el.logFeed.innerHTML = "";
      return;
    }
    el.logFeed.innerHTML =
      renderDealerChoiceLogLines(vs, gvs) +
      gvs.state.log
        .slice(-30)
        .map((line) => `<div class="log-line">${line}</div>`)
        .join("");
    el.logFeed.scrollTop = el.logFeed.scrollHeight;
  }

  function renderHistory(vs) {
    renderLifetimeSummary(vs);
    if (!vs.history.days.length) {
      el.historyList.innerHTML = `<div>No history yet.</div>`;
      return;
    }
    el.historyList.innerHTML = `
      <div class="table-scroll-wrap">
      <table>
        <thead><tr><th>Date</th><th>Bought in</th><th>Cash out / current</th><th>Net</th><th>Hands</th></tr></thead>
        <tbody>
          ${vs.history.days
            .map((d) => {
              const boughtIn = d.initialBuyInDollars + d.rebuys.reduce((s, r) => s + r.dollars, 0);
              const cashLabel = d.cashedOutDollars != null ? money(d.cashedOutDollars) : `${money(d.currentChipsDollars)} (in progress)`;
              const netClass = d.net > 0 ? "net-positive" : d.net < 0 ? "net-negative" : "";
              return `<tr><td>${d.date}</td><td>${money(boughtIn)}</td><td>${cashLabel}</td><td class="${netClass}">${money(d.net)}</td><td>${d.handsPlayed}</td></tr>`;
            })
            .join("")}
        </tbody>
      </table>
      </div>
    `;
  }

  // The lifetime strip a live design review flagged as the single biggest
  // missing piece: "am I up or down overall?" shouldn't require adding up
  // every row by hand. Purely a presentation of HistoryStore.lifetimeSummary
  // -- no new persistence, so it can't drift from the rows below it.
  function renderLifetimeSummary(vs) {
    if (!el.lifetimeSummary) return;
    const s = HistoryStore.lifetimeSummary(vs.history);
    if (!s.nightsPlayed) {
      el.lifetimeSummary.innerHTML = "";
      return;
    }
    const netClass = s.totalNet > 0 ? "net-positive" : s.totalNet < 0 ? "net-negative" : "";
    const nightsLabel = s.nightsPlayed === 1 ? "1 night" : `${s.nightsPlayed} nights`;
    const winRateHtml =
      s.winRatePct != null
        ? `<div class="lifetime-stat"><div class="lifetime-stat-value">${s.winRatePct}%</div><div class="lifetime-stat-label">Winning nights (${s.winningNights}/${s.settledNights})</div></div>`
        : "";
    const bestHtml = s.bestNight
      ? `<div class="lifetime-stat"><div class="lifetime-stat-value net-positive">${money(s.bestNight.net)}</div><div class="lifetime-stat-label">Best night (${s.bestNight.date})</div></div>`
      : "";
    const worstHtml = s.worstNight
      ? `<div class="lifetime-stat"><div class="lifetime-stat-value ${s.worstNight.net < 0 ? "net-negative" : ""}">${money(s.worstNight.net)}</div><div class="lifetime-stat-label">Worst night (${s.worstNight.date})</div></div>`
      : "";
    el.lifetimeSummary.innerHTML = `
      <div class="lifetime-stat">
        <div class="lifetime-stat-value ${netClass}">${money(s.totalNet)}</div>
        <div class="lifetime-stat-label">Lifetime net &middot; ${nightsLabel}</div>
      </div>
      ${winRateHtml}
      ${bestHtml}
      ${worstHtml}
    `;
  }

  function renderRegulars(vs) {
    const regulars = HistoryStore.regularsSummary(vs.history);
    if (!regulars.length) {
      el.regularsList.innerHTML = `<div>No opponents recorded yet.</div>`;
      return;
    }
    el.regularsList.innerHTML = `
      <div class="table-scroll-wrap">
      <table>
        <thead><tr><th>Name</th><th>Archetype</th><th>Sessions</th><th>Hands won</th><th>Net</th><th>Last played</th></tr></thead>
        <tbody>
          ${regulars
            .map((r) => {
              const netClass = r.netDollars > 0 ? "net-positive" : r.netDollars < 0 ? "net-negative" : "";
              return `<tr><td>${r.name}</td><td>${r.archetypeLabel}</td><td>${r.sessionsPlayed}</td><td>${r.handsWon}</td><td class="${netClass}">${money(r.netDollars)}</td><td>${r.lastPlayedDate}</td></tr>`;
            })
            .join("")}
        </tbody>
      </table>
      </div>
    `;
  }

  // One shared, anonymous fan of face-down cards -- nobody knows in advance
  // which position holds which card, so picking one is a genuine choice
  // (2026-08-29 redesign, at the user's request: the old layout pre-bound
  // each face-down card to a specific seat's name before it was ever
  // clicked, which read as trusting a secret pre-assignment rather than an
  // actual cut). The human can claim any open slot whenever they like; AI
  // seats claim a random remaining slot on their own pace, in random order
  // (see maybeAutoRevealCutForDeal) -- not turn-by-turn by seat. Results
  // (who drew what) populate a list below the fan as each seat claims a
  // slot. A tie redeals a fresh anonymous fan to just the tied seats,
  // flagged with a small notice above it.
  function renderCutForDeal(vs) {
    const state = vs.cutForDealState;
    const round = state.currentRound;
    const eligiblePlayers = state.eligibleSeatIds.map((seatId) => vs.players.find((p) => p.id === seatId));
    const humanAlreadyClaimed = round.some((e) => e.seatId === vs.humanId);
    const tieNotice =
      state.tieBreakInProgress && state.status !== "complete"
        ? `<div class="cutfordeal-tie-notice">Tied — cutting again among: ${eligiblePlayers.map((p) => p.name).join(", ")}</div>`
        : "";
    const fanMarkup = round
      .map((entry) => {
        if (entry.revealed) {
          const red = entry.card.suit === "H" || entry.card.suit === "D";
          return `<div class="card ${red ? "card-red" : "card-black"}">${Deck.cardFaceHtml(entry.card)}</div>`;
        }
        if (state.status !== "complete" && !humanAlreadyClaimed) {
          return `<div class="card card-back cutfordeal-clickable" data-cutfordeal-slot="${entry.slotIndex}"></div>`;
        }
        return `<div class="card card-back"></div>`;
      })
      .join("");
    const resultsMarkup = eligiblePlayers
      .map((player) => {
        const entry = round.find((e) => e.seatId === player.id);
        const drawn = entry ? `<div class="card ${entry.card.suit === "H" || entry.card.suit === "D" ? "card-red" : "card-black"}">${Deck.cardFaceHtml(entry.card)}</div>` : `<div class="cutfordeal-waiting">…</div>`;
        const avatarThumb = !player.isHuman && player.avatarSpec ? Avatar.render(player.avatarSpec, 44) : "";
        const isHighWinner = state.status === "complete" && state.winnerSeatId === player.id;
        return `
          <div class="cutfordeal-result-row ${isHighWinner ? "cutfordeal-row-winner" : ""}">
            <div class="cutfordeal-seat-identity">
              ${avatarThumb}
              <div class="cutfordeal-seat-name">${player.name}${player.isHuman ? " (you)" : ""}${isHighWinner ? ' <span class="cut-crown-badge">👑 DEALER</span>' : ""}</div>
            </div>
            ${drawn}
          </div>
        `;
      })
      .join("");
    el.cutForDealDraws.innerHTML = `
      ${tieNotice}
      <div class="cutfordeal-fan">${fanMarkup}</div>
      <div class="cutfordeal-results">${resultsMarkup}</div>
    `;
    if (state.status === "complete") {
      const winner = vs.players.find((p) => p.id === state.winnerSeatId);
      el.cutForDealWinner.innerHTML = `<strong>${winner.name}</strong> has the high card and picks the first game!`;
      el.cutForDealContinueBtn.hidden = false;
    } else {
      el.cutForDealWinner.innerHTML = "";
      el.cutForDealContinueBtn.hidden = true;
    }
  }

  // AI seats claim a random remaining slot on a steady pace regardless of
  // whether the human's claimed theirs yet, in random order rather than a
  // fixed seat sequence; once only the human is left with a slot still to
  // claim, this just stops and waits for their click.
  function maybeAutoRevealCutForDeal(vs) {
    if (cutForDealAutoTimer) return;
    const state = vs.cutForDealState;
    const claimedSeatIds = new Set(state.currentRound.filter((e) => e.seatId != null).map((e) => e.seatId));
    const waitingAiSeatIds = state.eligibleSeatIds.filter((seatId) => seatId !== vs.humanId && !claimedSeatIds.has(seatId));
    if (!waitingAiSeatIds.length) return;
    const nextSeatId = waitingAiSeatIds[Math.floor(Math.random() * waitingAiSeatIds.length)];
    cutForDealAutoTimer = setTimeout(() => {
      cutForDealAutoTimer = null;
      TableNight.autoClaimCutForDealSlot(nextSeatId);
    }, 600);
  }

  function gameCardsMarkup(gameList) {
    const useSvgEmblem = typeof TableFX !== "undefined" && typeof TableFX.getGameEmblemSvg === "function";
    return gameList
      .map((g) => {
        const data = gameDataFor(g.id);
        const iconMarkup = useSvgEmblem ? TableFX.getGameEmblemSvg(g.id, 60) : (data ? data.icon : "🎴");
        const category = data ? data.category : "";
        return `
          <button type="button" class="game-pick-card" data-pick-game="${g.id}">
            <span class="game-pick-icon">${iconMarkup}</span>
            <span class="game-pick-name">${g.name}</span>
            ${category ? `<span class="game-pick-category">${category}</span>` : ""}
          </button>
        `;
      })
      .join("");
  }

  // Jump mode reuses the exact same card-grid picker as the real in-fiction
  // flow below, just without caring whose turn it actually is to pick --
  // a debug/testing shortcut, usable anytime (including mid-hand, which
  // abandons/resets whatever was in progress), not part of the normal
  // cut-for-deal/rotation ceremony.
  function describeVariantChoice(opt, value) {
    const chosen = opt.choices.find((c) => c.value === value);
    return chosen ? chosen.label : String(value);
  }

  // The variant-choice form for one game -- a radio group per option,
  // pre-selected to that option's default, plus Deal/Back buttons. Shown in
  // place of the game grid once a human picker clicks a game that has
  // variantOptions; a game with none skips straight to chooseNextGame
  // instead (see the picker-menu click handler).
  function variantFormMarkup(entry, playerCount) {
    const groups = entry.variantOptions
      .map(
        (opt) => `
          <fieldset class="variant-option-group">
            <legend>${opt.label}</legend>
            ${opt.choices
              .map((c, i) => {
                // Same fit-check this options form shares with the rich
                // picker in table-fx.js -- a choice that can't fit
                // tonight's table (e.g. Deeper Double Screw / 3-5-7
                // Guts's dummy hand) is disabled outright rather than
                // silently no-op'ing once the hand actually deals.
                const fits = !c.fitsPlayerCount || playerCount == null || c.fitsPlayerCount(playerCount);
                const label = fits ? c.label : c.unfitLabel || c.label;
                return `
                  <label class="variant-choice-label">
                    <input type="radio" name="variant-${opt.key}" value="${i}" ${c.value === opt.default ? "checked" : ""} ${fits ? "" : "disabled"} />
                    ${label}
                  </label>
                `;
              })
              .join("")}
          </fieldset>
        `
      )
      .join("");
    return `
      <div class="variant-form" data-variant-game="${entry.id}">
        <h3>${entry.name} — dealer's choice</h3>
        ${groups}
        <button type="button" data-deal-with-variants>Deal!</button>
        <button type="button" data-variant-back>&larr; Back</button>
      </div>
    `;
  }

  function readVariantFormChoices(entry) {
    const choices = {};
    for (const opt of entry.variantOptions) {
      const checked = el.pickerMenu.querySelector(`input[name="variant-${opt.key}"]:checked`);
      choices[opt.key] = checked ? opt.choices[Number(checked.value)].value : opt.default;
    }
    return choices;
  }

  function variantSummaryLines(entry, variantChoices) {
    return (entry.variantOptions || []).map((opt) => `${opt.label}: ${describeVariantChoice(opt, variantChoices[opt.key])}`);
  }

  // The transition screen shown once a game (+ variants) is actually
  // decided -- by an AI picker, or by the human finishing the grid/variant
  // flow -- before the table itself appears. Doubles as an instructions
  // screen: the same dealer-script text the in-game info box shows, so a
  // game nobody's played in a while gets a refresher right when it matters
  // instead of only being one click away mid-hand.
  function renderConfirmScreen(entry, variantChoices, isAi, quip) {
    const data = gameDataFor(entry.id);
    const useSvgEmblem = typeof TableFX !== "undefined" && typeof TableFX.getGameEmblemSvg === "function";
    const iconMarkup = useSvgEmblem ? TableFX.getGameEmblemSvg(entry.id, 84) : (data ? data.icon : "🎴");
    const lines = variantSummaryLines(entry, variantChoices);
    el.pickerHeading.textContent = "Game selected";
    el.pickerMenu.innerHTML = `
      <div class="confirm-screen">
        <div class="game-pick-icon confirm-emblem-hero">${iconMarkup}</div>
        <div class="confirm-headline">${isAi ? `The dealer calls <strong>${entry.name}</strong>!` : `You called <strong>${entry.name}</strong>!`}</div>
        ${quip ? `<div class="confirm-dealer-quip">${quip.personName}: &ldquo;${quip.text}&rdquo;</div>` : ""}
        ${lines.length ? `<ul class="confirm-variant-lines">${lines.map((l) => `<li>${l}</li>`).join("")}</ul>` : ""}
        <div class="confirm-instructions">${scriptHtml(data, entry.id)}</div>
        <div class="confirm-actions">
          <button type="button" class="btn-action-fold" data-fx-exit-main>🏠 Main Screen / Exit</button>
          ${isAi ? `<button type="button" class="btn-action-call" data-confirm-override>🔄 Pick Different Game</button>` : `<button type="button" class="btn-action-call" data-confirm-back>&larr; Back to Vault</button>`}
          <button type="button" class="btn-action-deal" data-confirm-continue>Sit &amp; Deal ${entry.name} &rarr;</button>
        </div>
      </div>
    `;
  }

  function renderPicker(vs) {
    if (
      typeof TableFX !== "undefined" &&
      typeof TableFX.renderRichPicker === "function"
    ) {
      const handled = TableFX.renderRichPicker(el, vs, {
        pendingConfirm,
        pendingVariantGameId,
        humanOverridePick,
        gameDataFor,
        scriptHtml,
        variantSummaryLines,
        rerender: () => render(TableNight.getViewState()),
        onPreviewConfirm: (entry, variantChoices) => {
          pendingVariantGameId = null;
          humanOverridePick = false;
          pendingConfirm = { entry, variantChoices, isAi: false };
          render(TableNight.getViewState());
        },
        onCallGameNow: (gameId, variantChoices) => {
          pendingVariantGameId = null;
          pendingConfirm = null;
          humanOverridePick = false;
          TableNight.chooseNextGame(gameId, variantChoices);
          showView("table");
        },
      });
      if (handled) return;
    }

    if (pendingConfirm) {
      renderConfirmScreen(pendingConfirm.entry, pendingConfirm.variantChoices, pendingConfirm.isAi, pendingConfirm.quip);
      if (typeof TableFX !== "undefined" && typeof TableFX.enhancePickerMenu === "function") TableFX.enhancePickerMenu(el.pickerMenu, false);
      return;
    }

    if (pendingVariantGameId) {
      const entry = GameRegistry.get(pendingVariantGameId);
      el.pickerHeading.textContent = "Pick the next game";
      el.pickerMenu.innerHTML = variantFormMarkup(entry, vs && vs.players ? vs.players.length : null);
      if (typeof TableFX !== "undefined" && typeof TableFX.enhancePickerMenu === "function") TableFX.enhancePickerMenu(el.pickerMenu, false);
      return;
    }

    const picker = vs.players.find((p) => p.id === vs.currentPickerSeatId);
    if (picker.isHuman || humanOverridePick) {
      el.pickerHeading.textContent = "Pick the next game";
      el.pickerMenu.innerHTML = gameCardsMarkup(vs.gameList);
      if (typeof TableFX !== "undefined" && typeof TableFX.enhancePickerMenu === "function") TableFX.enhancePickerMenu(el.pickerMenu, true);
    } else {
      el.pickerHeading.textContent = `${picker.name} is picking the next game...`;
      const avatarHtml = picker.avatarSpec ? Avatar.render(picker.avatarSpec, 68) : "";
      el.pickerMenu.innerHTML = `<div class="picker-waiting">${avatarHtml}<div>Waiting for <strong>${picker.name}</strong> to choose from the vault&hellip;</div><div class="picker-waiting-actions"><button type="button" class="btn-action-fold" data-fx-exit-main>🏠 Main Screen / Exit</button></div></div>`;
      if (typeof TableFX !== "undefined" && typeof TableFX.enhancePickerMenu === "function") TableFX.enhancePickerMenu(el.pickerMenu, false);
    }
  }

  // Gated on actually being on the picker screen -- not just on the data
  // state being ready for it. Cut-for-deal resolving and the picker screen
  // being VISITED are two different moments now that the reveal is
  // interactive (the player might still be looking at the cut-for-deal
  // winner announcement, not yet having clicked "Continue"); starting this
  // timer the instant the data was ready (the old, pre-interactive
  // behavior) could silently auto-pick and yank the view to the table
  // before the player ever saw the picker screen at all.
  function maybeAutoPickForAI() {
    if (currentView !== "picker" || pendingConfirm || humanOverridePick || TableNight.currentPickerIsHuman() || autoPickTimer) return;
    autoPickTimer = setTimeout(() => {
      autoPickTimer = null;
      // Stays on the picker screen showing the game-selected/instructions
      // screen until the human clicks "Continue" -- see renderPicker's
      // pendingConfirm branch and the data-confirm-continue handler below.
      const { choice, variantChoices, quip } = TableNight.autoPickForAI();
      pendingConfirm = { entry: choice, variantChoices, isAi: true, quip };
      render(TableNight.getViewState());
    }, 900);
  }

  // In "dealersChoice" mode (the default), a completed hand doesn't just
  // offer to deal another hand of the same game -- the next dealer (the
  // rotated picker) picks fresh, same as clicking "Change game" today.
  // Every table-ui-<family>.js's renderActionPanel uses the same
  // #deal-next-hand-btn id when a next hand CAN be dealt (hand complete,
  // player has chips) -- swap just that button for one that hands off to
  // the picker instead, rather than touching all 14 family files. Left
  // alone in "continuous" mode (the old always-on behavior): pick once,
  // keep dealing the same game via "Deal next hand" until "Change game".
  function maybeSwapForNextDealerPick(el, vs) {
    if (vs.dealMode !== "dealersChoice" && vs.dealMode !== "humanChoice") return;
    // When a hand ends with a pot that carries forward into another round of
    // the SAME game — such as a Rainy Day Baseball rain-out (`rainedOut`),
    // an unfinished Guts / Wild in Your Hand pot-match cycle (`cycleComplete === false`),
    // or Pair of Jacks Trips to Win when nobody reached Trips-or-better —
    // keep `#deal-next-hand-btn` so the game continues for another round
    // with the next dealer in the cycle before picking another game.
    const gvs = vs.orchestratorViewState;
    if (gvs && gvs.state) {
      if (gvs.state.rainedOut) return;
      if (gvs.state.cycleComplete === false) return;
      if (vs.activeGameId === "pairOfJacksTripsToWin" && gvs.state.pot > 0) return;
    }
    const dealBtn = el.actionPanel.querySelector("#deal-next-hand-btn");
    if (!dealBtn) return;
    const label = vs.dealMode === "humanChoice" ? "Pick the next game →" : "Next dealer picks the game →";
    dealBtn.outerHTML = `<button data-pick-next-game>${label}</button>`;
  }

  function inlineRebuyButtonMarkup(vs) {
    const amount = ChipEconomy.BUY_IN_INCREMENT_DOLLARS;
    if (TableNight.canRebuy(amount)) {
      return `<button type="button" class="btn-action-deal btn-rebuy-inline" data-rebuy-inline>💰 Buy More Chips (+${money(amount)})</button>`;
    }
    return `<span class="rebuy-cap-notice">⚠️ Rebuy cap ($${vs.settings.rebuyCapDollars}) reached</span>`;
  }

  // Central affordability guard across all 27 games:
  // Ensures that whenever the human player cannot cover a bet, ante/blind,
  // card purchase, or row fee, they cannot call or raise for $0 — their
  // options are strictly Fold/Pass or Buy More Chips (+$20.00).
  function enforceAffordabilityInActionPanel(el, vs) {
    const gvs = vs.orchestratorViewState;
    if (!gvs || !el.actionPanel) return;
    const human = vs.players.find((p) => p.id === vs.humanId);
    if (!human) return;
    const humanChips = human.wallet.chips;
    const humanDollars = ChipEconomy.chipsToDollars(humanChips);

    // 1. Pre-deal or post-hand: check if player can afford the next hand's ante / big blind
    if (!gvs.state || gvs.state.status === "complete") {
      const canDeal = TableNight.orchestrator && typeof TableNight.orchestrator.canDealNextHand === "function"
        ? TableNight.orchestrator.canDealNextHand()
        : true;
      if (!canDeal) {
        const dealFirstBtn = el.actionPanel.querySelector("#deal-first-hand-btn");
        const dealNextBtn = el.actionPanel.querySelector("#deal-next-hand-btn");
        const pickNextBtn = el.actionPanel.querySelector("[data-pick-next-game]");
        if (dealFirstBtn) dealFirstBtn.remove();
        if (dealNextBtn) dealNextBtn.remove();
        if (!gvs.state) {
          el.actionPanel.innerHTML = `
            <div>⚠️ You need more chips (${money(humanDollars)} remaining) to cover the ante/blinds. Buy more chips or cash out:</div>
            ${inlineRebuyButtonMarkup(vs)}
            <button type="button" class="btn-action-fold deal-companion-btn" data-fx-exit-main>🏠 Cash Out / Exit</button>
          `;
        } else if (!el.actionPanel.querySelector("[data-rebuy-inline]")) {
          el.actionPanel.insertAdjacentHTML(
            "beforeend",
            `
              ${inlineRebuyButtonMarkup(vs)}
              <button type="button" class="btn-action-fold deal-companion-btn" data-fx-exit-main>🏠 Cash Out / Exit</button>
            `
          );
        }
      }
      return;
    }

    // 2. Active Betting Round (Hold'em, Stud, Community Stud, Midnight Baseball, Mexican Sweat, 5.5-21, 3-33, Blind Man's Bluff, Game of Life, Draw Poker, Anaconda)
    const callBtn = el.actionPanel.querySelector("[data-bet-call]");
    const foldBtn = el.actionPanel.querySelector("[data-bet-fold]");
    const raiseBtn = el.actionPanel.querySelector("[data-bet-raise]");
    if (gvs.state.bettingRound && (callBtn || foldBtn || raiseBtn)) {
      const br = gvs.state.bettingRound;
      const committedChips = (br.committed && br.committed[human.id]) || 0;
      const toCallChips = Math.max(0, br.currentBetChips - committedChips);
      const toCallDollars = ChipEconomy.chipsToDollars(toCallChips);
      const raiseStepDollars = gvs.state.raiseIncrementDollars || vs.settings.raiseIncrementDollars || 0.25;
      const raiseStepChips = ChipEconomy.dollarsToChips(raiseStepDollars);

      if (humanChips < toCallChips) {
        // Player CANNOT afford the call — options are strictly Fold or Buy More Chips!
        if (callBtn) callBtn.remove();
        if (raiseBtn) raiseBtn.remove();
        const promptDiv = el.actionPanel.querySelector("div");
        if (promptDiv) {
          promptDiv.innerHTML = `⚠️ Bet to call is <strong>${money(toCallDollars)}</strong>, but you have <strong>${money(humanDollars)}</strong>. Choose <strong>Fold</strong> or <strong>Buy More Chips</strong>:`;
        }
        if (!el.actionPanel.querySelector("[data-bet-fold]")) {
          el.actionPanel.insertAdjacentHTML("beforeend", `<button data-bet-fold class="btn-action-fold">Fold</button>`);
        }
        if (!el.actionPanel.querySelector("[data-rebuy-inline]")) {
          el.actionPanel.insertAdjacentHTML("beforeend", inlineRebuyButtonMarkup(vs));
        }
      } else if (humanChips < toCallChips + raiseStepChips) {
        // Player can afford to call/check, but CANNOT afford to raise without buying chips
        if (raiseBtn) raiseBtn.remove();
        if (TableNight.canRebuy(ChipEconomy.BUY_IN_INCREMENT_DOLLARS) && !el.actionPanel.querySelector("[data-rebuy-inline]")) {
          el.actionPanel.insertAdjacentHTML("beforeend", inlineRebuyButtonMarkup(vs));
        }
      }
      return;
    }

    // 3. Baseball family card-buy decisions (buy3 = $3, buy9 = $2, buy4 = $1)
    if (gvs.pending && (gvs.pending.kind === "buy3" || gvs.pending.kind === "buy9" || gvs.pending.kind === "buy4")) {
      const priceDollars = gvs.pending.kind === "buy3" ? 3 : gvs.pending.kind === "buy9" ? 2 : 1;
      const neededChips = ChipEconomy.dollarsToChips(priceDollars);
      if (humanChips < neededChips) {
        const buyYesBtn = el.actionPanel.querySelector("[data-buy-yes]");
        if (buyYesBtn) buyYesBtn.remove();
        const promptDiv = el.actionPanel.querySelector("div");
        if (promptDiv) {
          promptDiv.innerHTML += ` <strong>(Requires ${money(priceDollars)} — you have ${money(humanDollars)}; buy more chips or ${gvs.pending.kind === "buy3" ? "fold" : "pass"}.)</strong>`;
        }
        if (!el.actionPanel.querySelector("[data-rebuy-inline]")) {
          el.actionPanel.insertAdjacentHTML("beforeend", inlineRebuyButtonMarkup(vs));
        }
      }
      return;
    }

    // 4. Free Enterprise pile buy ($1/$2/$3 or doubled) & wipe ($1)
    if (gvs.pending && (gvs.pending.kind === "enterprisePile" || gvs.pending.kind === "enterprisePileAfterWipe")) {
      let anyUnaffordable = false;
      el.actionPanel.querySelectorAll("[data-enterprise-buy]").forEach((btn) => {
        const slotIdx = Number(btn.getAttribute("data-enterprise-buy"));
        const priceDollars = StudRules.currentEnterprisePriceDollars(gvs.state, slotIdx);
        if (humanChips < ChipEconomy.dollarsToChips(priceDollars)) {
          btn.remove();
          anyUnaffordable = true;
        }
      });
      const wipeBtn = el.actionPanel.querySelector("[data-enterprise-wipe]");
      if (wipeBtn && humanChips < ChipEconomy.dollarsToChips(1)) {
        wipeBtn.remove();
        anyUnaffordable = true;
      }
      if (anyUnaffordable && !el.actionPanel.querySelector("[data-rebuy-inline]")) {
        el.actionPanel.insertAdjacentHTML("beforeend", inlineRebuyButtonMarkup(vs));
      }
      return;
    }

    // 5. Wild in Your Hand pyramid row bet ($0.50)
    if (gvs.pending && gvs.pending.kind === "rowDecision") {
      const neededChips = ChipEconomy.dollarsToChips(gvs.state.rowBetDollars);
      if (humanChips < neededChips) {
        const rowPayBtn = el.actionPanel.querySelector("[data-row-pay]");
        if (rowPayBtn) rowPayBtn.remove();
        const promptDiv = el.actionPanel.querySelector("div");
        if (promptDiv) {
          promptDiv.innerHTML = `⚠️ Row ${gvs.state.rowIndex + 1} bet is <strong>${money(gvs.state.rowBetDollars)}</strong>, but you have <strong>${money(humanDollars)}</strong>. Choose <strong>Fold</strong> or <strong>Buy More Chips</strong>:`;
        }
        if (!el.actionPanel.querySelector("[data-rebuy-inline]")) {
          el.actionPanel.insertAdjacentHTML("beforeend", inlineRebuyButtonMarkup(vs));
        }
      }
      return;
    }

    // 6. Guts & Wild in Your Hand stay/fold declaration
    if (gvs.pending && gvs.pending.kind === "stayDecision") {
      if (humanChips <= 0) {
        const stayYesBtn = el.actionPanel.querySelector("[data-stay-yes]");
        if (stayYesBtn) stayYesBtn.remove();
        const promptDiv = el.actionPanel.querySelector("div");
        if (promptDiv) {
          promptDiv.innerHTML = `⚠️ You have <strong>$0.00</strong> in chips. To stay in and risk matching the pot, you must <strong>Buy More Chips</strong> or <strong>Fold</strong>:`;
        }
        if (!el.actionPanel.querySelector("[data-rebuy-inline]")) {
          el.actionPanel.insertAdjacentHTML("beforeend", inlineRebuyButtonMarkup(vs));
        }
      }
      return;
    }

    // 7. 3 Buy 5 / 5 Buy 5 card exchange ($1.00)
    if (gvs.pending && gvs.pending.kind === "exchangeDecision" && gvs.pending.playerId === vs.humanId) {
      const priceDollars = gvs.state.gameConfig.exchangePriceDollars;
      if (humanChips < ChipEconomy.dollarsToChips(priceDollars)) {
        if (el.humanHand) {
          el.humanHand.querySelectorAll("[data-exchange-card]").forEach((cardEl) => cardEl.removeAttribute("data-exchange-card"));
        }
        const promptDiv = el.actionPanel.querySelector("div");
        if (promptDiv) {
          promptDiv.innerHTML = `⚠️ Exchanging a card costs <strong>${money(priceDollars)}</strong>, but you have <strong>${money(humanDollars)}</strong>. Keep your hand or buy more chips:`;
        }
        if (!el.actionPanel.querySelector("[data-rebuy-inline]")) {
          el.actionPanel.insertAdjacentHTML("beforeend", inlineRebuyButtonMarkup(vs));
        }
      }
      return;
    }

    // 8. 7-27 initialBuyback / buyBack / payFlex
    if (gvs.pending && (gvs.pending.kind === "initialBuyback" || gvs.pending.kind === "buyBack") && gvs.pending.playerId === vs.humanId) {
      const cfg = gvs.state.gameConfig;
      const buyBackPrice = cfg.buyBack.priceScheduleDollars[human.buyBacksUsed];
      let removedAny = false;
      if (humanChips < ChipEconomy.dollarsToChips(buyBackPrice)) {
        const bbBtn = el.actionPanel.querySelector('[data-buyback-choice="buyBack"]');
        if (bbBtn) bbBtn.remove();
        removedAny = true;
      }
      if (cfg.flexTenPriceDollars && humanChips < ChipEconomy.dollarsToChips(cfg.flexTenPriceDollars)) {
        const flexBtn = el.actionPanel.querySelector('[data-buyback-choice="payFlex"]');
        if (flexBtn) flexBtn.remove();
        removedAny = true;
      }
      if (removedAny && !el.actionPanel.querySelector("[data-rebuy-inline]")) {
        el.actionPanel.insertAdjacentHTML("beforeend", inlineRebuyButtonMarkup(vs));
      }
      return;
    }

    // 9. Acey Ducey bet input
    if (gvs.pending && gvs.pending.kind === "bet" && gvs.pending.playerId === vs.humanId) {
      const aceyInput = el.actionPanel.querySelector("#acey-bet-input");
      if (aceyInput) {
        const potDollars = ChipEconomy.chipsToDollars(gvs.state.pot);
        const maxBet = Math.min(potDollars, humanDollars);
        if (humanChips <= 0) {
          aceyInput.remove();
          const submitBtn = el.actionPanel.querySelector("[data-bet-submit]");
          if (submitBtn) submitBtn.remove();
          const promptDiv = el.actionPanel.querySelector("div");
          if (promptDiv) {
            promptDiv.innerHTML = `⚠️ You have <strong>$0.00</strong> in chips. Pass your turn or buy more chips to bet:`;
          }
          if (!el.actionPanel.querySelector("[data-rebuy-inline]")) {
            el.actionPanel.insertAdjacentHTML("beforeend", inlineRebuyButtonMarkup(vs));
          }
        } else {
          aceyInput.max = String(maxBet);
          if (Number(aceyInput.value) > maxBet) aceyInput.value = String(maxBet);
        }
      }
    }
  }

  // Always refreshes content, regardless of which view is currently
  // showing — a background AI action shouldn't yank the player out of the
  // History view. Actual view *navigation* only happens at explicit action
  // sites (button clicks, the auto-pick timer), never here.
  function render(vs) {
    lastViewState = vs;
    renderHeader(vs);
    if (vs.lastAchievementEvent) queueAchievementToasts(vs.lastAchievementEvent);

    const gvs = vs.orchestratorViewState;
    if (gvs) {
      if (gvs.lastQuip && gvs.lastQuip.id !== lastShownQuipId) {
        lastShownQuipId = gvs.lastQuip.id;
        activeQuip = { playerId: gvs.lastQuip.playerId, text: gvs.lastQuip.text, expiresAt: Date.now() + QUIP_DISPLAY_MS };
        setTimeout(() => {
          if (lastViewState) render(lastViewState);
        }, QUIP_DISPLAY_MS + 50);
      }
      // A reaction quip and the winner's own per-hand `win` quip CAN both
      // fire in the same render pass (a big win triggers both its own win
      // line and someone else's reaction to it) -- both share this one
      // activeQuip display slot, so whichever assigns second wins. That's
      // deliberate, not an unnoticed clobber (caught and considered by a
      // follow-up review, 2026-11-23): checked second here on purpose, so
      // the rarer, more narratively interesting reaction always displays
      // over the winner's own, less surprising self-congratulation on a
      // same-pass collision, rather than winning or losing by accidental
      // code order. A genuine priority queue showing BOTH in sequence
      // wasn't judged worth the real timer-bookkeeping complexity for
      // what's purely flavor, never game state, on an already-rare
      // double-fire.
      if (vs.lastReactionQuip && vs.lastReactionQuip.id !== lastShownReactionQuipId) {
        lastShownReactionQuipId = vs.lastReactionQuip.id;
        activeQuip = { playerId: vs.lastReactionQuip.playerId, text: vs.lastReactionQuip.text, expiresAt: Date.now() + QUIP_DISPLAY_MS };
        setTimeout(() => {
          if (lastViewState) render(lastViewState);
        }, QUIP_DISPLAY_MS + 50);
      }
      const familyModule = familyModuleFor(vs.activeGameId);
      familyModule.wireActions(el, TableNight.orchestrator);
      familyModule.renderSeats(el, gvs, false, activeQuip);
      // #board-hand itself is rendered by TableFX.enhanceTable's
      // renderCustomGameBoard below, not by the family module -- every
      // registered game has its own bespoke board there now, and it always
      // runs after this point in the same render pass, so calling a
      // family's own renderBoard here would just be immediately discarded
      // work (see table-fx.js's renderCustomGameBoard for the real,
      // single source of truth for #board-hand).
      familyModule.renderHumanHand(el, gvs, vs.humanId);
      familyModule.renderActionPanel(el, gvs, vs.humanId, TableNight.orchestrator, vs.settings);
      renderLog(vs, gvs);
      maybeSwapForNextDealerPick(el, vs);
      enforceAffordabilityInActionPanel(el, vs);
    }

    if (vs.cutForDealState) {
      renderCutForDeal(vs);
    }
    // Picker rendering is deliberately NOT nested under `vs.cutForDealState`
    // -- "My choice" mode skips the whole cut-for-deal ceremony outright
    // (it doesn't apply when the human always picks anyway), so
    // cutForDealState stays null the entire night in that mode, and the
    // picker still needs to render.
    if (vs.cutForDealState && vs.cutForDealState.status === "revealing") {
      maybeAutoRevealCutForDeal(vs);
    } else if (!vs.activeGameId || pendingConfirm || humanOverridePick) {
      // The `|| pendingConfirm || humanOverridePick` half keeps the
      // game-selected/instructions screen or override selector rendering
      // even after chooseNextGame has already set activeGameId.
      renderPicker(vs);
      maybeAutoPickForAI();
    }

    renderHistory(vs);
    renderRegulars(vs);
    if (typeof TableFX !== "undefined" && typeof TableFX.enhanceTable === "function") {
      TableFX.enhanceTable(el, vs);
    }
  }

  // Tap-through guard (1.1, from a 5.5-21 report of a card being taken
  // without asking for one). The action panel swaps its buttons in place
  // -- e.g. Fold / Call / Raise becomes Take a card / Stand the instant a
  // betting round closes -- so a fast second tap (or a held keyboard
  // shortcut) meant for the old button lands on whatever new one now sits
  // under it. Any click that arrives within a short window after the
  // panel's set of buttons changes is swallowed; a deliberate tap always
  // comes later than this. Capture phase, so it runs before every
  // family's own action-panel click handler.
  const ACTION_PANEL_SETTLE_MS = 350;
  let actionPanelButtonsKey = "";
  let actionPanelChangedAt = 0;
  function actionPanelButtonSignature() {
    return Array.from(el.actionPanel.querySelectorAll("button"))
      // What each button DOES (id + data-* attribute names), not its
      // text or disabled state -- a "Draw 2 cards" label updating as cards
      // are picked shouldn't count as the panel changing under the finger.
      .map((b) => b.id + ":" + b.getAttributeNames().filter((n) => n.startsWith("data-")).sort().join(","))
      .join("|");
  }
  function wireActionPanelTapGuard() {
    if (!el.actionPanel || typeof MutationObserver === "undefined") return;
    new MutationObserver(() => {
      const key = actionPanelButtonSignature();
      if (key !== actionPanelButtonsKey) {
        actionPanelButtonsKey = key;
        actionPanelChangedAt = Date.now();
      }
    }).observe(el.actionPanel, { childList: true, subtree: true });
    el.actionPanel.addEventListener(
      "click",
      (e) => {
        if (!e.target.closest("button")) return;
        if (Date.now() - actionPanelChangedAt < ACTION_PANEL_SETTLE_MS) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
      true
    );
  }

  function wireEvents() {
    wireActionPanelTapGuard();
    el.resumeBanner.hidden = !TableNight.hasSavedSnapshot();
    el.resumeNightBtn.addEventListener("click", () => {
      const saved = TableNight.loadSnapshot();
      if (!saved) {
        el.resumeBanner.hidden = true;
        return;
      }
      TableNight.restore(saved, render);
      const vs = TableNight.getViewState();
      // Same routing a fresh sitting already uses at each of these points
      // (setup-start's cutfordeal, humanChoice mode's picker, etc.) --
      // pick the view that matches wherever this saved night actually left
      // off, based on what actually got restored.
      if (vs.orchestratorViewState || vs.activeGameId) {
        showView("table");
      } else if (vs.cutForDealState) {
        showView(vs.cutForDealState.status === "revealing" ? "cutfordeal" : "picker");
      } else {
        showView("picker");
      }
      render(vs);
    });
    el.discardSavedNightBtn.addEventListener("click", () => {
      TableNight.finalizeAbandonedSnapshot();
      TableNight.clearSnapshot();
      el.resumeBanner.hidden = true;
    });

    const savedPrefs = loadSetupPrefs();
    if (savedPrefs) {
      if (savedPrefs.humanName) el.setupName.value = savedPrefs.humanName;
      if (savedPrefs.seatCount) activeAiSeatCount = Math.min(MAX_AI_SEATS, Math.max(MIN_AI_SEATS, savedPrefs.seatCount - 1));
      if (savedPrefs.buyInDollars) el.setupBuyIn.value = String(savedPrefs.buyInDollars);
      if (savedPrefs.rebuyCapDollars != null) el.setupCap.value = String(savedPrefs.rebuyCapDollars);
      if (savedPrefs.dealMode) {
        const radio = document.querySelector(`input[name="deal-mode"][value="${savedPrefs.dealMode}"]`);
        if (radio) radio.checked = true;
      }
    }
    loadSeatAssignments();
    populateRosterFilterOptions();
    renderSetupSeats();

    el.setupSeatBoxes.addEventListener("click", (e) => {
      const removeBtn = e.target.closest("[data-remove-seat]");
      if (removeBtn) {
        const seatIndex = Number(removeBtn.dataset.removeSeat);
        seatAssignments.splice(seatIndex, 1);
        seatAssignments.push(null);
        activeAiSeatCount -= 1;
        renderSetupSeats();
        return;
      }
      const addBtn = e.target.closest("[data-add-seat]");
      if (addBtn) {
        activeAiSeatCount += 1;
        renderSetupSeats();
        return;
      }
      const seatBox = e.target.closest("[data-choose-seat]");
      if (seatBox) openRosterModal(Number(seatBox.dataset.chooseSeat));
    });

    el.rosterCloseBtn.addEventListener("click", closeRosterModal);
    el.rosterModal.addEventListener("click", (e) => {
      if (e.target === el.rosterModal) closeRosterModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el.rosterModal.hidden) closeRosterModal();
      const exitModal = document.getElementById("exit-prompt-modal");
      if (e.key === "Escape" && exitModal && !exitModal.hidden) closeExitPromptModal();
    });
    el.rosterArchetypeFilter.addEventListener("change", () => {
      rosterFilters.archetypeId = el.rosterArchetypeFilter.value;
      renderRosterGrid();
    });
    el.rosterPronounFilter.addEventListener("change", () => {
      rosterFilters.pronouns = el.rosterPronounFilter.value;
      renderRosterGrid();
    });
    el.rosterSearch.addEventListener("input", () => {
      rosterFilters.search = el.rosterSearch.value;
      renderRosterGrid();
    });
    el.rosterGrid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-pick-person]");
      if (!card || card.disabled) return;
      seatAssignments[rosterPickingSeatIndex] = card.dataset.pickPerson;
      renderSetupSeats();
      closeRosterModal();
    });

    el.setupStart.addEventListener("click", () => {
      const seatCount = activeAiSeatCount + 1;
      const humanName = el.setupName.value.trim() || "You";
      const buyInDollars = Number(el.setupBuyIn.value) || 20;
      const rebuyCapDollars = Number(el.setupCap.value) || 60;
      const dealModeInput = document.querySelector('input[name="deal-mode"]:checked');
      const dealMode = dealModeInput ? dealModeInput.value : "dealersChoice";
      saveSetupPrefs({ humanName, seatCount, buyInDollars, rebuyCapDollars, dealMode });
      TableNight.init(
        { humanName, seatCount, aiSeatAssignments: seatAssignments, buyInDollars, rebuyCapDollars, dealMode },
        render
      );
      // "My choice" mode means the human always picks anyway, so cut-for-
      // deal's whole purpose (deciding who deals/picks first) doesn't apply
      // -- skip straight to the picker instead of a ceremony whose result
      // wouldn't change anything.
      if (dealMode === "humanChoice") {
        showView("picker");
        render(TableNight.getViewState());
      } else {
        TableNight.beginCutForDeal();
        showView("cutfordeal");
      }
    });

    el.cutForDealDraws.addEventListener("click", (e) => {
      const card = e.target.closest("[data-cutfordeal-slot]");
      if (!card || !lastViewState) return;
      TableNight.claimCutForDealSlot(lastViewState.humanId, Number(card.dataset.cutfordealSlot));
    });

    el.cutForDealContinueBtn.addEventListener("click", () => {
      showView("picker");
      render(TableNight.getViewState());
    });

    el.pickerMenu.addEventListener("click", (e) => {
      const pickBtn = e.target.closest("[data-pick-game]");
      if (pickBtn) {
        const entry = GameRegistry.get(pickBtn.dataset.pickGame);
        if (entry.variantOptions && entry.variantOptions.length) {
          pendingVariantGameId = entry.id;
          render(TableNight.getViewState());
          return;
        }
        // No variants to choose -- straight to the game-selected/
        // instructions screen (chooseNextGame itself waits for Continue,
        // same as the variant-form path below).
        pendingConfirm = { entry, variantChoices: GameRegistry.defaultVariantChoices(entry), isAi: false };
        render(TableNight.getViewState());
        return;
      }

      const dealBtn = e.target.closest("[data-deal-with-variants]");
      if (dealBtn) {
        const entry = GameRegistry.get(pendingVariantGameId);
        const variantChoices = readVariantFormChoices(entry);
        pendingVariantGameId = null;
        pendingConfirm = { entry, variantChoices, isAi: false };
        render(TableNight.getViewState());
        return;
      }

      const backBtn = e.target.closest("[data-variant-back]");
      if (backBtn) {
        pendingVariantGameId = null;
        render(TableNight.getViewState());
        return;
      }

      const confirmBackBtn = e.target.closest("[data-confirm-back]");
      if (confirmBackBtn) {
        pendingConfirm = null;
        render(TableNight.getViewState());
        return;
      }

      const confirmOverrideBtn = e.target.closest("[data-confirm-override]");
      if (confirmOverrideBtn) {
        if (autoPickTimer) {
          clearTimeout(autoPickTimer);
          autoPickTimer = null;
        }
        humanOverridePick = true;
        pendingConfirm = null;
        render(TableNight.getViewState());
        return;
      }

      const confirmAiRedrawBtn = e.target.closest("[data-confirm-ai-redraw]");
      if (confirmAiRedrawBtn) {
        const { choice, variantChoices, quip } = TableNight.autoPickForAI();
        pendingConfirm = { entry: choice, variantChoices, isAi: true, quip };
        render(TableNight.getViewState());
        return;
      }

      const continueBtn = e.target.closest("[data-confirm-continue]");
      if (continueBtn) {
        const { entry, variantChoices } = pendingConfirm;
        TableNight.chooseNextGame(entry.id, variantChoices);
        pendingConfirm = null;
        humanOverridePick = false;
        showView("table");
      }
    });

    el.changeGameBtn.addEventListener("click", () => {
      TableNight.rotatePickerAfterGameEnds();
      showView("picker");
      render(TableNight.getViewState());
    });

    // Global delegated handlers for Exit / Return to Main Screen ([data-fx-exit-main]),
    // Quick Change Game ([data-fx-change-game]), and Inline Rebuy ([data-rebuy-inline]).
    document.addEventListener("click", (e) => {
      const rebuyInlineBtn = e.target.closest("[data-rebuy-inline]");
      if (rebuyInlineBtn) {
        const amount = ChipEconomy.BUY_IN_INCREMENT_DOLLARS;
        if (!TableNight.canRebuy(amount)) {
          alert(`That would exceed tonight's rebuy cap.`);
          return;
        }
        TableNight.rebuy(amount);
        return;
      }
      const exitBtn = e.target.closest("[data-fx-exit-main]");
      if (exitBtn) {
        promptExitToMainScreen();
        return;
      }
      const changeGameQuickBtn = e.target.closest("[data-fx-change-game]");
      if (changeGameQuickBtn) {
        TableNight.rotatePickerAfterGameEnds();
        showView("picker");
        render(TableNight.getViewState());
      }
    });

    el.gameBarIdentity.addEventListener("click", () => {
      if (el.gameBarIdentity.disabled) return;
      gameScriptExpanded = !gameScriptExpanded;
      el.gameBarIdentity.setAttribute("aria-expanded", String(gameScriptExpanded));
      el.gameScriptDetails.hidden = !gameScriptExpanded;
    });

    // The "⋯" menu tucks the less-common actions (Change game/Cash out/
    // History) out of the always-visible bar. One single delegated
    // listener handles the toggle, closing on an item click, AND closing
    // on an outside click -- deliberately not split across separate
    // listeners with stopPropagation (the previous shape), which reads
    // correct in isolation but is easy to get subtly wrong under real
    // click ordering; one listener with one clear branch order is safer.
    document.addEventListener("click", (e) => {
      if (el.moreMenuBtn.contains(e.target)) {
        const isOpen = !el.moreMenu.hidden;
        el.moreMenu.hidden = isOpen;
        el.moreMenuBtn.setAttribute("aria-expanded", String(!isOpen));
        return;
      }
      if (e.target.closest(".fx-menu-settings")) return;
      if (!el.moreMenu.hidden) {
        el.moreMenu.hidden = true;
        el.moreMenuBtn.setAttribute("aria-expanded", "false");
      }
    });

    wireHardwareBackButton();

    // Delegated on the container (not the button itself, which gets
    // replaced every render by maybeSwapForNextDealerPick) so this keeps
    // working across re-renders without being rewired each time. Each
    // family's own wireActions assigns el.actionPanel.onclick directly
    // (an assignment, not addEventListener), so this listener coexists
    // with it rather than being overwritten.
    el.actionPanel.addEventListener("click", (e) => {
      if (!e.target.closest("[data-pick-next-game]")) return;
      TableNight.rotatePickerAfterGameEnds();
      showView("picker");
      render(TableNight.getViewState());
    });

    el.historyBtn.addEventListener("click", () => {
      historyReturnView = "table";
      el.backToTableBtn.textContent = "Back to table";
      showView("history");
    });
    el.setupHistoryBtn.addEventListener("click", () => {
      historyReturnView = "setup";
      // The button used to always say "Back to table," wrong when History
      // was opened from the setup screen -- caught by live design review.
      el.backToTableBtn.textContent = "Back to setup";
      showView("history");
      const history = TableNight.peekHistory();
      renderHistory({ history });
      renderRegulars({ history });
    });
    el.backToTableBtn.addEventListener("click", () => showView(historyReturnView));
    if (el.achievementsBtn) el.achievementsBtn.addEventListener("click", () => openAchievements("table"));
    if (el.setupAchievementsBtn) el.setupAchievementsBtn.addEventListener("click", () => openAchievements("setup"));
    if (el.achievementsBackBtn) el.achievementsBackBtn.addEventListener("click", () => showView(achievementsReturnView));
    el.exportHistoryBtn.addEventListener("click", () => TableNight.exportHistory());

    el.setupTutorialBtn.addEventListener("click", () => Tutorial.open());
    el.tutorialMenuBtn.addEventListener("click", () => Tutorial.open());
    el.setupShareBtn.addEventListener("click", () => shareApp(el.setupShareBtn));
    el.shareAppBtn.addEventListener("click", () => shareApp(el.shareAppBtn));
    el.feedbackBtn.addEventListener("click", () => sendFeedback());

    el.rebuyBtn.addEventListener("click", () => {
      const amount = ChipEconomy.BUY_IN_INCREMENT_DOLLARS;
      if (!TableNight.canRebuy(amount)) {
        alert(`That would exceed tonight's rebuy cap.`);
        return;
      }
      TableNight.rebuy(amount);
    });
    el.cashoutBtn.addEventListener("click", () => {
      promptExitToMainScreen();
    });
  }

  cacheEls();
  wireEvents();
  showView("setup");
  Tutorial.maybeAutoOpen();
})();
