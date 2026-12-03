import type { BlackjackSeatState } from "./seatState";
import { getTotalSeatBet } from "./seatState";
import type { BlackjackServerSnapshot } from "./serverContract";
import { summarizeBlackjackRound } from "./roundSummary";

export type BlackjackPreferences = { speed: "normal" | "fast"; sound: boolean; volume: number };
export const DEFAULT_PREFERENCES: BlackjackPreferences = { speed: "normal", sound: false, volume: 45 };
export function readPreferences(): BlackjackPreferences {
  try {
    const p = JSON.parse(localStorage.getItem("bok-blackjack-preferences-v1") ?? "{}");
    return { speed: p.speed === "fast" ? "fast" : "normal", sound: p.sound === true,
      volume: typeof p.volume === "number" && Number.isFinite(p.volume) ? Math.max(0, Math.min(100, p.volume)) : 45 };
  } catch { return { ...DEFAULT_PREFERENCES }; }
}
export function savePreferences(p: BlackjackPreferences) {
  try { localStorage.setItem("bok-blackjack-preferences-v1", JSON.stringify(p)); } catch { /* settings remain in memory */ }
}
export function emptyWagers(state: BlackjackSeatState): BlackjackSeatState {
  return { ...state, seats: state.seats.map(s => ({ ...s, bet: 0, chips: [], status: s.status === "empty" ? "empty" : "seated" })) };
}
export function repeatWagers(state: BlackjackSeatState, previous: BlackjackSeatState | null, available: number, minimum: number): BlackjackSeatState | null {
  if (!previous || getTotalSeatBet(state) !== 0 || !Number.isFinite(available)) return null;
  const total = getTotalSeatBet(previous);
  if (total <= 0 || total > available || previous.seats.some(s => s.bet > 0 && s.bet < minimum)) return null;
  if (previous.seats.some(s => s.bet > 0 && !state.seats.some(t => t.id === s.id))) return null;
  const seats = state.seats.map(s => {
    const old = previous.seats.find(t => t.id === s.id);
    return old && old.bet > 0 ? { ...s, bet: old.bet, chips: [...old.chips], status: "betReady" as const } : s;
  });
  return { seats, selectedSeatId: seats.find(s => s.bet > 0)?.id ?? state.selectedSeatId };
}
export type SessionRound = { id: string; stake: number; returned: number; net: number; wins: number; losses: number; pushes: number };
export function completedRound(s: BlackjackServerSnapshot): SessionRound | null {
  if (!s.roundId || s.round?.phase !== "complete") return null;
  const x = summarizeBlackjackRound(s.round);
  return { id: s.roundId, stake: x.totalStake, returned: x.totalReturn, net: x.net,
    wins: s.round.hands.filter(h => h.result === "win" || h.result === "blackjack").length,
    losses: s.round.hands.filter(h => h.result === "lose").length,
    pushes: s.round.hands.filter(h => h.result === "push").length };
}
export function sessionTotals(rows: readonly SessionRound[]) {
  return rows.reduce((a,r) => ({ rounds:a.rounds+1, stake:a.stake+r.stake, returned:a.returned+r.returned, net:a.net+r.net,
    wins:a.wins+r.wins, losses:a.losses+r.losses, pushes:a.pushes+r.pushes }),
    {rounds:0,stake:0,returned:0,net:0,wins:0,losses:0,pushes:0});
}
// Short synthesized effects; no network, media assets or autoplay.
export function createTableAudio(prefs: () => BlackjackPreferences) {
  let ctx: AudioContext | null = null;
  const unlock = () => {
    if (!prefs().sound) return;
    try { ctx ??= new AudioContext(); if (ctx.state === "suspended") void ctx.resume().catch(() => {}); } catch { /* audio optional */ }
  };
  const play = (kind: "chip"|"card"|"flip"|"button"|"shuffle") => {
    const p = prefs(); if (!p.sound || !p.volume || !ctx || ctx.state !== "running") return;
    try {
      const time = ctx.currentTime;
      const duration = kind === "shuffle" ? .19 : kind === "chip" ? .08 : .06;
      const length = Math.ceil(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1,length,ctx.sampleRate); const data = buffer.getChannelData(0);
      for(let i=0;i<length;i++) data[i]=(Math.random()*2-1)*Math.exp(-5*i/length);
      const src=ctx.createBufferSource();src.buffer=buffer;
      const filter=ctx.createBiquadFilter();filter.type="bandpass";filter.frequency.value=kind==="chip"?1900:kind==="flip"?1250:kind==="shuffle"?750:kind==="button"?460:950;
      const gain=ctx.createGain();gain.gain.value=p.volume/100*.20;
      src.connect(filter).connect(gain).connect(ctx.destination);src.start(time);
      src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect();};
    } catch { /* audio is never required to play */ }
  };
  return { unlock, play, close: () => { if(ctx) void ctx.close().catch(()=>{}); ctx=null; } };
}

