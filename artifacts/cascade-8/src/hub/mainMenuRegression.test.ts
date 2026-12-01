import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const hubSource = readFileSync(
  fileURLToPath(new URL("./index.ts", import.meta.url)),
  "utf8",
);

const leaderboardSource = readFileSync(
  fileURLToPath(new URL("./leaderboard.ts", import.meta.url)),
  "utf8",
);

const leaderboardCss = readFileSync(
  fileURLToPath(new URL("./leaderboard.css", import.meta.url)),
  "utf8",
);

const menuSource = hubSource;

describe("main menu regression", () => {
  it("links all five games, profile and accessible ranking", () => {
    for (const route of ["/slot", "/roulette", "/blackjack", "/cadi-kazan", "/businesses"]) {
      expect(menuSource).toContain('href="' + route + '"');
    }
    expect(menuSource.match(/class="fy-game fy-/g)).toHaveLength(5);
    expect(menuSource).toContain('href="/account"');
    expect(menuSource).toContain("hub-profile-ranking-cta");
    expect(menuSource).toContain("data-hub-open-leaderboard");
    expect(menuSource).toContain('aria-haspopup="dialog"');
    expect(menuSource).toContain("Gerçek para ile bahis veya ödeme yoktur.");
  });

  it("uses a scoped navy lobby and responsive mobile navigation", () => {
    const css = readFileSync(fileURLToPath(new URL("./lobby.css", import.meta.url)), "utf8");
    expect(menuSource).toContain('import "./lobby.css"');
    expect(css).toContain(".fy-lobby");
    expect(css).toContain("repeat(5,minmax(0,1fr))");
    expect(css).toContain("repeat(2,minmax(0,1fr))");
    expect(css).toContain("@media(max-width:700px)");
    expect(menuSource).toContain('classList.add("fy-lobby-page")');
    expect(css).toContain("html.fy-lobby-page");
    expect(css).toContain("overflow-y:auto!important");
    expect(css).toContain("html.fy-lobby-page #app{height:auto!important");
    expect(menuSource).toContain("data-hub-wallet");
    expect(menuSource).toContain('fetch("/api/slot/state"');
  });

  it("hydrates Profile without binding leaderboard summary data into the card", () => {
    expect(menuSource).toContain('fetch("/api/auth/me"');
    expect(menuSource).toContain('credentials: "same-origin"');
    expect(menuSource).toContain("data-hub-profile-name");
    expect(menuSource).toContain("user?.userCode");
    expect(menuSource).toContain("user.balanceCents");
    expect(menuSource).not.toContain("setCurrentUsername");
    expect(leaderboardSource).not.toContain("renderProfileSummary");
  });

  it("loads and refreshes leaderboard only while the ranking panel is open", () => {
    expect(hubSource).toContain(
      'import { mountHubLeaderboard } from "./leaderboard"',
    );
    expect(hubSource).toContain("mountHubLeaderboard(app)");
    expect(leaderboardSource).toContain(
      'fetch("/api/idle/leaderboard"',
    );
    expect(leaderboardSource).toContain(
      "export const HUB_LEADERBOARD_REFRESH_MS = 15_000",
    );
    expect(leaderboardSource).toContain("startRefreshTimer();");
    expect(leaderboardSource).toContain("stopRefreshTimer();");
    expect(leaderboardSource).toContain(
      '!drawer.hidden && document.visibilityState === "visible"',
    );
    expect(leaderboardSource).not.toContain("void load();\n  startRefreshTimer();");
  });

  it("keeps a mobile-safe ranking button and stacked rows", () => {
    expect(leaderboardCss).toContain(".hub-profile-ranking-cta");
    expect(leaderboardCss).toContain("min-height: 44px");
    expect(leaderboardSource).toContain('data-label="NAKİT"');
    expect(leaderboardSource).toContain('data-label="SERMAYE"');
    expect(leaderboardSource).toContain('data-label="TOPLAM SERVET"');
    expect(leaderboardCss).toContain("@media (max-width: 760px)");
    expect(leaderboardCss).toContain("overflow-x: hidden");
    expect(leaderboardCss).toContain(".hub-leaderboard-table thead");
    expect(leaderboardCss).toContain("display: none;");
    expect(leaderboardCss).toContain("content: attr(data-label)");
  });

  it("keeps the Hub mount isolated from game runtime code", () => {
    expect(hubSource).toContain("export function mountHub(app: HTMLElement)");
    expect(hubSource).toContain("hubRouteShell(HUB_MARKUP)");
  });
});
