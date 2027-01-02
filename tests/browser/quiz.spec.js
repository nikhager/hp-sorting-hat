// Plays the quiz in a real browser. Scoring has its own tests in tests/scoring.test.js.
const { test, expect } = require("@playwright/test");
const { QUESTIONS, HOUSES, scoreHouses } = require("../../scripts/load");

const button = (page, name) => page.getByRole("button", { name, exact: true });
const answers = (page) => page.locator("#answers button");

/** Every question answered with its first options. */
const everyAnswer = Object.fromEntries(
    QUESTIONS.map((q) => [
        q.id,
        q.k > 1 ? Array.from({ length: q.k }, (_, i) => i) : 0,
    ]),
);

/** Opens the start page with a finished quiz, a theme, or neither already saved. */
async function open(page, { finished = false, theme } = {}) {
    await page.goto("/");
    await page.evaluate(
        ([progress, theme]) => {
            localStorage.clear();
            if (progress)
                localStorage.setItem("sorting-hat-progress", progress);
            if (theme) localStorage.setItem("sorting-hat-theme", theme);
        },
        [finished && JSON.stringify({ answers: everyAnswer }), theme],
    );
    await page.reload();
}

/** Goes to the results, settling a near-tie if the Hat asks about one. */
async function seeResults(page) {
    await button(page, "See my results").click();
    const settle = button(page, "Let the Hat decide");
    if (await settle.isVisible()) await settle.click();
    await expect(page.locator("#results")).toBeVisible();
}

/** Nothing is wider than the screen, and everything you can tap is at least 44px tall. */
async function expectToFit(page) {
    const problems = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        const found = [];
        if (document.documentElement.scrollWidth > width)
            found.push("the page scrolls sideways");
        for (const el of document.querySelectorAll(
            "button, select, summary, .more-link a",
        )) {
            if (!el.checkVisibility()) continue;
            const box = el.getBoundingClientRect();
            const name = el.textContent.trim().slice(0, 30);
            if (box.height < 43.9) found.push(`${name}: ${box.height}px tall`);
            if (box.left < 0 || box.right > width + 0.5)
                found.push(`${name}: off the screen`);
            if (el.scrollWidth > el.clientWidth + 1)
                found.push(`${name}: text cut off`);
        }
        return found;
    });
    expect(problems).toEqual([]);
}

let errors;
test.beforeEach(async ({ page }) => {
    errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // Tests shouldn't depend on Google Fonts being up. Sizes are measured in the fallback fonts.
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
});
test.afterEach(() => expect(errors).toEqual([]));

