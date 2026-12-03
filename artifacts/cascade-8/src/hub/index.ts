import { mountHubLeaderboard } from "./leaderboard";
import "./lobby.css";

type HubProfileUser = { email: string; username: string; userCode: string; balanceCents: number };
type HubProfileResponse = { user: HubProfileUser | null };
const formatHubMoney = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

const hubRouteShell = (content: string) => `
  <div class="fy-lobby">
    <header class="fy-header">
      <a class="fy-brand" href="/" aria-label="Fahrinin Yolu ana menü"><span class="fy-mark" aria-hidden="true">✦</span><span>FAHRİNİN <em>YOLU</em><small>PLAY CLUB</small></span></a>
      <div class="fy-header-actions">
        <div class="fy-wallet" aria-label="Ortak sanal bakiye"><span class="fy-wallet-icon" aria-hidden="true">▣</span><div><small>ORTAK BAKİYE</small><strong data-hub-wallet>—</strong></div></div>
        <a class="fy-profile" href="/account" aria-label="Profil ve hesap"><span class="fy-avatar"><svg class="fy-user-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg><span data-hub-profile-avatar hidden></span></span><span class="fy-profile-copy"><small data-hub-profile-meta>OYUNCU PROFİLİ</small><strong data-hub-profile-name>Giriş / Kayıt</strong></span><svg class="fy-profile-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></a>
      </div>
    </header>
    <div class="fy-layout">
      <aside class="fy-sidebar" aria-label="Ana navigasyon">
        <span class="fy-nav-label">PLATFORM</span>
        <nav class="fy-nav"><a class="fy-selected" href="/" aria-current="page"><i aria-hidden="true">⌂</i>Ana sayfa</a><a href="#fy-games"><i aria-hidden="true">▦</i>Oyunlar</a><a href="/businesses"><i aria-hidden="true">▥</i>İşletmeler</a><a href="/account"><svg class="fy-user-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg>Profil</a></nav>
        <span class="fy-nav-label">TOPLULUK</span>
        <button type="button" class="fy-ranking hub-profile-ranking-cta" data-hub-open-leaderboard aria-haspopup="dialog" aria-expanded="false" aria-label="Servet sıralamasını aç"><span aria-hidden="true">♜</span><span>Servet sıralaması</span><span aria-hidden="true">›</span></button>
        <div class="fy-side-note"><span class="fy-mark" aria-hidden="true">✦</span><strong>TEK HESAP.<br>ALTI FARKLI DÜNYA.</strong><small>Yalnızca sanal oyun kredileri.</small></div>
      </aside>
      ${content}
    </div>
    <nav class="fy-mobile-nav" aria-label="Mobil navigasyon"><a href="/" aria-current="page"><i aria-hidden="true">⌂</i>Ana sayfa</a><a href="#fy-games"><i aria-hidden="true">▦</i>Oyunlar</a><a href="/businesses"><i aria-hidden="true">▥</i>İşletmeler</a><a href="/account"><svg class="fy-user-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg>Profil</a></nav>
  </div>
`;

