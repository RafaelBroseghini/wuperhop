/**
 * Client-side proximity answer matcher.
 * Normalizes punctuation/diacritics/articles and combines Levenshtein
 * similarity with token overlap so close spellings pass and near misses
 * give encouraging "getting warmer" feedback.
 */

const LEADING_ARTICLES = /^(the|a|an|our|my)\s+/i;

export function normalizeText(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripArticle(normalized) {
  return normalized.replace(LEADING_ARTICLES, "").trim();
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Uint16Array(n + 1);
  let curr = new Uint16Array(n + 1);

  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const del = prev[j] + 1;
      const ins = curr[j - 1] + 1;
      const sub = prev[j - 1] + cost;
      curr[j] = del < ins ? (del < sub ? del : sub) : (ins < sub ? ins : sub);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[n];
}

function tokenScore(guess, target) {
  const gTokens = guess.split(" ").filter(Boolean);
  const tTokens = target.split(" ").filter(Boolean);
  if (!gTokens.length || !tTokens.length) return 0;

  let matched = 0;
  for (const gt of gTokens) {
    let best = 0;
    for (const tt of tTokens) {
      if (gt === tt) {
        best = 1;
        break;
      }
      const maxLen = Math.max(gt.length, tt.length);
      if (maxLen >= 4) {
        const sim = 1 - levenshtein(gt, tt) / maxLen;
        if (sim > best) best = sim;
      }
    }
    if (best >= 0.78) matched += best;
  }

  return matched / Math.max(gTokens.length, tTokens.length);
}

function scorePair(guessRaw, targetRaw) {
  const g = normalizeText(guessRaw);
  const t = normalizeText(targetRaw);
  if (!g || !t) return 0;

  if (g === t) return 1;

  const gClean = stripArticle(g);
  const tClean = stripArticle(t);
  if (gClean && gClean === tClean) return 1;

  // Substring forgiveness for multi-word answers (e.g. "at the coffee shop" matching "coffee shop")
  if (tClean.length >= 4 && gClean.includes(tClean)) {
    return 0.94;
  }
  if (gClean.length >= 5 && tClean.includes(gClean)) {
    return Math.min(0.92, 0.72 + (gClean.length / tClean.length) * 0.24);
  }

  const maxLen = Math.max(gClean.length, tClean.length);
  const dist = levenshtein(gClean, tClean);
  const levSim = maxLen > 0 ? 1 - dist / maxLen : 0;

  // Very short words (2-3 chars) shouldn't accidentally pass on 1-char coincidences
  if (tClean.length <= 3 && dist > 0) {
    return Math.min(levSim, 0.55);
  }

  const tokSim = tokenScore(gClean, tClean);
  return Math.max(levSim, tokSim * 0.96);
}

/**
 * Evaluates a player's guess against all accepted answers for a question.
 * Returns { passed, tier, score, pips, message }.
 */
export function evaluateGuess(guess, acceptedAnswers) {
  const cleaned = normalizeText(guess);
  if (!cleaned) {
    return {
      passed: false,
      tier: "empty",
      score: 0,
      pips: 0,
      message: "What comes to mind?"
    };
  }

  let bestScore = 0;
  let matchedAnswer;
  for (const ans of acceptedAnswers) {
    const s = scorePair(cleaned, ans);
    if (s > bestScore) {
      bestScore = s;
      matchedAnswer = ans;
    }
    if (bestScore >= 1) break;
  }

  // Pass threshold: exact or forgiving typo match
  if (bestScore >= 0.8) {
    return {
      passed: true,
      tier: "pass",
      score: bestScore,
      pips: 5,
      matchedAnswer,
      message: "I knew you’d remember."
    };
  }

  if (bestScore >= 0.62) {
    return {
      passed: false,
      tier: "warm",
      score: bestScore,
      pips: 4,
      message: "You’re so close. Say it a little differently?"
    };
  }

  if (bestScore >= 0.42) {
    return {
      passed: false,
      tier: "lukewarm",
      score: bestScore,
      pips: 3,
      message: "Getting warmer… I can almost picture it."
    };
  }

  if (bestScore >= 0.25) {
    return {
      passed: false,
      tier: "cold",
      score: bestScore,
      pips: 2,
      message: "Not quite. What else do you remember?"
    };
  }

  return {
    passed: false,
    tier: "cold",
    score: bestScore,
    pips: 1,
    message: "Take your time. I’m right here."
  };
}
