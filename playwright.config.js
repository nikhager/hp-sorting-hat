// Browser tests: a desktop Chrome window and an iPhone-sized Safari (WebKit) screen.
const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
    testDir: "tests/browser",
    forbidOnly: !!process.env.CI,
    reporter: "list",
    use: {
        baseURL: "http://127.0.0.1:4173",
        // Skips the Hat's typing, which has its own test
        contextOptions: { reducedMotion: "reduce" },
    },
    projects: [
        { name: "desktop", use: { ...devices["Desktop Chrome"] } },
        { name: "iphone", use: { ...devices["iPhone 13"] } },
    ],
    webServer: {
        command: "python3 -m http.server 4173 --bind 127.0.0.1",
        url: "http://127.0.0.1:4173",
        // Never test another copy of the quiz that happens to use this port
        reuseExistingServer: false,
    },
});
