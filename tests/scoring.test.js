const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("../scripts/load");

const fresh = () => ({
    a: {},
    r: {},
    skip: {},
    tie: null,
    two: false,
    seed: 1,
});
const near = (actual, expected) =>
    assert.ok(Math.abs(actual - expected) < 1e-9);

/** Every possible answer to a question, as [answer, close second]. */
function everyAnswer(q, seconds) {
    const all = q.o.map((_, i) => i);
    if (q.k === 1) {
        if (!seconds) return all.map((i) => [i]);
        return all.flatMap((i) =>
            all.filter((j) => j !== i).map((j) => [i, j]),
        );
    }
    const sets = (start, size) =>
        size === 0
            ? [[]]
            : all
                  .slice(start)
                  .flatMap((i) => sets(i + 1, size - 1).map((s) => [i, ...s]));
    return sets(0, q.k).map((s) => [s]);
}

test("random answers score 0 on average with a spread of 1, for every question", () => {
    for (const q of M.Q) {
        for (const seconds of q.t === "one" ? [false, true] : [false]) {
            const scores = everyAnswer(q, seconds).map(([a, r]) => {
                M.setSeconds(r === undefined ? {} : { [q.id]: r });
                return M.z(
                    M.V(
                        "N A1.31 C.77 L1.13 P.59 K1.7 W.91 I.43 R1.9 S.67 F1.47 H.83 D1.09 O2.3 Z.71 u.37 d.53 p.61",
                    ),
                    { [q.id]: a },
                ).z;
            });
            near(scores.reduce((t, x) => t + x, 0) / scores.length, 0);
            near(scores.reduce((t, x) => t + x * x, 0) / scores.length, 1);
        }
    }
    M.setSeconds({});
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
        const before = M.houses(answers);
        for (const pick of before.key.split("|")) {
            const after = M.houses(answers, { key: before.key, pick });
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
        a: { s1: 2, s11: [0, 3], s6: 4 },
        r: { s1: 0 },
        skip: { s2: 1 },
        tie: { key: "Gryffindor|Ravenclaw", pick: "Ravenclaw" },
        two: true,
        seed: 42,
    };
    assert.deepEqual(M.cleanState(saved, fresh()), saved);
});

test("broken or outdated saved progress is dropped", () => {
    for (const junk of [
        null,
        7,
        "x",
        [],
        {},
        { a: null },
        { a: {}, tie: { key: "nope" } },
    ])
        assert.deepEqual(M.cleanState(junk, fresh()), fresh());
    const bad = {
        a: { s1: 99, s2: "<img>", s11: [0, 1, 5], s6: -1, gone: 1, s3: 1 },
        r: { s3: 1, s1: 2 },
        tie: { key: "Gryffindor|Ravenclaw", pick: "Slytherin" },
        seed: "x",
    };
    assert.deepEqual(M.cleanState(bad, fresh()), { ...fresh(), a: { s3: 1 } });
});

test("every result has a unique name and the expected number of entries", () => {
    for (const [list, size] of [
        [M.Q.map((q) => q.id), 46],
        [M.WOODS.map((w) => w[0]), 38],
        [Object.keys(M.CORES), 3],
        [Object.keys(M.TR), 14],
        [M.PAT.map((p) => p[0]), 30],
    ]) {
        assert.equal(list.length, size);
        assert.equal(new Set(list).size, size);
    }
});

test("names keep their capitals mid-sentence", () => {
    const names = [...M.WOODS, ...M.PAT, ...M.JOBS].map((x) => x[0]);
    assert.deepEqual(
        names.filter((n) => M.low(n) === n),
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
    assert.equal(M.low("Red fox"), "red fox");
    assert.equal(
        M.low("Head of a Ministry department"),
        "head of a Ministry department",
    );
});
