"use strict";

/* Snake Battle Typing — a gentle typing game for kids.
   Snakes slide toward the player; type each snake's letters to stop it.
   Difficulty grows from single home-row letters to longer words,
   faster snakes, and a boss snake every 5 levels. */

const WORD_POOLS = {
  firstKeys: ["f", "j"],
  letters: "asdfghjkl".split(""),
  twoLetter: ["go", "hi", "up", "me", "we", "do", "so", "be", "it", "am", "an", "at", "in", "on", "my", "ox"],
  threeLetter: ["cat", "dog", "sun", "egg", "pig", "bee", "ant", "fox", "cow", "hen", "bus", "red", "big", "fun", "run", "hop", "map", "cup", "top", "jam"],
  fourFive: ["frog", "fish", "bird", "duck", "bear", "lion", "cake", "star", "moon", "tree", "leaf", "rain", "snow", "jump", "play", "sing", "happy", "apple", "kite", "book"],
  longWords: ["banana", "turtle", "rainbow", "sunshine", "puppy", "kitten", "garden", "rocket", "butterfly", "elephant", "dolphin", "penguin", "giraffe", "cupcake", "balloon"]
};

const BOSS_WORD_SETS = [
  ["big", "snake"],
  ["super", "frog"],
  ["happy", "turtle"],
  ["magic", "rainbow"],
  ["brave", "penguin"]
];

const SNAKE_COLORS = [
  { body: "#51cf66", belly: "#d3f9d8", spots: "#2f9e44" },
  { body: "#4dabf7", belly: "#d0ebff", spots: "#1971c2" },
  { body: "#ffa94d", belly: "#ffe8cc", spots: "#e8590c" },
  { body: "#da77f2", belly: "#f3d9fa", spots: "#862e9c" },
  { body: "#ff8787", belly: "#ffe3e3", spots: "#c92a2a" },
  { body: "#ffd43b", belly: "#fff3bf", spots: "#e0a800" }
];

const LANES = [4, 27, 50, 73]; // left % positions inside the playfield
const MAX_HEARTS = 5;
const ENCOURAGEMENTS = [
  "Great typing!",
  "You did it!",
  "Super job!",
  "Wow, nice work!",
  "Keep going, superstar!"
];
const GENTLE_MISSES = [
  "Oops, that snake slipped by. The next one is yours!",
  "So close! Shake it off and keep typing!",
  "No worries — every try makes you faster!"
];

const state = {
  playing: false,
  paused: false,
  level: 1,
  score: 0,
  stars: 0,
  hearts: MAX_HEARTS,
  snakes: [],
  nextSnakeId: 1,
  defeatedThisLevel: 0,
  quotaThisLevel: 6,
  bossSpawnedThisLevel: false,
  spawnTimer: 0,
  lastFrameTime: 0,
  freezeUntil: 0,
  defeatCount: 0,
  soundOn: true,
  voiceOn: true,
  lastSpoken: "",
  transitionUntil: 0
};

const FINGERS = {
  a: "left pinky finger", q: "left pinky finger", z: "left pinky finger",
  s: "left ring finger", w: "left ring finger", x: "left ring finger",
  d: "left middle finger", e: "left middle finger", c: "left middle finger",
  f: "left pointer finger", r: "left pointer finger", v: "left pointer finger",
  g: "left pointer finger", t: "left pointer finger", b: "left pointer finger",
  h: "right pointer finger", y: "right pointer finger", n: "right pointer finger",
  j: "right pointer finger", u: "right pointer finger", m: "right pointer finger",
  k: "right middle finger", i: "right middle finger",
  l: "right ring finger", o: "right ring finger", p: "right pinky finger"
};

function speakKey(key) {
  if (!state.voiceOn || !key || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const finger = FINGERS[key] || "finger";
    const utter = new SpeechSynthesisUtterance(key.toUpperCase() + ". " + finger + ".");
    utter.rate = 0.95;
    utter.pitch = 1.1;
    window.speechSynthesis.speak(utter);
  } catch (e) { /* voice is a bonus; never break the game */ }
}

