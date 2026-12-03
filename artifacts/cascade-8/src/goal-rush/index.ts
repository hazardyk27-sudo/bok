import "./goal-rush.css";
import { CLUBS,CELLS,PAYTABLE,freshHits,multiplier,generateBoard,demoDraw,MATH_VERSION,CLUB_WEIGHTS,CUP_PER_THOUSAND } from "./engine";
import type { Board,Spin } from "./engine";
import { BETS,fallOffsets,scoreToCents } from "./round";
import type { Round } from "./round";
const crestUrls=import.meta.glob("./logos/*.png",{eager:true,query:"?url",import:"default"}) as Record<string,string>;
const cash=(n:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n/100);
const wait=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
const pendingKey="goal-rush-preview-pending-v1";
type Pending={stakeCents:number;idempotencyKey:string};
type State={balanceCents:number;bets:number[];last:{stakeCents:number;payoutCents:number}|null};
type Receipt={round:Round;balanceCents:number;replayed:boolean};
export function mountGoalRush(app:HTMLElement){
 app.innerHTML=`<main class="gr-page">
 <header class="gr-header"><a href="/" class="gr-link">← Ana menü</a><div class="gr-tag"><b>GOAL RUSH <em>1000</em></b><small>TEST · SANAL PARA</small></div><button class="gr-rules" type="button">ⓘ Ödeme tablosu</button></header>
 <section class="gr-hud" aria-label="Tur bilgisi"><div><span>BALANCE</span><strong data-gr-balance>—</strong></div><div><span>BET</span><strong data-gr-stake>$1.00</strong></div><div><span>TOTAL WIN</span><strong data-gr-win>$0.00</strong></div><div><span>BONUS WIN</span><strong data-gr-round>$0.00</strong></div></section>
 <section class="gr-stage">
 <aside class="gr-side"><p class="gr-eyebrow">MATCHDAY EDITION</p><h1>GOAL<br>RUSH <em>1000</em></h1><p class="gr-subtitle">7 × 7 · CLUSTER TUMBLE</p><div class="gr-side-box"><span>FREE SPINS LEFT</span><strong data-gr-free>0</strong></div><div class="gr-side-box"><span>HÜCRE ÇARPANI</span><strong>×1024</strong></div></aside>
 <div class="gr-field"><div class="gr-field-head"><span>STADIUM GRID</span><span data-gr-phase>BAĞLANIYOR</span></div><div class="gr-board" role="grid" aria-label="7 çarpı 7 futbol sembolleri"></div><div class="gr-tumble"><span>TUMBLE WIN</span><strong data-gr-tumble>$0.00</strong><span data-gr-calc>—</span></div><div class="gr-message" role="status" aria-live="polite">Ortak cüzdana bağlanıyor…</div></div>
 <aside class="gr-details"><p class="gr-eyebrow">MAÇ RAPORU</p><h2>Son eşleşmeler</h2><div data-gr-log class="gr-log">Henüz eşleşme yok.</div><small>Sabit test olasılıkları · Gerçek para kullanılmaz.</small></aside>
 </section><footer class="gr-controls"><div class="gr-bet-control"><span>BET</span><div class="gr-bet-row"><button class="gr-minus" type="button" aria-label="Bahsi azalt">−</button><select class="gr-bet-select" aria-label="Bahis tutarı">${BETS.map(b=>`<option value="${b}">${cash(b)}</option>`).join("")}</select><button class="gr-plus" type="button" aria-label="Bahsi artır">+</button></div></div><button class="gr-spin" type="button" disabled>SPIN <span aria-hidden="true">↻</span></button><button class="gr-skip" type="button" disabled>Sonucu göster</button></footer>
 <dialog class="gr-dialog"><h2>Goal Rush 1000 · Sanal oyun</h2><p>Yatay/dikey bağlı 5 veya daha çok aynı takım eşleşir. İlk patlamada hücre işaretlenir, ardından ×2, ×4 … ×1024 oluşur. Eşleşmenin üzerindeki mevcut çarpanlar toplanır. Semboller düşerken hücreler yerinde kalır.</p><p>3–7 kupa: 10 / 12 / 15 / 20 / 30 ücretsiz tur. Bonus boyunca hücre çarpanları korunur. Tur toplamı en fazla bahis tutarının 25.000 katı; tutarlar sanal cüzdan üzerinden hesaplanır. Bu sürümün olasılıkları orijinal oyunun gizli modelinden farklıdır. Bonus satın alma ve otomatik ücretli spin kapalıdır.</p><p>Model: ${MATH_VERSION}. Kupa hariç sembol ağırlıkları sırasıyla ${CLUB_WEIGHTS.join(" / ")} (toplam 100). Kupa: uygun hücrede %${CUP_PER_THOUSAND/10}.</p><div class="gr-table-wrap"><table><thead><tr><th>Takım</th>${Array.from({length:11},(_,i)=>`<th>${i===10?"15+":i+5}</th>`).join("")}</tr></thead><tbody>${CLUBS.map(c=>`<tr><td>${c.name}</td>${PAYTABLE[c.id].map(v=>`<td>${v/100}x</td>`).join("")}</tr>`).join("")}</tbody></table></div><button class="gr-close" type="button">Kapat</button></dialog>
 </main>`;
 const el=<T extends HTMLElement=HTMLElement>(selector:string)=>app.querySelector<T>(selector)!;
 const boardEl=el(".gr-board"),spinBtn=el<HTMLButtonElement>(".gr-spin"),skipBtn=el<HTMLButtonElement>(".gr-skip"),select=el<HTMLSelectElement>(".gr-bet-select"),minus=el<HTMLButtonElement>(".gr-minus"),plus=el<HTMLButtonElement>(".gr-plus"),dialog=el<HTMLDialogElement>(".gr-dialog");
 const freeEl=el("[data-gr-free]"),bonusEl=el("[data-gr-round]"),phase=el("[data-gr-phase]"),win=el("[data-gr-win]"),log=el("[data-gr-log]"),message=el(".gr-message"),balanceEl=el("[data-gr-balance]"),stakeEl=el("[data-gr-stake]"),tumbleEl=el("[data-gr-tumble]"),calc=el("[data-gr-calc]");
 const layer=(name:string)=>{const e=document.createElement("div");e.className="gr-layer "+name;boardEl.append(e);return e;};
 const pitchLayer=layer("gr-pitch-layer"),symbolLayer=layer("gr-symbol-layer"),overlayLayer=layer("gr-overlay-layer");
 const tiles=Array.from({length:CELLS},(_,i)=>{
  const node=document.createElement("div");node.className="gr-cell";node.setAttribute("role","gridcell");node.dataset.index=String(i);
  const symbol=document.createElement("span");symbol.className="gr-symbol";const sprite=document.createElement("div");sprite.className="gr-sprite";sprite.append(symbol);
  const overlay=document.createElement("div");overlay.className="gr-overlay-cell";
  const mark=document.createElement("span");mark.className="gr-mult";const amount=document.createElement("span");amount.className="gr-cell-pay";overlay.append(mark,amount);
  pitchLayer.append(node);symbolLayer.append(sprite);overlayLayer.append(overlay);
  return {node,symbol,sprite,overlay,mark,amount};
 });
 let busy=false,ready=false,skip=false,canSkip=false,balance=0,stake=100;
 let pending:Pending|null=null;
 try{const saved=JSON.parse(sessionStorage.getItem(pendingKey)||"null") as Pending|null;if(saved&&BETS.includes(saved.stakeCents as typeof BETS[number])&&typeof saved.idempotencyKey==="string"){pending=saved;stake=saved.stakeCents;}}catch{}
 const persist=(p:Pending|null)=>{pending=p;try{if(p)sessionStorage.setItem(pendingKey,JSON.stringify(p));else sessionStorage.removeItem(pendingKey);}catch{}};
 const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 const pause=(ms:number)=>wait(reduced||skip?0:ms);
 const renderBalance=(n:number)=>{balance=n;balanceEl.textContent=cash(n);};
 function drawBoard(board:Board,hits:readonly number[],winning:ReadonlySet<number>=new Set()){
  for(let i=0;i<CELLS;i++){const tile=tiles[i]!,s=board[i]!,club=CLUBS.find(c=>c.id===s),factor=multiplier(hits[i]!);
   tile.node.className="gr-cell"+(hits[i]!>0?" gr-marked":"")+(factor?" gr-boost":"")+(winning.has(i)?" gr-winning":"");
   tile.node.style.setProperty("--boost",factor>=128?"#8e397e":factor>=32?"#b24c2d":factor>=8?"#ba7a24":"#9b7c28");
   tile.symbol.getAnimations().forEach(a=>a.cancel());tile.sprite.classList.toggle("gr-hot",factor>0);
   tile.node.style.setProperty("--club",club?.color??"#eacb67");
   if(tile.symbol.dataset.symbol!==s){tile.symbol.replaceChildren();tile.symbol.dataset.symbol=s;if(club){const img=document.createElement("img");img.src=crestUrls["./logos/"+club.id+".png"]!;img.alt=club.name;img.draggable=false;tile.symbol.append(img);}else{tile.symbol.textContent="🏆";}}tile.symbol.classList.toggle("gr-cup",s==="cup");
   tile.mark.textContent=factor?"×"+factor:"";tile.mark.hidden=!factor;tile.amount.textContent="";
   tile.node.setAttribute("aria-label",(club?.name??"Kupa")+(factor?", "+factor+" çarpan":""));
  }
 }
 function controls(){
  select.value=String(stake);stakeEl.textContent=cash(stake);
  const locked=busy||!ready||!!pending;
  select.disabled=locked;minus.disabled=locked||stake===BETS[0];plus.disabled=locked||stake===BETS[BETS.length-1];
  spinBtn.disabled=busy||!ready||(!pending&&balance<stake);spinBtn.firstChild!.textContent=busy?"OYNANIYOR ":pending?"TEKRAR DENE ":"SPIN ";
  skipBtn.disabled=!busy||!canSkip;
 }
 function changeStake(step:number){if(busy||pending)return;const i=BETS.indexOf(stake as typeof BETS[number]);stake=BETS[Math.max(0,Math.min(BETS.length-1,i+step))]!;controls();}
 async function refreshState(showLast=false){
  const response=await fetch("/api/goal-rush/state",{credentials:"same-origin",cache:"no-store"});if(!response.ok)throw Error("WALLET_UNAVAILABLE");
  const state=await response.json() as State;if(!Number.isSafeInteger(state.balanceCents))throw Error("WALLET_UNAVAILABLE");
  renderBalance(state.balanceCents);if(showLast&&state.last)win.textContent=cash(state.last.payoutCents);ready=true;controls();
 }
 function animate(el:HTMLElement,keyframes:Keyframe[],duration:number,delay=0,easing="cubic-bezier(.32,.04,.66,1)",hold=false){
  if(reduced||skip)return Promise.resolve();
  const a=el.animate(keyframes,{duration,delay,easing,fill:"both"});
  return a.finished.catch(()=>{}).then(()=>{if(!hold)a.cancel();});
 }
 async function fall(offsets:number[],initial=false){
  const pitch=tiles[7]!.node.getBoundingClientRect().top-tiles[0]!.node.getBoundingClientRect().top;
  await Promise.all(tiles.map((tile,i)=>{
   const distance=offsets[i]!*pitch;if(!distance)return Promise.resolve();
   return animate(tile.symbol,[{transform:`translateY(${distance}px)`,opacity:1},{transform:"translateY(0)",opacity:1,offset:.88},{transform:"translateY(3px)",offset:.94},{transform:"translateY(0)"}],initial?700:Math.min(690,290+Math.abs(offsets[i]!)*75),initial?(i%7)*40:((i%7)*15),"cubic-bezier(.45,.02,.85,.94)");
  }));
 }
 async function burst(indices:Set<number>){
  if(reduced||skip)return;
  await Promise.all([...indices].map(async i=>{
   const tile=tiles[i]!;const sparks=document.createElement("div");sparks.className="gr-sparks";
   for(let j=0;j<8;j++){const dot=document.createElement("i");const a=j*Math.PI/4;dot.style.setProperty("--dx",Math.round(Math.cos(a)*32)+"px");dot.style.setProperty("--dy",Math.round(Math.sin(a)*32)+"px");sparks.append(dot);}
   tile.overlay.append(sparks);
   await animate(tile.symbol,[{transform:"scale(1)",opacity:1},{transform:"scale(1.16)",opacity:1,offset:.25},{transform:"scale(.08)",opacity:0}],360,0,"ease-out",true);
   sparks.remove();
  }));
 }
 let totalScore=0,bonusScore=0;
 async function showSpin(result:Spin,isBonus:boolean,round:Round){
  phase.textContent=isBonus?"FREE SPIN":"DÜŞÜŞ";tumbleEl.textContent=cash(0);calc.textContent="—";
  if(!reduced&&!skip){const distance=boardEl.clientHeight+20;await Promise.all(tiles.map((t,i)=>animate(t.symbol,[{transform:"translateY(0)",opacity:1},{transform:`translateY(${distance}px)`,opacity:1}],280,(i%7)*18,"ease-in",true)));}
  drawBoard(result.initial,result.initialHits);await fall(Array(CELLS).fill(-7),true);await pause(130);
  for(const step of result.steps){
   if(skip)break;
   const winning=new Set(step.wins.flatMap(w=>w.cells));drawBoard(step.board,step.hits,winning);
   phase.textContent="EŞLEŞME";
   let stepScore=0;
   for(const w of step.wins){
    const part=Math.max(0,Math.min(w.score,step.score-stepScore));
    const value=scoreToCents(totalScore+stepScore+part,round.stakeCents)-scoreToCents(totalScore+stepScore,round.stakeCents);
    stepScore+=part;
    const club=CLUBS.find(c=>c.id===w.symbol)!;
    const item=document.createElement("div");item.className="gr-win-item";
    const img=document.createElement("img");img.src=crestUrls["./logos/"+club.id+".png"]!;img.alt=club.name;
    const detail=document.createElement("span");detail.textContent=`${w.cells.length} × ${club.short} · ${cash(scoreToCents(w.base,round.stakeCents))} × ${w.multiplier}`;
    const amount=document.createElement("strong");amount.textContent=cash(value);item.append(img,detail,amount);log.prepend(item);
    const mid=w.cells[Math.floor(w.cells.length/2)]!;tiles[mid]!.amount.textContent=cash(value);
   }
   const before=scoreToCents(totalScore,round.stakeCents);const after=scoreToCents(totalScore+step.score,round.stakeCents);
   tumbleEl.textContent=cash(after-before);calc.textContent=step.wins.map(w=>`${cash(scoreToCents(w.base,round.stakeCents))} × ${w.multiplier}`).join(" + ");
   message.textContent=step.wins.map(w=>CLUBS.find(c=>c.id===w.symbol)!.short+" × "+w.cells.length).join(" · ");
   await pause(550);await burst(winning);
   totalScore+=step.score;if(isBonus)bonusScore+=step.score;
   win.textContent=cash(after);bonusEl.textContent=cash(scoreToCents(bonusScore,round.stakeCents));if(!reduced&&!skip){void animate(win,[{transform:"scale(1.06)"},{transform:"scale(1)"}],260);}
   if(!step.capped){drawBoard(step.nextBoard,step.nextHits);phase.textContent="TUMBLE";for(const i of winning){const t=tiles[i]!;if(step.nextHits[i]!==step.hits[i])void animate(t.node,[{filter:"brightness(1.7)"},{filter:"brightness(1)"}],520);}await fall(fallOffsets(winning));await pause(140);}
   else{drawBoard(step.nextBoard,step.nextHits);break;}
  }
  if(!skip){drawBoard(result.board,result.hits);await pause(180);}
 }
 drawBoard(generateBoard(demoDraw),freshHits());controls();
 select.addEventListener("change",()=>{if(!busy&&!pending){stake=Number(select.value);controls();}});
 minus.addEventListener("click",()=>changeStake(-1));plus.addEventListener("click",()=>changeStake(1));
 el(".gr-rules").addEventListener("click",()=>dialog.showModal());el(".gr-close").addEventListener("click",()=>dialog.close());
 skipBtn.addEventListener("click",()=>{if(canSkip){skip=true;skipBtn.disabled=true;boardEl.getAnimations({subtree:true}).forEach(a=>{try{a.finish();}catch{a.cancel();}});}});
 void refreshState(true).then(()=>{phase.textContent="HAZIR";if(!pending&&balance<stake&&balance>=BETS[0]){stake=BETS[0];controls();}message.textContent=pending?"Önceki isteğin sonucunu almak için tekrar dene.":balance<BETS[0]?"Sanal bakiye minimum bahis tutarının altında.":"Sanal bakiye bağlı. Oynamaya hazır.";}).catch(()=>{phase.textContent="BAĞLANTI YOK";message.textContent="Cüzdan bağlanamadı. Sayfayı yenile.";});
 spinBtn.addEventListener("click",async()=>{
  if(busy||!ready||(!pending&&balance<stake))return;
  busy=true;skip=false;canSkip=false;totalScore=0;bonusScore=0;controls();
  phase.textContent="SUNUCU";message.textContent="Tur sunucuda hesaplanıyor…";
  const request=pending??{stakeCents:stake,idempotencyKey:crypto.randomUUID()};persist(request);
  try{
   const response=await fetch("/api/goal-rush/spins",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(request)});
   if(!response.ok){const data=await response.json().catch(()=>({error:""}));if(response.status===402||response.status===400){persist(null);await refreshState();throw Error(response.status===402?"Yetersiz sanal bakiye.":"Geçersiz bahis.");}if(response.status===409&&data.error==="IDEMPOTENCY_KEY_REUSED"){persist(null);await refreshState();throw Error("İstek çakıştı. Bakiye yenilendi.");}throw Error("Bağlantı kesildi. Aynı turu tekrar dene.");}
   const receipt=await response.json() as Receipt;const round=receipt.round;
   if(!round?.spins?.length||!Number.isSafeInteger(receipt.balanceCents))throw Error("Tur doğrulanamadı. Tekrar dene.");
   persist(null);canSkip=true;controls();log.textContent="";win.textContent=cash(0);bonusEl.textContent=cash(0);
   // Server already settled the entire round atomically. During animation show
   // the debit and accumulated win separately; refresh balance at completion.
   renderBalance(receipt.replayed?receipt.balanceCents:Math.max(0,receipt.balanceCents-round.payoutCents));
   let remaining=0;
   for(let i=0;i<round.spins.length&&!skip;i++){
    const s=round.spins[i]!;if(i>0){remaining--;freeEl.textContent=String(Math.max(0,remaining));}
    await showSpin(s,i>0,round);remaining+=s.freeSpins;freeEl.textContent=String(s.capped?0:remaining);
    if(s.freeSpins>0&&!s.capped&&!skip){phase.textContent="BONUS";message.textContent=s.freeSpins+" ücretsiz tur eklendi";await pause(850);}
   }
   const last=round.spins[round.spins.length-1]!;
   drawBoard(last.board,last.hits);win.textContent=cash(round.payoutCents);
   bonusEl.textContent=cash(round.payoutCents-scoreToCents(round.spins[0]!.score,round.stakeCents));
   renderBalance(receipt.balanceCents);freeEl.textContent="0";
   phase.textContent="TUR TAMAMLANDI";message.textContent=round.payoutCents? `Ödeme: ${cash(round.payoutCents)} · Net: ${cash(round.payoutCents-round.stakeCents)}`:`Ödeme yok · Bahis: ${cash(round.stakeCents)}`;
   if(!log.children.length)log.textContent=skip?"Tur tamamlandı.":"Eşleşme yok.";
   await refreshState().catch(()=>{});
  }catch(e){phase.textContent="HAZIR";message.textContent=e instanceof Error?e.message:"Tur tamamlanamadı.";}
  finally{busy=false;canSkip=false;controls();}
 });
}
