import { CONFIG, ALTITUDE_ZONES, QUESTIONS } from "./questions.js";
import { evaluateGuess } from "./matcher.js";
import { BOARDING_SECONDS, DEDICATION_SECONDS, FLIGHT_SECONDS, ParallaxWorld } from "./world.js";
import { SoundEngine } from "./audio.js";
import { drawDedication, recipient, sender, savePostcard, starAt } from "./keepsakes.js";

const HEART_SVG = `
  <svg viewBox="0 0 9 8" aria-hidden="true">
    <path d="M1 0h2v1h1v1h1V1h1V0h2v1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1V4H0V1h1V0z"/>
    <path d="M1 1h2v1H2v1H1z"/>
  </svg>
`;

const els = {
  ui: document.querySelector(".ui-layer"),
  opening: document.getElementById("opening"),
  start: document.getElementById("start-btn"),
  submitLabel: document.getElementById("submit-label"),
  starlight: document.getElementById("starlight"),
  caption: document.getElementById("star-caption"),
  skipStars: document.getElementById("skip-stars"),
  letter: document.querySelector(".letter-card"),
  readAll: document.getElementById("read-all"),
  wish: document.getElementById("wish"),
  unwrap: document.getElementById("unwrap"),
  postcard: document.getElementById("postcard-btn"),
  postcardStatus: document.getElementById("postcard-status"),
  canvas: document.getElementById("world-canvas"),
  quizTitle: document.getElementById("quiz-title"),
  altitudeZone: document.getElementById("altitude-zone"),
  heartTrack: document.getElementById("heart-track"),
  audioToggle: document.getElementById("audio-toggle"),
  audioLabel: document.getElementById("audio-label"),
  debugControls: document.getElementById("debug-controls"),
  debugSummit: document.getElementById("debug-summit"),
  debugUp: document.getElementById("debug-up"),
  debugDown: document.getElementById("debug-down"),
  questionStage: document.getElementById("question-stage"),
  questionCard: document.getElementById("question-card"),
  questionCounter: document.getElementById("question-counter"),
  questionAltitude: document.getElementById("question-altitude"),
  questionPrompt: document.getElementById("question-prompt"),
  answerForm: document.getElementById("answer-form"),
  answerInput: document.getElementById("answer-input"),
  submitBtn: document.getElementById("submit-btn"),
  warmthMeter: document.getElementById("warmth-meter"),
  feedbackText: document.getElementById("feedback-text"),
  hintRow: document.getElementById("hint-row"),
  hintBtn: document.getElementById("hint-btn"),
  hintText: document.getElementById("hint-text"),
  finaleOverlay: document.getElementById("finale-overlay"),
  finaleTitle: document.getElementById("finale-title"),
  finaleBody: document.getElementById("finale-body"),
  finaleSignoff: document.getElementById("finale-signoff"),
  openGiftBtn: document.getElementById("open-gift-btn"),
  giftReveal: document.getElementById("gift-reveal"),
  giftRevealText: document.getElementById("gift-reveal-text"),
  admireSkyBtn: document.getElementById("admire-sky-btn"),
  replayBtn: document.getElementById("replay-btn"),
  reopenLetterBtn: document.getElementById("reopen-letter-btn")
};

const world = new ParallaxWorld(els.canvas);
const sound = new SoundEngine();

const state = {
  opening: true,
  boardingStart: null,
  starsStart: null,
  destination: "",
  index: 0,
  misses: 0,
  locked: false,
  finished: false,
  debug: false
};

function zoneIndex(answered) {
  return Math.round(answered / QUESTIONS.length * (ALTITUDE_ZONES.length - 1));
}

function updateHud() {
  const zone = ALTITUDE_ZONES[zoneIndex(state.index)];
  els.altitudeZone.textContent = `${zone.label} · ${zone.altText}`;

  const pips = els.heartTrack.querySelectorAll(".heart-pip");
  pips.forEach((pip, i) => {
    pip.classList.remove("heart-pip--empty", "heart-pip--current", "heart-pip--done");
    if (i >= state.index) pip.classList.remove("heart-pip--pop");
    if (i < state.index) {
      pip.classList.add("heart-pip--done");
    } else if (i === state.index && !state.finished) {
      pip.classList.add("heart-pip--current");
    } else {
      pip.classList.add("heart-pip--empty");
    }
  });
  els.heartTrack.setAttribute("aria-label", `${state.index} of ${QUESTIONS.length} memories shared`);
  updateDebugControls();
}