const els = {};
let audioCtx = null;

function $(id) {
  return document.getElementById(id);
}

function init() {
  els.playfield = $("playfield");
  els.snakeLayer = $("snakeLayer");
  els.effectLayer = $("effectLayer");
  els.levelValue = $("levelValue");
  els.scoreValue = $("scoreValue");
  els.starsValue = $("starsValue");
  els.heartsValue = $("heartsValue");
  els.messageBar = $("messageBar");
  els.nextKeyHint = $("nextKeyHint");
  els.fingerHint = $("fingerHint");
  els.startScreen = $("startScreen");
  els.pauseScreen = $("pauseScreen");
  els.restScreen = $("restScreen");
  els.levelBanner = $("levelBanner");
  els.pauseBtn = $("pauseBtn");
  els.soundBtn = $("soundBtn");
  els.voiceBtn = $("voiceBtn");
  els.keyboardBtn = $("keyboardBtn");
  els.keyboardSection = $("keyboardSection");
  els.onscreenKeyboard = $("onscreenKeyboard");
  els.finalScore = $("finalScore");
  els.finalStars = $("finalStars");
  els.finalLevel = $("finalLevel");

  buildOnscreenKeyboard();
  updateHud();

  $("startBtn").addEventListener("click", startGame);
  $("playAgainBtn").addEventListener("click", startGame);
  $("resumeBtn").addEventListener("click", togglePause);
  els.pauseBtn.addEventListener("click", togglePause);
  els.soundBtn.addEventListener("click", toggleSound);
  els.voiceBtn.addEventListener("click", toggleVoice);
  els.keyboardBtn.addEventListener("click", toggleKeyboard);
  document.addEventListener("keydown", onKeyDown);
}

/* ---------- Difficulty & words ---------- */

function getWordForLevel(level) {
  let pool;
  if (level <= 1) pool = WORD_POOLS.firstKeys;
  else if (level === 2) pool = WORD_POOLS.letters;
  else if (level === 3) pool = WORD_POOLS.twoLetter;
  else if (level === 4) pool = WORD_POOLS.threeLetter;
  else if (level === 5) pool = WORD_POOLS.fourFive;
  else if (level <= 7) pool = WORD_POOLS.fourFive.concat(WORD_POOLS.longWords.slice(0, 6));
  else pool = WORD_POOLS.longWords;
  return pool[Math.floor(Math.random() * pool.length)];
}

function isBossLevel(level) {
  return level % 5 === 0;
}

function quotaForLevel(level) {
  return isBossLevel(level) ? 3 : 5 + Math.min(level, 5);
}

function snakeSpeedForLevel(level) {
  // pixels per second, grows gently with level
  return 26 + level * 5;
}

function spawnIntervalForLevel(level) {
  return Math.max(1.4, 3.2 - level * 0.22);
}

function maxSnakesForLevel(level) {
  return Math.min(2 + Math.floor(level / 2), 5);
}

/* ---------- Sound (WebAudio, no assets) ---------- */

function ensureAudio() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}

