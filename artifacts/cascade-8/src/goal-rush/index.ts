import "./goal-rush.css";
import { GoalAudio } from "./audio";
import { mountBoard } from "./BoardScene";
import type { GoalRushScene } from "./BoardScene";
import { CLUBS,PAYTABLE,freshHits,generateBoard,demoDraw } from "./engine";
import type { Spin } from "./engine";
import { BETS,scoreToCents,roundCost,BONUS_PRICE_MULTIPLIER } from "./round";
import type { Round,RoundMode } from "./round";
const crestUrls=import.meta.glob("./logos/*.png",{eager:true,query:"?url",import:"default"}) as Record<string,string>;
const cash=(n:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n/100);
const wait=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
const pendingKey="goal-rush-preview-pending-v1";
type Pending={stakeCents:number;idempotencyKey:string;mode?:RoundMode};
type State={balanceCents:number;bonusPriceMultiplier?:number;bets:number[];last:{stakeCents:number;payoutCents:number}|null};
type Receipt={round:Round;balanceCents:number;replayed:boolean};
export function mountGoalRush(app:HTMLElement){
 app.innerHTML=`<main class="gr-page">
 <header class="gr-header"><div class="gr-nav"><a href="/" class="gr-link" aria-label="Ana menü">← <span>Ana menü</span></a><b class="gr-nav-brand">GOAL RUSH <em>1000</em></b><button class="gr-rules" type="button" aria-label="Oyun kuralları">?</button><button class="gr-settings" type="button" aria-label="Görsel ayarlar">⚙</button></div><section class="gr-hud" aria-label="Tur bilgisi"><div><span>BALANCE</span><strong data-gr-balance>—</strong></div><div><span>BET</span><strong data-gr-stake>$1.00</strong></div><div><span>TOTAL WIN</span><strong data-gr-win>$0.00</strong></div><div><span>BONUS WIN</span><strong data-gr-round>$0.00</strong></div></section></header>
 <section class="gr-stage"><div class="gr-stadium" aria-hidden="true"></div><div class="gr-arena"><aside class="gr-report"><div class="gr-overline">MATCH REPORT</div><h2>Eşleşmeler</h2><div class="gr-report-list" data-gr-log>Henüz eşleşme yok.</div><div class="gr-report-note">Her kümenin ödeme hesabı burada gösterilir.</div></aside>
 <div class="gr-field"><div class="gr-field-head"><span class="gr-free">FREE SPINS LEFT <b data-gr-free>0</b></span><span data-gr-phase>BAĞLANIYOR</span></div><div class="gr-cabinet"><div class="gr-board" role="img" aria-label="7 çarpı 7 futbol sembolleri"></div></div><div class="gr-tumble"><span>TUMBLE WIN</span><strong data-gr-tumble>$0.00</strong><span data-gr-calc>—</span></div><div class="gr-message" role="status" aria-live="polite">Ortak cüzdana bağlanıyor…</div></div><aside class="gr-identity"><div class="gr-overline">BOKGAME ORIGINALS</div><div class="gr-wordmark"><span>GOAL</span><span>RUSH</span><strong>1000</strong></div><div class="gr-id-rule"></div><p>CLUSTER EDITION</p><div class="gr-id-stat"><b>7×7</b><small>OYUN ALANI</small></div><div class="gr-id-stat"><b>1024×</b><small>HÜCRE ÜST SINIRI</small></div><small class="gr-virtual">SANAL PARA · TEST SÜRÜMÜ</small></aside></div>
 </section><footer class="gr-controls"><div class="gr-bet-control"><span>BET</span><div class="gr-bet-row"><button class="gr-minus" type="button" aria-label="Bahsi azalt">−</button><select class="gr-bet-select" aria-label="Bahis tutarı">${BETS.map(b=>`<option value="${b}">${cash(b)}</option>`).join("")}</select><button class="gr-plus" type="button" aria-label="Bahsi artır">+</button></div></div><button class="gr-spin" type="button" disabled>SPIN</button><div class="gr-tools"><button class="gr-sound" type="button" aria-pressed="true">SES</button><button class="gr-turbo" type="button" aria-pressed="false">TURBO</button><button class="gr-auto" type="button">OTOMATİK</button><button class="gr-buy" type="button" disabled>FREE SPIN</button><button class="gr-skip" type="button" disabled>Sonucu göster</button></div></footer>
 <dialog class="gr-auto-dialog gr-dialog"><h2>Otomatik turlar</h2><p>En fazla 5 tur. Toplam harcama üst sınırı başlangıç bahisinin 5 katıdır. Dilediğinde durdurabilirsin. Bonus satın almaz.</p><p data-gr-auto-cost></p><button class="gr-auto-start gr-close" type="button">5 tur başlat</button> <button class="gr-auto-cancel gr-close" type="button">Vazgeç</button></dialog><dialog class="gr-buy-dialog gr-dialog"><h2>10 ücretsiz tur satın al</h2><p>Test sürümü: orijinal oyunun RTP değeri doğrulanmamıştır. Sonuç rastgeledir ve harcamanın tamamı kaybedilebilir.</p><p data-gr-buy-cost></p><button class="gr-buy-confirm gr-close" type="button">Onayla</button> <button class="gr-buy-cancel gr-close" type="button">Vazgeç</button></dialog><dialog class="gr-settings-dialog gr-dialog"><h2>Görsel ayarlar</h2><p>Animasyon tercihleri yalnızca görünümü değiştirir; tur sonucunu etkilemez.</p><label class="gr-setting-row"><span>Hareketi azalt</span><input class="gr-reduce" type="checkbox"></label><button class="gr-settings-close gr-close" type="button">Kapat</button></dialog><dialog class="gr-dialog gr-rules-dialog"><div class="gr-overline">GOAL RUSH 1000</div><h2>Oyun kuralları ve ödemeler</h2><p>Yatay/dikey bağlı 5 veya daha çok aynı takım eşleşir. İlk patlamada hücre işaretlenir, ardından ×2, ×4 … ×1024 oluşur. Eşleşmenin üzerindeki mevcut çarpanlar toplanır. Semboller düşerken hücreler yerinde kalır.</p><p>3–7 kupa: 10 / 12 / 15 / 20 / 30 ücretsiz tur. Bonus boyunca hücre çarpanları korunur. Tur toplamı en fazla bahis tutarının 25.000 katı; tutarlar sanal cüzdan üzerinden hesaplanır. Olasılıklar henüz kalibre edilmemiştir. Otomatik oyun en fazla 5 turla sınırlıdır. Bonus satın alma yalnız desteklenen test sunucusunda, sanal bakiye ile mümkündür.</p><div class="gr-table-wrap"><table><thead><tr><th>Takım</th>${Array.from({length:11},(_,i)=>`<th>${i===10?"15+":i+5}</th>`).join("")}</tr></thead><tbody>${CLUBS.map(c=>`<tr><td><img class="gr-pay-crest" src="${crestUrls["./logos/"+c.id+".png"]}" alt="">${c.name}</td>${PAYTABLE[c.id].map(v=>`<td>${v/100}x</td>`).join("")}</tr>`).join("")}</tbody></table></div><button class="gr-close" type="button">Kapat</button></dialog>
 </main>`;
 const el=<T extends HTMLElement=HTMLElement>(selector:string)=>app.querySelector<T>(selector)!;
 const boardEl=el(".gr-board"),spinBtn=el<HTMLButtonElement>(".gr-spin"),skipBtn=el<HTMLButtonElement>(".gr-skip"),select=el<HTMLSelectElement>(".gr-bet-select"),minus=el<HTMLButtonElement>(".gr-minus"),plus=el<HTMLButtonElement>(".gr-plus"),dialog=el<HTMLDialogElement>(".gr-rules-dialog"),settings=el<HTMLDialogElement>(".gr-settings-dialog"),reduceInput=el<HTMLInputElement>(".gr-reduce");
 const freeEl=el("[data-gr-free]"),bonusEl=el("[data-gr-round]"),phase=el("[data-gr-phase]"),win=el("[data-gr-win]"),log=el("[data-gr-log]"),message=el(".gr-message"),balanceEl=el("[data-gr-balance]"),stakeEl=el("[data-gr-stake]"),tumbleEl=el("[data-gr-tumble]"),calc=el("[data-gr-calc]");
 let scene:GoalRushScene;
 const audio=new GoalAudio();let turbo=false,autoLeft=0,bonusEnabled=false,autoTimer:number|undefined;
 const soundBtn=el<HTMLButtonElement>(".gr-sound"),turboBtn=el<HTMLButtonElement>(".gr-turbo"),autoBtn=el<HTMLButtonElement>(".gr-auto"),buyBtn=el<HTMLButtonElement>(".gr-buy"),autoDialog=el<HTMLDialogElement>(".gr-auto-dialog"),buyDialog=el<HTMLDialogElement>(".gr-buy-dialog");
 function stopAuto(){autoLeft=0;window.clearTimeout(autoTimer);controls();}
 let busy=false,ready=false,skip=false,canSkip=false,balance=0,stake=100;
 let pending:Pending|null=null;
 try{const saved=JSON.parse(sessionStorage.getItem(pendingKey)||"null") as Pending|null;if(saved&&BETS.includes(saved.stakeCents as typeof BETS[number])&&typeof saved.idempotencyKey==="string"){pending=saved;stake=saved.stakeCents;}}catch{}
 const persist=(p:Pending|null)=>{pending=p;try{if(p)sessionStorage.setItem(pendingKey,JSON.stringify(p));else sessionStorage.removeItem(pendingKey);}catch{}};
 let reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 try{const pref=localStorage.getItem("gr-reduce-motion");if(pref!==null)reduced=pref==="true";}catch{}
 reduceInput.checked=reduced;
 reduceInput.addEventListener("change",()=>{reduced=reduceInput.checked;try{localStorage.setItem("gr-reduce-motion",String(reduced));}catch{}if(scene)scene.setInstant(reduced||skip);});
 const pause=(ms:number)=>wait(reduced||skip?0:Math.round(ms/(turbo?1.8:1)));
 const renderBalance=(n:number)=>{balance=n;balanceEl.textContent=cash(n);};
 function controls(){
  select.value=String(stake);stakeEl.textContent=cash(stake);
  const locked=busy||!ready||!!pending||autoLeft>0;
  select.disabled=locked;minus.disabled=locked||stake===BETS[0];plus.disabled=locked||stake===BETS[BETS.length-1];
  spinBtn.disabled=busy||autoLeft>0||!ready||(!pending&&balance<stake);spinBtn.firstChild!.textContent=busy?"OYNANIYOR ":pending?"TEKRAR DENE ":"SPIN ";
  skipBtn.disabled=!busy||!canSkip;
  autoBtn.textContent=autoLeft>0?"DURDUR · "+autoLeft:"OTOMATİK";autoBtn.disabled=autoLeft===0&&(busy||!ready||!!pending||balance<stake);
  buyBtn.disabled=locked||!bonusEnabled||balance<roundCost(stake,"bonus");buyBtn.title=bonusEnabled?"10 tur · "+cash(roundCost(stake,"bonus")):"Sunucu bonus satın almayı desteklemiyor";
 }
 function changeStake(step:number){if(busy||pending)return;const i=BETS.indexOf(stake as typeof BETS[number]);stake=BETS[Math.max(0,Math.min(BETS.length-1,i+step))]!;controls();}
 async function refreshState(showLast=false){
  const response=await fetch("/api/goal-rush/state",{credentials:"same-origin",cache:"no-store"});if(!response.ok)throw Error("WALLET_UNAVAILABLE");
  const state=await response.json() as State;if(!Number.isSafeInteger(state.balanceCents))throw Error("WALLET_UNAVAILABLE");
  bonusEnabled=state.bonusPriceMultiplier===BONUS_PRICE_MULTIPLIER;renderBalance(state.balanceCents);if(showLast&&state.last)win.textContent=cash(state.last.payoutCents);ready=true;controls();
 }
 let totalScore=0,bonusScore=0;
 async function showSpin(result:Spin,isBonus:boolean,round:Round){
  phase.textContent=isBonus?"FREE SPIN":"DÜŞÜŞ";tumbleEl.textContent=cash(0);calc.textContent="—";
  audio.play("fall");await scene.drop(result.initial,result.initialHits);audio.play("land");await pause(160);
  for(const step of result.steps){
   if(skip)break;
   const winning=new Set(step.wins.flatMap(w=>w.cells));scene.paint(step.hits,winning);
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
    const amount=document.createElement("strong");amount.textContent=cash(value);item.append(img,detail,amount);log.prepend(item);while(log.children.length>8)log.lastElementChild?.remove();
    scene.label(w.cells,w.multiplier>1?cash(scoreToCents(w.base,round.stakeCents))+" × "+w.multiplier:cash(value));
   }
   const before=scoreToCents(totalScore,round.stakeCents);const after=scoreToCents(totalScore+step.score,round.stakeCents);
   tumbleEl.textContent=cash(after-before);calc.textContent=step.wins.map(w=>`${cash(scoreToCents(w.base,round.stakeCents))} × ${w.multiplier}`).join(" + ");
   message.textContent=step.wins.map(w=>CLUBS.find(c=>c.id===w.symbol)!.short+" × "+w.cells.length).join(" · ");
   await scene.highlight(winning);await pause(100);audio.play("burst");await scene.burst(winning);
   totalScore+=step.score;if(isBonus)bonusScore+=step.score;
   win.textContent=cash(after);bonusEl.textContent=cash(scoreToCents(bonusScore,round.stakeCents));
   if(!step.capped){phase.textContent="TUMBLE";await pause(75);audio.play("fall");await scene.refill(step.nextBoard,step.nextHits,winning);audio.play("land");if(step.nextHits.some((v,i)=>v>step.hits[i]!&&v>=2))audio.play("mark");await pause(150);}
   else{scene.snapshot(step.nextBoard,step.nextHits);break;}
  }
  if(!skip){scene.paint(result.hits);await pause(140);}
 }
 controls();
 select.addEventListener("change",()=>{if(!busy&&!pending){stake=Number(select.value);controls();}});
 minus.addEventListener("click",()=>changeStake(-1));plus.addEventListener("click",()=>changeStake(1));
 el(".gr-rules").addEventListener("click",()=>dialog.showModal());el(".gr-rules-dialog .gr-close").addEventListener("click",()=>dialog.close());el(".gr-settings").addEventListener("click",()=>settings.showModal());el(".gr-settings-close").addEventListener("click",()=>settings.close());
 skipBtn.addEventListener("click",()=>{if(canSkip){skip=true;scene.setInstant(true);skipBtn.disabled=true;}});
 void mountBoard(boardEl,{...Object.fromEntries(CLUBS.map(c=>[c.id,crestUrls["./logos/"+c.id+".png"]!])),cup:import.meta.env.BASE_URL+"special-symbols/scatter.webp"}).then(async renderer=>{scene=renderer;scene.setInstant(reduced);scene.snapshot(generateBoard(demoDraw),freshHits());await refreshState(true);}).then(()=>{phase.textContent="HAZIR";if(!pending&&balance<stake&&balance>=BETS[0]){stake=BETS[0];controls();}message.textContent=pending?"Önceki isteğin sonucunu almak için tekrar dene.":balance<BETS[0]?"Sanal bakiye minimum tutarın altında.":"Sanal bakiye bağlı. Oynamaya hazır.";}).catch(()=>{phase.textContent="BAĞLANTI YOK";message.textContent="Cüzdan bağlanamadı. Sayfayı yenile.";});
 async function run(mode:RoundMode="normal"){
  if(busy||!ready||(!pending&&balance<roundCost(stake,mode))){if(autoLeft)stopAuto();return;}
  void audio.unlock().then(()=>audio.play("click"));
  busy=true;skip=false;scene.setInstant(reduced);canSkip=false;totalScore=0;bonusScore=0;controls();
  phase.textContent="SUNUCU";message.textContent="Tur sunucuda hesaplanıyor…";
  const request=pending??{stakeCents:stake,idempotencyKey:crypto.randomUUID(),mode};persist(request);
  try{
   const response=await fetch("/api/goal-rush/spins",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(request)});
   if(!response.ok){const data=await response.json().catch(()=>({error:""}));if(response.status===402||response.status===400){persist(null);await refreshState();throw Error(response.status===402?"Yetersiz sanal bakiye.":"Geçersiz bahis.");}if(response.status===409&&data.error==="IDEMPOTENCY_KEY_REUSED"){persist(null);await refreshState();throw Error("İstek çakıştı. Bakiye yenilendi.");}throw Error("Bağlantı kesildi. Aynı turu tekrar dene.");}
   const receipt=await response.json() as Receipt;const round=receipt.round;
   if(!round?.spins?.length||!Number.isSafeInteger(receipt.balanceCents))throw Error("Tur doğrulanamadı. Tekrar dene.");
   persist(null);canSkip=true;controls();log.textContent="";win.textContent=cash(0);bonusEl.textContent=cash(0);
   // Server already settled the entire round atomically. During animation show
   // the debit and accumulated win separately; refresh balance at completion.
   renderBalance(receipt.replayed?receipt.balanceCents:Math.max(0,receipt.balanceCents-round.payoutCents));
   const bought=round.mode==="bonus";let remaining=bought?10:0;if(bought){freeEl.textContent="10";phase.textContent="BONUS";message.textContent="10 ücretsiz tur";audio.play("bonus");await pause(500);}
   for(let i=0;i<round.spins.length&&!skip;i++){
    const s=round.spins[i]!;if(i>0||bought){remaining--;freeEl.textContent=String(Math.max(0,remaining));}
    await showSpin(s,i>0||bought,round);remaining+=s.freeSpins;freeEl.textContent=String(s.capped?0:remaining);
    if(s.freeSpins>0&&!s.capped&&!skip){audio.play("bonus");phase.textContent="BONUS";message.textContent=s.freeSpins+" ücretsiz tur eklendi";await pause(850);}
   }
   const last=round.spins[round.spins.length-1]!;
   if(skip||last.capped)scene.snapshot(last.board,last.hits);else scene.paint(last.hits);win.textContent=cash(round.payoutCents);
   bonusEl.textContent=cash(bought?round.payoutCents:round.payoutCents-scoreToCents(round.spins[0]!.score,round.stakeCents));
   renderBalance(receipt.balanceCents);freeEl.textContent="0";
   phase.textContent="TUR TAMAMLANDI";message.textContent=round.payoutCents? `Ödeme: ${cash(round.payoutCents)} · Net: ${cash(round.payoutCents-(round.costCents??round.stakeCents))}`:`Ödeme yok · Bahis: ${cash(round.costCents??round.stakeCents)}`;
   if(!log.children.length)log.textContent=skip?"Tur tamamlandı.":"Eşleşme yok.";
   await refreshState().catch(()=>{});
  }catch(e){autoLeft=0;phase.textContent="HAZIR";message.textContent=e instanceof Error?e.message:"Tur tamamlanamadı.";}
  finally{busy=false;canSkip=false;if(autoLeft>0){autoLeft--;if(pending||balance<stake||document.hidden)autoLeft=0;controls();if(autoLeft>0)autoTimer=window.setTimeout(()=>{if(autoLeft>0&&!document.hidden)void run();},800);}else controls();}
 }
 spinBtn.addEventListener("click",()=>{if(autoLeft===0)void run();});
 turboBtn.addEventListener("click",()=>{turbo=!turbo;scene?.setTurbo(turbo);turboBtn.setAttribute("aria-pressed",String(turbo));});
 soundBtn.addEventListener("click",()=>{audio.enabled=!audio.enabled;soundBtn.setAttribute("aria-pressed",String(audio.enabled));soundBtn.textContent=audio.enabled?"SES":"SESSİZ";void audio.unlock();});
 autoBtn.addEventListener("click",()=>{if(autoLeft>0){stopAuto();return;}el("[data-gr-auto-cost]").textContent="En fazla "+cash(stake*5)+" sanal para harcanır.";autoDialog.showModal();});
 el(".gr-auto-cancel").addEventListener("click",()=>autoDialog.close());el(".gr-auto-start").addEventListener("click",()=>{autoDialog.close();if(busy||pending||balance<stake)return;autoLeft=5;controls();void run();});
 buyBtn.addEventListener("click",()=>{el("[data-gr-buy-cost]").textContent="Maliyet: "+cash(roundCost(stake,"bonus"))+" · Bahis: "+cash(stake);buyDialog.showModal();});
 el(".gr-buy-cancel").addEventListener("click",()=>buyDialog.close());el(".gr-buy-confirm").addEventListener("click",()=>{buyDialog.close();if(bonusEnabled&&!busy&&!pending&&!autoLeft&&balance>=roundCost(stake,"bonus"))void run("bonus");});
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stopAuto();});window.addEventListener("pagehide",stopAuto,{once:true});
}