function updateDebugControls() {
  els.debugControls.classList.toggle("hidden", !state.debug);
  els.debugSummit.disabled = state.locked || state.index === QUESTIONS.length;
  els.debugUp.disabled = state.locked || state.index === QUESTIONS.length;
  els.debugDown.disabled = state.locked || state.index === 0;
}

function handleDebugKey(event) {
  if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.key === "F2" || (state.debug && event.key === "Escape")) {
    event.preventDefault();
    if (event.repeat) return;
    state.debug = !state.debug;
    if (state.debug && state.opening) finishOpening();
    updateDebugControls();
    return;
  }
  if (!state.debug || event.target === els.wish) return;
  if (event.key === "End") {
    event.preventDefault();
    if (!event.repeat) goToStage(QUESTIONS.length, { instant: true, skipSummitIntro: event.shiftKey });
    return;
  }
  if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
  event.preventDefault();
  if (!event.repeat) {
    const direction = event.key === "ArrowUp" ? 1 : -1;
    goToStage(state.index + direction, { instant: event.shiftKey });
  }
}

function buildHeartTrack() {
  els.heartTrack.innerHTML = "";
  QUESTIONS.forEach((_, idx) => {
    const pip = document.createElement("span");
    pip.className = "heart-pip heart-pip--empty";
    pip.dataset.idx = String(idx);
    pip.innerHTML = HEART_SVG;
    els.heartTrack.appendChild(pip);
  });
}

function setWarmthFeedback(result) {
  const pips = els.warmthMeter.querySelectorAll(".warmth-pip");
  if (!result || result.tier === "empty") {
    els.warmthMeter.classList.add("hidden");
  } else {
    els.warmthMeter.classList.remove("hidden");
    const colorClass =
      result.tier === "pass"
        ? "is-lit-hot"
        : result.tier === "warm"
          ? "is-lit-warm"
          : result.tier === "lukewarm"
            ? "is-lit-lukewarm"
            : "is-lit-cold";

    pips.forEach((pip, idx) => {
      pip.className = "warmth-pip";
      if (idx < result.pips) {
        pip.classList.add(colorClass);
      }
    });
  }

  els.feedbackText.className = "feedback-text";
  if (result) {
    if (result.tier === "warm") els.feedbackText.classList.add("is-warm");
    if (result.tier === "lukewarm") els.feedbackText.classList.add("is-lukewarm");
    if (result.tier === "pass") els.feedbackText.classList.add("is-pass");
    els.feedbackText.textContent = result.message;
  } else {
    els.feedbackText.textContent = "";
  }
}

function finishOpening() {
  state.opening = false;
  state.boardingStart = null;
  world.boarding = BOARDING_SECONDS;
  els.opening.inert = true;
  els.opening.classList.add("hidden");
  els.ui.classList.remove("is-opening");
  els.questionStage.classList.remove("hidden");
  renderQuestion();
}

function renderQuestion() {
  const q = QUESTIONS[state.index];

  state.misses = 0;
  state.locked = false;

  els.questionCounter.textContent = `MEMORY ${String(state.index + 1).padStart(2, "0")}`;
  els.questionAltitude.textContent = q.title;
  els.questionPrompt.textContent = q.prompt;
  els.questionCard.classList.toggle("is-choice", !!q.choice);
  els.submitLabel.textContent = q.choice || "ASCEND";
  els.answerInput.value = "";
  els.answerInput.disabled = !!q.choice;
  els.answerInput.classList.toggle("hidden", !!q.choice);
  els.submitBtn.disabled = false;

  els.questionCard.classList.remove("is-hidden", "is-correct", "is-shaking");
  els.hintRow.classList.add("hidden");
  els.hintBtn.classList.remove("hidden");
  els.hintText.classList.add("hidden");
  els.hintText.textContent = q.hint || "";

  setWarmthFeedback(null);
  updateHud();

  if (q.choice) els.submitBtn.focus();
  else if (window.matchMedia("(pointer: fine)").matches) els.answerInput.focus();
}