function playTone(freq, duration, type, delay, volume) {
  if (!state.soundOn || !audioCtx) return;
  const start = audioCtx.currentTime + (delay || 0);
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(volume || 0.15, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(start);
  osc.stop(start + duration);
}

function soundCorrect() { playTone(660, 0.09, "sine", 0, 0.12); playTone(880, 0.08, "sine", 0.05, 0.1); }
function soundWrong() { playTone(196, 0.14, "triangle", 0, 0.08); }
function soundDefeat() { [523, 659, 784, 1047].forEach((f, i) => playTone(f, 0.12, "sine", i * 0.06, 0.12)); }
function soundLevelUp() { [392, 523, 659, 784, 1047].forEach((f, i) => playTone(f, 0.16, "triangle", i * 0.09, 0.14)); }
function soundHeartLost() { playTone(330, 0.18, "sine", 0, 0.08); playTone(262, 0.22, "sine", 0.12, 0.07); }
function soundPowerUp() { [784, 988, 1175].forEach((f, i) => playTone(f, 0.12, "sine", i * 0.07, 0.12)); }

/* ---------- Snakes ---------- */

function snakeSvg(color, isBoss) {
  const crown = isBoss
    ? '<path d="M118 18 L126 4 L134 16 L142 4 L148 18 Z" fill="#ffd93d" stroke="#e0a800" stroke-width="2"/>'
    : "";
  return '<svg viewBox="0 0 170 90" aria-hidden="true">' +
    '<path d="M8 68 Q40 30 70 58 Q96 82 118 52 Q132 34 140 30" fill="none" stroke="' + color.body + '" stroke-width="20" stroke-linecap="round"/>' +
    '<path d="M8 68 Q40 30 70 58 Q96 82 118 52" fill="none" stroke="' + color.belly + '" stroke-width="7" stroke-linecap="round" opacity="0.8"/>' +
    '<circle cx="48" cy="46" r="5" fill="' + color.spots + '"/>' +
    '<circle cx="86" cy="62" r="5" fill="' + color.spots + '"/>' +
    '<circle cx="108" cy="48" r="4" fill="' + color.spots + '"/>' +
    '<circle cx="140" cy="28" r="17" fill="' + color.body + '" stroke="' + color.spots + '" stroke-width="3"/>' +
    '<circle cx="135" cy="24" r="3.2" fill="#212529"/>' +
    '<circle cx="147" cy="24" r="3.2" fill="#212529"/>' +
    '<path d="M134 36 Q141 41 148 36" stroke="#212529" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
    '<path d="M154 30 L166 26 M166 26 L162 21 M166 26 L162 31" stroke="#e03131" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
    crown +
    '</svg>';
}

function spawnSnake() {
  const now = performance.now();
  const wantBoss = isBossLevel(state.level) && !state.bossSpawnedThisLevel &&
    state.defeatedThisLevel >= state.quotaThisLevel;

  const lane = LANES[Math.floor(Math.random() * LANES.length)];
  const el = document.createElement("div");
  el.className = "snake";

  let snake;
  if (wantBoss) {
    state.bossSpawnedThisLevel = true;
    const words = BOSS_WORD_SETS[Math.floor(Math.random() * BOSS_WORD_SETS.length)];
    el.classList.add("is-boss");
    snake = {
      id: state.nextSnakeId++, el: el, lane: 32, y: -140,
      words: words.slice(), wordIndex: 0, word: words[0], progress: 0,
      isBoss: true, kind: "boss", speed: snakeSpeedForLevel(state.level) * 0.62,
      alive: true
    };
    el.innerHTML = '<div class="word-bubble"></div>' + snakeSvg(SNAKE_COLORS[3], true) +
      '<div><span class="snake-badge badge-boss">Boss Snake!</span></div>';
    setMessage("Here comes the Boss Snake! Type both words to stop it!");
  } else {
    // Occasional power-up snakes: freeze star or extra heart
    let kind = "normal";
    if (state.defeatCount > 0 && state.defeatCount % 7 === 0) kind = "freeze";
    else if (state.hearts < MAX_HEARTS && state.defeatCount > 0 && state.defeatCount % 5 === 0) kind = "heart";
    const color = SNAKE_COLORS[Math.floor(Math.random() * SNAKE_COLORS.length)];
    snake = {
      id: state.nextSnakeId++, el: el, lane: lane, y: -140,
      words: null, wordIndex: 0, word: getWordForLevel(state.level), progress: 0,
      isBoss: false, kind: kind, speed: snakeSpeedForLevel(state.level) * (0.85 + Math.random() * 0.3),
      alive: true
    };
    let badge = "";
    if (kind === "freeze") badge = '<div><span class="snake-badge badge-freeze">Freeze Star</span></div>';
    if (kind === "heart") badge = '<div><span class="snake-badge badge-heart">Heart Snake</span></div>';
    el.innerHTML = '<div class="word-bubble"></div>' + snakeSvg(color, false) + badge;
  }

  el.style.left = snake.lane + "%";
  el.style.top = snake.y + "px";
  els.snakeLayer.appendChild(el);
  state.snakes.push(snake);
  renderWord(snake);
  state.spawnTimer = now + spawnIntervalForLevel(state.level) * 1000;
}

function renderWord(snake) {
  const bubble = snake.el.querySelector(".word-bubble");
  if (!bubble) return;
  let html = "";
  for (let i = 0; i < snake.word.length; i++) {
    const cls = i < snake.progress ? "letter typed" : (i === snake.progress ? "letter current" : "letter");
    html += '<span class="' + cls + '">' + snake.word[i] + "</span>";
  }
  bubble.innerHTML = html;
}

function getTargetSnake() {
  let target = null;
  for (const s of state.snakes) {
    if (!s.alive) continue;
    if (!target || s.y > target.y) target = s;
  }
  return target;
}

function refreshTargetHighlight() {
  const target = getTargetSnake();
  for (const s of state.snakes) {
    s.el.classList.toggle("is-target", target !== null && s.id === target.id);
  }
  const nextKey = target ? target.word[target.progress] : null;
  els.nextKeyHint.textContent = nextKey ? nextKey.toUpperCase() : "—";
  if (els.fingerHint) {
    els.fingerHint.textContent = nextKey ? " (" + (FINGERS[nextKey] || "finger") + ")" : "";
  }
  highlightKeyboardKey(nextKey);
  const spokenMark = target ? target.id + ":" + target.progress : "";
  if (state.playing && !state.paused && nextKey && spokenMark !== state.lastSpoken) {
    state.lastSpoken = spokenMark;
    speakKey(nextKey);
  }
}

function defeatSnake(snake) {
  snake.alive = false;
  soundDefeat();
  spawnBurst(snake);
  snake.el.classList.add("defeated");
  const gained = snake.word.length * 10 + state.level * 5 + (snake.isBoss ? 100 : 0);
  state.score += gained;
  state.stars += 1;
  state.defeatCount += 1;

  if (snake.kind === "freeze") {
    state.freezeUntil = performance.now() + 4000;
    soundPowerUp();
    setMessage("Freeze Star! The snakes are frozen for a moment. Great job!");
  } else if (snake.kind === "heart") {
    state.hearts = Math.min(MAX_HEARTS, state.hearts + 1);
    soundPowerUp();
    setMessage("You got a heart back! Lovely typing!");
  } else if (snake.isBoss) {
    setMessage("You beat the Boss Snake! Amazing!");
  } else {
    setMessage(ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)]);
  }

  setTimeout(() => snake.el.remove(), 560);
  state.snakes = state.snakes.filter((s) => s.id !== snake.id);

  if (!snake.isBoss) state.defeatedThisLevel += 1;
  updateHud();
  checkLevelProgress();
}

