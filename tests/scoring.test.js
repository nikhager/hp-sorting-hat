const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("../scripts/load");

const fresh = () => ({
    answers: {},
    runnersUp: {},
    skipped: {},
    tie: null,
    ranking: false,
    seed: 1,
});
const near = (actual, expected) =>
    assert.ok(Math.abs(actual - expected) < 1e-9);

const VEC = M.parseWeights(
    "N A1.31 C.77 L1.13 P.59 K1.7 W.91 I.43 R1.9 S.67 F1.47 H.83 D1.09 O2.3 Z.71 u.37 d.53 p.61",
);
const ONE = M.QUESTIONS.filter((q) => q.t === "one");

/** Every way to pick `size` of `n` options: in order for a ranking, otherwise as sets. */
function everyPick(n, size, ordered, from = []) {
    if (from.length === size) return [from];
    return Array.from({ length: n }, (_, i) => i)
        .filter((i) =>
            ordered ? !from.includes(i) : i > (from[from.length - 1] ?? -1),
        )
        .flatMap((i) => everyPick(n, size, ordered, [...from, i]));
}

/** The z-score of one question, answered with these picks, best first. */
function score(q, picks) {
    M.setRunnersUp(
        q.k === 1 && picks.length > 1 ? { [q.id]: picks.slice(1) } : {},
    );
    const result = M.score(VEC, { [q.id]: q.k === 1 ? picks[0] : picks });
    M.setRunnersUp({});
    return result.z;
}

/** How much each option of a question adds for VEC. */
const values = (q) =>
    q.o.map(([, traits]) =>
        Object.keys(traits).reduce((t, k) => t + traits[k] * (VEC[k] || 0), 0),
    );

test("random answers score 0 on average with a spread of 1, for every question and ranking length", () => {
    for (const q of M.QUESTIONS) {
        const sizes = q.t === "one" ? q.o.map((_, i) => i + 1) : [q.k];
        for (const size of sizes) {
            const scores = everyPick(q.o.length, size, q.k === 1).map((p) =>
                score(q, p),
            );
            near(scores.reduce((t, x) => t + x, 0) / scores.length, 0);
            near(scores.reduce((t, x) => t + x * x, 0) / scores.length, 1);
        }
    }
});

test("each rank counts half as much as the one before", () => {
    const q = ONE.find((q) => q.o.length === 5);
    const d = values(q);
    const raw = (p) => p.reduce((t, i, k) => t + d[i] / 2 ** k, 0);
    for (let size = 1; size <= 5; size++) {
        const all = everyPick(5, size, true);
        const mean = all.reduce((t, p) => t + raw(p), 0) / all.length;
        const sd = Math.sqrt(
            all.reduce((t, p) => t + (raw(p) - mean) ** 2, 0) / all.length,
        );
        for (const p of all) near(score(q, p), (raw(p) - mean) / sd);
    }
});

test("ranking two answers scores the same as the old close second", () => {
    for (const q of ONE) {
        const d = values(q);
        const n = d.length;
        const mean = d.reduce((t, x) => t + x, 0) / n;
        const v = d.reduce((t, x) => t + (x - mean) ** 2, 0) / n;
        for (const [a, b] of everyPick(n, 2, true))
            near(
                score(q, [a, b]),
                (d[a] + 0.5 * d[b] - 1.5 * mean) /
                    Math.sqrt(v * (1.25 - 1 / (n - 1))),
            );
    }
});

test("a question that can't tell its answers apart adds nothing", () => {
    const q = ONE[0];
    M.setRunnersUp({ [q.id]: [1, 2] });
    assert.deepEqual(M.score({}, { [q.id]: 0 }), { z: 0, by: [[q, 0]] });
    M.setRunnersUp({});
});

test("fit is 50% for no particular match and stays within 1 to 99", () => {
    assert.equal(M.fit(0), 50);
    assert.equal(M.fit(50), 99);
    assert.equal(M.fit(-50), 1);
    assert.ok(M.fit(1) > 50 && M.fit(-1) < 50);
});

