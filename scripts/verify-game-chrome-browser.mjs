import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

const width = Number(process.env.VIEWPORT_WIDTH || 390);
const height = Number(process.env.VIEWPORT_HEIGHT || 844);
const output = "gameplay-screenshots";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const base = "http://127.0.0.1:20003";
const failures = [];
const mobile = width <= 900 && width < height;

async function shot(page, name) {
  await page.screenshot({ path: output + "/" + name + ".png", fullPage: true });
}
async function visible(page, selector) {
  const locator = page.locator(selector).first();
  await locator.waitFor({ state: "visible", timeout: 15000 });
  return locator;
}
async function enabled(page, selector) {
  const locator = await visible(page, selector);
  await expect(locator).toBeEnabled({ timeout: 15000 });
  return locator;
}
async function nav(page) {
  const back = await visible(page, ".fy-game-back");
  const settings = await visible(page, ".fy-game-settings");
  assert.equal(await back.getAttribute("href"), "/");
  const a = await back.boundingBox();
  const b = await settings.boundingBox();
  assert(a && b && a.width > 0 && b.width > 0, "navigation is not laid out");
  assert(a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1, "navigation buttons overlap");
}
async function separateVertical(page, upper, lower) {
  const a = await (await visible(page, upper)).boundingBox();
  const b = await (await visible(page, lower)).boundingBox();
  assert(a && b && a.y + a.height <= b.y + 2,
    upper + " overlaps " + lower + ": " + JSON.stringify({ a, b }));
}
async function game(name, path, action) {
  const context = await browser.newContext({
    viewport: { width, height },
    isMobile: width < 900,
    hasTouch: width < 900,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.on("pageerror", error => console.error(name + " pageerror: " + error.message));
  try {
    await page.goto(base + path, { waitUntil: "domcontentloaded" });
    await nav(page);
    await shot(page, name + "-initial");
    await action(page);
    await nav(page);
    console.log("PASS " + name + " " + width + "x" + height);
  } catch (error) {
    console.error("FAIL " + name, error);
    failures.push(name + ": " + error.message);
    await shot(page, name + "-failure").catch(() => {});
  } finally {
    await context.close();
  }
}

await game("slot", "/slot", async page => {
  await visible(page, "#phaser-board canvas");
  for (const id of ["balance", "bet", "win", "bonus-win"]) {
    assert.equal(await page.locator("#" + id).count(), 1, "duplicate HUD " + id);
    assert.equal(await page.locator(".fy-slot-header #" + id).count(), 1, "HUD not in header: " + id);
  }
  // Stress the actual variable-height settlement container without any API
  // mutation. Run this even when isolated backend wallet bootstrap fails.
  await page.evaluate(() => {
    const panel = document.querySelector("#tumble-win-panel");
    panel.classList.add("is-active", "is-settling");
    const settlement = document.querySelector("#tumble-settlement");
    const probe = document.createElement("div");
    probe.id = "layout-probe";
    probe.style.minHeight = "120px";
    probe.textContent = "Layout QA · expanded settlement";
    settlement.append(probe);
  });
  await separateVertical(page, ".board-wrap", ".tumble-win-panel");
  await separateVertical(page, ".tumble-win-panel", ".control-deck");
  await shot(page, "slot-expanded-settlement");
  await page.evaluate(() => {
    document.querySelector("#layout-probe")?.remove();
    document.querySelector("#tumble-win-panel")?.classList.remove("is-active", "is-settling");
  });
  const spin = await enabled(page, "#spin");
  await spin.click();
  await shot(page, "slot-spinning");
  await enabled(page, "#spin");
  await shot(page, "slot-result");
  await separateVertical(page, ".board-wrap", ".tumble-win-panel");
  await separateVertical(page, ".tumble-win-panel", ".control-deck");
});
await game("blackjack", "/blackjack", async page => {
  await page.waitForFunction(() => document.querySelector(".bj-hud--status strong")?.textContent === "PLACE YOUR BETS");
  const seat = mobile ? '[data-mobile-seat="3"]' : '[data-seat-action="sit"][data-seat-id="3"]';
  await (await enabled(page, seat)).click();
  await (await enabled(page, '[data-chip-value="100"]')).click();
  await (await enabled(page, '[data-bet-action="place"]')).click();
  if (mobile) {
    await separateVertical(page, ".bj-table-shell", ".bj-mobile-seat-tabs");
    await separateVertical(page, ".bj-mobile-seat-tabs", ".bj-console");
  }
  await shot(page, "blackjack-betting");
  await (await enabled(page, '[data-server-action="deal"]')).click();
  await page.waitForFunction(() => document.querySelectorAll(".bj-seat__cards .bj-card").length > 0, undefined, { timeout: 15000 });
  await shot(page, "blackjack-dealt");
  if (mobile) {
    await separateVertical(page, ".bj-table-shell", ".bj-mobile-seat-tabs");
    await separateVertical(page, ".bj-mobile-seat-tabs", ".bj-console");
  }
  for (let i = 0; i < 8; i++) {
    if (await page.locator('[data-server-action="next"]').isVisible()) break;
    const insurance = page.locator('[data-server-action="declineInsurance"]');
    const stand = page.locator('[data-server-action="stand"]');
    if (await insurance.isVisible() && await insurance.isEnabled()) await insurance.click();
    else if (await stand.isVisible() && await stand.isEnabled()) await stand.click();
    await page.waitForTimeout(600);
  }
  await visible(page, '[data-server-action="next"]');
  await shot(page, "blackjack-result");
});
await game("roulette", "/roulette", async page => {
  await visible(page, "[data-roulette-wheel]");
  await page.waitForFunction(() => {
    const phase = document.querySelector("[data-roulette-page]")?.getAttribute("data-phase");
    const seconds = Number(document.querySelector("[data-betting-timer-value]")?.textContent);
    return phase === "betting" && seconds >= 3 && document.querySelector("[data-wallet-balance]")?.textContent !== "…";
  }, undefined, { timeout: 90000 });
  await (await visible(page, '[data-bet-id="straight-19"]:visible')).click();
  await shot(page, "roulette-betting");
  await page.waitForFunction(() => document.querySelector("[data-roulette-page]")?.getAttribute("data-phase") === "spinning", undefined, { timeout: 90000 });
  await shot(page, "roulette-spinning");
  await page.waitForFunction(() => document.querySelector("[data-roulette-page]")?.getAttribute("data-phase") === "settled", undefined, { timeout: 90000 });
  await shot(page, "roulette-result");
});
await game("cadi-kazan", "/cadi-kazan", async page => {
  await (await enabled(page, '[data-witch-action="start"]:visible')).click();
  await visible(page, "[data-witch-cell]");
  await shot(page, "cadi-active-card");
  const cell = page.locator("[data-witch-cell='0'] .witch-scratch-layer-lacquer");
  const box = await cell.boundingBox();
  assert(box && box.width > 8 && box.height > 8, "scratch cell is clipped");
  await page.mouse.move(box.x + 4, box.y + 4);
  await page.mouse.down();
  for (let row = 0; row <= 12; row++) {
    const y = box.y + 4 + (box.height - 8) * row / 12;
    const left = box.x + 4, right = box.x + box.width - 4;
    await page.mouse.move(row % 2 ? right : left, y);
    await page.mouse.move(row % 2 ? left : right, y, { steps: 14 });
  }
  await page.mouse.up();
  await page.waitForTimeout(500);
  await shot(page, "cadi-after-scratch");
});
await game("businesses", "/businesses", async page => {
  await (await enabled(page, "[data-idle-open-details]")).click();
  await visible(page, ".stadium-drawer-sheet:visible");
  await shot(page, "businesses-upgrade-drawer");
  const seats = await visible(page, "[data-idle-seat-input]");
  await seats.scrollIntoViewIfNeeded();
  await seats.fill("100");
  await shot(page, "businesses-seat-quote");
  await (await visible(page, ".stadium-drawer-sheet [data-idle-close-details]")).click();
});
await browser.close();
assert.equal(failures.length, 0, failures.join("\n"));
