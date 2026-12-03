import Phaser from "phaser";
import { CELLS, SIZE, multiplier } from "./engine";
import type { Board, SymbolId } from "./engine";
const W=700, P=14, CELL=(W-P*2)/SIZE;
const center=(i:number)=>({x:P+(i%SIZE+.5)*CELL,y:P+(Math.floor(i/SIZE)+.5)*CELL});
type Crest={id:SymbolId;image:Phaser.GameObjects.Image};
type End=()=>void;
export class GoalRushScene extends Phaser.Scene {
 private sprites:(Crest|undefined)[]=Array(CELLS);
 private bg!:Phaser.GameObjects.Graphics;
 private marks:Phaser.GameObjects.Text[]=[];
 private labels:Phaser.GameObjects.Text[]=[];
 private effects:Phaser.GameObjects.GameObject[]=[];
 private active=new Set<End>();
 private instant=false;
 constructor(private host:HTMLElement,private urls:Record<string,string>,private resolveReady:()=>void){super("goal-rush-board");}
 preload(){for(const [id,url] of Object.entries(this.urls))this.load.image(id,url);}
 create(){
  this.bg=this.add.graphics().setDepth(0);
  for(let i=0;i<CELLS;i++){const {x,y}=center(i);this.marks.push(this.add.text(x,y+CELL*.31,"",{fontFamily:"Arial",fontSize:"23px",fontStyle:"bold",color:"#fff0bb",stroke:"#10151f",strokeThickness:5}).setOrigin(.5).setDepth(4));}
  this.host.dataset.renderer="phaser";this.resolveReady();
 }
 setInstant(v:boolean){this.instant=v;if(v)this.finish();}
 finish(){for(const f of [...this.active])f();}
 private motion(target:Phaser.GameObjects.Image|Phaser.GameObjects.Arc|Phaser.GameObjects.Text,props:Record<string,number>,duration:number,delay=0,ease="Quad.In"):Promise<void>{
  if(this.instant){Object.assign(target,props);return Promise.resolve();}
  return new Promise(resolve=>{
   let ended=false;let tween:Phaser.Tweens.Tween;
   const end=()=>{if(ended)return;ended=true;this.active.delete(end);tween?.stop();Object.assign(target,props);resolve();};
   this.active.add(end);tween=this.tweens.add({targets:target,...props,duration,delay,ease,onComplete:end});
  });
 }
 private createCrest(id:SymbolId,i:number,y?:number):Crest{
  const pt=center(i);const im=this.add.image(pt.x,y??pt.y,id).setDisplaySize(CELL*.86,CELL*.86).setDepth(2);
  return {id,image:im};
 }
 private count(){this.host.dataset.symbolCount=String(this.sprites.filter(Boolean).length);}
 private clearLabels(){this.labels.forEach(x=>x.destroy());this.labels=[];}
 paint(hits:readonly number[],win:ReadonlySet<number>=new Set()){
  this.bg.clear();
  for(let i=0;i<CELLS;i++){
   const {x,y}=center(i),factor=multiplier(hits[i]!);
   const fill=win.has(i)?0x334f72:factor>=128?0x7b295b:factor>=32?0x834721:factor>=8?0x70511f:factor?0x66502d:hits[i]?0x344264:i%2?0x192d49:0x172942;
   const border=win.has(i)?0xb1dcff:factor?0xe5bf70:hits[i]?0x7284a9:0x314967;
   this.bg.fillStyle(fill,1).fillRoundedRect(x-CELL/2+3,y-CELL/2+3,CELL-6,CELL-6,5);
   this.bg.lineStyle(win.has(i)?3:1,border,1).strokeRoundedRect(x-CELL/2+3,y-CELL/2+3,CELL-6,CELL-6,5);
   this.marks[i]!.setText(factor?factor+"x":"");
  }
 }
 snapshot(board:Board,hits:readonly number[]){
  this.finish();this.clearLabels();for(const s of this.sprites)s?.image.destroy();
  this.sprites=board.map((id,i)=>this.createCrest(id,i));this.paint(hits);this.count();this.host.dataset.phase="settled";
 }
 async drop(board:Board,hits:readonly number[]){
  this.clearLabels();this.host.dataset.phase="exit";
  await Promise.all(this.sprites.map((s,i)=>s?this.motion(s.image,{y:s.image.y+W+CELL},210,(i%7)*14):Promise.resolve()));
  for(const s of this.sprites)s?.image.destroy();
  this.paint(hits);this.host.dataset.phase="drop";
  this.sprites=board.map((id,i)=>this.createCrest(id,i,center(i).y-W));
  this.count();
  await Promise.all(this.sprites.map((s,i)=>this.motion(s!.image,{y:center(i).y},620,(i%7)*38,"Quad.In")));
  this.host.dataset.phase="settled";
 }
 label(indices:readonly number[],amount:string){
  const pts=indices.map(center);const x=pts.reduce((n,v)=>n+v.x,0)/pts.length,y=pts.reduce((n,v)=>n+v.y,0)/pts.length;
  const label=this.add.text(x,y,amount,{fontFamily:"Arial",fontSize:"28px",fontStyle:"bold",color:"#fff5d6",stroke:"#0b1525",strokeThickness:7}).setOrigin(.5).setDepth(8);
  this.labels.push(label);
 }
 async burst(winning:ReadonlySet<number>){
  this.host.dataset.phase="burst";
  await Promise.all([...winning].map(async i=>{
   const s=this.sprites[i];if(!s)return;
   const {x,y}=center(i);const ring=this.add.circle(x,y,CELL*.32,0xcbe9ff,0).setStrokeStyle(3,0xe4edff,.8).setDepth(5);
   this.effects.push(ring);
   const parts=Array.from({length:6},(_,j)=>{const a=j*Math.PI/3;const dot=this.add.circle(x,y,3,0xd9ecff,.85).setDepth(5);this.effects.push(dot);return this.motion(dot,{x:x+Math.cos(a)*CELL*.49,y:y+Math.sin(a)*CELL*.49,alpha:0},240,0,"Quad.Out");});
   const scale=s.image.scaleX;await Promise.all([this.motion(s.image,{alpha:0,scaleX:scale*.35,scaleY:scale*.35},220,0,"Quad.In"),this.motion(ring,{scaleX:1.6,scaleY:1.6,alpha:0},240,0,"Quad.Out"),...parts]);
   s.image.destroy();this.sprites[i]=undefined;
  }));
  this.effects.forEach(e=>e.destroy());this.effects=[];this.clearLabels();this.count();
 }
 async refill(board:Board,hits:readonly number[],removed:ReadonlySet<number>){
  this.host.dataset.phase="refill";this.paint(hits);
  const next:(Crest|undefined)[]=Array(CELLS),moves:Promise<void>[]=[];
  for(let col=0;col<SIZE;col++){
   let dest=SIZE-1;
   for(let row=SIZE-1;row>=0;row--){
    const src=row*SIZE+col;if(removed.has(src))continue;
    const dst=dest*SIZE+col;const crest=this.sprites[src];
    if(!crest||crest.id!==board[dst]){this.snapshot(board,hits);return;}
    next[dst]=crest;if(dest!==row)moves.push(this.motion(crest.image,{y:center(dst).y},280+Math.sqrt(dest-row)*100,col*12));
    dest--;
   }
   const holes=dest+1;
   for(;dest>=0;dest--){const dst=dest*SIZE+col;const crest=this.createCrest(board[dst]!,dst,center(dst).y-holes*CELL);next[dst]=crest;moves.push(this.motion(crest.image,{y:center(dst).y},280+Math.sqrt(holes)*100,col*12));}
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
