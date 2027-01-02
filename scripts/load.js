// Loads the scoring code straight out of index.html, so the scripts test what the page runs.
const fs = require("fs"),
    path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const core = html.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
const M = new Function(
    core +
        ";return {Q,V,HOUSES,WOODS,CORES,PAT,JOBS,POS,PETS,BIAS,TR,z,fit,rank,low,houses,wand,cleanState,setRanks:r=>{RU=r}}",
)();

// A random set of answers. `chance` is how often a single-answer question gets a ranking of `size` answers.
M.randomAnswers = (chance = 0, size = 2) => {
    const a = {},
        r = {},
        pick = (n) => Math.floor(Math.random() * n);
    for (const q of M.Q) {
        const n = q.o.length,
            ranked = q.t === "one" && Math.random() < chance,
            count = ranked ? Math.min(size, n) : q.k,
            s = new Set();
        while (s.size < count) s.add(pick(n));
        const [first, ...rest] = s;
        a[q.id] = q.k > 1 ? [...s] : first;
        if (ranked) r[q.id] = rest;
    }
    M.setRanks(r);
    return a;
};
module.exports = M;