export function installExperienceMenu(prefs: () => BlackjackPreferences, update: (p: BlackjackPreferences)=>void,
  rows: ()=>readonly SessionRound[], started: () => number, onReset:()=>void): ()=>void {
  const controller = new AbortController();
  const fmt=(n:number)=>"$"+n.toLocaleString("tr-TR",{minimumFractionDigits:2,maximumFractionDigits:2});
  const render=(body:HTMLElement)=>{
    body.querySelector(".bj-experience-settings")?.remove();
    const p=prefs(), history=rows(), t=sessionTotals(history), hands=t.wins+t.losses+t.pushes;
    const section=document.createElement("section");section.className="bj-experience-settings";
    section.innerHTML=`<h3>Oyun deneyimi</h3>
      <label>Animasyon hızı <select data-bj-pref="speed"><option value="normal" ${p.speed==="normal"?"selected":""}>Normal</option><option value="fast" ${p.speed==="fast"?"selected":""}>Hızlı</option></select></label>
      <label>Ses efektleri <input type="checkbox" data-bj-pref="sound" ${p.sound?"checked":""}></label>
      <label>Ses seviyesi <input type="range" min="0" max="100" value="${p.volume}" data-bj-pref="volume"></label>
      <p>Masaya dokunarak bahis ekleyebilir, pulu sürükleyebilir veya sağ tıkla son pulu geri alabilirsin. Klavye: H kart çek, S dur, D iki kat, P böl.</p>
      <h3>Bu oturum</h3><p>Bu sayfa açık kaldığı sürece kaydedilir. Oyun parasıyla yapılan işlemler.</p>
      <div class="bj-session-grid"><div><small>Tur / El</small><strong>${t.rounds} / ${hands}</strong></div><div><small>Süre</small><strong>${Math.floor((Date.now()-started())/60000)} dk</strong></div>
      <div><small>Toplam bahis</small><strong>${fmt(t.stake)}</strong></div><div><small>Toplam iade</small><strong>${fmt(t.returned)}</strong></div>
      <div><small>Net sonuç</small><strong>${t.net>0?"+":""}${fmt(t.net)}</strong></div><div><small>Kazanma oranı</small><strong>${hands?Math.round(t.wins/hands*100)+"%":"—"}</strong></div></div>
      <p>${t.wins} kazanç · ${t.losses} kayıp · ${t.pushes} beraberlik</p>
      <details><summary>Son 20 tur</summary><ol>${history.slice(-20).reverse().map(r=>`<li>Bahis ${fmt(r.stake)} · İade ${fmt(r.returned)} · Net ${fmt(r.net)}</li>`).join("")||"<li>Henüz tamamlanan tur yok.</li>"}</ol></details>
      <button type="button" data-bj-session-reset>Oturum istatistiklerini sıfırla</button>`;
    body.prepend(section);
    section.addEventListener("change",e=>{
      const el=e.target;if(!(el instanceof HTMLInputElement||el instanceof HTMLSelectElement))return;
      const key=el.dataset.bjPref; const next={...prefs()};
      if(key==="speed") next.speed=el.value==="fast"?"fast":"normal";
      else if(key==="sound"&&el instanceof HTMLInputElement) next.sound=el.checked;
      else if(key==="volume") next.volume=Math.max(0,Math.min(100,Number(el.value)));
      else return; update(next);
    });
    section.querySelector("[data-bj-session-reset]")?.addEventListener("click",()=>{onReset();render(body);});
  };
  document.addEventListener("click",e=>{
    if(!(e.target instanceof Element)||!e.target.closest(".fy-blackjack-header .fy-game-settings"))return;
    const body=document.querySelector<HTMLElement>("dialog.fy-game-dialog[open] .fy-game-dialog-body");if(body)render(body);
  },{signal:controller.signal});
  return ()=>controller.abort();
}