function snakeGetsThrough(snake) {
  snake.alive = false;
  snake.el.classList.add("escaped");
  setTimeout(() => snake.el.remove(), 620);
  state.snakes = state.snakes.filter((s) => s.id !== snake.id);

  if (snake.isBoss) {
    // The boss loops back for another try instead of ending the game harshly.
    state.bossSpawnedThisLevel = false;
    state.hearts = Math.max(0, state.hearts - 1);
    soundHeartLost();
    setMessage("The Boss Snake wiggled past! It will come back — you can do it!");
  } else {
    state.hearts = Math.max(0, state.hearts - 1);
    soundHeartLost();
    setMessage(GENTLE_MISSES[Math.floor(Math.random() * GENTLE_MISSES.length)]);
  }
  updateHud();
  if (state.hearts <= 0) endGame();
}

function spawnBurst(snake) {
  const fieldRect = els.playfield.getBoundingClientRect();
  const snakeRect = snake.el.getBoundingClientRect();
  const cx = snakeRect.left - fieldRect.left + snakeRect.width / 2;
  const cy = snakeRect.top - fieldRect.top + snakeRect.height / 2;
  for (let i = 0; i < 8; i++) {
    const star = document.createElement("span");
    star.className = "burst-star";
    star.textContent = "★";
    const angle = (i / 8) * Math.PI * 2;
    star.style.left = cx + "px";
    star.style.top = cy + "px";
    star.style.setProperty("--dx", Math.cos(angle) * 70 + "px");
    star.style.setProperty("--dy", Math.sin(angle) * 70 + "px");
    els.effectLayer.appendChild(star);
    setTimeout(() => star.remove(), 720);
  }
}

