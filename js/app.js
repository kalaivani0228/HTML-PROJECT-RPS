/* ===================== GAME LOGIC (pure, testable) ===================== */
const MOVES = ["rock", "paper", "scissors"];
const ICON = { rock: "✊", paper: "✋", scissors: "✌️", lizard: "🦎", spock: "🖖" };
const BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };     // key beats value
const LOSES_TO = { rock: "paper", paper: "scissors", scissors: "rock" };  // key loses to value (i.e. value beats key)


// Two game variants. Each entry says which moves a move beats.
const VARIANTS = {
  classic: { moves: MOVES, beats: { rock: [BEATS.rock], paper: [BEATS.paper], scissors: [BEATS.scissors] } },
  ls: {
    moves: ["rock", "paper", "scissors", "lizard", "spock"],
    beats: {
      rock: ["scissors", "lizard"], paper: ["rock", "spock"], scissors: ["paper", "lizard"],
      lizard: ["spock", "paper"], spock: ["scissors", "rock"],
    },
  },
};
const PERSONALITIES = [
  { id: "rocky", name: "Rocky", style: "loves Rock" },
  { id: "mirror", name: "Mirror", style: "attacks your last move" },
  { id: "oracle", name: "Oracle", style: "learns your patterns" },
];

const outcome = (me, ai, variant = "classic") =>
  (me === ai ? "draw" : VARIANTS[variant].beats[me].includes(ai) ? "win" : "loss");
