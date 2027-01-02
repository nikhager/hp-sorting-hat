// Loads the scoring code straight out of index.html, so the scripts test what the page runs.
const fs = require("fs"),
    path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const core = html.match(/<script id="core">([\s\S]*?)<\/script>/)[1];
const M = new Function(
    core +
        ";return {Q,V,HOUSES,WOODS,CORES,PAT,JOBS,POS,PETS,BIAS,TR,z,fit,rank,low,houses,wand,cleanState,setSeconds:r=>{RU=r}}",
)();

// A random set of answers. `seconds` is the chance of adding a close second to a single-answer question.
M.randomAnswers = (seconds = 0) => {
    const a = {},
        r = {},
        pick = (n) => Math.floor(Math.random() * n);
    for (const q of M.Q) {
        const n = q.o.length;
        if (q.k > 1) {
            const s = new Set();
            while (s.size < q.k) s.add(pick(n));
            a[q.id] = [...s];
            continue;
        }
        a[q.id] = pick(n);
        if (q.t === "one" && Math.random() < seconds)
            do r[q.id] = pick(n);
            while (r[q.id] === a[q.id]);
    }
    M.setSeconds(r);
    return a;
};
module.exports = M;
