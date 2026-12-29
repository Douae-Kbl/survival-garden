// Change the look and the wording here. Save, then refresh the page.
window.GARDEN_CONFIG = {
  title: "Survival Garden",
  intro:
    "Every flower is one of 686 women who joined a German breast cancer trial. " +
    "Press play and watch six years pass.",

  // How long the animation takes, in seconds, and how many months it covers.
  playSeconds: 24,
  lastMonth: 72,

  // How the data becomes a plant. All sizes are in pixels on a desktop screen.
  flower: {
    minPetals: 4,        // petals = positive lymph nodes, kept between these two numbers
    maxPetals: 14,
    minPetalLength: 5,   // petal length = tumour size
    maxPetalLength: 15,
    minStem: 26,         // the stem grows with every month a patient is followed
    maxStem: 130,
  },

  // Order of the garden, left to right, when the page opens:
  // "random", "nodes", "age", "size" or "risk"
  startOrder: "random",
};
