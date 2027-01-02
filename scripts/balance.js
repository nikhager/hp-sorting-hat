// Answers the quiz at random many times and checks that no result has a head start.
// Usage: node scripts/balance.js [runs]. Use at least 2000: fewer is too noisy for the checks.
const M = require("./load");
const runs = Number(process.argv[2]) || 2000;
const show = (title, t) => {
    console.log("\n" + title);
    Object.entries(t)
        .sort((a, b) => b[1] - a[1])
        .forEach(([k, n]) =>
            console.log(`  ${k.padEnd(26)}${((n / runs) * 100).toFixed(1)}%`),
        );
};
let failed = false;
const check = (ok, msg) => {
    console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`);
    if (!ok) failed = true;
};

// The shorter lists: Boggart, Hallow, and the three Amortentia scents
const small = [M.BOGGARTS, M.HALLOWS, ...Object.values(M.SCENTS)];

for (const [name, chance, size] of [
    ["one answer each", 0],
    ["a short ranking on 60% of questions", 0.6, 2],
    ["every answer ranked", 1, Infinity],
]) {
    const T = {
            house: {},
            core: {},
            wood: {},
            patronus: {},
            animagus: {},
            small: {},
        },
        add = (g, k) => {
            T[g][k] = (T[g][k] || 0) + 1;
        };
    for (let i = 0; i < runs; i++) {
        const a = M.randomAnswers(chance, size),
            w = M.scoreWand(a);
        add("house", M.scoreHouses(a).r[0].x);
        add("core", w.c[0].x);
        add("wood", w.w[0].x[0]);
        add("patronus", M.rank(M.PATRONUSES, a)[0].x[0]);
        add("animagus", M.rank(M.ANIMAGI, a)[0].x[0]);
        for (const list of small) add("small", M.rank(list, a)[0].x[0]);
    }
    console.log(`\n=== ${runs} random runs, ${name} ===`);
    show("Houses", T.house);
    show("Cores", T.core);
    if (!chance) {
        show("Woods", T.wood);
        show("Patronuses", T.patronus);
        show("Animagus forms", T.animagus);
    }
    const share = Object.keys(M.HOUSES).map((h) => (T.house[h] || 0) / runs);
    check(
        share.every((s) => s > 0.2 && s < 0.3),
        "every house lands between 20% and 30%",
    );
    check(
        Object.keys(T.wood).length === M.WOODS.length,
        "every wand wood can be reached",
    );
    check(
        Object.keys(T.patronus).length === M.PATRONUSES.length,
        "every Patronus can be reached",
    );
    check(
        Object.keys(T.animagus).length === M.ANIMAGI.length,
        "every Animagus form can be reached",
    );
    check(
        small.every((list) =>
            list.every(([name]) => T.small[name] / runs > 0.5 / list.length),
        ),
        "every Boggart, Hallow and scent comes up at least half as often as it should",
    );
}
process.exit(failed ? 1 : 0);
