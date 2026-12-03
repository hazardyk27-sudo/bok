import Phaser from "phaser";
import { CELLS, SIZE, CLUBS, multiplier } from "./engine";
import type { Board, SymbolId } from "./engine";
const W=700, P=14, CELL=(W-P*2)/SIZE;
const center=(i:number)=>({x:P+(i%SIZE+.5)*CELL,y:P+(Math.floor(i/SIZE)+.5)*CELL});
type Crest={id:SymbolId;image:Phaser.GameObjects.Image};
type End=()=>void;
// Goal Rush: accelerating fall followed by a small controlled landing rebound.
export function landing(t:number){const x=Math.min(1,Math.max(0,t));const u=x/.88;return x<.88?u*u*(3-2*u):1+Math.sin((x-.88)/.12*Math.PI)*.004;}
export class GoalRushScene extends Phaser.Scene {
 private sprites:(Crest|undefined)[]=Array(CELLS);
 private bg!:Phaser.GameObjects.Graphics;
 private marks:Phaser.GameObjects.Text[]=[];
 private plate!:Phaser.GameObjects.Graphics;
 private labels:Phaser.GameObjects.Text[]=[];
 private rings:Phaser.GameObjects.Arc[]=[];
 private particles:Phaser.GameObjects.Arc[]=[];
 private active=new Set<End>();
 private instant=false;
 private speed=1;
 setTurbo(v:boolean){this.speed=v?1.8:1;}
 constructor(private host:HTMLElement,private urls:Record<string,string>,private resolveReady:()=>void){super("goal-rush-board");}
 preload(){for(const [id,url] of Object.entries(this.urls))this.load.image(id,url);}
 create(){
  this.bg=this.add.graphics().setDepth(0);
  this.plate=this.add.graphics().setDepth(3);
  for(let i=0;i<CELLS;i++){const {x,y}=center(i);this.marks.push(this.add.text(x,y+CELL*.35,"",{fontFamily:"Arial",fontSize:"24px",fontStyle:"bold",color:"#fff0bb",stroke:"#10151f",strokeThickness:3}).setOrigin(.5).setDepth(4));}
  this.host.dataset.renderer="phaser";this.resolveReady();
 }
 setInstant(v:boolean){this.instant=v;if(v)this.finish();}
 finish(){for(const f of [...this.active])f();}
 private motion(target:Phaser.GameObjects.Image|Phaser.GameObjects.Arc|Phaser.GameObjects.Text,props:Record<string,number>,duration:number,delay=0,ease="Quad.In"):Promise<void>{
  if(this.instant){Object.assign(target,props);return Promise.resolve();}
 duration=Math.max(55,Math.round(duration/this.speed));delay=Math.round(delay/this.speed);
  return new Promise(resolve=>{
   let ended=false;let tween:Phaser.Tweens.Tween;let watchdog:number;
   const end=()=>{if(ended)return;ended=true;this.active.delete(end);window.clearTimeout(watchdog);tween?.stop();Object.assign(target,props);resolve();};
   this.active.add(end);tween=this.tweens.add({targets:target,...props,duration,delay,ease,onComplete:end});watchdog=window.setTimeout(end,duration+delay+120);
  });
 }
 // Native Slot animateDrop uses one progress driver per column,
 // Back.easeOut, alpha ramp and a bounded completion watchdog.
 private columnMove(group:{crest:Crest;target:number}[],duration:number,delay:number,ease:string,fade=false):Promise<void>{
  if(!group.length)return Promise.resolve();
  const starts=group.map(g=>g.crest.image.y);
  duration=Math.max(75,Math.round(duration/this.speed));delay=Math.round(delay/this.speed);
  if(this.instant){group.forEach(g=>g.crest.image.setY(g.target).setAlpha(1));return Promise.resolve();}
  const driver={progress:0};let completed=false;
  return new Promise(resolve=>{
   let tween:Phaser.Tweens.Tween;let watchdog:number;
   const end=()=>{if(completed)return;completed=true;this.active.delete(end);window.clearTimeout(watchdog);tween?.stop();group.forEach(g=>g.crest.image.setY(g.target).setAlpha(1));resolve();};
   this.active.add(end);
   group.forEach(g=>g.crest.image.setAlpha(1));
   tween=this.tweens.add({targets:driver,progress:1,duration,delay,ease:"Linear",onUpdate:()=>{const q=ease==="land"?landing(driver.progress):ease==="exit"?driver.progress*driver.progress:driver.progress;group.forEach((g,i)=>{g.crest.image.y=starts[i]!+(g.target-starts[i]!)*q;});},onComplete:end});
   watchdog=window.setTimeout(end,duration+delay+120);
  });
 }
 async highlight(indices:ReadonlySet<number>){
  if(this.instant)return;
  await Promise.all([...indices].map(async i=>{const im=this.sprites[i]?.image;if(!im)return;const x=im.scaleX,y=im.scaleY;await this.motion(im,{scaleX:x*1.09,scaleY:y*1.09},140,0,"Sine.InOut");await this.motion(im,{scaleX:x,scaleY:y},100,0,"Sine.InOut");}));
 }
 private acquireFx(pool:Phaser.GameObjects.Arc[],x:number,y:number,r:number,color:number,ring:boolean){
  const fx=pool.pop()??this.add.circle(0,0,r,color);
  fx.setActive(true).setVisible(true).setPosition(x,y).setRadius(r).setScale(1).setAlpha(1).setDepth(5).setFillStyle(color,ring?0:.92).setStrokeStyle(ring?2.5:0,color,ring?.9:0);
  return fx;
 }
 private releaseFx(pool:Phaser.GameObjects.Arc[],fx:Phaser.GameObjects.Arc){fx.setActive(false).setVisible(false).setAlpha(0);pool.push(fx);}
 private createCrest(id:SymbolId,i:number,y?:number):Crest{
  const pt=center(i);const im=this.add.image(pt.x,y??pt.y,id).setDisplaySize(CELL*.88,CELL*.88).setDepth(2);
  return {id,image:im};
 }
 private count(){this.host.dataset.symbolCount=String(this.sprites.filter(Boolean).length);}
 private clearLabels(){this.labels.forEach(x=>x.destroy());this.labels=[];}
 paint(hits:readonly number[],win:ReadonlySet<number>=new Set()){
  this.bg.clear();this.plate.clear();
  this.bg.fillStyle(0x0d192b,1).fillRect(0,0,W,W);
  for(let i=0;i<CELLS;i++){
   const {x,y}=center(i),factor=multiplier(hits[i]!);
   const fill=win.has(i)?0x67512f:factor>=128?0x6d315b:factor>=32?0x74452d:factor>=8?0x745326:factor?0x5a492c:hits[i]?0x33455b:i%2?0x1c314a:0x192d46;
   const border=win.has(i)?0xffdb8c:factor?0xe5bf70:hits[i]?0x7284a9:0x314967;
   this.bg.fillStyle(fill,1).fillRoundedRect(x-CELL/2+3,y-CELL/2+3,CELL-6,CELL-6,5);
   this.bg.lineStyle(win.has(i)?3:1,border,1).strokeRoundedRect(x-CELL/2+3,y-CELL/2+3,CELL-6,CELL-6,5);
   this.bg.lineStyle(1,0xffffff,.07).lineBetween(x-CELL/2+8,y-CELL/2+5,x+CELL/2-8,y-CELL/2+5);
   if(factor){const py=y+CELL*.35;this.plate.fillStyle(0x181a22,.94).fillRoundedRect(x-CELL*.34,py-13,CELL*.68,26,5);this.plate.lineStyle(1.5,0xe1be79,1).strokeRoundedRect(x-CELL*.34,py-13,CELL*.68,26,5);}
   this.marks[i]!.setText(factor?factor+"x":"");
  }
 }
 snapshot(board:Board,hits:readonly number[]){
  this.finish();this.clearLabels();for(const s of this.sprites)s?.image.destroy();
  this.sprites=board.map((id,i)=>this.createCrest(id,i));this.paint(hits);this.count();this.host.dataset.phase="settled";
 }
 async drop(board:Board,hits:readonly number[]){
  this.clearLabels();this.host.dataset.phase="exit";
  await Promise.all(Array.from({length:SIZE},(_,c)=>this.columnMove(this.sprites.flatMap((v,i)=>v&&i%SIZE===c?[{crest:v,target:v.image.y+W+CELL}]:[]),240,c*15,"exit")));
  for(const v of this.sprites)v?.image.destroy();
  this.paint(hits);this.host.dataset.phase="drop";
  this.sprites=board.map((id,i)=>this.createCrest(id,i,center(i).y-W-CELL));
  this.count();
  await Promise.all(Array.from({length:SIZE},(_,c)=>this.columnMove(this.sprites.flatMap((v,i)=>v&&i%SIZE===c?[{crest:v,target:center(i).y}]:[]),590+c*12,c*27,"land")));
  this.host.dataset.phase="settled";
 }
 label(indices:readonly number[],amount:string){
  const pts=indices.map(center);const x=pts.reduce((n,v)=>n+v.x,0)/pts.length,y=pts.reduce((n,v)=>n+v.y,0)/pts.length;
  const label=this.add.text(x,y,amount,{fontFamily:"Arial",fontSize:"29px",fontStyle:"bold",color:"#fff5d6",backgroundColor:"#142033",padding:{x:9,y:5},stroke:"#0b1525",strokeThickness:2}).setOrigin(.5).setDepth(8);
  this.labels.push(label);
 }
 async burst(winning:ReadonlySet<number>){
  this.host.dataset.phase="burst";
  const particleCount=Math.min(7,Math.max(2,Math.floor(48/Math.max(1,winning.size))));
  await Promise.all([...winning].map(async i=>{
   const s=this.sprites[i];if(!s)return;
   const {x,y}=center(i);const color=Number.parseInt((CLUBS.find(c=>c.id===s.id)?.color??"#f2b84b").slice(1),16);
   const ring=this.acquireFx(this.rings,x,y,CELL*.33,0xffdb8c,true);
   const effects=[this.motion(ring,{scaleX:1.75,scaleY:1.75,alpha:0},320,0,"Cubic.Out").then(()=>this.releaseFx(this.rings,ring))];
   for(let j=0;j<particleCount;j++){const angle=j/particleCount*Math.PI*2;const distance=CELL*(.42+(j%3)*.12);const dot=this.acquireFx(this.particles,x,y,j%3===0?4:2.5,color,false);effects.push(this.motion(dot,{x:x+Math.cos(angle)*distance,y:y+Math.sin(angle)*distance,alpha:0,scaleX:.12,scaleY:.35},360,0,"Cubic.Out").then(()=>this.releaseFx(this.particles,dot)));}
   const sx=s.image.scaleX,sy=s.image.scaleY;
   await this.motion(s.image,{scaleX:sx*1.12,scaleY:sy*1.12},65,0,"Cubic.Out");
   await this.motion(s.image,{alpha:0,scaleX:sx*.30,scaleY:sy*.30},190,0,"Cubic.In");
   s.image.destroy();this.sprites[i]=undefined;
   await Promise.all(effects);
  }));
  this.clearLabels();this.count();
 }
 async refill(board:Board,hits:readonly number[],removed:ReadonlySet<number>){
  this.host.dataset.phase="refill";this.paint(hits);
  const next:(Crest|undefined)[]=Array(CELLS),moves:Promise<void>[]=[];
  // Validate the entire survivor mapping before creating/moving any nodes.
  const plans=Array.from({length:SIZE},(_,col)=>{
   const survivors:{crest:Crest;target:number;dest:number;row:number}[]=[];
   let dest=SIZE-1;
   for(let row=SIZE-1;row>=0;row--){
    const src=row*SIZE+col;if(removed.has(src))continue;
    const dst=dest*SIZE+col;const crest=this.sprites[src];
    if(!crest||crest.id!==board[dst])return null;
    survivors.push({crest,target:center(dst).y,dest:dst,row});dest--;
   }
   return {col,survivors,holes:dest+1};
  });
  if(plans.some(v=>v===null)){this.host.dataset.reconcile="mismatch";this.snapshot(board,hits);return;}
  for(const plan of plans){
   const {col,survivors,holes}=plan!;
   survivors.forEach(g=>next[g.dest]=g.crest);
   const moving=survivors.filter(g=>Math.abs(g.crest.image.y-g.target)>.5);
   
   const incoming:{crest:Crest;target:number}[]=[];
   for(let row=0;row<holes;row++){const dst=row*SIZE+col;const y=center(dst).y;const crest=this.createCrest(board[dst]!,dst,y-holes*CELL);next[dst]=crest;incoming.push({crest,target:y});}
   // A single driver keeps all symbols in the column ordered with constant spacing.
   moves.push(this.columnMove([...moving,...incoming],300+holes*44,col*14,"land"));
  }
  this.sprites=next;this.count();await Promise.all(moves);this.host.dataset.phase="settled";
 }

}
export async function mountBoard(host:HTMLElement,urls:Record<string,string>){
 let scene!:GoalRushScene;
 const ready=new Promise<void>(resolve=>{scene=new GoalRushScene(host,urls,resolve);});
 const game=new Phaser.Game({type:Phaser.CANVAS,width:W,height:W,parent:host,backgroundColor:"#111f35",scene,scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},render:{antialias:true,pixelArt:false},audio:{noAudio:true},banner:false});
 await ready;window.addEventListener("pagehide",()=>game.destroy(true),{once:true});return scene;
}