function triggerShake() {
  els.questionCard.classList.remove("is-shaking");
  void els.questionCard.offsetWidth;
  els.questionCard.classList.add("is-shaking");
}

function startSummit(instant) {
  sound.quiet = true;
  els.ui.classList.add("at-summit");
  els.questionStage.classList.add("hidden");
  state.starsStart = world.time;
  world.summitTime = 0;
  if (instant || world.reducedMotion.matches) {
    showFinale(true);
    return;
  }
  state.locked = false;
  updateDebugControls();
  els.caption.textContent = "Look up…";
  els.starlight.classList.remove("hidden");
  els.skipStars.focus();
}

function finishLetter() {
  els.letter.classList.remove("writing");
  els.readAll.classList.add("hidden");
}

function openGift() {
  if (!world.reducedMotion.matches) {
    els.letter.inert = true;
    els.unwrap.classList.remove("hidden");
    els.unwrap.focus();
  } else {
    revealGift();
  }
}

function revealGift() {
  els.unwrap.classList.add("hidden");
  els.letter.inert = false;
  els.openGiftBtn.classList.add("hidden");
  els.giftReveal.classList.remove("hidden");
  els.giftReveal.focus({ preventScroll: true });
  els.giftReveal.scrollIntoView({ block: "nearest" });
  sound.playGiftOpen();
  world.spawnFirework(0.35, 0.2);
  world.spawnFirework(0.65, 0.22);
}

function showFinale(instant = false) {
  state.starsStart = null;
  world.summitTime = DEDICATION_SECONDS;
  els.starlight.classList.add("hidden");
  state.finished = true;
  state.locked = false;
  updateDebugControls();
  els.questionStage.classList.add("hidden");
  els.reopenLetterBtn.classList.add("hidden");

  els.finaleTitle.textContent = `To ${recipient},`;
  els.finaleBody.replaceChildren();
  CONFIG.finaleParagraphs.forEach((pText, i) => {
    const p = document.createElement("p");
    p.textContent = pText;
    p.style.animationDelay = `${1.7 * i}s`;
    els.finaleBody.appendChild(p);
  });
  const signoff = [CONFIG.finaleSignoff, sender].filter(Boolean).join(", ");
  els.finaleSignoff.textContent = `${signoff ? `${signoff} ` : ""}♥`;
  els.finaleSignoff.style.animationDelay = `${1.7 * CONFIG.finaleParagraphs.length}s`;
  els.letter.classList.toggle("writing", !instant);
  els.readAll.classList.toggle("hidden", instant);
  els.postcardStatus.textContent = "";
  els.giftRevealText.textContent = CONFIG.giftReveal;
  els.openGiftBtn.classList.remove("hidden");
  els.giftReveal.classList.add("hidden");

  els.finaleOverlay.classList.remove("hidden");
  els.letter.scrollTop = 0;
  (instant ? els.openGiftBtn : els.readAll).focus({ preventScroll: true });
}

// The prologue and the dedication use the same frame clock as the flight.
function drawStory(level, time) {
  if (state.boardingStart !== null) {
    world.boarding = time - state.boardingStart;
    if (world.boarding >= BOARDING_SECONDS) finishOpening();
  }
  if (world.summitTime === null) return;
  if (state.starsStart !== null) {
    const age = time - state.starsStart;
    world.summitTime = age;
    const caption = age < 1.6 ? "Look up…" : age < 4.6
      ? "All these stars, and still…" : "I love you!";
    if (els.caption.textContent !== caption) {
      els.caption.textContent = caption;
      els.caption.animate({ opacity: [0, 1] }, { duration: 700, easing: "ease-out" });
    }
    if (age >= DEDICATION_SECONDS) showFinale();
  }
  if (!state.finished || els.finaleOverlay.classList.contains("hidden")) {
    drawDedication(world.ctx, world.summitTime);
  }
}

