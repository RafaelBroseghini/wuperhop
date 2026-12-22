/**
 * ============================================================
 *  CUSTOMIZE YOUR CHRISTMAS WONDERHOP QUIZ HERE!
 * ============================================================
 *  Swap in your own names, relationship questions, accepted
 *  answers (the matcher handles typos & close wording),
 *  hints, memory notes, and the finale Christmas love letter.
 */

export const CONFIG = {
  title: "OUR CHRISTMAS SKY",
  // Set names here, or open the game with #to=Sam&from=Alex.
  recipient: "xuxu Maddie",
  sender: "",
  date: "Christmas 2026",
  finaleParagraphs: [
    "We started slow, unsure where any of this would go.",
    "Somewhere between the soccer mornings, lake walks, weekends together, you became my entire universe.",
    "You are my favorite person in the world, and I love you more than words can say.",
    "I can't wait to see what the next year brings us :)",
    "Merry Christmas, Maddie.",
  ],
  finaleSignoff: "From Rafa :)",
  giftReveal:
    "Now you should look at me :)"
};

/**
 * 12 atmospheric & cosmic biomes unlocked step-by-step from Village to Deep Space!
 */
export const ALTITUDE_ZONES = [
  { label: "Snowy Village", altText: "0 m", sky: ["#14143e", "#493578", "#b85e91", "#ffad88", "#ffddac"] },
  { label: "Lantern Sky", altText: "600 m", sky: ["#130f38", "#31205a", "#783567", "#da6265", "#ffc476"] },
  { label: "Golden Cloud Sea", altText: "3 km", sky: ["#342660", "#975294", "#fa907f", "#ffcd83", "#fff2b2"] },
  { label: "Crystal Jetstream", altText: "14 km", sky: ["#111944", "#204790", "#407fbe", "#76d3e5", "#eadbff"] },
  { label: "Stratosphere", altText: "42 km", sky: ["#0d1037", "#20215f", "#54358c", "#ed6590", "#ffb679"] },
  { label: "Northern Lights", altText: "120 km", sky: ["#090e34", "#142259", "#0a5068", "#157f83", "#6bd7b9"] },
  { label: "Low Orbit", altText: "420 km", sky: ["#060822", "#0e1643", "#182963", "#3259a1", "#57c9ff"] },
  { label: "Alien UFO Sector", altText: "4,800 km", sky: ["#120e32", "#251555", "#4c2681", "#9f469f", "#f78ba4"] },
  { label: "Ringed Nebula", altText: "85,000 km", sky: ["#180d34", "#381957", "#802c74", "#cb526e", "#fd9969"] },
  { label: "Comet Crossing", altText: "240,000 km", sky: ["#0a0e2c", "#182052", "#2b3b82", "#4e6eb8", "#9ae4ff"] },
  { label: "Starlight Galaxy", altText: "1.2 ly", sky: ["#090924", "#191340", "#302064", "#52277e", "#b350a8"] },
  { label: "North Star Summit", altText: "∞", sky: ["#0b0b2b", "#161b4a", "#233971", "#435c9c", "#f397aa"] }
];

/**
 * Ten memories. Each item:
 *   title:      Small label shown above the question.
 *   prompt:     The question shown on screen.
 *   answers:    Accepted answers (typos and close wording are forgiven).
 *   anything:   true for open-ended memories. Any reply passes.
 *   hint:       Optional gentle hint unlocked after 2 misses.
 *   postcardDestination: true to use this reply as the postcard's "Next stop".
 */
export const QUESTIONS = [
  {
    title: "Our first date",
    prompt: "Where did we go on our very first date?",
    answers: ["lagos tacos", "lagos", "tacos"],
    hint: "Think about our first dinner out together."
  },
  {
    title: "First concert",
    prompt: "What was our first concert together?",
    answers: ["noah kahan", "noah"],
  },
  {
    title: "The parking lot lesson",
    prompt: "Did you ever learn to drive stick shift after that afternoon in the parking lot?",
    answers: ["no", "nope", "never", "nah"],
    hint: "Honest answer."
  },
  {
    title: "October 2023",
    prompt: "Do you remember where we travelled in October 2023?",
    anything: true,
    postcardDestination: true
  },
  {
    title: "The spider",
    prompt: "How big was the spider at your old house?",
    answers: ["huge", "massive", "giant", "big"],
    hint: "Hold your hands far apart."
  },
  {
    title: "Messi, MLS & tickets",
    prompt: "Who predicted Messi would come to the MLS, and bought the tickets?",
    answers: ["me"],
    hint: "The one telling this story."
  },
  {
    title: "Favorite Moment",
    prompt: "What is your favorite memory of us?",
    anything: true
  },
  {
    title: "Couple's goals",
    prompt: "What is your favorite routine we do together?",
    anything: true
  },
  {
    title: "Travel",
    prompt: "What was your favorite trip we did together?",
    anything: true
  },
  {
    title: "Our song",
    prompt: "Describe our relationship in one Noah Kahan song or lyric.",
    anything: true
  },
  {
    title: "The best part",
    prompt: "Pick the best thing about us.",
    anything: true
  }
];
