import { test, expect } from "./fixtures.js";

test.describe("live ISS hero", () => {
  test("embeds NASA's ISS stream muted, with autoplay", async ({ page }) => {
    await page.goto("/");

    const player = page.locator("#heroVideo iframe");
    await expect(player).toHaveCount(1);

    const src = await player.getAttribute("src");
    expect(src).toContain("youtube-nocookie.com/embed/1NnJYU17ulc");
    expect(src).toContain("autoplay=1");
    expect(src).toContain("mute=1");
    // The player must not capture clicks meant for the page.
    await expect(player).toHaveCSS("pointer-events", "none");
  });

  test("switches to the alternate NASA feed after an error, then offers retry", async ({ page }) => {
    await page.goto("/");
    const player = page.locator("#heroVideo iframe");
    const report = (data) => player.evaluate((iframe, payload) => {
      window.dispatchEvent(new MessageEvent("message", {
        origin: "https://www.youtube-nocookie.com",
        source: iframe.contentWindow,
        data: JSON.stringify(payload),
      }));
    }, data);
    await expect(player).toHaveAttribute("src", /1NnJYU17ulc/);
    await report({ event: "onError", info: 100 });
    await expect(player).toHaveAttribute("src", /-7rurBIgjgw/);
    await report({ event: "onStateChange", info: 1 });
    await expect(page.locator(".hero")).toHaveClass(/is-live/);
    await expect(page.locator("#heroCredit")).toHaveText("Live: NASA ISS cameras");
    await report({ event: "onStateChange", info: 0 });
    await expect(player).toHaveCount(0);
    await expect(page.locator("#heroCredit")).toHaveText("NASA live feed unavailable");
    await page.locator("#soundToggle").click();
    await expect(player).toHaveAttribute("src", /1NnJYU17ulc/);
  });

  test("calls to action lead to the atlas and the tracker", async ({ page }) => {
    await page.goto("/");

    await expect(page.locator(".hero-actions a").first()).toHaveAttribute("href", "#atlas");
    await expect(page.locator(".hero-actions a").nth(1)).toHaveAttribute("href", "#iss");
  });

  test("shows a night-side note when the ISS is in Earth's shadow", async ({ page }) => {
    await page.route("https://api.wheretheiss.at/**", (route) =>
      route.fulfill({
        json: { latitude: 0, longitude: 0, altitude: 420, velocity: 27600, visibility: "eclipsed", timestamp: 1795200000 },
      }),
    );
    await page.goto("/");

    await expect(page.locator("#livePillText")).toHaveText(/night side/);
    await expect(page.locator(".hero")).toHaveClass(/is-night/);
  });

  test("the live feed is shown unblended on the night side", async ({ page }) => {
    await page.route("https://api.wheretheiss.at/**", (route) =>
      route.fulfill({
        json: { latitude: 0, longitude: 0, altitude: 420, velocity: 27600, visibility: "eclipsed", timestamp: 1795200000 },
      }),
    );
    await page.goto("/");
    await expect(page.locator(".hero")).toHaveClass(/is-night/);

    // Simulate the player reporting that it is playing.
    await page.locator(".hero").evaluate((hero) => hero.classList.add("is-live"));
    await expect(page.locator(".hero-video")).toHaveCSS("opacity", "1", { timeout: 4000 });
  });

  test("reduced motion: Play live is disabled until the stream plays", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    const button = page.locator("#soundToggle");
    await expect(button).toBeVisible();
    await expect(button).toHaveText(/Play live/);
    await expect(page.locator("#heroVideo iframe")).toHaveCount(0);

    await button.click();
    await expect(page.locator("#heroVideo iframe")).toHaveCount(1);
    // No sound toggling until the player reports that it is playing.
    await expect(button).toBeDisabled();
    await expect(button).toHaveText(/Starting/);
  });

  test("Sound control stays hidden until the stream is actually playing", async ({ page }) => {
    await page.goto("/");

    // The fixture player never starts, so the control must not appear.
    await page.waitForTimeout(1500);
    await expect(page.locator("#soundToggle")).toBeHidden();
  });
});
