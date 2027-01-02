# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: quiz.spec.js >> the start page lines up, with and without saved answers
- Location: tests/browser/quiz.spec.js:140:1

# Error details

```
Error: browserType.launch: Executable doesn't exist at /opt/pw-browsers/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell
╔════════════════════════════════════════════════════════════╗
║ Looks like Playwright was just installed or updated.       ║
║ Please run the following command to download new browsers: ║
║                                                            ║
║     npx playwright install                                 ║
║                                                            ║
║ <3 Playwright Team                                         ║
╚════════════════════════════════════════════════════════════╝
```

```
Error: expect(received).toEqual(expected) // deep equality

Expected: []
Received: undefined
```

# Test source

```ts
  1   | // Plays the quiz in a real browser. Scoring has its own tests in tests/scoring.test.js.
  2   | const { test, expect } = require("@playwright/test");
  3   | const { QUESTIONS, HOUSES, scoreHouses } = require("../../scripts/load");
  4   | 
  5   | const button = (page, name) => page.getByRole("button", { name, exact: true });
  6   | const answers = (page) => page.locator("#answers button");
  7   | 
  8   | /** Every question answered with its first options. */
  9   | const everyAnswer = Object.fromEntries(
  10  |     QUESTIONS.map((q) => [
  11  |         q.id,
  12  |         q.k > 1 ? Array.from({ length: q.k }, (_, i) => i) : 0,
  13  |     ]),
  14  | );
  15  | 
  16  | /** Opens the start page with a finished quiz, a theme, or neither already saved. */
  17  | async function open(page, { finished = false, theme } = {}) {
  18  |     await page.goto("/");
  19  |     await page.evaluate(
  20  |         ([progress, theme]) => {
  21  |             localStorage.clear();
  22  |             if (progress)
  23  |                 localStorage.setItem("sorting-hat-progress", progress);
  24  |             if (theme) localStorage.setItem("sorting-hat-theme", theme);
  25  |         },
  26  |         [finished && JSON.stringify({ answers: everyAnswer }), theme],
  27  |     );
  28  |     await page.reload();
  29  | }
  30  | 
  31  | /** Goes to the results, settling a near-tie if the Hat asks about one. */
  32  | async function seeResults(page) {
  33  |     await button(page, "See my results").click();
  34  |     const settle = button(page, "Let the Hat decide");
  35  |     if (await settle.isVisible()) await settle.click();
  36  |     await expect(page.locator("#results")).toBeVisible();
  37  | }
  38  | 
  39  | /** Nothing is wider than the screen, and everything you can tap is at least 44px tall. */
  40  | async function expectToFit(page) {
  41  |     const problems = await page.evaluate(() => {
  42  |         const width = document.documentElement.clientWidth;
  43  |         const found = [];
  44  |         if (document.documentElement.scrollWidth > width)
  45  |             found.push("the page scrolls sideways");
  46  |         for (const el of document.querySelectorAll("button, select, summary")) {
  47  |             if (!el.checkVisibility()) continue;
  48  |             const box = el.getBoundingClientRect();
  49  |             const name = el.textContent.trim().slice(0, 30);
  50  |             if (box.height < 43.5) found.push(`${name}: ${box.height}px tall`);
  51  |             if (box.left < 0 || box.right > width + 0.5)
  52  |                 found.push(`${name}: off the screen`);
  53  |             if (el.scrollWidth > el.clientWidth + 1)
  54  |                 found.push(`${name}: text cut off`);
  55  |         }
  56  |         return found;
  57  |     });
  58  |     expect(problems).toEqual([]);
  59  | }
  60  | 
  61  | let errors;
  62  | test.beforeEach(async ({ page }) => {
  63  |     errors = [];
  64  |     page.on("pageerror", (error) => errors.push(error.message));
  65  |     // Tests shouldn't depend on Google Fonts being up.
  66  |     await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  67  | });
> 68  | test.afterEach(() => expect(errors).toEqual([]));
      |                                     ^ Error: expect(received).toEqual(expected) // deep equality
  69  | 
  70  | test("the whole quiz can be played from Begin to the results", async ({
  71  |     page,
  72  | }) => {
  73  |     test.slow();
  74  |     await open(page);
  75  |     await button(page, "Begin").click();
  76  |     for (const q of QUESTIONS) {
  77  |         await expect(page.locator("#question")).toHaveText(q.q);
  78  |         await expectToFit(page);
  79  |         for (let i = 0; i < q.k; i++) await answers(page).nth(i).click();
  80  |         await expect(page.locator("#question")).not.toHaveText(q.q);
  81  |     }
  82  |     const settle = button(page, "Let the Hat decide");
  83  |     if (await settle.isVisible()) await settle.click();
  84  |     await expect(page.locator("#report h1")).toHaveText(
  85  |         new RegExp(Object.keys(HOUSES).join("|")),
  86  |     );
  87  |     await expect(page.locator("#report h2").first()).toBeVisible();
  88  |     await expectToFit(page);
  89  | });
  90  | 
  91  | test("progress is kept after leaving and reloading", async ({ page }) => {
  92  |     await open(page);
  93  |     await button(page, "Begin").click();
  94  |     await answers(page).first().click();
  95  |     await expect(page.locator("#position")).toContainText(/2\sof\s18/);
  96  |     await button(page, "Save and leave").click();
  97  |     await page.reload();
  98  |     await button(page, "Carry on").click();
  99  |     await expect(page.locator("#position")).toContainText(/2\sof\s18/);
  100 | });
  101 | 
  102 | test("answers can be ranked, and tapping again removes one", async ({
  103 |     page,
  104 | }) => {
  105 |     await open(page);
  106 |     await button(page, "Begin").click();
  107 |     await button(page, "Rank answers").click();
  108 |     for (const i of [2, 0, 1]) await answers(page).nth(i).click();
  109 |     const ranks = () =>
  110 |         answers(page).evaluateAll((all) =>
  111 |             all.slice(0, 3).map((b) => b.dataset.n),
  112 |         );
  113 |     expect(await ranks()).toEqual(["2", "3", "1"]);
  114 |     await answers(page).nth(2).click();
  115 |     expect(await ranks()).toEqual(["1", "2", ""]);
  116 |     await button(page, "Next").click();
  117 |     await expect(page.locator("#position")).toContainText(/2\sof\s18/);
  118 | });
  119 | 
  120 | test("the results take the house color, except in Neutral", async ({
  121 |     page,
  122 | }) => {
  123 |     const house = HOUSES[scoreHouses(everyAnswer).r[0].x];
  124 |     const scene = () =>
  125 |         page.evaluate(() => document.documentElement.dataset.scene);
  126 |     for (const [theme, expected] of [
  127 |         ["default", house.scene],
  128 |         ["forest", house.scene],
  129 |         ["neutral", "candles"],
  130 |     ]) {
  131 |         await open(page, { finished: true });
  132 |         await page.getByLabel("Theme").selectOption(theme);
  133 |         await page.reload();
  134 |         await expect(page.getByLabel("Theme")).toHaveValue(theme);
  135 |         await seeResults(page);
  136 |         expect(await scene()).toBe(expected);
  137 |     }
  138 | });
  139 | 
  140 | test("the start page lines up, with and without saved answers", async ({
  141 |     page,
  142 | }) => {
  143 |     for (const finished of [false, true]) {
  144 |         await open(page, { finished });
  145 |         await expectToFit(page);
  146 |         const edges = await page
  147 |             .locator("#theme, #begin, #chapters button")
  148 |             .evaluateAll((all) =>
  149 |                 all.map((el) => Math.round(el.getBoundingClientRect().right)),
  150 |             );
  151 |         expect(new Set(edges).size).toBe(1);
  152 |     }
  153 | });
  154 | 
```