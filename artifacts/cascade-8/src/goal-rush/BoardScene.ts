import Phaser from "phaser";
import { CELLS, SIZE, CLUBS, multiplier } from "./engine";
import type { Board, SymbolId } from "./engine";
const W=700, P=14, CELL=(W-P*2)/SIZE;
const center=(i:number)=>({x:P+(i%SIZE+.5)*CELL,y:P+(Math.floor(i/SIZE)+.5)*CELL});
// Free-standing official crests; fixed multiplier text remains behind symbols.
const CREST_SIZE=CELL*.94;
const SCATTER_SIZE=CREST_SIZE*1.15;
const crestY=(i:number)=>center(i).y;
type Crest={id:SymbolId;image:Phaser.GameObjects.Image};
type End=()=>void;
// Goal Rush: accelerating fall followed by a small controlled landing rebound.
export function landing(t:number){const x=Math.min(1,Math.max(0,t));const u=x/.9;return x<.9?u*u*(2.1-1.1*u):1+Math.sin((x-.9)/.1*Math.PI)*.004;}
export class GoalRushScene extends Phaser.Scene {
 private sprites:(Crest|undefined)[]=Array(CELLS);
 private bg!:Phaser.GameObjects.Graphics;
 private marks:Phaser.GameObjects.Text[]=[];
 private tileFaces:Phaser.GameObjects.Image[]=[];
 private labels:{text:Phaser.GameObjects.Text;paid:string;x:number;y:number}[]=[];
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
  this.createArt();
  for(let i=0;i<CELLS;i++){const {x,y}=center(i);this.tileFaces.push(this.add.image(x,y,"gr-tile-idle").setDisplaySize(CELL-4,CELL-4).setDepth(1));}
  for(let i=0;i<CELLS;i++){const {x,y}=center(i);this.marks.push(this.add.text(x,y,"",{fontFamily:"Arial",fontSize:"42px",fontStyle:"bold",color:"#fff5da",stroke:"#0a111b",strokeThickness:5}).setOrigin(.5,.5).setDepth(1.5));}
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
  await Promise.all([...indices].map(async i=>{const im=this.sprites[i]?.image;if(!im)return;const x=im.scaleX,y=im.scaleY;await this.motion(im,{scaleX:x*1.065,scaleY:y*1.065},190,0,"Sine.InOut");await this.motion(im,{scaleX:x,scaleY:y},150,0,"Sine.InOut");}));
 }
 private acquireFx(pool:Phaser.GameObjects.Arc[],x:number,y:number,r:number,color:number,ring:boolean){
  const fx=pool.pop()??this.add.circle(0,0,r,color);
  fx.setActive(true).setVisible(true).setPosition(x,y).setRadius(r).setScale(1).setAlpha(1).setDepth(5).setFillStyle(color,ring?0:.92).setStrokeStyle(ring?2.5:0,color,ring?.9:0);
  return fx;
 }
 private releaseFx(pool:Phaser.GameObjects.Arc[],fx:Phaser.GameObjects.Arc){fx.setActive(false).setVisible(false).setAlpha(0);pool.push(fx);}
 private createArt(){
  // Pre-render high-resolution bevels once, not on animation frames.
  const make=(key:string,size:number,draw:(ctx:CanvasRenderingContext2D)=>void)=>{
   const tex=this.textures.createCanvas(key,size,size);if(!tex)throw Error("Cannot create "+key);draw(tex.context);tex.refresh();
  };
  const circle=(c:CanvasRenderingContext2D,x:number,y:number,r:number,fill:string|CanvasGradient)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();};
  const round=(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();};
  for(const id of [...CLUBS.map(c=>c.id),"cup"]){
   make("gr-medal-"+id,192,c=>{
    const x=96,y=96;
    const club=CLUBS.find(v=>v.id===id);
    // No secondary badge, panel or stripe: use the actual crest silhouette.
    // A narrow, club-specific keyline separates similarly colored crests.
    const keylines:Record<string,string>={
     "man-city":"#e7d4aa", "man-united":"#f0b84a", inter:"#95b9e3",
     milan:"#d7dce2", dortmund:"#e6cf55", fenerbahce:"#f0ead7", marseille:"#86d4f0",
    };
    if(!club){
     circle(c,x,y,92,"#111923");circle(c,x,y,88,"#b19459");circle(c,x,y,84,"#2b2115");
    }
    const src=this.textures.get(id).getSourceImage() as CanvasImageSource & {width:number;height:number};
    // Trim transparent margins in the source, preserve its aspect ratio, and never clip the crest.
    const scratch=document.createElement("canvas");scratch.width=src.width;scratch.height=src.height;const sc=scratch.getContext("2d")!;sc.drawImage(src,0,0);const rgba=sc.getImageData(0,0,src.width,src.height).data;
    let left=src.width,top=src.height,right=-1,bottom=-1;for(let yy=0;yy<src.height;yy++)for(let xx=0;xx<src.width;xx++)if(rgba[(yy*src.width+xx)*4+3]!>16){left=Math.min(left,xx);top=Math.min(top,yy);right=Math.max(right,xx);bottom=Math.max(bottom,yy);}
    if(right<left){left=0;top=0;right=src.width-1;bottom=src.height-1;}
    const sw=right-left+1,sh=bottom-top+1;const limit=158;
    const ratio=Math.min(limit/sw,limit/sh);const w=sw*ratio,h=sh*ratio;
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
    if(club){
     const crest=document.createElement("canvas");crest.width=crest.height=192;
     const cc=crest.getContext("2d")!;cc.imageSmoothingEnabled=true;cc.imageSmoothingQuality="high";
     cc.drawImage(src,left,top,sw,sh,x-w/2,y-h/2,w,h);
     const edge=document.createElement("canvas");edge.width=edge.height=192;const ec=edge.getContext("2d")!;
     // Dilate only the alpha silhouette, not the image rectangle.
     for(let j=0;j<16;j++){const angle=j*Math.PI/8;ec.drawImage(crest,Math.cos(angle)*3.4,Math.sin(angle)*3.4);}
     ec.globalCompositeOperation="source-in";ec.fillStyle=keylines[id]??"#c8d0d8";ec.fillRect(0,0,192,192);
     c.save();c.shadowColor="#030912c9";c.shadowBlur=7;c.shadowOffsetY=4;c.drawImage(edge,0,0);c.restore();
     c.drawImage(crest,0,0);
    }else c.drawImage(src,left,top,sw,sh,x-w/2,y-h/2,w,h);
    if(!club){
     c.strokeStyle="#ffffff70";c.lineWidth=2;c.beginPath();c.arc(x,y,90,Math.PI*1.08,Math.PI*1.84);c.stroke();
    }
   });
  }
  // Pre-cut the real crest texture into six angular pieces. Each fragment
  // keeps its original registration so the pieces separate from the actual logo.
  for(const id of [...CLUBS.map(c=>c.id),"cup"]){
   const source=this.textures.get("gr-medal-"+id).getSourceImage() as CanvasImageSource;
   for(let j=0;j<6;j++)make("gr-shard-"+id+"-"+j,192,c=>{
    const start=j*Math.PI/3-.16,end=(j+1)*Math.PI/3-.16;
    c.beginPath();c.moveTo(96,96);c.lineTo(96+150*Math.cos(start),96+150*Math.sin(start));
    c.arc(96,96,150,start,end);c.closePath();c.clip();c.drawImage(source,0,0);
   });
  }
  const palettes:Record<string,[string,string,string]>={idle:["#2b4258","#17293d","#101a28"],marked:["#42667a","#263e53","#152638"],low:["#a88a44","#665022","#362b18"],mid:["#bd7c39","#754025","#352017"],high:["#aa5177","#613451","#2c1e39"],win:["#e1bd72","#87632e","#44351b"]};
  for(const [name,[top,mid,bottom]] of Object.entries(palettes))make("gr-tile-"+name,160,c=>{
   round(c,2,5,156,153,12,"#060d18");const g=c.createLinearGradient(0,0,0,155);g.addColorStop(0,top);g.addColorStop(.12,mid);g.addColorStop(1,bottom);
   round(c,2,1,156,151,12,g);c.strokeStyle="#ffffff22";c.lineWidth=2;c.beginPath();c.roundRect(4,3,152,147,10);c.stroke();
   const shine=c.createLinearGradient(0,6,0,80);shine.addColorStop(0,"#ffffff16");shine.addColorStop(1,"#ffffff00");round(c,8,7,144,65,9,shine);
  });
 }
 private createCrest(id:SymbolId,i:number,y?:number):Crest{
  const pt=center(i);const im=this.add.image(pt.x,y??crestY(i),"gr-medal-"+id).setDisplaySize(id==="cup"?SCATTER_SIZE:CREST_SIZE,id==="cup"?SCATTER_SIZE:CREST_SIZE).setDepth(id==="cup"?2.1:2);
  return {id,image:im};
 }
 private count(){this.host.dataset.symbolCount=String(this.sprites.filter(Boolean).length);}
 private clearLabels(){this.labels.forEach(x=>x.text.destroy());this.labels=[];}
 paint(hits:readonly number[],win:ReadonlySet<number>=new Set()){
  this.bg.clear();
  this.bg.fillStyle(0x0d192b,1).fillRect(0,0,W,W);
  for(let i=0;i<CELLS;i++){
   const {x,y}=center(i),factor=multiplier(hits[i]!);
   const face=win.has(i)?"win":factor>=128?"high":factor>=8?"mid":factor?"low":hits[i]?"marked":"idle";
   this.tileFaces[i]!.setTexture("gr-tile-"+face).setDisplaySize(CELL-4,CELL-4);
   const mark=this.marks[i]!;mark.setText(factor?factor+"x":"").setFontSize(factor>=1024?25:factor>=128?31:factor>=16?37:42).setPosition(x,y).setOrigin(.5,.5);
   mark.setAlpha(factor?1:0);
  }
 }
 snapshot(board:Board,hits:readonly number[]){
  this.finish();this.clearLabels();for(const s of this.sprites)s?.image.destroy();
  this.sprites=board.map((id,i)=>this.createCrest(id,i));this.paint(hits);this.count();this.host.dataset.phase="settled";
 }
 async drop(board:Board,hits:readonly number[]){
  this.clearLabels();this.host.dataset.phase="exit";
  await Promise.all(Array.from({length:SIZE},(_,c)=>this.columnMove(this.sprites.flatMap((v,i)=>v&&i%SIZE===c?[{crest:v,target:v.image.y+W+CELL}]:[]),340,c*24,"exit")));
  for(const v of this.sprites)v?.image.destroy();
  this.paint(hits);this.host.dataset.phase="drop";
  this.sprites=board.map((id,i)=>this.createCrest(id,i,crestY(i)-W-CELL));
  this.count();
  await Promise.all(Array.from({length:SIZE},(_,c)=>this.columnMove(this.sprites.flatMap((v,i)=>v&&i%SIZE===c?[{crest:v,target:crestY(i)}]:[]),790+c*14,c*36,"land")));
  this.host.dataset.phase="settled";
 }
 label(indices:readonly number[],amount:string,paid:string){
  if(!indices.length)return;
  const pts=indices.map(center);const x=pts.reduce((n,v)=>n+v.x,0)/pts.length,y=pts.reduce((n,v)=>n+v.y,0)/pts.length;
  const label=this.add.text(x,y,amount,{fontFamily:"Arial",fontSize:"30px",fontStyle:"bold",color:"#fff5d6",backgroundColor:"#142033",padding:{x:9,y:5},stroke:"#0b1525",strokeThickness:2}).setOrigin(.5).setDepth(8);
  const halfW=label.width/2+4,halfH=label.height/2+4;label.setPosition(Phaser.Math.Clamp(x,halfW,W-halfW),Phaser.Math.Clamp(y,halfH,W-halfH));
  this.labels.push({text:label,paid,x,y});
 }
 // Reveal the actual settled amount at the same cluster, before refill.
 async revealPayouts(){
  await Promise.all(this.labels.map(async ({text,paid,x,y})=>{
   text.setText(paid).setColor("#ffe3a3").setFontSize(36).setOrigin(.5);
   const hw=text.width/2+5,hh=text.height/2+5;
   text.setPosition(Phaser.Math.Clamp(x,hw,W-hw),Phaser.Math.Clamp(y,hh,W-hh));
   if(this.instant)return;
   text.setScale(.88);await this.motion(text,{scaleX:1,scaleY:1},140,0,"Quad.Out");
  }));
 }
 async burst(winning:ReadonlySet<number>){
  this.host.dataset.phase="burst";
  const time=(ms:number)=>this.speed===1?Math.round(ms*.9):ms;
  const total=Math.round(time(460)/this.speed);
  this.host.dataset.burstDuration=String(total);
  if(this.instant){
   for(const i of winning){this.sprites[i]?.image.destroy();this.sprites[i]=undefined;}
   this.count();return;
  }
  // Formula is visible during highlight. Uncover the board for the actual
  // break, then restore the labels for the existing payout reveal.
  this.labels.forEach(l=>l.text.setVisible(false));
  const targets=[...winning].flatMap(i=>this.sprites[i]?[{i,s:this.sprites[i]!}]:[]);
  await Promise.all(targets.map(({s})=>this.motion(s.image,{scaleX:s.image.scaleX*1.025,scaleY:s.image.scaleY*1.025},time(70),0,"Quad.Out")));
  if(this.instant){
   for(const {i,s} of targets){s.image.destroy();this.sprites[i]=undefined;}
   this.labels.forEach(l=>l.text.setVisible(true));this.count();return;
  }
  const shards:{im:Phaser.GameObjects.Image;x:number;y:number;angle:number;distance:number;turn:number;scale:number}[]=[];
  const flashes:Phaser.GameObjects.Arc[]=[];
  for(const {i,s} of targets){
   const {x,y}=center(i);
   for(let j=0;j<6;j++){
    const angle=(j+.5)*Math.PI/3-.16;
    const im=this.add.image(x,y,"gr-shard-"+s.id+"-"+j).setDisplaySize(CREST_SIZE*.96,CREST_SIZE*.96).setDepth(6);
    shards.push({im,x,y,angle,distance:CELL*(.252+(j%3)*.027),turn:(j%2?1:-1)*(.12+j*.0125),scale:im.scaleX});
   }
   const flash=this.acquireFx(this.particles,x,y,CELL*.19,0xffe1a0,false);
   flash.setDepth(3).setAlpha(.30);flashes.push(flash);
   s.image.destroy();this.sprites[i]=undefined;
  }
  this.host.dataset.shardCount=String(shards.length);
  const duration=Math.max(55,Math.round(time(390)/this.speed));
  // One shared driver: travel and opacity have separate envelopes.
  // Keep the short separation leg readable, then gently shrink and fade.
  await new Promise<void>(resolve=>{
   const driver={progress:0};let ended=false;let tween:Phaser.Tweens.Tween;let watchdog:number;
   const draw=()=>{
    const p=driver.progress;
    const travel=1-(1-p)**2.6;
    const alpha=p<.42?.94:.94*Math.max(0,1-((p-.42)/.58)**1.25);
    for(const {im,x,y,angle,distance,turn,scale} of shards){
     im.setPosition(x+Math.cos(angle)*distance*travel,y+Math.sin(angle)*distance*travel+CELL*.035*p*p);
     im.setRotation(turn*travel).setScale(scale*(1-.32*p)).setAlpha(alpha);
    }
    for(const flash of flashes)flash.setScale(1+.45*travel).setAlpha(.30*Math.max(0,1-p*4));
   };
   const end=()=>{if(ended)return;ended=true;this.active.delete(end);window.clearTimeout(watchdog);tween?.stop();for(const {im} of shards)im.destroy();for(const flash of flashes)this.releaseFx(this.particles,flash);this.host.dataset.shardCount="0";resolve();};
   this.active.add(end);tween=this.tweens.add({targets:driver,progress:1,duration,ease:"Linear",onUpdate:draw,onComplete:end});
   watchdog=window.setTimeout(end,duration+120);
  });
  this.labels.forEach(l=>l.text.setVisible(true));
  this.count();
 }
 async refill(board:Board,hits:readonly number[],removed:ReadonlySet<number>){
  this.clearLabels();this.host.dataset.phase="refill";this.paint(hits);
  const next:(Crest|undefined)[]=Array(CELLS),moves:Promise<void>[]=[];
  // Validate the entire survivor mapping before creating/moving any nodes.
  const plans=Array.from({length:SIZE},(_,col)=>{
   const survivors:{crest:Crest;target:number;dest:number;row:number}[]=[];
   let dest=SIZE-1;
   for(let row=SIZE-1;row>=0;row--){
    const src=row*SIZE+col;if(removed.has(src))continue;
    const dst=dest*SIZE+col;const crest=this.sprites[src];
    if(!crest||crest.id!==board[dst])return null;
    survivors.push({crest,target:crestY(dst),dest:dst,row});dest--;
   }
   return {col,survivors,holes:dest+1};
  });
  if(plans.some(v=>v===null)){this.host.dataset.reconcile="mismatch";this.snapshot(board,hits);return;}
  for(const plan of plans){
   const {col,survivors,holes}=plan!;
   survivors.forEach(g=>next[g.dest]=g.crest);
   const moving=survivors.filter(g=>Math.abs(g.crest.image.y-g.target)>.5);
   
   const incoming:{crest:Crest;target:number}[]=[];
   for(let row=0;row<holes;row++){const dst=row*SIZE+col;const y=crestY(dst);const crest=this.createCrest(board[dst]!,dst,y-holes*CELL);next[dst]=crest;incoming.push({crest,target:y});}
   // A single driver keeps all symbols in the column ordered with constant spacing.
   moves.push(this.columnMove([...moving,...incoming],500+holes*66,col*22,"land"));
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
