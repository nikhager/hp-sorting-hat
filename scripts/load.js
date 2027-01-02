// Loads the scoring code straight out of index.html, so the scripts test what the page runs.
const fs = require("fs"),
    path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const core = html.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
const M = new Function(
    core +
        ";return {QUESTIONS,parseWeights,HOUSES,WOODS,CORES,PATRONUSES,ANIMAGI,BOGGARTS,HALLOWS,SCENTS,CAREERS,WOOD_OFFSETS,TRAITS,score,fit,midSentence,rank,scoreHouses,scoreWand,hatSays,ollivanderSays,cleanState,setRunnersUp:r=>{runnersUp=r}}",
)();

// A random set of answers. `chance` is how often a question gets a ranking of `size` answers.
M.randomAnswers = (chance = 0, size = 2) => {
    const a = {},
        r = {},
        pick = (n) => Math.floor(Math.random() * n);
    for (const q of M.QUESTIONS) {
        const n = q.o.length,
            ranked = q.t !== "scale" && Math.random() < chance,
            count = ranked ? Math.max(q.k, Math.min(size, n)) : q.k,
            s = new Set();
        while (s.size < count) s.add(pick(n));
        const list = [...s];
        a[q.id] = q.k > 1 ? list.slice(0, q.k) : list[0];
        if (ranked) r[q.id] = list.slice(q.k);
    }
    M.setRunnersUp(r);
    return a;
};
module.exports = M;
