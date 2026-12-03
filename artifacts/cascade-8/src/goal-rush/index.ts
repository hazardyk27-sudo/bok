import "./goal-rush.css";
import { CLUBS,CELLS,SIZE,MAX_SCORE,MAX_MULTIPLIER,PAYTABLE,freshHits,generateBoard,playSpin,multiplier,demoDraw } from "./engine";
import type { Board,Draw } from "./engine";
const crestUrls=import.meta.glob("./logos/*.png",{eager:true,query:"?url",import:"default"}) as Record<string,string>;
const fmt=(n:number)=>new Intl.NumberFormat("tr-TR",{maximumFractionDigits:2}).format(n/100);
const wait=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
export function mountGoalRush(app:HTMLElement,draw:Draw=demoDraw){
 app.innerHTML=`<main class="gr-page">
 <header class="gr-header"><a href="/" class="gr-link">← Ana menü</a><div class="gr-tag">BOKGAME · GELİŞTİRME DEMOSU</div><button class="gr-rules" type="button">Kurallar</button></header>
 <section class="gr-stage">
 <aside class="gr-side"><p class="gr-eyebrow">MATCHDAY EDITION</p><h1>GOAL<br>RUSH <em>1000</em></h1><p class="gr-subtitle">7 × 7 · CLUSTER TUMBLE</p><div class="gr-side-box"><span>ÜCRETSİZ TUR</span><strong data-gr-free>0</strong></div><div class="gr-side-box"><span>TUR PUANI</span><strong data-gr-round>0</strong></div></aside>
 <div class="gr-field"><div class="gr-field-head"><span>STADIUM GRID</span><span data-gr-phase>HAZIR</span></div><div class="gr-board" role="grid" aria-label="7 çarpı 7 futbol sembolleri"></div><div class="gr-message" role="status" aria-live="polite">Oynamaya hazır.</div></div>
 <aside class="gr-details"><p class="gr-eyebrow">MAÇ RAPORU</p><h2>Son eşleşmeler</h2><div data-gr-log class="gr-log">Henüz eşleşme yok.</div><small>Demo puanları sanal cüzdandan bağımsızdır. Kulüp armaları ilgili kulüplere aittir.</small></aside>
 </section><footer class="gr-controls"><div><span>SON TUR</span><strong data-gr-win>0</strong></div><button class="gr-spin" type="button">DÖNDÜR <span aria-hidden="true">↻</span></button><button class="gr-test" type="button">10 bonus turu test et</button></footer>
 <dialog class="gr-dialog"><h2>Goal Rush 1000 · Demo</h2><p>Yatay ve dikey bağlı en az 5 takım sembolü eşleşir. İlk patlama hücreyi işaretler; sonraki patlamalar çarpanı 2x'ten 1024x'e çıkarır. Aynı kümedeki mevcut çarpanlar toplanır. Ücretsiz turlarda hücreler korunur.</p><p>3–7 kupa: 10 / 12 / 15 / 20 / 30 ücretsiz tur. Bu prototipin olasılıkları kalibre edilmemiştir; gerçek veya ortak sanal bakiye kullanılmaz.</p><div class="gr-table-wrap"><table><thead><tr><th>Takım</th><th>5</th><th>6</th><th>10</th><th>15+</th></tr></thead><tbody>${CLUBS.map(c=>`<tr><td>${c.name}</td>${[0,1,5,10].map(i=>`<td>${fmt(PAYTABLE[c.id][i]!)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><button class="gr-close" type="button">Kapat</button></dialog>
 </main>`;
 const el=<T extends HTMLElement=HTMLElement>(selector:string)=>app.querySelector<T>(selector)!;
 const boardEl=el(".gr-board"),spin=el<HTMLButtonElement>(".gr-spin"),test=el<HTMLButtonElement>(".gr-test"),dialog=el<HTMLDialogElement>(".gr-dialog");
 const freeEl=el("[data-gr-free]"),roundEl=el("[data-gr-round]"),phase=el("[data-gr-phase]"),win=el("[data-gr-win]"),log=el("[data-gr-log]"),message=el(".gr-message");
 const tiles=Array.from({length:CELLS},(_,i)=>{const node=document.createElement("div");node.className="gr-cell";node.setAttribute("role","gridcell");node.dataset.index=String(i);const symbol=document.createElement("span");symbol.className="gr-symbol";const mark=document.createElement("span");mark.className="gr-mult";node.append(symbol,mark);boardEl.append(node);return {node,symbol,mark};});
 let busy=false,free=0,bonusHits=freshHits(),bonusScore=0;
 const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 const pause=(ms:number)=>wait(reduced?0:ms);
 function drawBoard(board:Board,hits:readonly number[],winning:ReadonlySet<number>=new Set(),fall=false){
  for(let i=0;i<CELLS;i++){const tile=tiles[i]!,s=board[i]!,club=CLUBS.find(c=>c.id===s),factor=multiplier(hits[i]!);
   tile.node.className="gr-cell"+(hits[i]!>0?" gr-marked":"")+(factor?" gr-boost":"")+(winning.has(i)?" gr-winning":"")+(fall?" gr-fall":"");
   tile.node.style.setProperty("--boost",factor>=64?"#b867e0":factor>=8?"#f09a3d":"#d1b34b");
   tile.node.style.setProperty("--club",club?.color??"#eacb67");
   if(tile.symbol.dataset.symbol!==s){tile.symbol.replaceChildren();tile.symbol.dataset.symbol=s;if(club){const img=document.createElement("img");img.src=crestUrls["./logos/"+club.id+".png"]!;img.alt=club.name;img.draggable=false;tile.symbol.append(img);}else{tile.symbol.textContent="🏆";}}tile.symbol.classList.toggle("gr-cup",s==="cup");
   tile.mark.textContent=factor?factor+"x":hits[i]?"•":"";
   tile.node.setAttribute("aria-label",(club?.name??"Kupa")+(factor?", "+factor+" çarpan":""));
  }
 }
 function controls(){freeEl.textContent=String(free);roundEl.textContent=fmt(bonusScore);spin.disabled=busy;test.disabled=busy||free>0;spin.firstChild!.textContent=free?"ÜCRETSİZ TUR ":"DÖNDÜR ";}
 drawBoard(generateBoard(draw),freshHits());controls();
 el(".gr-rules").addEventListener("click",()=>dialog.showModal());el(".gr-close").addEventListener("click",()=>dialog.close());
 test.addEventListener("click",()=>{if(busy||free)return;free=10;bonusHits=freshHits();bonusScore=0;message.textContent="10 ücretsiz test turu hazır.";phase.textContent="BONUS";controls();});
 spin.addEventListener("click",async()=>{
  if(busy)return;busy=true;controls();const isBonus=free>0;if(!isBonus)bonusScore=0;
  phase.textContent="DÖNÜYOR";win.textContent="0";log.textContent="";message.textContent="Semboller yerleşiyor…";
  try{
   const result=playSpin(draw,isBonus?bonusHits:freshHits(),isBonus?MAX_SCORE-bonusScore:MAX_SCORE);
   drawBoard(result.initial,result.initialHits,new Set(),true);await pause(220);
   let running=0;
   for(const step of result.steps){
    const winning=new Set(step.wins.flatMap(w=>w.cells));drawBoard(step.board,step.hits,winning);
    phase.textContent="TUMBLE";message.textContent=step.wins.map(w=>CLUBS.find(c=>c.id===w.symbol)!.short+" × "+w.cells.length).join(" · ");
    await pause(300);drawBoard(step.nextBoard,step.nextHits,new Set(),!step.capped);
    running+=step.score;win.textContent=fmt(running);
    for(const w of step.wins){const line=document.createElement("div");line.textContent=CLUBS.find(c=>c.id===w.symbol)!.short+" · "+w.cells.length+" · "+w.multiplier+"x";log.prepend(line);}
    await pause(220);
   }
   if(isBonus){free--;bonusScore+=result.score;bonusHits=result.hits;free+=result.freeSpins;if(result.capped||bonusScore>=MAX_SCORE)free=0;}
   else if(!result.capped&&result.freeSpins){free=result.freeSpins;bonusHits=freshHits();}
   if(!free)bonusHits=freshHits();
   drawBoard(result.board,isBonus&&free?bonusHits:freshHits());
   win.textContent=fmt(result.score);
   phase.textContent=free?"BONUS":"HAZIR";
   message.textContent=result.capped?"Tur puanı üst sınırına ulaşıldı.":result.freeSpins?result.freeSpins+" ücretsiz tur eklendi.":result.steps.length?result.steps.length+" eşleşme adımı tamamlandı.":"Eşleşme yok.";
   if(!log.children.length)log.textContent="Eşleşme yok.";
  }catch{message.textContent="Demo turu tamamlanamadı. Tekrar deneyebilirsin.";phase.textContent="HAZIR";}
  finally{busy=false;controls();}
 });
}