/* ---------- Level flow ---------- */

function checkLevelProgress() {
  const regularDone = state.defeatedThisLevel >= state.quotaThisLevel;
  const bossDone = !isBossLevel(state.level) || (state.bossSpawnedThisLevel && !state.snakes.some((s) => s.isBoss && s.alive) && state.defeatedThisLevel >= state.quotaThisLevel && bossWasDefeated());
  if (regularDone && bossDone) {
    levelUp();
  }
}

let lastBossDefeatedLevel = 0;
function bossWasDefeated() {
  return lastBossDefeatedLevel === state.level;
}

function levelUp() {
  state.level += 1;
  state.defeatedThisLevel = 0;
  state.quotaThisLevel = quotaForLevel(state.level);
  state.bossSpawnedThisLevel = false;
  state.transitionUntil = performance.now() + 1600;
  soundLevelUp();
  const bannerText = isBossLevel(state.level)
    ? "Level " + state.level + "! A Boss Snake is coming!"
    : "Level " + state.level + "! Great job!";
  els.levelBanner.textContent = bannerText;
  els.levelBanner.classList.remove("hidden");
  setTimeout(() => els.levelBanner.classList.add("hidden"), 1550);
  setMessage("Level " + state.level + " — the words get a little trickier. You can do it!");
  updateHud();
}

function endGame() {
  state.playing = false;
  els.pauseBtn.disabled = true;
  els.finalScore.textContent = state.score;
  els.finalStars.textContent = state.stars;
  els.finalLevel.textContent = state.level;
  els.restScreen.classList.remove("hidden");
  setMessage("Time for a rest. Great practicing!");
  refreshTargetHighlight();
}

function startGame() {
  ensureAudio();
  state.playing = true;
  state.paused = false;
  state.level = 1;
  state.score = 0;
  state.stars = 0;
  state.hearts = MAX_HEARTS;
  state.defeatedThisLevel = 0;
  state.quotaThisLevel = quotaForLevel(1);
  state.bossSpawnedThisLevel = false;
  state.defeatCount = 0;
  state.freezeUntil = 0;
  state.transitionUntil = 0;
  lastBossDefeatedLevel = 0;
  for (const s of state.snakes) s.el.remove();
  state.snakes = [];
  els.startScreen.classList.add("hidden");
  els.restScreen.classList.add("hidden");
  els.pauseScreen.classList.add("hidden");
  els.pauseBtn.disabled = false;
  els.pauseBtn.textContent = "Pause";
  state.spawnTimer = performance.now() + 400;
  state.lastFrameTime = performance.now();
  setMessage("Type the letter on the snake!");
  updateHud();
  requestAnimationFrame(gameLoop);
}

function togglePause() {
  if (!state.playing) return;
  state.paused = !state.paused;
  els.pauseScreen.classList.toggle("hidden", !state.paused);
  els.pauseBtn.textContent = state.paused ? "Resume" : "Pause";
  if (!state.paused) {
    state.lastFrameTime = performance.now();
    requestAnimationFrame(gameLoop);
  }
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  els.soundBtn.textContent = state.soundOn ? "Sound: On" : "Sound: Off";
  els.soundBtn.setAttribute("aria-pressed", String(state.soundOn));
  if (state.soundOn) ensureAudio();
}