export const HUB_MARKUP = `
  <main class="fy-main" aria-labelledby="game-menu-title">
    <section class="fy-hero">
      <div class="fy-hero-copy"><span class="fy-kicker"><span></span> FAHRİNİN YOLU / PLAY CLUB</span><h1 id="game-menu-title">OYUN SENİN.<br><em>SEÇİM SENİN.</em></h1><p>Altı oyun; Goal Rush ücretsiz test demosu, diğer oyunlar ortak sanal bakiyeli.</p><a class="fy-primary" href="#fy-games">Oyunları keşfet <span aria-hidden="true">↘</span></a></div>
      <div class="fy-hero-art" aria-hidden="true"><div class="fy-orbit fy-orbit-one"></div><div class="fy-orbit fy-orbit-two"></div><div class="fy-hero-card fy-hero-card-back">K<span>♥</span></div><div class="fy-hero-card fy-hero-card-front">A<span>♠</span><small>PLAY CLUB</small></div><div class="fy-hero-chip">✦</div></div>
      <span class="fy-hero-index" aria-hidden="true">01 / 06</span>
    </section>
    <section id="fy-games" class="fy-games" aria-labelledby="fy-games-title">
      <div class="fy-section-head"><div><span class="fy-eyebrow">OYUN KÜTÜPHANESİ</span><h2 id="fy-games-title">Oyunlarımız</h2></div><span class="fy-game-count">06 OYUN</span></div>
      <div class="fy-grid">
        <a class="fy-game fy-slot" href="/slot" aria-label="Slot oyununu aç"><div class="fy-cover"><span class="fy-cover-tag">CASCADE 8</span><div class="fy-reels" aria-hidden="true"><span>✦</span><span>8</span><span>✦</span></div><span class="fy-cover-caption">CASCADE / FOOTBALL</span></div><div class="fy-game-copy"><small>30 SEMBOL</small><h3>Slot</h3><p>Futbol temalı sembol oyunu.</p><span class="fy-play">Aç <b aria-hidden="true">→</b></span></div></a>
        <a class="fy-game fy-goal-rush" href="/goal-rush" aria-label="Goal Rush 1000 demosunu aç"><div class="fy-cover"><span class="fy-cover-tag">YENİ · DEMO</span><div class="fy-goal-grid" aria-hidden="true"><span>2x</span><span>⚽</span><span>4x</span><span>⚽</span><span>8x</span><span>⚽</span><span>⚽</span><span>2x</span><span>⚽</span></div><span class="fy-cover-caption">7×7 / FOOTBALL</span></div><div class="fy-game-copy"><small>CLUSTER TUMBLE</small><h3>Goal Rush 1000</h3><p>Futbol temalı hücre çarpanları. Ücretsiz demo.</p><span class="fy-play">Aç <b aria-hidden="true">→</b></span></div></a>
        <a class="fy-game fy-roulette" href="/roulette" aria-label="Roulette oyununu aç"><div class="fy-cover"><span class="fy-cover-tag">THE NIGHT TABLE</span><div class="fy-wheel" aria-hidden="true"><i>✦</i></div><span class="fy-cover-caption">TABLE / 01</span></div><div class="fy-game-copy"><small>MASA OYUNU</small><h3>Roulette</h3><p>Ortak rulet masası.</p><span class="fy-play">Aç <b aria-hidden="true">→</b></span></div></a>
        <a class="fy-game fy-blackjack" href="/blackjack" aria-label="Blackjack oyununu aç"><div class="fy-cover"><span class="fy-cover-tag">FIVE SEATS</span><div class="fy-cards" aria-hidden="true"><i>A<span>♠</span></i><i>K<span>♥</span></i></div><span class="fy-cover-caption">TABLE / 02</span></div><div class="fy-game-copy"><small>5 KOLTUK</small><h3>Blackjack</h3><p>Beş koltuklu kart masası.</p><span class="fy-play">Aç <b aria-hidden="true">→</b></span></div></a>
        <a class="fy-game fy-scratch" href="/cadi-kazan" aria-label="Cadı Kazan oyununu aç"><div class="fy-cover"><span class="fy-cover-tag">LUCKY SCRATCH</span><div class="fy-scratch-ticket" aria-hidden="true"><b>SCRATCH</b><span>✧ ✧ ✧</span><small>05 / 25</small></div><span class="fy-cover-caption">SCRATCH / 01</span></div><div class="fy-game-copy"><small>KAZI KARTLARI</small><h3>Cadı Kazan</h3><p>5 ve 25 hücreli kartlar.</p><span class="fy-play">Aç <b aria-hidden="true">→</b></span></div></a>
        <a class="fy-game fy-business" href="/businesses" aria-label="İşletmeler ekranını aç"><div class="fy-cover"><span class="fy-cover-tag">CLUB EMPIRE</span><div class="fy-stadium" aria-hidden="true"><i></i><b></b></div><span class="fy-cover-caption">MANAGEMENT / 01</span></div><div class="fy-game-copy"><small>KULÜP YÖNETİMİ</small><h3>İşletmeler</h3><p>Stadyum ve bilet piyasası.</p><span class="fy-play">Aç <b aria-hidden="true">→</b></span></div></a>
      </div>
    </section>
    <footer class="fy-footer"><span><b>✦</b> FAHRİNİN YOLU</span><span>Tek hesap · Ortak cüzdan · Sanal krediler</span><small>Gerçek para ile bahis veya ödeme yoktur.</small></footer>
  </main>
`;

function hydrateProfileCard(app: HTMLElement, user: HubProfileUser | null) {
  const avatar = app.querySelector<HTMLElement>("[data-hub-profile-avatar]");
  const name = app.querySelector<HTMLElement>("[data-hub-profile-name]");
  const meta = app.querySelector<HTMLElement>("[data-hub-profile-meta]");
  const wallet = app.querySelector<HTMLElement>("[data-hub-wallet]");
  if (avatar) {
    avatar.textContent = user?.username.slice(0, 1).toUpperCase() || "";
    avatar.hidden = !user;
    avatar.parentElement?.classList.toggle("fy-avatar-signed-in", Boolean(user));
  }
  if (name) name.textContent = user?.username || "Giriş / Kayıt";
  if (meta) meta.textContent = user?.userCode || "OYUNCU PROFİLİ";
  if (wallet && user && Number.isSafeInteger(user.balanceCents)) wallet.textContent = formatHubMoney(user.balanceCents);
}

export function mountHub(app: HTMLElement) {
  document.documentElement.classList.add("fy-lobby-page");
  app.innerHTML = hubRouteShell(HUB_MARKUP);
  hydrateProfileCard(app, null);
  mountHubLeaderboard(app);
  void fetch("/api/auth/me", { method: "GET", credentials: "same-origin", headers: { Accept: "application/json" }, cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) return;
      const { user } = await response.json() as HubProfileResponse;
      hydrateProfileCard(app, user);
      if (!user) {
        const state = await fetch("/api/slot/state", { credentials: "same-origin", cache: "no-store" });
        if (!state.ok) return;
        const { wallet } = await state.json() as { wallet: { balanceCents: number } };
        const node = app.querySelector<HTMLElement>("[data-hub-wallet]");
        if (node && Number.isSafeInteger(wallet?.balanceCents)) node.textContent = formatHubMoney(wallet.balanceCents);
      }
    }).catch(() => { /* no invented balance on request failure */ });
}