test("in a near-tie the chosen house always wins; otherwise the choice is ignored", () => {
    let close = 0;
    let clear = 0;
    for (let i = 0; i < 400; i++) {
        const answers = M.randomAnswers();
        const before = M.scoreHouses(answers);
        for (const pick of before.key.split("|")) {
            const after = M.scoreHouses(answers, { key: before.key, pick });
            assert.equal(after.used, before.near);
            assert.equal(after.r[0].x, before.near ? pick : before.r[0].x);
        }
        if (before.near) close++;
        else clear++;
    }
    assert.ok(close > 0 && clear > 0);
});

test("valid saved progress is kept", () => {
    const saved = {
        answers: { s1: 2, s11: [0, 3], s6: 4 },
        runnersUp: { s1: [0, 3] },
        skipped: { s2: 1 },
        tie: { key: "Gryffindor|Ravenclaw", pick: "Ravenclaw" },
        ranking: true,
        seed: 42,
    };
    assert.deepEqual(M.cleanState(saved, fresh()), saved);
});

test("a broken ranking is dropped and the first choice is kept", () => {
    for (const junk of [
        2,
        99,
        -1,
        "0",
        null,
        {},
        [],
        [2],
        [0, 2],
        [0, 0],
        [0, 99],
        [0, 1.5],
        [0, "1"],
        [0, null],
        [[0]],
    ])
        assert.deepEqual(
            M.cleanState(
                { answers: { s1: 2 }, runnersUp: { s1: junk } },
                fresh(),
            ),
            { ...fresh(), answers: { s1: 2 } },
        );
    // Only answered single-answer questions can hold a ranking.
    const scale = M.QUESTIONS.find((q) => q.t === "scale").id;
    assert.deepEqual(
        M.cleanState(
            {
                answers: { [scale]: 1, s11: [0, 3] },
                runnersUp: { [scale]: [0], s11: [1], s1: [0] },
            },
            fresh(),
        ),
        { ...fresh(), answers: { [scale]: 1, s11: [0, 3] } },
    );
});

test("broken or outdated saved progress is dropped", () => {
    for (const junk of [
        null,
        7,
        "x",
        [],
        {},
        { answers: null },
        { answers: {}, tie: { key: "nope" } },
    ])
        assert.deepEqual(M.cleanState(junk, fresh()), fresh());
    const bad = {
        answers: {
            s1: 99,
            s2: "<img>",
            s11: [0, 1, 5],
            s6: -1,
            gone: 1,
            s3: 1,
        },
        runnersUp: { s3: 1, s1: 2 },
        tie: { key: "Gryffindor|Ravenclaw", pick: "Slytherin" },
        seed: "x",
    };
    assert.deepEqual(M.cleanState(bad, fresh()), {
        ...fresh(),
        answers: { s3: 1 },
    });
});

test("every result has a unique name and the expected number of entries", () => {
    for (const [list, size] of [
        [M.QUESTIONS.map((q) => q.id), 46],
        [M.WOODS.map((w) => w[0]), 38],
        [Object.keys(M.CORES), 3],
        [Object.keys(M.TRAITS), 14],
        [M.PATRONUSES.map((p) => p[0]), 30],
    ]) {
        assert.equal(list.length, size);
        assert.equal(new Set(list).size, size);
    }
});

test("names keep their capitals mid-sentence", () => {
    const names = [...M.WOODS, ...M.PATRONUSES, ...M.CAREERS].map((x) => x[0]);
    assert.deepEqual(
        names.filter((n) => M.midSentence(n) === n),
        [
            "English oak",
            "Auror",
            "Healer at St Mungo's",
            "Unspeakable",
            "Magizoologist",
            "Hogwarts professor",
            "Wizengamot advocate",
        ],
    );
    assert.equal(M.midSentence("Red fox"), "red fox");
    assert.equal(
        M.midSentence("Head of a Ministry department"),
        "head of a Ministry department",
    );
});