test("the whole quiz can be played from Begin to the results", async ({
    page,
}) => {
    test.slow();
    await open(page);
    await button(page, "Begin").click();
    for (const q of QUESTIONS) {
        await expect(page.locator("#question")).toHaveText(q.q);
        await expectToFit(page);
        for (let i = 0; i < q.k; i++) await answers(page).nth(i).click();
        // The next question shows, or the quiz closes after the last one.
        await expect(
            page.locator("#question:visible", { hasText: q.q }),
        ).toHaveCount(0);
    }
    const settle = button(page, "Let the Hat decide");
    if (await settle.isVisible()) await settle.click();
    await expect(page.locator("#report h1")).toHaveText(
        new RegExp(Object.keys(HOUSES).join("|")),
    );
    await expect(page.locator(".hero .says")).toContainText(/Better be/);
    await expect(page.locator(".wand .says")).toContainText(/Take it, please/);
    // The links to the official site sit in the toggles, under the fits they explain.
    const links = page.locator(".more-link a");
    await expect(links).toHaveCount(10);
    await expect(links.first()).toBeHidden();
    for (const toggle of await page.locator("#report summary").all())
        await toggle.click();
    await expect(links.first()).toBeVisible();
    for (const link of await links.all()) {
        await expect(link).toHaveAttribute(
            "href",
            /^https:\/\/www\.harrypotter\.com\/[a-z/-]+$/,
        );
        await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    for (const heading of [
        / inches, /,
        /^Your Patronus /,
        /^Your Animagus form /,
    ])
        await expect(
            page.getByRole("heading", { name: heading }),
        ).toBeVisible();
    await expectToFit(page);
});

test("the Hat thinks out loud before the first reveal, and only then", async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install();
    await open(page, { finished: true });
    // Time stands still from here, except where the test moves it on
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 60000));
    await seeResults(page);
    const house = page.locator("#report h1");
    const typed = () =>
        page
            .locator(".hero .says p")
            .evaluateAll((all) =>
                all
                    .map((p) => (p.querySelector("span") ?? p).textContent)
                    .join(""),
            );
    expect(await typed()).toBe("");
    await expect(house).toBeHidden();
    await expect(page.locator(".wand")).toBeHidden();
    await expect(button(page, "Copy my results")).toBeHidden();
    expect(
        await page.evaluate(() => document.documentElement.dataset.scene),
    ).toBe("candles"); // the house color would give it away
    await page.clock.runFor(4000);
    expect((await typed()).length).toBeGreaterThan(20);
    await expect(house).toBeHidden();
    await page.clock.runFor(20000);
    await expect(house).toBeVisible();
    await expect(page.locator(".hero .says")).toContainText("Better be…");
    await expect(page.locator(".wand")).toBeVisible();

    // Coming back shows everything at once, also after a reload.
    for (const reload of [false, true]) {
        await button(page, "Back to the start").click();
        if (reload) await page.reload();
        await button(page, "See my results").click();
        await expect(page.locator("#results")).not.toHaveClass(/thinking/);
        await expect(house).toBeVisible();
    }
});

test("Ollivander speaks when you scroll to him, and only the first time", async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install();
    await open(page, { finished: true });
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 60000));
    await seeResults(page);
    await page.clock.runFor(24000); // the Hat goes first
    const section = page.locator(".wand"),
        first = section.locator(".says p").first(),
        typed = () =>
            first.evaluate((p) => (p.querySelector("span") ?? p).textContent);
    await expect(section).toHaveClass(/waiting/);
    await page.clock.runFor(5000);
    expect(await typed()).toBe(""); // nobody is there yet
    const scrollTo = (selector) =>
        page
            .locator(selector)
            .evaluate((el) => el.scrollIntoView({ block: "start" }));
    await scrollTo(".wand");
    await expect
        .poll(async () => {
            await page.clock.runFor(1000);
            return typed();
        })
        .toContain("Now, then.");
    await expect(section).toHaveClass(/waiting/);
    await page.clock.runFor(35000);
    await expect(section).not.toHaveClass(/waiting/);
    await expect(first).toContainText("Take it, please.");

    await button(page, "Back to the start").click();
    await page.reload();
    await button(page, "See my results").click();
    await expect(page.locator("#report h1")).toBeVisible();
    await expect(section).not.toHaveClass(/waiting/);
});

test("scrolling past Ollivander shows his section at once", async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install();
    await open(page, { finished: true });
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 60000));
    await seeResults(page);
    await page.clock.runFor(24000);
    const section = page.locator(".wand");
    await expect(section).toHaveClass(/waiting/);
    await page.locator(".rest").evaluate((el) => el.scrollIntoView());
    await expect(section).not.toHaveClass(/waiting/);
});

test("results still open when every Hat question was skipped after a reveal", async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await open(page);
    await page.evaluate(
        (ids) =>
            localStorage.setItem(
                "sorting-hat-progress",
                JSON.stringify({
                    answers: { w1: 0 },
                    skipped: Object.fromEntries(ids.map((id) => [id, 1])),
                    revealed: "Ravenclaw",
                }),
            ),
        QUESTIONS.filter((q) => q.c === 0).map((q) => q.id),
    );
    await page.reload();
    await button(page, "See results so far").click();
    await expect(page.locator(".wand")).toBeVisible();
    await expect(button(page, "Copy my results")).toBeVisible();
});

