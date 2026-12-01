import "./gameChrome.css";

type GameRoute = "slot" | "roulette" | "blackjack" | "cadi-kazan" | "businesses";
const icons = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 5-7 7 7 7M5 12h14"/></svg>',
  settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/></svg>',
};
const titles: Record<GameRoute, string> = {slot:"SLOT",roulette:"ROULETTE",blackjack:"BLACKJACK","cadi-kazan":"CADI KAZAN",businesses:"İŞLETMELER"};

function backLink(existing?: HTMLAnchorElement | null): HTMLAnchorElement {
  const a = existing ?? document.createElement("a");
  a.href = "/";
  a.classList.add("fy-game-nav-button","fy-game-back");
  a.setAttribute("aria-label","Ana menüye dön");
  a.innerHTML = icons.back + '<span class="fy-nav-label">Ana menü</span>';
  a.title = "Ana menü";
  return a;
}
function settingsButton(existing?: HTMLButtonElement | null): HTMLButtonElement {
  const b = existing ?? document.createElement("button");
  b.type = "button";
  b.classList.add("fy-game-nav-button","fy-game-settings");
  b.setAttribute("aria-label","Oyun ayarları ve menüsü");
  b.title = "Oyun menüsü";
  b.innerHTML = icons.settings + '<span class="fy-nav-label">Ayarlar</span>';
  return b;
}
function title(route: GameRoute): HTMLElement {
  const el = document.createElement("span");
  el.className = "fy-game-title";
  el.textContent = titles[route];
  return el;
}
function group(route: GameRoute): HTMLElement {
  const el = document.createElement("div");
  el.className = "fy-game-nav-left";
  el.append(backLink(),title(route));
  return el;
}

// Menus use the existing native controls. The two games without an audio
// settings menu expose their actual rules or existing account/ranking actions.
function createMenu(trigger: HTMLButtonElement, app: HTMLDivElement, route: "blackjack" | "businesses") {
  const dialog = document.createElement("dialog");
  dialog.className = "fy-game-dialog";
  dialog.setAttribute("aria-label", titles[route] + " oyun menüsü");
  dialog.innerHTML = '<header><strong>OYUN MENÜSÜ</strong><button type="button" data-fy-close aria-label="Kapat">×</button></header><div class="fy-game-dialog-body"></div><footer><a href="/">Ana menüye dön</a></footer>';
  const body = dialog.querySelector<HTMLElement>(".fy-game-dialog-body")!;
  document.body.append(dialog);
  trigger.setAttribute("aria-haspopup","dialog");
  trigger.setAttribute("aria-expanded","false");
  const close = () => dialog.close();
  dialog.querySelector("[data-fy-close]")!.addEventListener("click",close);
  dialog.addEventListener("close",()=>{trigger.setAttribute("aria-expanded","false"); trigger.focus();});
  dialog.addEventListener("click",event=>{if(event.target===dialog)close();});
  trigger.addEventListener("click",()=>{
    body.replaceChildren();
    if(route==="blackjack"){
      const rules=app.querySelector(".bj-table-rules__panel");
      const heading=document.createElement("h3"); heading.textContent="Masa kuralları"; body.append(heading);
      if(rules) {
        const copy=rules.cloneNode(true) as HTMLElement;
        copy.className="fy-game-rules-copy";body.append(copy);
      }else{
        const status=document.createElement("p");status.textContent="Masa bilgisi yükleniyor.";body.append(status);
      }
    }else{
      const ranking=document.createElement("button");ranking.type="button";ranking.textContent="Servet sıralaması";
      ranking.addEventListener("click",()=>{close();app.querySelector<HTMLButtonElement>("[data-idle-open-leaderboard]")?.click();});
      const account=document.createElement("a");account.href="/account";account.textContent="Oyuncu profili";
      body.append(ranking,account);
    }
    dialog.showModal();trigger.setAttribute("aria-expanded","true");
  });
  window.addEventListener("pagehide",()=>dialog.remove(),{once:true});
}

// Blackjack rebuilds the table on every server render. Measure the actual
// contextual dock and seat tabs after each replacement, rather than guessing
// their height from disabled chips or a particular round phase.
function observeBlackjackLayout(app: HTMLDivElement): void {
  let dock: HTMLElement | null = null;
  let tabs: HTMLElement | null = null;
  const update = () => {
    const root = app.querySelector<HTMLElement>(".bj-root");
    if (!root || !dock || !tabs) return;
    const stage = root.querySelector<HTMLElement>(".bj-stage");
    if (!stage) return;
    const stageRect = stage.getBoundingClientRect();
    const dockRect = dock.getBoundingClientRect();
    if (dockRect.height <= 0 || tabs.getBoundingClientRect().height <= 0) return;
    const occupied = Math.ceil(Math.max(0, stageRect.bottom - dockRect.top));
    const tabHeight = Math.ceil(tabs.getBoundingClientRect().height);
    const set = (name: string, value: number) => {
      const next = value + "px";
      if (app.style.getPropertyValue(name) !== next) app.style.setProperty(name, next);
    };
    set("--fy-bj-dock", occupied);
    set("--fy-bj-tabs", tabHeight);
  };
  const resize = new ResizeObserver(update);
  const bind = () => {
    const nextDock = app.querySelector<HTMLElement>(".bj-console");
    const nextTabs = app.querySelector<HTMLElement>(".bj-mobile-seat-tabs");
    if (dock !== nextDock || tabs !== nextTabs) {
      resize.disconnect();
      dock = nextDock;
      tabs = nextTabs;
      if (dock) resize.observe(dock);
      if (tabs) resize.observe(tabs);
    }
    update();
  };
  const mutations = new MutationObserver(bind);
  mutations.observe(app, {childList: true, subtree: true});
  window.addEventListener("resize", update);
  bind();
  window.addEventListener("pagehide", () => {
    mutations.disconnect();
    resize.disconnect();
    window.removeEventListener("resize", update);
  }, {once:true});
}

