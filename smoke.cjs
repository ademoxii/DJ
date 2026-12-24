const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
  });
  try {
    const p = await browser.newPage();
    const errors = [];
    p.setDefaultTimeout(4000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.route("https://i.ytimg.com/**", (r) => r.fulfill({ status: 204 }));
    await p.addInitScript(() => {
      window.YT = {
        Player: class {
          constructor(el, { events }) {
            this.el = el;
            this.events = events;
            this.time = 0;
            setTimeout(events.onReady, 25);
          }
          playVideo() {
            window.current = this;
            this.events.onStateChange({ data: 1 });
          }
          pauseVideo() {
            this.events.onStateChange({ data: 2 });
          }
          setVolume(v) {
            this.vol = v;
          }
          getVideoData() {
            return { title: "Test", author: "Tester" };
          }
          getDuration() {
            return 250;
          }
          getCurrentTime() {
            return this.time;
          }
          seekTo(t) {
            this.time = t;
          }
          destroy() {
            this.el.remove();
          }
        },
      };
    });
    await p.goto("http://127.0.0.1:3000");
    const click = (t) => p.getByTitle(t, { exact: true }).first().click();
    const key = (k) => p.keyboard.press(k);
    const search = p.locator("[type=search]");
    const config = await (
      await p.request.get("http://127.0.0.1:3000/api/search")
    ).json();
    if (!config.configured) {
      await search.fill("artist & song");
      const link = p.getByRole("link", { name: "Search on YouTube" });
      assert.equal(
        await link.getAttribute("href"),
        "https://www.youtube.com/results?search_query=artist%20%26%20song",
      );
      await p.route("**/api/search*", (route) => {
        const req = route.request();
        assert.equal(req.headers()["x-clubdeck-key"], "test-only");
        assert(!req.url().includes("test-only"));
        return route.fulfill({
          json:
            req.method() === "POST"
              ? { configured: true }
              : [
                  {
                    id: "K4DyBUG242c",
                    title: "Search test",
                    artist: "Test",
                    duration: 200,
                  },
                ],
        });
      });
      await p.getByText("Enable in-app search").click();
      await p.getByLabel("YouTube API key").fill("test-only");
      await p.getByRole("button", { name: "Connect", exact: true }).click();
      await p.getByText("Disconnect session key").waitFor();
      await click("Close");
      await p.getByText("Search test", { exact: true }).waitFor();
      await click("Settings");
      await p.getByText("Disconnect session key").click();
      await click("Close");
      await link.waitFor();
      await p.unroute("**/api/search*");
      await search.fill("");
    }
    await click("Add to queue");
    const rows = p.locator("[draggable=true]");
    assert.equal(await rows.count(), 4);
    await rows.last().dragTo(rows.first());
    assert.match(await rows.first().innerText(), /Invincible/);
    p.once("dialog", (d) => d.accept("My playlist"));
    await p.getByText("Save", { exact: true }).click();
    await p.getByText(/My playlist/).waitFor();
    await p.reload();
    await rows.nth(3).waitFor();
    await p.locator("[type=search]").fill("https://youtu.be/K4DyBUG242c");
    await click("Load on B");
    await click("Play B");
    await p.locator(".B.deck .spinning").waitFor();
    await key("ArrowRight");
    assert.equal(await p.evaluate(() => current.time), 5);
    await key("m");
    await p.waitForFunction(() => current.vol === 0);
    await key("n");
    await p.locator(".B.deck .spinning").waitFor();
    assert.equal(await rows.count(), 3);
    await key("m");
    await p.evaluate(() => (window.deckB = current));
    await click("Play A");
    await p.locator(".A.deck .spinning").waitFor();
    assert.equal(await p.locator(".spinning").count(), 2);
    const bar = p.locator(".deck.A .loops button").nth(1);
    await p.evaluate(() => {
      current.time = 10;
      deckB.time = 5;
    });
    await bar.click();
    await p.evaluate(() => (current.time = 12.5));
    await p.waitForFunction(() => current.time === 10 && deckB.time === 5);
    await bar.click();
    await p.evaluate(() => (current.time = 13));
    await p.waitForTimeout(400);
    assert.equal(await p.evaluate(() => current.time), 13);
    const repeat = p.getByLabel("Repeat track A");
    await repeat.click();
    await p.evaluate(() => current.events.onStateChange({ data: 0 }));
    await p.waitForFunction(() => current.time === 0);
    await repeat.click();
    const slider = p.getByLabel("Crossfader");
    await slider.press("Home");
    await p.waitForFunction(() => current.vol === 68 && deckB.vol === 0);
    await slider.press("End");
    await p.waitForFunction(() => current.vol === 0 && deckB.vol === 68);
    await slider.dblclick();
    await p.waitForFunction(() => current.vol === 68 && deckB.vol === 68);
    await click("Pause B");
    await p.waitForFunction(
      () => document.querySelectorAll(".spinning").length === 1,
    );
    await p.getByText("Party Mode", { exact: true }).click();
    await p.locator(".party").waitFor();
    await p.getByText("Workstation").click();
    await p
      .getByText("Play next automatically", { exact: true })
      .first()
      .click();
    await p.evaluate(() => current.events.onStateChange({ data: 0 }));
    await rows.nth(2).waitFor({ state: "detached" });
    for (const width of [1366, 1024, 768, 390, 320]) {
      await p.setViewportSize({ width, height: 800 });
      assert(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        "overflow " + width,
      );
    }
    assert.deepEqual(errors, []);
    console.log("Browser smoke tests passed");
  } finally {
    await browser.close();
  }
})();