test("a single chapter ends on its own results", async ({ page }) => {
    await open(page);
    await button(page, "Start here").nth(1).click();
    for (const q of QUESTIONS.filter((q) => q.c === 1)) {
        await expect(page.locator("#question")).toHaveText(q.q);
        for (let i = 0; i < q.k; i++) await answers(page).nth(i).click();
    }
    await expect(
        page.getByRole("heading", { name: / inches, / }),
    ).toBeVisible();
    await expect(page.locator("#report .hero")).toHaveCount(0);
    // The results offer the other chapters.
    await button(page, "After the Feast").click();
    await expect(page.locator("#position")).toContainText(/1\sof\s12/);
    // Carrying on from the start page runs through every chapter.
    await button(page, "Save and leave").click();
    await button(page, "Carry on").click();
    await expect(page.locator("#position")).toContainText(/The Hat: 1\sof\s18/);
});

test("going back out of a single chapter doesn't end it early", async ({
    page,
}) => {
    await open(page, { finished: true });
    await button(page, "Retake this chapter").nth(1).click();
    await button(page, "Back").click();
    await expect(page.locator("#position")).toContainText(/The Hat: 18/);
    await button(page, "Next").click();
    await expect(page.locator("#position")).toContainText(
        /The Wand Shop: 1\sof\s16/,
    );
    // Skipping everything still ends on the results.
    for (const q of QUESTIONS.filter((q) => q.c === 1)) {
        await expect(page.locator("#question")).toHaveText(q.q);
        await button(page, "Skip this one").click();
    }
    const settle = button(page, "Let the Hat decide");
    if (await settle.isVisible()) await settle.click();
    await expect(page.locator("#results")).toBeVisible();
});

test("the last chapter shows every result, even with questions skipped", async ({
    page,
}) => {
    await open(page);
    await button(page, "Start here").nth(2).click();
    await answers(page).first().click();
    await expect(page.locator("#position")).toContainText(/2\sof\s12/);
    while (await page.locator("#quiz").isVisible())
        await button(page, "Skip this one").click();
    const labels = await page
        .locator(".rest h2 span, .rest dt")
        .evaluateAll((all) => all.map((el) => el.textContent.trim()));
    expect(labels).toEqual([
        "Your Patronus",
        "Your Animagus form",
        "In the carriage with you",
        "Your Amortentia",
        "Your Boggart",
        "Your Hallow",
        "Career",
        "On the Quidditch pitch",
    ]);
    await page.locator(".rest summary").click();
    for (const name of ["Boggarts", "Hallows", "Amortentia: a person"])
        await expect(
            page.locator(".rest").getByRole("heading", { name }),
        ).toBeVisible();
    await expect(page.locator(".rest")).not.toContainText(/undefined|null/);
    await expectToFit(page);
});

test("progress is kept after leaving and reloading", async ({ page }) => {
    await open(page);
    await button(page, "Begin").click();
    await answers(page).first().click();
    await expect(page.locator("#position")).toContainText(/2\sof\s18/);
    await button(page, "Save and leave").click();
    await page.reload();
    await button(page, "Carry on").click();
    await expect(page.locator("#position")).toContainText(/2\sof\s18/);
});

test("answers can be ranked, and tapping again removes one", async ({
    page,
}) => {
    await open(page);
    await button(page, "Begin").click();
    await button(page, "Rank answers").click();
    for (const i of [2, 0, 1]) await answers(page).nth(i).click();
    const ranks = () =>
        answers(page).evaluateAll((all) =>
            all.slice(0, 3).map((b) => b.dataset.n),
        );
    expect(await ranks()).toEqual(["2", "3", "1"]);
    await answers(page).nth(2).click();
    expect(await ranks()).toEqual(["1", "2", ""]);
    await button(page, "Next").click();
    await expect(page.locator("#position")).toContainText(/2\sof\s18/);
});