function toggleVoice() {
  state.voiceOn = !state.voiceOn;
  els.voiceBtn.textContent = state.voiceOn ? "Voice: On" : "Voice: Off";
  els.voiceBtn.setAttribute("aria-pressed", String(state.voiceOn));
  if (!state.voiceOn && "speechSynthesis" in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
}

function toggleKeyboard() {
  const hidden = els.keyboardSection.classList.toggle("hidden");
  els.keyboardBtn.textContent = hidden ? "Keys: Hide" : "Keys: Show";
  els.keyboardBtn.setAttribute("aria-pressed", String(!hidden));
}

/* ---------- Main loop ---------- */

function gameLoop(now) {
  if (!state.playing || state.paused) return;
  const dt = Math.min((now - state.lastFrameTime) / 1000, 0.05);
  state.lastFrameTime = now;

  const frozen = now < state.freezeUntil;
  const fieldHeight = els.playfield.clientHeight;
  const playerLine = fieldHeight - 120;

  if (now >= state.spawnTimer && now >= state.transitionUntil &&
      state.snakes.filter((s) => s.alive).length < maxSnakesForLevel(state.level)) {
    spawnSnake();
  }

  const toRemove = [];
  for (const snake of state.snakes) {
    if (!snake.alive) continue;
    if (!frozen) snake.y += snake.speed * dt;
    const scale = 0.62 + Math.max(0, Math.min(1, (snake.y + 140) / (playerLine + 140))) * 0.55;
    snake.el.style.top = snake.y + "px";
    snake.el.style.transform = "scale(" + scale.toFixed(3) + ")";
    if (snake.y >= playerLine) toRemove.push(snake);
  }
  for (const snake of toRemove) snakeGetsThrough(snake);

  refreshTargetHighlight();
  if (state.playing && !state.paused) requestAnimationFrame(gameLoop);
}

/* ---------- Typing ---------- */

function onKeyDown(event) {
  if (!state.playing || state.paused) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key.length !== 1 || key < "a" || key > "z") return;
  event.preventDefault();
  handleKey(key);
}

function handleKey(key) {
  ensureAudio();
  const target = getTargetSnake();
  if (!target) return;
  const expected = target.word[target.progress];
  if (key === expected) {
    target.progress += 1;
    soundCorrect();
    target.el.classList.add("hit");
    setTimeout(() => target.el.classList.remove("hit"), 140);
    if (target.progress >= target.word.length) {
      if (target.isBoss && target.wordIndex < target.words.length - 1) {
        target.wordIndex += 1;
        target.word = target.words[target.wordIndex];
        target.progress = 0;
        state.score += 30;
        setMessage("One boss word down! One more to go!");
        renderWord(target);
        updateHud();
      } else {
        if (target.isBoss) lastBossDefeatedLevel = state.level;
        defeatSnake(target);
      }
    } else {
      renderWord(target);
    }
  } else {
    soundWrong();
    target.el.classList.remove("wiggle");
    void target.el.offsetWidth; // restart the wiggle animation
    target.el.classList.add("wiggle");
    setMessage("Almost! The next letter is " + expected.toUpperCase() + ". Try again!");
  }
  refreshTargetHighlight();
}

/* ---------- HUD & keyboard ---------- */

function updateHud() {
  els.levelValue.textContent = state.level;
  els.scoreValue.textContent = state.score;
  els.starsValue.textContent = state.stars;
  let heartsHtml = "";
  for (let i = 0; i < MAX_HEARTS; i++) {
    heartsHtml += i < state.hearts ? "♥" : '<span class="heart-lost">♥</span>';
  }
  els.heartsValue.innerHTML = heartsHtml;
  els.heartsValue.setAttribute("aria-label", state.hearts + " hearts remaining");
}

function setMessage(text) {
  els.messageBar.textContent = text;
}

function buildOnscreenKeyboard() {
  const rows = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
  for (const row of rows) {
    const rowEl = document.createElement("div");
    rowEl.className = "key-row";
    for (const ch of row) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "key-btn";
      btn.textContent = ch;
      btn.dataset.key = ch;
      btn.addEventListener("click", () => {
        if (state.playing && !state.paused) handleKey(ch);
      });
      rowEl.appendChild(btn);
    }
    els.onscreenKeyboard.appendChild(rowEl);
  }
}

function highlightKeyboardKey(key) {
  const buttons = els.onscreenKeyboard.querySelectorAll(".key-btn");
  buttons.forEach((btn) => {
    btn.classList.toggle("is-next", key !== null && btn.dataset.key === key);
  });
}

document.addEventListener("DOMContentLoaded", init);