function touchSky(x, y) {
  if (world.flight || !els.finaleOverlay.classList.contains("hidden")) return;
  const star = starAt(els.canvas, world.summitTime, x, y);
  if (star) {
    world.touchSky(star.x, star.y, true);
    sound.playStar(star.pitch);
  } else {
    world.touchSky(x / els.canvas.clientWidth, y / els.canvas.clientHeight, false);
  }
}

function handleCorrect() {
  setWarmthFeedback(null);
  els.questionCard.classList.add("is-correct");

  const completedPip = els.heartTrack.querySelector(`.heart-pip[data-idx="${state.index}"]`);
  if (completedPip) {
    completedPip.classList.add("heart-pip--pop");
  }

  goToStage(state.index + 1);
}

// Normal play and debug navigation share the same stage and flight lifecycle.
async function goToStage(index, { instant = false, skipSummitIntro = instant } = {}) {
  if (state.locked || index < 0 || index > QUESTIONS.length || index === state.index) return;
  const previous = state.index;
  const destination = zoneIndex(index);
  const zone = ALTITUDE_ZONES[destination];
  state.locked = true;
  state.finished = false;
  state.starsStart = null;
  state.index = index;
  world.summitTime = null;
  sound.quiet = false;
  els.ui.classList.remove("at-summit");
  els.starlight.classList.add("hidden");
  updateDebugControls();
  els.answerInput.disabled = true;
  els.submitBtn.disabled = true;
  els.unwrap.classList.add("hidden");
  els.letter.inert = false;
  els.finaleOverlay.classList.add("hidden");
  els.reopenLetterBtn.classList.add("hidden");

  if (instant) {
    world.reset(destination);
  } else {
    const rising = index > previous;
    const arrival = world.flyTo(destination);
    if (rising) {
      // The destination index is the one-based number of the question just cleared.
      world.celebrateBurst(index);
      sound.playAscend(FLIGHT_SECONDS);
    }
    els.altitudeZone.textContent = `${rising ? "Rising" : "Returning"} to ${zone.label}`;
    const launchTimer = window.setTimeout(() => {
      els.questionCard.classList.add("is-hidden");
    }, 200);
    await arrival;
    window.clearTimeout(launchTimer);
  }
  if (index === QUESTIONS.length) {
    updateHud();
    startSummit(skipSummitIntro);
  } else {
    els.questionStage.classList.remove("hidden");
    renderQuestion();
  }
}

function handleSubmit(event) {
  event.preventDefault();
  if (state.opening || state.locked || state.index === QUESTIONS.length) return;

  sound.unlock();

  const q = QUESTIONS[state.index];
  if (q.choice) {
    handleCorrect();
    return;
  }
  const guess = els.answerInput.value.trim().slice(0, 40);
  // Open-ended memories accept any reply. The reply itself is the "answer".
  const result = q.anything && guess
    ? { passed: true, tier: "pass", pips: 5, message: "", matchedAnswer: guess }
    : evaluateGuess(guess, q.answers ?? []);

  if (result.passed) {
    if (q.postcardDestination) {
      state.destination = result.matchedAnswer.replace(/^\p{L}/u, c => c.toUpperCase());
    }
    handleCorrect();
    return;
  }

  setWarmthFeedback(result);
  triggerShake();

  if (result.tier === "warm" || result.tier === "lukewarm") {
    sound.playWarm();
  } else {
    sound.playCold();
  }

  state.misses += 1;
  if (state.misses >= 2 && q.hint) {
    els.hintRow.classList.remove("hidden");
  }

  els.answerInput.focus();
  els.answerInput.select();
}

function restartJourney() {
  state.opening = true;
  state.finished = false;
  state.index = 0;
  state.destination = "";
  els.wish.value = "";
  state.debug = false;
  sound.quiet = false;
  world.reset();
  world.boarding = 0;
  els.ui.classList.remove("at-summit");
  els.ui.classList.add("is-opening");
  els.finaleOverlay.classList.add("hidden");
  els.opening.inert = false;
  els.opening.classList.remove("hidden");
  updateHud();
  els.start.focus();
}