test("a question with two picks can be ranked too", async ({ page }) => {
    await open(page);
    await page.evaluate(
        (answers) => {
            delete answers.s11;
            localStorage.setItem(
                "sorting-hat-progress",
                JSON.stringify({ answers }),
            );
        },
        { ...everyAnswer },
    );
    await page.reload();
    await button(page, "Carry on").click();
    const ranks = () =>
        answers(page).evaluateAll((all) =>
            all.slice(0, 3).map((b) => b.dataset.n),
        );
    await button(page, "Rank answers").click();
    await answers(page).nth(1).click();
    await expect(button(page, "Next")).toBeHidden(); // it needs two picks
    await answers(page).nth(0).click();
    await answers(page).nth(2).click();
    expect(await ranks()).toEqual(["2", "1", "3"]);
    await expect(button(page, "Next")).toBeVisible();
    // The ranking is still there after a reload.
    await page.reload();
    await button(page, "Rank my answers").click();
    while (
        !(await page
            .locator("#question")
            .textContent()
            .then((text) => text.includes("Which two")))
    )
        await button(page, "Next").click();
    expect(await ranks()).toEqual(["2", "1", "3"]);
});

test("ranking picks that were already made keeps them all", async ({
    page,
}) => {
    for (const [tapped, expected] of [
        [1, ["2", "1", ""]], // one of the two picks goes first
        [2, ["2", "3", "1"]], // a new one goes first, and both stay
    ]) {
        await open(page);
        const at = QUESTIONS.findIndex((q) => q.id === "s11");
        await page.evaluate(
            (answers) =>
                localStorage.setItem(
                    "sorting-hat-progress",
                    JSON.stringify({ answers }),
                ),
            Object.fromEntries(
                QUESTIONS.slice(0, at).map((q) => [q.id, everyAnswer[q.id]]),
            ),
        );
        await page.reload();
        await button(page, "Carry on").click();
        const question = await page.locator("#question").textContent();
        await answers(page).nth(0).click();
        await answers(page).nth(1).click();
        await expect(page.locator("#question")).not.toHaveText(question);
        await button(page, "Back").click();
        await button(page, "Rank answers").click();
        const ranks = () =>
            answers(page).evaluateAll((all) =>
                all.slice(0, 3).map((b) => b.dataset.n),
            );
        // Equal picks look picked, without a number.
        expect(await ranks()).toEqual(["", "", ""]);
        await expect(answers(page).nth(1)).toHaveAttribute(
            "aria-pressed",
            "true",
        );
        await answers(page).nth(tapped).click();
        expect(await ranks()).toEqual(expected);
        // With ranking off, changing a pick clears the order.
        await button(page, "Rank answers").click();
        await answers(page).nth(3).click();
        expect(await ranks()).toEqual(["", "", ""]);
    }
});

test("the results take the house color, except in Neutral", async ({
    page,
}) => {
    const house = HOUSES[scoreHouses(everyAnswer).r[0].x];
    const scene = () =>
        page.evaluate(() => document.documentElement.dataset.scene);
    for (const [theme, expected] of [
        ["default", house.scene],
        ["forest", house.scene],
        ["neutral", "candles"],
    ]) {
        await open(page, { finished: true });
        await page.getByLabel("Theme").selectOption(theme);
        await page.reload();
        await expect(page.getByLabel("Theme")).toHaveValue(theme);
        await seeResults(page);
        expect(await scene()).toBe(expected);
        const panel = await page
            .locator(".hero")
            .evaluate((el) => el.style.getPropertyValue("--h"));
        expect(panel).toBe(theme === "neutral" ? "var(--field)" : house.c);
    }
});

test("the start page lines up, with and without saved answers", async ({
    page,
}) => {
    for (const finished of [false, true]) {
        await open(page, { finished });
        await expectToFit(page);
        const edges = await page
            .locator("#theme, #begin, #chapters button")
            .evaluateAll((all) =>
                all.map((el) => Math.round(el.getBoundingClientRect().right)),
            );
        expect(new Set(edges).size).toBe(1);
    }
});
