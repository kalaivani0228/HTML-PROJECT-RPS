/* Saving and loading with localStorage */
const defaultStats = (variant = "classic") => ({
  games: 0, wins: 0, losses: 0, draws: 0,
  streak: 0, best: 0,
  moves: Object.fromEntries(VARIANTS[variant].moves.map((m) => [m, 0])),
  lastSequence: [], history: [],
  matches: 0, matchesWon: 0,
  aiTried: 0, aiHit: 0,
});
const defaultPlayer = () => ({ name: "", difficulty: "easy", bestOf: 3, sound: true, variant: "classic" });

function load(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ? { ...fallback, ...v } : fallback;
  } catch (e) { return fallback; }
}
function save(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
}

// each variant has its own stats and move history
const STATS_KEY = { classic: "rps:stats", ls: "rps:stats:ls" };