function init() {
  els.quizTitle.textContent = CONFIG.title;
  document.title = CONFIG.title;
  document.getElementById("opening-date").textContent = CONFIG.date.toUpperCase();
  document.getElementById("letter-date").textContent = CONFIG.date.toUpperCase();
  document.getElementById("dedication").textContent = `For ${recipient}`;
  document.getElementById("gift-dedication").textContent = `For ${recipient} ♥`;

  buildHeartTrack();
  world.start(drawStory);

  els.canvas.addEventListener("click", event => touchSky(event.offsetX, event.offsetY));
  els.canvas.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (event.repeat) return;
    if (world.summitTime >= 5.7) {
      world.touchSky(0.5, 0.205, true);
      sound.playStar(0.5);
    } else {
      touchSky(els.canvas.clientWidth * 0.32, els.canvas.clientHeight * 0.4);
    }
  });

  els.start.addEventListener("click", () => {
    sound.unlock();
    if (world.reducedMotion.matches) return finishOpening();
    // The title fades as they walk to the basket; it can't be pressed again.
    els.opening.inert = true;
    els.opening.classList.add("hidden");
    state.boardingStart = world.time;
  });
  els.skipStars.addEventListener("click", () => showFinale());
  els.readAll.addEventListener("click", finishLetter);
  els.finaleSignoff.addEventListener("animationend", finishLetter);
  els.wish.addEventListener("input", () => { els.postcardStatus.textContent = ""; });
  els.postcard.addEventListener("click", async () => {
    els.postcard.disabled = true;
    try {
      await savePostcard(world, state.destination, els.wish.value.trim());
      els.postcardStatus.textContent = "Your postcard is ready ♥";
    } catch {
      els.postcardStatus.textContent = "Couldn’t create the postcard. Try again?";
    } finally {
      els.postcard.disabled = false;
    }
  });

  const unlockOnce = () => {
    sound.unlock();
    window.removeEventListener("pointerdown", unlockOnce);
    window.removeEventListener("keydown", unlockOnce);
  };
  window.addEventListener("pointerdown", unlockOnce, { passive: true });
  window.addEventListener("keydown", unlockOnce, { passive: true });

  els.answerForm.addEventListener("submit", handleSubmit);
  window.addEventListener("keydown", handleDebugKey);
  els.debugSummit.addEventListener("click", event => goToStage(QUESTIONS.length, { instant: true, skipSummitIntro: event.shiftKey }));
  els.debugUp.addEventListener("click", event => goToStage(state.index + 1, { instant: event.shiftKey }));
  els.debugDown.addEventListener("click", event => goToStage(state.index - 1, { instant: event.shiftKey }));

  els.hintBtn.addEventListener("click", () => {
    els.hintBtn.classList.add("hidden");
    els.hintText.classList.remove("hidden");
    els.answerInput.focus();
  });

  els.audioToggle.addEventListener("click", () => {
    const on = sound.toggle();
    els.audioToggle.setAttribute("aria-pressed", String(on));
    els.audioLabel.textContent = on ? "ON" : "OFF";
  });

  const scene = els.unwrap.querySelector(".gift-scene");
  for (let i = 0; i < 24; i++) {
    const spark = document.createElement("i");
    spark.style.setProperty("--angle", `${i * 15}deg`);
    spark.style.setProperty("--reach", `${-1400 - Math.random() * 950}%`);
    scene.appendChild(spark);
  }
  els.openGiftBtn.addEventListener("click", openGift);
  els.unwrap.addEventListener("click", revealGift);
  els.unwrap.addEventListener("animationend", event => {
    if (event.target === els.unwrap) revealGift();
  });

  els.admireSkyBtn.addEventListener("click", () => {
    els.finaleOverlay.classList.add("hidden");
    els.reopenLetterBtn.classList.remove("hidden");
  });

  els.reopenLetterBtn.addEventListener("click", () => {
    els.reopenLetterBtn.classList.add("hidden");
    els.finaleOverlay.classList.remove("hidden");
  });

  els.replayBtn.addEventListener("click", restartJourney);
}

init();
