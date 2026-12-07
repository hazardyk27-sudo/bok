import "./goal-rush.css";
import {wheelMarkup,revealWheel} from "./wheel";
import { GoalAudio } from "./audio";
import { mountBoard } from "./BoardScene";
import type { GoalRushScene } from "./BoardScene";
import { CLUBS,PAYOUT_ORDER,PAYTABLE,freshHits,generateBoard,demoDraw,SYMBOL_WEIGHTS,CUP_TICKETS,PAIR_COPY,THIRD_REPEAT_WEIGHT_FACTOR } from "./engine";
import type { Spin } from "./engine";
import { BETS,scoreToCents,roundCost,BONUS_PRICE_MULTIPLIER,PURCHASE_PRICES,PURCHASE_MODES,RANDOM_FS_WEIGHTS } from "./round";
import type { Round,RoundMode,BonusChoice,PurchaseMode } from "./round";
const crestUrls=import.meta.glob("./logos/*.png",{eager:true,query:"?url",import:"default"}) as Record<string,string>;
const cash=(n:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n/100);
const wait=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
const AUTO_COUNTS=[10,25,50,100,250,500] as const;
const pendingKey="goal-rush-preview-pending-v1";
type Pending={stakeCents:number;idempotencyKey:string;mode?:RoundMode;choice?:BonusChoice};
type State={balanceCents:number;bonusPriceMultiplier?:number;bonusChoiceVersion?:number;purchasePrices?:Record<PurchaseMode,number>;randomFsWeights?:number[];pending?:Pending|null;bets:number[];last:{stakeCents:number;payoutCents:number}|null};
type Receipt={round:Round;balanceCents:number;replayed:boolean};
export function mountGoalRush(app:HTMLElement){
 app.innerHTML=`<main class="gr-page">
 <header class="gr-header"><div class="gr-nav"><a href="/" class="gr-link" aria-label="Ana menü">← <span>Ana menü</span></a><b class="gr-nav-brand">GOAL RUSH <em>1000</em></b><button class="gr-rules" type="button" aria-label="Oyun kuralları">?</button><button class="gr-settings" type="button" aria-label="Görsel ayarlar">⚙</button></div><section class="gr-hud" aria-label="Tur bilgisi"><div><span>BALANCE</span><strong data-gr-balance>—</strong></div><div><span>BET</span><strong data-gr-stake>$1.00</strong></div><div><span>TOTAL WIN</span><strong data-gr-win>$0.00</strong></div><div><span>BONUS WIN</span><strong data-gr-round>$0.00</strong></div></section></header>
 <section class="gr-stage"><div class="gr-stadium" aria-hidden="true"></div><div class="gr-arena"><aside class="gr-report"><div class="gr-overline">MATCH REPORT</div><button class="gr-buy gr-buy-feature" type="button" disabled><span>BUY FREE SPINS</span><strong data-gr-feature-price>—</strong><small>SANAL PARA</small></button><h2>Eşleşmeler</h2><div class="gr-report-list" data-gr-log>Henüz eşleşme yok.</div><div class="gr-report-note">Her kümenin ödeme hesabı burada gösterilir.</div></aside>
 <div class="gr-field"><div class="gr-field-head"><span class="gr-free">FREE SPINS LEFT <b data-gr-free>0</b></span><span data-gr-phase>BAĞLANIYOR</span></div><div class="gr-cabinet"><div class="gr-board" role="img" aria-label="7 çarpı 7 futbol sembolleri"></div></div><div class="gr-tumble"><span>TUMBLE WIN</span><strong data-gr-tumble>$0.00</strong><span data-gr-calc>—</span></div><div class="gr-message" role="status" aria-live="polite">Ortak cüzdana bağlanıyor…</div></div><aside class="gr-identity"><div class="gr-overline">BOKGAME ORIGINALS</div><div class="gr-wordmark"><span>GOAL</span><span>RUSH</span><strong>1000</strong></div><div class="gr-id-rule"></div><p>CLUSTER EDITION</p><div class="gr-id-stat"><b>7×7</b><small>OYUN ALANI</small></div><div class="gr-id-stat"><b>1024×</b><small>HÜCRE ÜST SINIRI</small></div><small class="gr-virtual">SANAL PARA · TEST SÜRÜMÜ</small></aside></div>
 </section><footer class="gr-controls"><div class="gr-bet-control"><span>BET</span><div class="gr-bet-row"><button class="gr-minus" type="button" aria-label="Bahsi azalt">−</button><select class="gr-bet-select" aria-label="Bahis tutarı">${BETS.map(b=>`<option value="${b}">${cash(b)}</option>`).join("")}</select><button class="gr-plus" type="button" aria-label="Bahsi artır">+</button></div></div><button class="gr-spin" type="button" disabled>SPIN</button><div class="gr-tools"><button class="gr-sound" type="button" aria-pressed="true">SES</button><button class="gr-turbo" type="button" aria-pressed="false">TURBO</button><div class="gr-auto-control"><button class="gr-auto" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Otomatik tur sayısı seç"><span data-gr-auto-action>AUTO</span><small data-gr-auto-count>25</small></button><div class="gr-auto-menu" role="menu" aria-label="Otomatik tur sayısı" hidden><div class="gr-auto-menu-title">OTOMATİK TURLAR · SANAL PARA</div>${AUTO_COUNTS.map(n=>`<button class="gr-auto-option" type="button" data-gr-auto-option="${n}" role="menuitem"><b>${n}</b><small data-gr-auto-limit></small></button>`).join("")}<p>Seçilen tur sayısı için en fazla harcanacak tutar. Bonus veya yetersiz bakiyede durur.</p></div></div><button class="gr-buy gr-buy-mobile" type="button" disabled>FREE SPINS <b data-gr-mobile-price>—</b></button><button class="gr-skip" type="button" disabled>Sonucu göster</button></div></footer>
 <dialog class="gr-buy-dialog gr-dialog"><div class="gr-bonus-brand">GOAL RUSH <em>1000</em></div><h2>FREE SPINS</h2><p class="gr-buy-intro">Bonus paketini seç</p><div class="gr-choice-grid gr-purchase-grid">${PURCHASE_MODES.map(m=>`<button type="button" data-gr-purchase="${m}"><span class="gr-package-art" aria-hidden="true">${m==="buy-random"?`<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#172536" stroke="#dfc18b" stroke-width="3"/>${Array.from({length:10},(_,j)=>`<path d="M50 50L50 9" transform="rotate(${j*36} 50 50)" stroke="#ac966a" stroke-width="1.5"/>`).join("")}<circle cx="50" cy="50" r="15" fill="#b5975f"/><path d="M44 1H56L50 16Z" fill="#f4e1b6"/></svg>`:`<svg viewBox="0 0 100 100">${Array.from({length:9},(_,j)=>`<rect x="${11+j%3*27}" y="${11+Math.floor(j/3)*27}" width="24" height="24" rx="3" fill="#293f53" stroke="#a58b5c"/>`).join("")}<text x="50" y="61" fill="#f5dfae" font-size="32" font-weight="900" text-anchor="middle" stroke="#14202d" stroke-width="2" paint-order="stroke">2×</text></svg>`}</span><strong>${m==="buy-random"?"11–20":10}</strong><span>${m==="buy-boost"?"2x TAHTA":"RANDOM FREE SPINS"}</span><small data-gr-purchase-price>—</small></button>`).join("")}</div><p class="gr-buy-disclosure">Sanal para · Çark dilimleri eşit, sonuç olasılıkları farklıdır. <span>Olasılıklar oyun kurallarında.</span></p><div class="gr-event-actions"><button class="gr-buy-cancel gr-close" type="button">Vazgeç</button><button class="gr-buy-confirm gr-close" type="button" disabled>Onayla</button></div></dialog><dialog class="gr-choice-dialog gr-event gr-dialog"><div class="gr-event-kicker">BONUS ROUND</div><h2>FREE SPINS</h2><p data-gr-choice-base></p><div class="gr-choice-grid"><button class="gr-choice-extra" type="button"><strong data-gr-extra-count>15</strong><span>FREE SPINS</span><small>+5 dönüş</small></button><button class="gr-choice-boost" type="button"><strong>2×</strong><span>TÜM TAHTA</span><small data-gr-boost-count>10 dönüş</small></button></div><p>Bir seçenek seç. Ek ücret alınmaz.</p></dialog><dialog class="gr-win-dialog gr-event gr-dialog"><div class="gr-event-kicker">GOAL RUSH 1000</div><h2 data-gr-win-title></h2><strong class="gr-event-amount" data-gr-event-win></strong><p data-gr-event-net></p><button class="gr-event-continue gr-close" type="button">Devam et</button></dialog><dialog class="gr-settings-dialog gr-dialog"><h2>Görsel ayarlar</h2><p>Animasyon tercihleri yalnızca görünümü değiştirir; tur sonucunu etkilemez.</p><label class="gr-setting-row"><span>Hareketi azalt</span><input class="gr-reduce" type="checkbox"></label><button class="gr-settings-close gr-close" type="button">Kapat</button></dialog><dialog class="gr-dialog gr-rules-dialog"><div class="gr-overline">GOAL RUSH 1000</div><h2>Oyun kuralları ve ödemeler</h2><p>Yatay/dikey bağlı 4 veya daha çok aynı takım eşleşir. Dört sembol ödemesi, beş sembol ödemesinin %60’ı olup bahis katının en yakın yüzde birine yuvarlanır. İlk patlamada hücre işaretlenir, ardından ×2, ×4 … ×1024 oluşur. Eşleşmenin üzerindeki mevcut çarpanlar toplanır. Semboller düşerken hücreler yerinde kalır.</p><p>3–7 kupa: 10 / 12 / 15 / 20 / 30 ücretsiz tur. Bonus girişinde +5 dönüş veya temel dönüş sayısı ile tüm 49 hücre 2x seçilir. Bonus boyunca hücre çarpanları korunur. Tur toplamı en fazla bahis tutarının 25.000 katı; tutarlar sanal cüzdan üzerinden hesaplanır. Sabit test dağılımları: normal oyun, +5 dönüş ve 2x tahta için farklıdır; oyuncuya veya bakiyeye göre değişmez. RTP henüz sertifikalı değildir. Otomatik oyun 10–500 tur arasında seçilebilir; mevcut tur tamamlandığında durdurulur, bonus girişinde, bağlantı hatasında, yetersiz bakiyede veya sekme gizlenince sona erer. Bonus satın alma yalnız desteklenen test sunucusunda, sanal bakiye ile mümkündür. İki paket de 150x bahis tutarındadır: 11–20 rastgele ücretsiz dönüş veya 10 dönüş ve 2x tahta. Random FS başlangıç olasılıkları: ${RANDOM_FS_WEIGHTS.map((w,j)=>`${11+j}: %${w}`).join(" · ")}.</p><div class="gr-table-wrap"><table><thead><tr><th>Takım</th>${Array.from({length:12},(_,i)=>`<th>${i===11?"15+":i+4}</th>`).join("")}</tr></thead><tbody>${PAYOUT_ORDER.map(id=>CLUBS.find(c=>c.id===id)!).map(c=>`<tr><td><img class="gr-pay-crest" src="${crestUrls["./logos/"+c.id+".png"]}" alt="">${c.name}</td>${PAYTABLE[c.id].map(v=>`<td>${v/100}x</td>`).join("")}</tr>`).join("")}</tbody></table></div><p>Temel takım ağırlıkları (kupa ve pair dışındaki çekimler):</p><div class="gr-table-wrap"><table><thead><tr><th>Takım</th><th>Normal</th><th>+5 dönüş</th><th>2x tahta</th></tr></thead><tbody>${PAYOUT_ORDER.map(id=>CLUBS.find(c=>c.id===id)!).map(c=>{const i=CLUBS.indexOf(c);return `<tr><td>${c.name}</td><td>%${SYMBOL_WEIGHTS.normal[i]}</td><td>%${SYMBOL_WEIGHTS.extra[i]}</td><td>%${SYMBOL_WEIGHTS.boost[i]}</td></tr>`;}).join("")}</tbody></table></div><p>Uygun hücre başına kupa olasılığı: normal %${CUP_TICKETS.normal/100}, bonus %${CUP_TICKETS.extra/100}. Aynı sütunda en fazla bir kupa.</p><p>Pair: her turda rastgele bir sütun seçilir ve tumble boyunca aynı sütun kullanılır. Tek sembolün devamında kopyalama dalı normalde %${PAIR_COPY.normal}, bonuslarda %${PAIR_COPY.extra}. İki aynı sembolden sonra üçüncünün çekim ağırlığı tüm sütunlarda normalin ${THIRD_REPEAT_WEIGHT_FACTOR*100}%'ine indirilir. Diğer sembol ağırlıkları yeniden normalize edilir.</p><button class="gr-close" type="button">Kapat</button></dialog>
 ${wheelMarkup()}
 </main>`;
 const el=<T extends HTMLElement=HTMLElement>(selector:string)=>app.querySelector<T>(selector)!;
 const boardEl=el(".gr-board"),spinBtn=el<HTMLButtonElement>(".gr-spin"),skipBtn=el<HTMLButtonElement>(".gr-skip"),select=el<HTMLSelectElement>(".gr-bet-select"),minus=el<HTMLButtonElement>(".gr-minus"),plus=el<HTMLButtonElement>(".gr-plus"),dialog=el<HTMLDialogElement>(".gr-rules-dialog"),settings=el<HTMLDialogElement>(".gr-settings-dialog"),reduceInput=el<HTMLInputElement>(".gr-reduce");
 const freeEl=el("[data-gr-free]"),bonusEl=el("[data-gr-round]"),phase=el("[data-gr-phase]"),win=el("[data-gr-win]"),log=el("[data-gr-log]"),message=el(".gr-message"),balanceEl=el("[data-gr-balance]"),stakeEl=el("[data-gr-stake]"),tumbleEl=el("[data-gr-tumble]"),calc=el("[data-gr-calc]");
 let scene:GoalRushScene;
 const audio=new GoalAudio();let turbo=false,autoLeft=0,autoSelected=25,autoStopping=false,bonusEnabled=false,autoTimer:number|undefined;
 const soundBtn=el<HTMLButtonElement>(".gr-sound"),turboBtn=el<HTMLButtonElement>(".gr-turbo"),autoBtn=el<HTMLButtonElement>(".gr-auto"),buyBtns=Array.from(app.querySelectorAll<HTMLButtonElement>(".gr-buy")),autoMenu=el<HTMLElement>(".gr-auto-menu"),autoOptions=Array.from(app.querySelectorAll<HTMLButtonElement>("[data-gr-auto-option]")),buyDialog=el<HTMLDialogElement>(".gr-buy-dialog");
 const choiceDialog=el<HTMLDialogElement>(".gr-choice-dialog"),winDialog=el<HTMLDialogElement>(".gr-win-dialog");
 function setAutoMenu(open:boolean){autoMenu.hidden=!open;autoBtn.setAttribute("aria-expanded",String(open));}
 function stopAuto(){autoStopping=autoLeft>0&&busy;autoLeft=0;window.clearTimeout(autoTimer);setAutoMenu(false);controls();}
 let busy=false,ready=false,skip=false,canSkip=false,balance=0,stake=100;
 let pending:Pending|null=null;
 let selectedPurchase:PurchaseMode|null=null;
 const purchaseBtns=Array.from(app.querySelectorAll<HTMLButtonElement>("[data-gr-purchase]"));const confirmPurchase=el<HTMLButtonElement>(".gr-buy-confirm");
 function purchaseControls(){for(const b of purchaseBtns){const m=b.dataset.grPurchase as PurchaseMode;b.disabled=balance<roundCost(stake,m);b.setAttribute("aria-pressed",String(m===selectedPurchase));b.querySelector("small")!.textContent=cash(roundCost(stake,m));}confirmPurchase.disabled=!selectedPurchase||balance<roundCost(stake,selectedPurchase);confirmPurchase.textContent=selectedPurchase?"Onayla · "+cash(roundCost(stake,selectedPurchase)):"Onayla";}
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
  el("[data-gr-auto-action]").textContent=autoLeft>0?"STOP AUTO":autoStopping?"DURUYOR":"AUTO";el("[data-gr-auto-count]").textContent=autoLeft>0?String(autoLeft):autoStopping?"—":String(autoSelected);autoBtn.dataset.state=autoLeft>0?"running":autoStopping?"stopping":"ready";autoBtn.setAttribute("aria-label",autoLeft>0?"Otomatik turları durdur":"Otomatik tur sayısı seç");autoBtn.disabled=autoLeft===0&&(busy||!ready||!!pending||balance<stake);if(locked)setAutoMenu(false);for(const b of autoOptions){const n=Number(b.dataset.grAutoOption);b.querySelector("small")!.textContent=cash(stake*n)+" maks.";b.classList.toggle("is-selected",n===autoSelected);}
  for(const b of buyBtns){b.disabled=locked||!bonusEnabled||balance<roundCost(stake,"buy-random");b.title="Bonus başlangıç bedeli: "+cash(roundCost(stake,"buy-random"));}el("[data-gr-feature-price]").textContent=cash(roundCost(stake,"buy-random"));el("[data-gr-mobile-price]").textContent=cash(roundCost(stake,"buy-random"));
 }
 function changeStake(step:number){if(busy||pending||autoLeft)return;const i=BETS.indexOf(stake as typeof BETS[number]);stake=BETS[Math.max(0,Math.min(BETS.length-1,i+step))]!;controls();}
 async function refreshState(showLast=false){
  const response=await fetch("/api/goal-rush/state",{credentials:"same-origin",cache:"no-store"});if(!response.ok)throw Error("WALLET_UNAVAILABLE");
  const state=await response.json() as State;if(!Number.isSafeInteger(state.balanceCents))throw Error("WALLET_UNAVAILABLE");
  bonusEnabled=state.bonusPriceMultiplier===BONUS_PRICE_MULTIPLIER&&state.bonusChoiceVersion===1&&PURCHASE_MODES.every(m=>state.purchasePrices?.[m]===PURCHASE_PRICES[m])&&state.randomFsWeights?.length===RANDOM_FS_WEIGHTS.length&&RANDOM_FS_WEIGHTS.every((w,j)=>state.randomFsWeights?.[j]===w);if(state.pending&&(!pending||pending.idempotencyKey!==state.pending.idempotencyKey)){persist(state.pending);stake=state.pending.stakeCents;}renderBalance(state.balanceCents);if(showLast&&state.last)win.textContent=cash(state.last.payoutCents);ready=true;controls();
 }
 let totalScore=0,bonusScore=0;
 async function showSpin(result:Spin,isBonus:boolean,round:Round){
  phase.textContent=isBonus?"FREE SPIN":"DÜŞÜŞ";tumbleEl.textContent=cash(0);calc.textContent="—";
  audio.play("fall");await scene.drop(result.initial,result.initialHits);audio.play("land");await pause(300);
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
    const amount=document.createElement("strong");amount.textContent=cash(value);item.append(img,detail,amount);
    // Sort by actual credited cents, not by displayed base or multiplier.
    item.dataset.payoutCents=String(value);
    const lower=Array.from(log.children).find(node=>Number((node as HTMLElement).dataset.payoutCents)<value);
    log.insertBefore(item,lower??null);
    while(log.children.length>8)log.lastElementChild?.remove();
    scene.label(w.cells,cash(scoreToCents(w.base,round.stakeCents))+" × "+w.multiplier,cash(value));
   }
   const before=scoreToCents(totalScore,round.stakeCents);const after=scoreToCents(totalScore+step.score,round.stakeCents);
   tumbleEl.textContent=cash(after-before);calc.textContent=step.wins.map(w=>`${cash(scoreToCents(w.base,round.stakeCents))} × ${w.multiplier}`).join(" + ");
   message.textContent=step.wins.map(w=>CLUBS.find(c=>c.id===w.symbol)!.short+" × "+w.cells.length).join(" · ");
   await scene.highlight(winning);await pause(320);audio.play("burst");await scene.burst(winning);
   await scene.revealPayouts();
   totalScore+=step.score;if(isBonus)bonusScore+=step.score;
   win.textContent=cash(after);bonusEl.textContent=cash(scoreToCents(bonusScore,round.stakeCents));
   await pause(650);
   if(!step.capped){phase.textContent="TUMBLE";audio.play("fall");await scene.refill(step.nextBoard,step.nextHits,winning);audio.play("land");if(step.nextHits.some((v,i)=>v>step.hits[i]!&&v>=2))audio.play("mark");await pause(330);}
   else{scene.snapshot(step.nextBoard,step.nextHits);break;}
  }
  if(!skip){scene.paint(result.hits);await pause(320);}
 }
 controls();
 select.addEventListener("change",()=>{if(!busy&&!pending){stake=Number(select.value);controls();}});
 minus.addEventListener("click",()=>changeStake(-1));plus.addEventListener("click",()=>changeStake(1));
 el(".gr-rules").addEventListener("click",()=>dialog.showModal());el(".gr-rules-dialog .gr-close").addEventListener("click",()=>dialog.close());el(".gr-settings").addEventListener("click",()=>settings.showModal());el(".gr-settings-close").addEventListener("click",()=>settings.close());
 skipBtn.addEventListener("click",()=>{if(canSkip){skip=true;scene.setInstant(true);skipBtn.disabled=true;}});
 void mountBoard(boardEl,{...Object.fromEntries(CLUBS.map(c=>[c.id,crestUrls["./logos/"+c.id+".png"]!])),cup:import.meta.env.BASE_URL+"special-symbols/scatter.webp"}).then(async renderer=>{scene=renderer;scene.setInstant(reduced);scene.snapshot(generateBoard(demoDraw),freshHits());await refreshState(true);}).then(()=>{phase.textContent="HAZIR";if(!pending&&balance<stake&&balance>=BETS[0]){stake=BETS[0];controls();}message.textContent=pending?"Önceki isteğin sonucunu almak için tekrar dene.":balance<BETS[0]?"Sanal bakiye minimum tutarın altında.":"Sanal bakiye bağlı. Oynamaya hazır.";}).catch(()=>{phase.textContent="BAĞLANTI YOK";message.textContent="Cüzdan bağlanamadı. Sayfayı yenile.";});
 function pickBonus(count:number):Promise<BonusChoice>{
  stopAuto();canSkip=false;controls();
  el("[data-gr-choice-base]").textContent=count+" ücretsiz dönüş kazandın";
  el("[data-gr-extra-count]").textContent=String(count+5);el("[data-gr-boost-count]").textContent=count+" dönüş";
  audio.play("bonus");choiceDialog.showModal();
  return new Promise(resolve=>{
   const extra=el<HTMLButtonElement>(".gr-choice-extra"),boost=el<HTMLButtonElement>(".gr-choice-boost");
   const prevent=(e:Event)=>e.preventDefault();
   const done=(v:BonusChoice)=>{extra.onclick=null;boost.onclick=null;choiceDialog.removeEventListener("cancel",prevent);choiceDialog.close();resolve(v);};
   choiceDialog.addEventListener("cancel",prevent);extra.onclick=()=>done("extra");boost.onclick=()=>done("boost");
  });
 }
 async function showWin(title:string,amount:number,net:number){
  el("[data-gr-win-title]").textContent=title;el("[data-gr-event-win]").textContent=cash(amount);el("[data-gr-event-net]").textContent="Net: "+cash(net);
  if(net>0)audio.play("win");
  winDialog.showModal();await new Promise<void>(resolve=>{const done=()=>{winDialog.removeEventListener("close",done);resolve();};winDialog.addEventListener("close",done);el<HTMLButtonElement>(".gr-event-continue").onclick=()=>winDialog.close();});
 }
 async function post(request:Pending):Promise<Receipt>{
  const response=await fetch("/api/goal-rush/spins",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(request)});
  if(!response.ok){const data=await response.json().catch(()=>({error:""}));if(response.status===402||response.status===400){persist(null);await refreshState();throw Error(response.status===402?"Yetersiz sanal bakiye.":"Geçersiz istek.");}
   if(response.status===409){if(data.error==="BONUS_ALREADY_CHOSEN"){const plain={...request};delete plain.choice;persist(plain);return post(plain);}persist(null);await refreshState();throw Error("Tur durumu yenilendi. Tekrar dene.");}
   throw Error("Bağlantı kesildi. Aynı turu tekrar dene.");}
  const receipt=await response.json() as Receipt;
  if(!receipt.round||!Array.isArray(receipt.round.spins)||!Number.isSafeInteger(receipt.balanceCents))throw Error("Tur doğrulanamadı.");
  return receipt;
 }
 async function run(mode:RoundMode="normal"){
  if(busy||!ready||(!pending&&balance<roundCost(stake,mode))){if(autoLeft)stopAuto();return;}
  void audio.unlock().then(()=>audio.play("click"));
  busy=true;skip=false;scene.setInstant(reduced);canSkip=false;totalScore=0;bonusScore=0;controls();
  phase.textContent="SUNUCU";message.textContent="Tur sunucuda hesaplanıyor…";
  const request=pending??{stakeCents:stake,idempotencyKey:crypto.randomUUID(),mode};persist(request);
  try{
   let receipt=await post(request),round=receipt.round;
   let played=0;log.textContent="";win.textContent=cash(0);bonusEl.textContent=cash(0);
   if(round.pendingBonus){
    renderBalance(receipt.balanceCents);
    if(round.spins[0]){await showSpin(round.spins[0],false,round);played=1;}
    const choice=request.choice??await pickBonus(round.pendingBonus);
    const chosen={...request,choice};persist(chosen);
    receipt=await post(chosen);round=receipt.round;
    if(round.pendingBonus)throw Error("Bonus seçimi kaydedilemedi.");
   }
   if(!round.spins.length)throw Error("Tur sonucu eksik.");
   renderBalance(receipt.replayed?receipt.balanceCents:Math.max(0,receipt.balanceCents-round.payoutCents));
   if(round.mode==="buy-random"){await revealWheel(el<HTMLDialogElement>(".gr-wheel-dialog"),round.bonusStart!,reduced);}
   persist(null);canSkip=true;controls();
   const bought=round.mode!==undefined&&round.mode!=="normal",hasBonus=!!round.bonusStart;
   let remaining=hasBonus?round.bonusStart!:0;
   if(hasBonus){stopAuto();freeEl.textContent=String(remaining);phase.textContent="BONUS";message.textContent=remaining+" ücretsiz tur";await pause(300);}
   for(let i=played;i<round.spins.length&&!skip;i++){
    const x=round.spins[i]!,isBonus=i>0||bought;
    if(isBonus){remaining--;freeEl.textContent=String(Math.max(0,remaining));}
    await showSpin(x,isBonus,round);
    if(isBonus){remaining+=x.freeSpins;freeEl.textContent=String(x.capped?0:remaining);if(x.freeSpins>0&&!x.capped&&!skip){phase.textContent="BONUS";message.textContent=x.freeSpins+" ek dönüş";await pause(350);}}
   }
   const last=round.spins[round.spins.length-1]!;
   if(skip||last.capped)scene.snapshot(last.board,last.hits);else scene.paint(last.hits);win.textContent=cash(round.payoutCents);
   bonusEl.textContent=cash(bought?round.payoutCents:round.payoutCents-scoreToCents(round.spins[0]!.score,round.stakeCents));
   renderBalance(receipt.balanceCents);freeEl.textContent="0";
   phase.textContent="TUR TAMAMLANDI";message.textContent=round.payoutCents? `Ödeme: ${cash(round.payoutCents)} · Net: ${cash(round.payoutCents-(round.costCents??round.stakeCents))}`:`Ödeme yok · Bahis: ${cash(round.costCents??round.stakeCents)}`;
   if(!log.children.length)log.textContent=skip?"Tur tamamlandı.":"Eşleşme yok.";
   await refreshState().catch(()=>{});
   const net=round.payoutCents-(round.costCents??round.stakeCents);if(net>0&&(round.capped||round.payoutCents>=round.stakeCents*20)){stopAuto();await showWin(round.capped?"MAX WIN":round.payoutCents>=round.stakeCents*100?"MEGA WIN":"BIG WIN",round.payoutCents,net);}else if(hasBonus){await showWin("BONUS TAMAMLANDI",round.payoutCents,net);}
  }catch(e){autoLeft=0;phase.textContent="HAZIR";message.textContent=e instanceof Error?e.message:"Tur tamamlanamadı.";}
  finally{busy=false;canSkip=false;autoStopping=false;if(autoLeft>0){autoLeft--;if(pending||balance<stake||document.hidden)autoLeft=0;controls();if(autoLeft>0)autoTimer=window.setTimeout(()=>{if(autoLeft>0&&!document.hidden)void run();},800);}else controls();}
 }
 spinBtn.addEventListener("click",()=>{if(autoLeft===0)void run();});
 turboBtn.addEventListener("click",()=>{turbo=!turbo;scene?.setTurbo(turbo);turboBtn.setAttribute("aria-pressed",String(turbo));});
 soundBtn.addEventListener("click",()=>{audio.enabled=!audio.enabled;soundBtn.setAttribute("aria-pressed",String(audio.enabled));soundBtn.textContent=audio.enabled?"SES":"SESSİZ";void audio.unlock();});
 autoBtn.addEventListener("click",()=>{if(autoLeft>0){stopAuto();return;}if(!busy&&!pending&&ready&&balance>=stake)setAutoMenu(autoMenu.hidden);});
 for(const option of autoOptions)option.addEventListener("click",()=>{const n=Number(option.dataset.grAutoOption);setAutoMenu(false);if(busy||pending||!ready||balance<stake||autoLeft||!(AUTO_COUNTS as readonly number[]).includes(n))return;autoSelected=n;autoLeft=n;autoStopping=false;controls();void run();});
 document.addEventListener("pointerdown",e=>{if(e.target instanceof Node&&!autoMenu.parentElement!.contains(e.target))setAutoMenu(false);});document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!autoMenu.hidden){setAutoMenu(false);autoBtn.focus();}});
 for(const b of buyBtns)b.addEventListener("click",()=>{selectedPurchase=null;purchaseControls();buyDialog.showModal();});
 for(const b of purchaseBtns)b.addEventListener("click",()=>{selectedPurchase=b.dataset.grPurchase as PurchaseMode;purchaseControls();});
 el(".gr-buy-cancel").addEventListener("click",()=>buyDialog.close());confirmPurchase.addEventListener("click",()=>{const m=selectedPurchase;if(!m||!bonusEnabled||busy||pending||autoLeft||balance<roundCost(stake,m))return;buyDialog.close();void run(m);});
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stopAuto();});window.addEventListener("pagehide",stopAuto,{once:true});
}
