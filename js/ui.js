/* Screen effects, sound and rendering (browser only) */
const $ = (id) => document.getElementById(id);

/* ---------- celebration effects (paper confetti + gifts) ---------- */
const fxCanvas = $("fx");
const fxCtx = fxCanvas.getContext("2d");
const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const PAPER_COLORS = ["#f43f5e", "#fb923c", "#facc15", "#34d399", "#38bdf8", "#8b5cf6", "#ec4899"];
const GIFTS = ["🎁", "🎉", "🎈", "⭐", "🏆", "🍫", "💖", "🎊"];
const CHEER = ["🍀", "💪", "🤗", "⭐", "💖", "🎈", "🎁", "🎊"];   // when the AI wins: encouragement
let parts = [];
let fxRunning = false;
let rainTimer = null;

function sizeFx() {
  fxCanvas.width = window.innerWidth || document.documentElement.clientWidth || 800;
  fxCanvas.height = window.innerHeight || document.documentElement.clientHeight || 600;
}
window.addEventListener("resize", sizeFx);
sizeFx();

function addPart(x, y, vx, vy, gift) {
  parts.push({
    x, y, vx, vy,
    gift: gift ? GIFTS[Math.floor(Math.random() * GIFTS.length)] : null,
    color: PAPER_COLORS[Math.floor(Math.random() * PAPER_COLORS.length)],
    w: 8 + Math.random() * 8, h: 12 + Math.random() * 10,
    size: 22 + Math.random() * 18,
    rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3,
  });
}

// one slow, swaying emoji (snow style)
function addSnow(x, y, set = GIFTS) {
  parts.push({
    snow: true, x, y, vx: 0, vy: 2.8 + Math.random() * 2.4,
    gift: set[Math.floor(Math.random() * set.length)],
    size: 20 + Math.random() * 22,
    t: Math.random() * 6.28, sway: 0.4 + Math.random() * 0.9,
    rot: 0, vr: 0,
  });
}

let fxRaf = 0;
function fxLoop() {
  try {
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    parts.forEach((p) => {
      if (p.snow) {
        p.t += 0.03;
        p.x += Math.sin(p.t) * p.sway;
        p.y += p.vy;
        p.rot = Math.sin(p.t) * 0.3;
      } else {
        p.vy += 0.12; p.vx *= 0.995;
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      }
      fxCtx.save();
      fxCtx.translate(p.x, p.y); fxCtx.rotate(p.rot);
      if (p.gift) { fxCtx.font = p.size + "px serif"; fxCtx.textAlign = "center"; fxCtx.fillText(p.gift, 0, 0); }
      else { fxCtx.fillStyle = p.color; fxCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); }
      fxCtx.restore();
    });
    parts = parts.filter((p) => p.y < fxCanvas.height + 60);
  } catch (e) { /* one bad frame must never stop the snow */ }
  if (parts.length || rainTimer) fxRaf = requestAnimationFrame(fxLoop);
  else { fxRunning = false; try { fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height); } catch (e) { /* ignore */ } }
}
function startFx() { cancelAnimationFrame(fxRaf); fxRunning = true; fxRaf = requestAnimationFrame(fxLoop); }

// emojis fall slowly from the top like snow
function snowfall(ms, perTick, tickMs, set) {
  if (reduceMotion) return;
  sizeFx();                       // always use the real window size at the moment the snow starts
  clearInterval(rainTimer);
  const end = Date.now() + ms;
  rainTimer = setInterval(() => {
    for (let i = 0; i < perTick; i++) addSnow(Math.random() * fxCanvas.width, -40, set);
    if (Date.now() > end) { clearInterval(rainTimer); rainTimer = null; }
  }, tickMs);
  startFx();
}

// round win: light snow for ~3 seconds
function burst() { snowfall(3000, 1, 150); }

// match win: heavy snow of gifts for ~10 seconds
function celebrate(won = true) { snowfall(10000, 3, 100, won ? GIFTS : CHEER); }
function stopFx() { clearInterval(rainTimer); rainTimer = null; parts = []; }

