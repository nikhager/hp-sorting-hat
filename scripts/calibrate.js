// Recomputes the small per-wood offsets (WOOD_OFFSETS in index.html) that make the woods about equally likely.
// Elder and silver lime are kept rare on purpose. Run this after changing questions or wood traits,
// then paste the output over the WOOD_OFFSETS object in index.html.
const M = require("./load");
const N = 6000,
    target = M.WOODS.map((w) =>
        w[0] === "Elder" ? 0.006 : w[0] === "Silver lime" ? 0.015 : 0.0266,
    );
const samples = Array.from({ length: N }, () => {
    const a = M.randomAnswers();
    return M.WOODS.map((w) => M.score(w.v, a).z);
});
const bias = M.WOODS.map(() => 0);
for (let round = 0; round < 300; round++) {
    const count = bias.map(() => 0);
    for (const s of samples) {
        let best = 0;
        s.forEach((x, i) => {
            if (x + bias[i] > s[best] + bias[best]) best = i;
        });
        count[best]++;
    }
    bias.forEach((_, i) => {
        bias[i] +=
            0.05 *
            Math.max(
                -2,
                Math.min(2, Math.log((target[i] * N) / (count[i] + 0.5))),
            );
    });
}
console.log(
    JSON.stringify(
        Object.fromEntries(M.WOODS.map((w, i) => [w[0], +bias[i].toFixed(2)])),
    ),
);