const randomMove = (variant = "classic") => {
  const moves = VARIANTS[variant].moves;
  return moves[Math.floor(Math.random() * moves.length)];
};
// a move that beats `move` (classic has one choice, Lizard-Spock has two)
const counterTo = (move, variant = "classic") => {
  const { moves, beats } = VARIANTS[variant];
  const options = moves.filter((m) => beats[m].includes(move));
  return options[Math.floor(Math.random() * options.length)];
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function topKey(counts) {
  let best = null;
  for (const k in counts) if (best === null || counts[k] > counts[best]) best = k;
  return best;
}

function mostFrequent(history) {
  if (!history.length) return null;
  const counts = {};
  history.forEach((m) => (counts[m] = (counts[m] || 0) + 1));
  return topKey(counts);
}

// What did the player usually play right after the move sequence `seq` (any length)?
function nextAfter(history, seq) {
  const k = seq.length;
  const counts = {};
  for (let i = 0; i + k < history.length; i++) {
    let same = true;
    for (let j = 0; j < k; j++) if (history[i + j] !== seq[j]) { same = false; break; }
    if (same) { const nxt = history[i + k]; counts[nxt] = (counts[nxt] || 0) + 1; }
  }
  return topKey(counts);
}

// A match lasts EXACTLY `bestOf` rounds (3 / 5 / 7). Draws count as rounds too.
const roundsPlayed = (s) => s.score.me + s.score.ai + s.score.draws;
const matchOver = (s) => roundsPlayed(s) >= s.bestOf;

// Returns { move, predicted, reason }
function aiMove(difficulty, history, variant = "classic") {
  const random = (reason) => ({ move: randomMove(variant), predicted: null, reason });
  if (difficulty === "rocky") {
    return Math.random() < 0.6
      ? { move: "rock", predicted: null, reason: "I just love Rock." }
      : random("I felt like a change.");
  }
  if (difficulty === "mirror") {
    if (!history.length) return random("I have not seen your moves yet.");
    const last = history[history.length - 1];
    const move = counterTo(last, variant);
    return { move, predicted: null, reason: `You played ${cap(last)} last time, so I played ${cap(move)}.` };
  }
  if (difficulty === "easy") {
    return { move: randomMove(variant), predicted: null, reason: "I picked randomly." };
  }
  if (difficulty === "medium") {
    if (history.length < 2 || Math.random() > 0.3) {
      return { move: randomMove(variant), predicted: null, reason: "I picked randomly." };
    }
    const fav = mostFrequent(history);
    const move = counterTo(fav, variant);
    return { move, predicted: null, reason: `You play ${cap(fav)} the most, so I played ${cap(move)}.` };
  }
  // HARD: Markov-style lookup. Try your last 3 moves, then last 2, then last 1.
  if (history.length < 3) {
    return { move: randomMove(variant), predicted: null, reason: "Not enough data about you yet, so I guessed." };
  }
  for (let k = Math.min(3, history.length - 1); k >= 1; k--) {
    const seq = history.slice(-k);
    const predicted = nextAfter(history, seq);
    if (predicted) {
      const counter = counterTo(predicted, variant);
      const allSame = seq.every((m) => m === seq[0]);
      const reason = allSame && k >= 2 && predicted === seq[0]
        ? `You played ${cap(seq[0])} ${k === 2 ? "twice" : k + " times"} in a row — I played ${cap(counter)}.`
        : `After ${seq.map(cap).join(" → ")}, you usually play ${cap(predicted)} — so I played ${cap(counter)}.`;
      return { move: counter, predicted, reason };
    }
  }
  const fav = mostFrequent(history);
  const move = counterTo(fav, variant);
  return {
    move, predicted: fav,
    reason: `I haven't seen this sequence before, but you favour ${cap(fav)} — so I played ${cap(move)}.`,
  };
}

/* ===================== CONSOLE TEST SUITE =====================
   Browser: open DevTools (F12) -> Console -> type  runTests()
   Node:    node -e "require('./js/app.js').runTests()"                */
function runTests() {
  const expected = {
    "rock,rock": "draw", "rock,paper": "loss", "rock,scissors": "win",
    "paper,rock": "win", "paper,paper": "draw", "paper,scissors": "loss",
    "scissors,rock": "loss", "scissors,paper": "win", "scissors,scissors": "draw",
  };
  const rows = [];
  for (const you of MOVES) for (const ai of MOVES) {
    const got = outcome(you, ai), want = expected[you + "," + ai];
    rows.push({ you, ai, expected: want, got, result: got === want ? "PASS" : "FAIL" });
  }
  if (console.table) console.table(rows); else console.log(rows);
  const allNine = rows.every((r) => r.result === "PASS");

  // how often does the AI WIN against a scripted player?
  const aiWinRate = (player, diff, N = 3000) => {
    const h = []; let w = 0;
    for (let i = 0; i < N; i++) {
      const p = player(i);
      if (outcome(aiMove(diff, h).move, p) === "win") w++;
      h.push(p);
    }
    return Math.round((w / N) * 1000) / 10;
  };
  const alwaysRock = () => "rock";
  const hard = aiWinRate(alwaysRock, "hard");
  const medium = aiWinRate(alwaysRock, "medium");
  const easy = aiWinRate(alwaysRock, "easy");
  const cycle = aiWinRate((i) => MOVES[i % 3], "hard");

  // simulate many matches full of random moves (lots of draws): each must stop after EXACTLY bestOf rounds
  const exactRounds = [3, 5, 7].every((bestOf) => {
    for (let m = 0; m < 500; m++) {
      const sim = { bestOf, score: { me: 0, ai: 0, draws: 0 } };
      let rounds = 0;
      while (!matchOver(sim) && rounds < 100) {
        const r = outcome(randomMove(), randomMove());
        sim.score[r === "win" ? "me" : r === "loss" ? "ai" : "draws"]++;
        rounds++;
      }
      if (rounds !== bestOf) return false;
    }
    return true;
  });
  const allDraws = { bestOf: 5, score: { me: 0, ai: 0, draws: 4 } };

  const checks = [
    ["All 9 move combinations correct", allNine],
    [`Hard AI vs always-Rock wins ${hard}% (must be clearly > 50%)`, hard > 50],
    [`Hard AI vs Rock-Paper-Scissors cycle wins ${cycle}% (must be > 50%)`, cycle > 50],
    [`Medium AI vs always-Rock wins ${medium}% (expected about 53%)`, medium > 45 && medium < 62],
    [`Easy AI vs always-Rock wins ${easy}% (expected about 33%, pure random)`, easy > 25 && easy < 42],
    ["Match lasts exactly 3 / 5 / 7 rounds, even with many draws", exactRounds && !matchOver(allDraws) && matchOver({ ...allDraws, score: { me: 0, ai: 0, draws: 5 } })],
  ];
  const ls = VARIANTS.ls;
  checks.push(["Lizard-Spock: every move beats 2, loses to 2, draws 1", ls.moves.every((me) => {
    const r = ls.moves.map((other) => outcome(me, other, "ls"));
    const n = (x) => r.filter((v) => v === x).length;
    return n("win") === 2 && n("loss") === 2 && n("draw") === 1;
  })]);
  checks.push(["Counter move always beats the predicted move", ["classic", "ls"].every((v) =>
    VARIANTS[v].moves.every((m) => outcome(counterTo(m, v), m, v) === "win"))]);
  checks.forEach(([label, ok]) => console.log((ok ? "PASS  " : "FAIL  ") + label));
  const passed = checks.every((c) => c[1]);
  console.log(passed ? "ALL TESTS PASSED" : "SOME TESTS FAILED");
  return passed;
}
if (typeof window !== "undefined") window.runTests = runTests;

/* Allow running tests in Node */
if (typeof module !== "undefined") {
  module.exports = { BEATS, LOSES_TO, outcome, aiMove, nextAfter, mostFrequent, matchOver, runTests, MOVES, VARIANTS, counterTo };
}

/* ===================== GAME FLOW (browser only) =====================
   Load order in index.html: storage.js, ui.js, app.js */
let player, allStats, state, lastSummary = null;
if (typeof document !== "undefined") {
  allStats = {
    classic: load(STATS_KEY.classic, defaultStats("classic")),
    ls: load(STATS_KEY.ls, defaultStats("ls")),
  };
  player = load("rps:player", defaultPlayer());

  state = {
    difficulty: "easy", bestOf: 3,
    round: 1, score: { me: 0, ai: 0, draws: 0 },
    log: [], busy: false, over: false, selected: null,
    variant: "classic", tour: null,     // tour = { index, results } during a tournament
  };

  /* ---------- match flow ---------- */
  function startMatch(tour = null) {
    stopFx();
    const typedName = $("nameInput").value.trim();
    player.name = typedName || "Player";
    // voice before the game starts
    speak(typedName ? `Hi ${typedName}! Rock, Paper, Scissors! Let's play!` : "Rock, Paper, Scissors! Let's play!", 1.1);
    player.difficulty = $("difficultySelect").value;
    player.bestOf = Number($("bestOfSelect").value);
    save("rps:player", player);

    player.variant = $("variantSelect").value;
    save("rps:player", player);
    state.tour = tour;
    state.variant = player.variant;
    state.difficulty = tour ? PERSONALITIES[tour.index].id : player.difficulty;
    state.bestOf = tour ? 5 : player.bestOf;
    state.round = 1;
    state.score = { me: 0, ai: 0, draws: 0 };
    state.log = [];
    state.busy = false; state.over = false; state.selected = null;

    $("roundLog").innerHTML = "";
    $("resultBanner").textContent = "";
    $("resultBanner").className = "banner";
    // idle animation in the two circles until the first round starts
    $("handMe").className = "hand idle"; $("handMe").innerHTML = '<span class="emo wave">👋</span>';
    $("handAi").className = "hand idle"; $("handAi").innerHTML = '<span class="emo bot">🤖</span>';
    $("countText").textContent = "Choose your move";
    $("playerLabel").textContent = player.name;
    // BUG FIX: buttons stay disabled after a finished match, so re-enable them for every new match
    document.querySelectorAll(".choice").forEach((b) => { b.disabled = false; b.classList.remove("selected"); });
    const five = state.variant === "ls";
    document.querySelectorAll(".choice.extra").forEach((b) => b.classList.toggle("hidden", !five));
    document.querySelector(".choices").classList.toggle("five", five);
    $("keyHint").textContent = `Keyboard: press ${five ? "R / P / S / L / K (Spock)" : "R / P / S"} to select, then Enter to confirm.`;
    $("aiLabel").textContent = opponentName();
    $("againBtn").textContent = "Play Again";
    renderScore();
    lastGameView = "game";
    show("game");
  }

  async function playRound(playerMove) {
    if (state.busy || state.over) return;
    state.busy = true;
    document.querySelectorAll(".choice").forEach((b) => (b.disabled = true));

    // 1) DECIDE the result in code FIRST
    const stats = allStats[state.variant];
    const ai = aiMove(state.difficulty, stats.history, state.variant);
    const result = outcome(playerMove, ai.move, state.variant);

    // 2) update state + stats
    state.score[result === "win" ? "me" : result === "loss" ? "ai" : "draws"]++;
    stats.games++;
    stats.moves[playerMove]++;
    if (result === "win") { stats.wins++; stats.streak++; stats.best = Math.max(stats.best, stats.streak); }
    else { stats.streak = 0; if (result === "loss") stats.losses++; else stats.draws++; }
    if ((state.difficulty === "hard" || state.difficulty === "oracle") && ai.predicted) {
      stats.aiTried++;
      if (ai.predicted === playerMove) stats.aiHit++;
    }
    stats.history.push(playerMove);
    if (stats.history.length > 300) stats.history.shift();
    stats.lastSequence = stats.history.slice(-3);

    const roundNo = state.round;
    state.log.push({ round: roundNo, me: playerMove, ai: ai.move, result, reason: state.difficulty === "easy" ? "" : ai.reason });

    // 3) THEN animate
    await renderReveal(playerMove, ai, result);

    addLogRow(state.log[state.log.length - 1], $("roundLog"), state.difficulty !== "easy");
    state.round++;
    renderScore();
    save(STATS_KEY[state.variant], stats);

    if (matchOver(state)) {
      await wait(1200);
      endMatch();
    } else {
      state.busy = false;
      state.selected = null;
      document.querySelectorAll(".choice").forEach((b) => { b.disabled = false; b.classList.remove("selected"); });
    }
  }

  function endMatch() {
    state.over = true;
    const won = state.score.me > state.score.ai;
    const drawn = state.score.me === state.score.ai;   // possible, because draws use up rounds
    // emoji snow FIRST, so nothing below can ever block it (after every match: win, loss or draw)
    try { celebrate(won); } catch (e) { /* ignore */ }
    const stats = allStats[state.variant];
    stats.matches++;
    if (won) stats.matchesWon++;
    save(STATS_KEY[state.variant], stats);
    $("winnerText").textContent = won ? `${player.name} is the CHAMPION! 🎉` : drawn ? "The match is a DRAW! 🤝" : "AI wins this match 🤖";
    $("trophy").textContent = won ? "🏆" : drawn ? "🤝" : "🤗";
    $("endMsg").textContent = won
      ? "Amazing! You beat the AI! 🎁🎈 Here are your gifts!"
      : drawn ? "Perfectly matched! Nobody wins this time. Play again to settle it 😄"
      : "So close! Don't give up, one more try and you'll win 💪";
    if (won) {
      fanfare();
      setTimeout(() => speak(`${player.name} wins the match! Congratulations!`, 1), 1100);
    } else if (drawn) {
      beep(440, 0.3);
      setTimeout(() => speak("The match is a draw! Nobody wins this time.", 1), 400);
    } else {
      beep(300, 0.3);
      setTimeout(() => speak(`Computer wins the match. Better luck next time, ${player.name}!`, 1), 400);
    }
    $("endSummary").textContent =
      `Final score: ${player.name} ${state.score.me} – ${state.score.ai} AI (draws: ${state.score.draws}) · ${roundsPlayed(state)} rounds · ${cap(state.difficulty)}`;
    lastSummary = {
      title: $("winnerText").textContent,
      score: `${player.name} ${state.score.me} – ${state.score.ai} ${opponentName()}`,
      info: `Draws: ${state.score.draws} · ${roundsPlayed(state)} rounds · ${modeLabel()}`,
      rounds: state.log.slice(),
    };
    if (state.tour) {
      const t = state.tour;
      t.results[t.index] = won ? "won" : drawn ? "drew" : "lost";
      const table = t.results.map((r, i) => `${PERSONALITIES[i].name}: ${r}`).join(" · ");
      if (t.index < PERSONALITIES.length - 1) {
        $("againBtn").textContent = `Next opponent: ${PERSONALITIES[t.index + 1].name}`;
        $("endSummary").textContent += ` | ${table}`;
      } else {
        const wins = t.results.filter((r) => r === "won").length;
        const verdict = wins >= 2 ? `Tournament champion! You won ${wins} of 3 matches 🏆` : `Tournament over. You won ${wins} of 3 matches.`;
        $("endMsg").textContent = verdict;
        $("endSummary").textContent += ` | ${table}`;
        lastSummary.title = verdict;
        lastSummary.info = `Last match: ${lastSummary.score} · ${lastSummary.info}`;
        lastSummary.score = table;
      }
    }
    $("endLog").innerHTML = "";
    state.log.forEach((e) => addLogRow(e, $("endLog"), state.difficulty !== "easy"));
    $("srAnnounce").textContent = won ? `Match over. ${player.name} wins the match.` : drawn ? "Match over. It is a draw." : "Match over. Computer wins the match.";
    lastGameView = "endScreen";
    show("endScreen");
  }

  /* ---------- events ---------- */
  $("startBtn").addEventListener("click", () => startMatch());
  $("tourBtn").addEventListener("click", () => startMatch({ index: 0, results: [] }));
  $("cardBtn").addEventListener("click", downloadCard);
  $("statsVariant").addEventListener("change", renderStats);
  $("againBtn").addEventListener("click", () => {
    stopFx();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    const t = state.tour;
    if (t && t.index < PERSONALITIES.length - 1) {     // same player, next opponent
      $("nameInput").value = player.name;
      startMatch({ index: t.index + 1, results: t.results });
      return;
    }
    resetSetup();                       // name is cleared for the next player
    lastGameView = "setup";
    show("setup");
  });
  $("navPlay").addEventListener("click", () => show(lastGameView));
  $("navStats").addEventListener("click", () => { renderStats(); show("stats"); });
  $("soundBtn").addEventListener("click", () => { player.sound = !player.sound; save("rps:player", player); updateSoundBtn();
    if (!player.sound && "speechSynthesis" in window) window.speechSynthesis.cancel();
    if ($("game").classList.contains("hidden")) beep(500);   // no sounds while a match is being played
  });
  $("resetStats").addEventListener("click", () => {
    const v = $("statsVariant").value;
    if (confirm("Reset statistics for this variant?")) { allStats[v] = defaultStats(v); save(STATS_KEY[v], allStats[v]); renderStats(); }
  });
  document.querySelectorAll(".choice").forEach((btn) => {
    btn.addEventListener("click", () => playRound(btn.dataset.move));
  });

  // keyboard: R/P/S select, Enter confirm
  document.addEventListener("keydown", (e) => {
    if ($("game").classList.contains("hidden") || state.busy || state.over) return;
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    // Enter on any other button should press that button, not play a round
    if (e.key === "Enter" && e.target.closest && e.target.closest("button:not(.choice)") && e.target.offsetParent !== null) return;
    const map = { r: "rock", p: "paper", s: "scissors" };
    if (state.variant === "ls") Object.assign(map, { l: "lizard", k: "spock" });
    const k = e.key.toLowerCase();
    if (map[k]) {
      state.selected = map[k];
      document.querySelectorAll(".choice").forEach((b) => b.classList.toggle("selected", b.dataset.move === state.selected));
    } else if (e.key === "Enter" && state.selected) {
      e.preventDefault();
      playRound(state.selected);
    }
  });

  // empty the name so the next player starts fresh
  function resetSetup() { $("nameInput").value = ""; }

  /* ---------- init ---------- */
  player.name = "";                      // never pre-fill an old name
  $("difficultySelect").value = player.difficulty;
  $("bestOfSelect").value = String(player.bestOf);
  $("variantSelect").value = player.variant;
  updateSoundBtn();
  resetSetup();
  show("setup");
}