export function installGameChrome(app: HTMLDivElement, route: GameRoute): void {
  document.documentElement.dataset.fyGame=route;
  if(route==="slot"){
    const header=app.querySelector<HTMLElement>(".topbar");
    const brand=header?.querySelector(".brand");
    const settings=header?.querySelector<HTMLButtonElement>('[data-modal="settings"]');
    if(!header||!brand||!settings)return;
    header.classList.add("fy-game-header");
    const nav = group(route);
    brand.replaceWith(nav);
    settingsButton(settings);
    // Reparent the live HUD, not a copy: all wallet, wager and win references
    // stay attached to the existing Slot runtime nodes.
    const stats = app.querySelector<HTMLElement>(".game-stage > .mode-ribbon");
    if (stats) {
      stats.classList.add("fy-slot-stats");
      stats.setAttribute("aria-label", "Slot balance and wins");
      nav.after(stats);
      header.classList.add("fy-slot-header");
      app.querySelector(".app-shell.is-slot-game")?.classList.add("fy-slot-layout");
    }
  }else if(route==="roulette"){
    const hud=app.querySelector<HTMLElement>(".roulette-top-hud");
    const settings=hud?.querySelector<HTMLButtonElement>("[data-roulette-menu-toggle]");
    if(!hud||!settings)return;
    const slot=document.createElement("div");slot.className="fy-roulette-back-slot";slot.append(backLink(),title(route));hud.prepend(slot);
    settingsButton(settings);
    hud.classList.add("fy-game-hud");
    // Legacy Roulette has neither portrait nor desktop HUD rules for small
    // landscape devices and large portrait tablets. In that fallback layout
    // mount the same live HUD above the scrolling game, then restore its
    // original DOM anchors when the viewport returns to its normal layout.
    const page = app.querySelector<HTMLElement>(".roulette-page");
    const panel = app.querySelector<HTMLElement>("[data-roulette-settings-menu]");
    if(page && panel){
      const hudAnchor = document.createComment("roulette-hud-anchor");
      const panelAnchor = document.createComment("roulette-menu-anchor");
      hud.before(hudAnchor);panel.before(panelAnchor);
      const fallback=window.matchMedia("(max-width:900px) and (orientation:landscape), (min-width:901px) and (orientation:portrait)");
      const sync=()=>{
        page.classList.toggle("fy-roulette-fallback",fallback.matches);
        if(fallback.matches){
          page.prepend(hud,panel);
        }else{
          hudAnchor.after(hud);panelAnchor.after(panel);
        }
      };
      sync();fallback.addEventListener("change",sync);
      window.addEventListener("pagehide",()=>fallback.removeEventListener("change",sync),{once:true});
    }
  }else if(route==="cadi-kazan"){
    const header=app.querySelector<HTMLElement>(".witch-appbar");
    const back=header?.querySelector<HTMLAnchorElement>(".witch-back");
    const settings=header?.querySelector<HTMLButtonElement>("[data-witch-menu-toggle]");
    if(!back||!settings)return;
    // Keep card-specific palette, layout and orientation. Only replace icons.
    backLink(back);
    settingsButton(settings);
  }else if(route==="blackjack"){
    const header=document.createElement("header");header.className="fy-game-header fy-blackjack-header";
    const trigger=settingsButton();header.append(group(route),trigger);
    // Blackjack replaces the contents of #app on every authoritative render.
    // The navigation is therefore a persistent sibling, never a game child.
    app.before(header);createMenu(trigger,app,route);observeBlackjackLayout(app);
  }else{
    const header=app.querySelector<HTMLElement>(".businesses-header-nav");
    const back=header?.querySelector<HTMLAnchorElement>(".back-link");
    if(!header||!back)return;
    const trigger=settingsButton();
    // Keep the existing leaderboard button and its handler, but expose it in
    // the menu. Moving navigation never creates a second game state authority.
    header.classList.add("fy-game-header","fy-idle-header");
    const existingNav = app.querySelector(".businesses-sidebar-nav");
    const rouletteLink = existingNav?.querySelector('a[href="/roulette"]');
    if(rouletteLink && !existingNav?.querySelector('a[href="/blackjack"]')){
      const link = document.createElement("a");link.className="businesses-sidebar-item";link.href="/blackjack";link.innerHTML='<span class="businesses-sidebar-item-icon" aria-hidden="true">♠</span><span>BLACKJACK</span>';rouletteLink.after(link);
    }
    const left=document.createElement("div");left.className="fy-game-nav-left";
    left.append(backLink(back),title(route));header.prepend(left);header.append(trigger);
    createMenu(trigger,app,route);
  }
}