/* ---------- sound ---------- */
let audioCtx = null;
function beep(freq = 440, dur = 0.12) {
  if (!player.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.frequency.value = freq;
    g.gain.value = 0.08;
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* ignore */ }
}
// Voice (browser text-to-speech). Returns true if it spoke.
function speak(text, rate = 1) {
  if (!player.sound || !("speechSynthesis" in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = rate; u.pitch = 1.1; u.volume = 1; u.lang = "en-US";
    window.speechSynthesis.speak(u);
    return true;
  } catch (e) { return false; }
}

function updateSoundBtn() {
  $("soundBtn").textContent = player.sound ? "🔊 Sound & Voice: On" : "🔇 Sound & Voice: Off";
  $("soundBtn").setAttribute("aria-pressed", String(player.sound));
}

/* ---------- views ---------- */
function show(view) {
  ["setup", "game", "endScreen", "stats"].forEach((v) => $(v).classList.toggle("hidden", v !== view));
  $("navPlay").classList.toggle("active", view !== "stats");
  $("navStats").classList.toggle("active", view === "stats");
}
let lastGameView = "setup";

const opponentName = () => (state.tour ? PERSONALITIES[state.tour.index].name : "AI");
const modeLabel = () => (state.tour
  ? `Tournament ${state.tour.index + 1}/3: ${opponentName()} (${PERSONALITIES[state.tour.index].style})`
  : cap(state.difficulty)) + (state.variant === "ls" ? " · Lizard-Spock" : "");

function renderScore() {
  [["scoreMe", state.score.me], ["scoreAi", state.score.ai]].forEach(([id, v]) => {
    const el = $(id);
    if (el.textContent !== String(v)) { el.classList.remove("pulse"); void el.offsetWidth; el.classList.add("pulse"); }
    el.textContent = v;
  });
  $("roundInfo").textContent = `Round ${Math.min(state.round, state.bestOf)} of ${state.bestOf}`;
  $("matchInfo").textContent = `Best of ${state.bestOf} · ${state.bestOf} rounds · ${modeLabel()}`;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function renderReveal(playerMove, ai, result) {
  const me = $("handMe"), op = $("handAi"), cnt = $("countText");
  me.className = "hand shake-me"; op.className = "hand shake-ai";
  me.textContent = "✊"; op.textContent = "✊";
  $("resultBanner").textContent = ""; $("resultBanner").className = "banner";
  // silent on purpose: no sound and no voice during the rounds
  // (voice only at the start = greeting, and at the end of the match = result)
  for (const word of ["Rock…", "Paper…", "Scissors!"]) {
    cnt.textContent = word;
    await wait(650);
  }
  me.className = "hand pop"; op.className = "hand pop";
  me.textContent = ICON[playerMove]; op.textContent = ICON[ai.move];
  cnt.textContent = "";
  const text = result === "win" ? "You win this round! 🎉" : result === "loss" ? "AI wins this round 🤖" : "It's a draw 🤝";
  const b = $("resultBanner");
  b.textContent = `${text} (${cap(playerMove)} vs ${cap(ai.move)})`;  // aria-live announces this
  b.className = "banner " + result;
  me.classList.toggle("winner", result === "win");
  op.classList.toggle("winner", result === "loss");
  me.classList.toggle("loser", result === "loss");
  op.classList.toggle("loser", result === "win");
}

function fanfare() {
  [523, 659, 784, 1047, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.2), i * 160));
}

function addLogRow(entry, list, showWhy) {
  const li = document.createElement("li");
  li.className = entry.result;
  const verdict = entry.result === "win" ? "You won" : entry.result === "loss" ? "AI won" : "Draw";
  li.textContent = `Round ${entry.round}: You ${cap(entry.me)} · AI ${cap(entry.ai)} → ${verdict}`;
  if (showWhy && entry.reason) {
    const s = document.createElement("span");
    s.className = "why"; s.textContent = "🤖 " + entry.reason;
    li.appendChild(s);
  }
  list.prepend(li);
}

/* ---------- stats page ---------- */
function renderStats() {
  const variant = $("statsVariant").value;
  const stats = allStats[variant];
  const winPct = stats.games ? Math.round((stats.wins / stats.games) * 100) : 0;
  const fav = stats.games ? cap(topKey(stats.moves)) : "—";
  const aiAcc = stats.aiTried ? Math.round((stats.aiHit / stats.aiTried) * 100) + "%" : "—";
  const items = [
    ["Rounds played", stats.games], ["Wins", stats.wins], ["Losses", stats.losses], ["Draws", stats.draws],
    ["Win %", winPct + "%"], ["Longest win streak", stats.best], ["Favourite move", fav],
    ["Matches won", `${stats.matchesWon}/${stats.matches}`], ["AI accuracy (hard / Oracle)", aiAcc],
  ];
  $("statGrid").innerHTML = "";
  items.forEach(([label, val]) => {
    const d = document.createElement("div"); d.className = "stat";
    const s = document.createElement("strong"); s.textContent = val;
    const l = document.createElement("span"); l.textContent = label;
    d.append(s, l); $("statGrid").appendChild(d);
  });
  const total = stats.games || 1;
  $("moveBars").innerHTML = "";
  VARIANTS[variant].moves.forEach((m) => {
    const pct = Math.round((stats.moves[m] / total) * 100);
    const row = document.createElement("div"); row.className = "bar-row";
    row.innerHTML = `<span class="name">${ICON[m]} ${cap(m)}</span><div class="bar"><div style="width:${pct}%"></div></div><span>${stats.moves[m]} (${pct}%)</span>`;
    $("moveBars").appendChild(row);
  });
}

/* ---------- shareable summary card (Canvas) ---------- */
function downloadCard() {
  if (!lastSummary) return;
  const c = document.createElement("canvas");
  c.width = 900; c.height = 500;
  const x = c.getContext("2d");
  x.fillStyle = "#17171a"; x.fillRect(0, 0, 900, 500);
  x.strokeStyle = "#e11d2e"; x.lineWidth = 12; x.strokeRect(6, 6, 888, 488);
  x.textAlign = "center";
  const line = (text, y, size, color) => {
    x.font = `bold ${size}px system-ui, sans-serif`; x.fillStyle = color; x.fillText(text, 450, y, 840);
  };
  line("Rock Paper Scissors", 70, 34, "#e11d2e");
  line(lastSummary.title, 140, 40, "#ffffff");
  line(lastSummary.score, 215, 52, "#ffffff");
  line(lastSummary.info, 260, 22, "#a1a1aa");
  const step = 840 / lastSummary.rounds.length;
  lastSummary.rounds.forEach((r, i) => {
    const cx = 30 + step * i + step / 2;
    x.font = "44px serif"; x.fillStyle = "#ffffff";
    x.fillText(ICON[r.me], cx, 340); x.fillText(ICON[r.ai], cx, 410);
    x.font = "bold 18px system-ui, sans-serif";
    x.fillStyle = r.result === "win" ? "#4ade80" : r.result === "loss" ? "#f87171" : "#fbbf24";
    x.fillText(r.result.toUpperCase(), cx, 455);
  });
  const a = document.createElement("a");
  a.download = "rps-result.png"; a.href = c.toDataURL("image/png");
  a.click();
}
