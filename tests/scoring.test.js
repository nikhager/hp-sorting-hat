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

/** The z-score of one question, answered with these picks. Ranked picks are best first. */
function score(q, picks, ranked = q.k === 1) {
    M.setRunnersUp(ranked ? { [q.id]: picks.slice(q.k) } : {});
    const result = M.score(VEC, {
        [q.id]: q.k === 1 ? picks[0] : picks.slice(0, q.k),
    });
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
        // "Pick several" questions have too many options to try every order of them all.
        const longest = { one: q.o.length, many: q.k + 1, scale: 1 }[q.t];
        const cases = [];
        for (let size = q.k; size <= longest; size++) cases.push([size, true]);
        if (q.k > 1) cases.push([q.k, false]);
        for (const [size, ranked] of cases) {
            const scores = everyPick(q.o.length, size, ranked).map((p) =>
                score(q, p, ranked),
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

test('a ranking counts on a "pick several" question, and equal picks don\'t depend on order', () => {
    for (const q of M.QUESTIONS.filter((q) => q.k > 1)) {
        const picks = q.o.map((_, i) => i).slice(0, q.k);
        const back = [...picks].reverse();
        near(score(q, picks, false), score(q, back, false));
        assert.notEqual(score(q, picks, true), score(q, back, true));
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

test("the Hat says how close it was", () => {
    const hat = (share, near, used) =>
        M.hatSays(
            {
                r: [
                    { x: "Ravenclaw", p: 60 },
                    { x: "Slytherin", p: share },
                ],
                near,
                used,
            },
            "C",
        );
    assert.match(hat(30, true, true)[1], /you've chosen/);
    assert.match(hat(30, true, false)[1], /Slytherin will be cross/);
    assert.match(hat(30, false, false)[1], /Slytherin, perhaps/);
    assert.match(hat(9, false, false)[1], /the other three houses/);
});

test("the Hat has a line for every trait and house", () => {
    for (const trait of Object.keys(M.TRAITS))
        for (const house of Object.keys(M.HOUSES)) {
            const r = [house, house].map((x) => ({ x, p: 40 }));
            const lines = M.hatSays({ r, near: false, used: false }, trait);
            assert.ok(lines.every((line) => line?.length > 10));
        }
});

test("Ollivander has a line for every wood, core, length and flexibility", () => {
    const text = (wand) =>
        M.ollivanderSays({
            w: [{ x: M.WOODS[0] }, { x: M.WOODS[1], i: 1 }],
            c: [{ x: "Unicorn hair" }],
            len: 11,
            fl: 4,
            ...wand,
        }).map((line) => line.action ?? line);
    const complete = (lines) =>
        assert.ok(
            lines.every((l) => l?.length > 10 && !/undefined|null/.test(l)),
            lines.join(" "),
        );
    M.WOODS.forEach((wood, i) => {
        complete(text({ w: [{ x: wood }, { x: M.WOODS[0], i: 0 }] }));
        const lines = text({ w: [{ x: M.WOODS[0] }, { x: wood, i }] });
        complete(lines);
        assert.ok(lines[3].includes(M.midSentence(wood[0])));
    });
    for (const core of Object.keys(M.CORES))
        complete(text({ c: [{ x: core }] }));
    for (let fl = 0; fl <= 8; fl++) complete(text({ fl }));
    for (let len = 8; len <= 15.75; len += 0.25) complete(text({ len }));
    assert.match(text({ len: 9.5 })[0], /Nine and a half inches/);
    assert.match(text({ len: 12 })[0], / Twelve inches/);
});

test("the wand last handed over is kept only if it's a real one", () => {
    const load = (wand) => M.cleanState({ wand }, fresh()).wand;
    assert.equal(load("Pine|Phoenix feather"), "Pine|Phoenix feather");
    for (const junk of [
        "Pine",
        "Pine|toString",
        "Plastic|Unicorn hair",
        "<b>|<i>",
        3,
        null,
        ["Pine|Unicorn hair"],
    ])
        assert.equal(load(junk), undefined);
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
    // Scales and unanswered questions can't hold a ranking.
    const scale = M.QUESTIONS.find((q) => q.t === "scale").id;
    assert.deepEqual(
        M.cleanState(
            {
                answers: { [scale]: 1, s11: [0, 3] },
                runnersUp: { [scale]: [0], s1: [0] },
            },
            fresh(),
        ),
        { ...fresh(), answers: { [scale]: 1, s11: [0, 3] } },
    );
});

test('a "pick several" ranking is kept, even with nothing past the picks', () => {
    const load = (r) =>
        M.cleanState(
            { answers: { s11: [3, 0] }, runnersUp: { s11: r } },
            fresh(),
        ).runnersUp;
    assert.deepEqual(load([]), { s11: [] });
    assert.deepEqual(load([1, 4]), { s11: [1, 4] });
    for (const junk of [null, 1, [0], [1, 1], [99], ["1"]])
        assert.deepEqual(load(junk), {});
});

test("the house last revealed is kept only if it's a real one", () => {
    const load = (revealed) => M.cleanState({ revealed }, fresh()).revealed;
    assert.equal(load("Ravenclaw"), "Ravenclaw");
    for (const junk of ["Nowhere", "constructor", 1, null, ["Ravenclaw"]])
        assert.equal(load(junk), undefined);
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
        [M.ANIMAGI.map((a) => a[0]), 24],
        [M.BOGGARTS.map((b) => b[0]), 7],
        [M.HALLOWS.map((h) => h[0]), 3],
        [Object.values(M.SCENTS).flatMap((s) => s.map((x) => x[0])), 24],
    ]) {
        assert.equal(list.length, size);
        assert.equal(new Set(list).size, size);
    }
});

test("every trait a result looks for comes up in some question", () => {
    const asked = new Set(
        M.QUESTIONS.flatMap((q) => q.o.flatMap(([, w]) => Object.keys(w))),
    );
    const lists = [
        M.PATRONUSES,
        M.ANIMAGI,
        M.CAREERS,
        M.BOGGARTS,
        M.HALLOWS,
        ...Object.values(M.SCENTS),
    ];
    for (const [name, traits] of lists.flat())
        for (const key of Object.keys(M.parseWeights(traits)))
            assert.ok(asked.has(key), `${name} looks for ${key}`);
});

test("names keep their capitals mid-sentence", () => {
    const names = [...M.WOODS, ...M.PATRONUSES, ...M.ANIMAGI, ...M.CAREERS].map(
        (x) => x[0],
    );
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
