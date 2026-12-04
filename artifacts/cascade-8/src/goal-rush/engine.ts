// Goal Rush 1000: pure, virtual-point-only prototype engine.
// No wallet, persistence, or production random distribution.
export const SIZE = 7;
export const CELLS = SIZE * SIZE;
export const MAX_MULTIPLIER = 1024;
export const MAX_SCORE = 2_500_000; // 25,000x in hundredths of a nominal unit
// Stable internal IDs preserve saved rounds and payout tiers across crest changes.
export const CLUBS = [
  { id: "man-city", name: "Arsenal", short: "ARS", color: "#cf193c" },
  { id: "man-united", name: "Manchester United", short: "MUN", color: "#e94742" },
  { id: "inter", name: "Atlético Madrid", short: "ATM", color: "#334a87" },
  { id: "milan", name: "Milan", short: "MIL", color: "#b92b40" },
  { id: "dortmund", name: "Dortmund", short: "BVB", color: "#e6ca2b" },
  { id: "fenerbahce", name: "Fenerbahçe", short: "FB", color: "#f1da46" },
  { id: "marseille", name: "Marsilya", short: "OM", color: "#bdeaff" },
] as const;
export type Club = typeof CLUBS[number]["id"];
export type SymbolId = Club | "cup";
export type Board = readonly SymbolId[];
export type Draw = (column: number, scatterPresent: boolean, below?:SymbolId, secondBelow?:SymbolId, newSpin?:boolean) => SymbolId;
// Prototype tier mapping, publicly documented reference amounts in hundredths.
// Mapping to clubs is provisional; not a statement of original symbol odds.
const ORIGINAL_PAYTABLE: Record<Club, readonly number[]> = {
  "man-city": [100,150,175,200,250,500,750,1500,3500,7000,15000],
  "man-united": [75,100,125,150,200,400,600,1250,3000,6000,10000],
  inter: [50,75,100,125,150,300,450,1000,2000,4000,6000],
  milan: [40,50,75,100,125,200,300,500,1000,2000,4000],
  dortmund: [30,40,50,75,100,150,250,350,800,1500,3000],
  fenerbahce: [25,30,40,50,75,125,200,300,600,1200,2500],
  marseille: [20,25,30,40,50,100,150,250,500,1000,2000],
};
export const LEGACY_PAYTABLE:Record<Club,readonly number[]>={...ORIGINAL_PAYTABLE};
export const V4_PAYTABLE:Record<Club,readonly number[]>={...ORIGINAL_PAYTABLE};
export const V5_PAYTABLE:Record<Club,readonly number[]>={...ORIGINAL_PAYTABLE};
export const PAYTABLE:Record<Club,readonly number[]>={...ORIGINAL_PAYTABLE};
export const PAYOUT_ORDER:readonly Club[]=["man-united","inter","milan","dortmund","marseille","man-city","fenerbahce"];
for(const club of CLUBS){
 const values=ORIGINAL_PAYTABLE[club.id];
 LEGACY_PAYTABLE[club.id]=[Math.floor(values[0]!/2),...values];
 V4_PAYTABLE[club.id]=[Math.round(values[0]!*0.75),...values];
 const five=Math.min(Math.round(values[0]!*1.20),values[1]!-1);
 V5_PAYTABLE[club.id]=[Math.round(five*.75),five,...values.slice(1)];
}
// Keep historical symbol IDs and old pending-round tables intact.
PAYOUT_ORDER.forEach((id,rank)=>{const tier=V5_PAYTABLE[CLUBS[rank]!.id];PAYTABLE[id]=[Math.round(tier[1]!*.60),...tier.slice(1)];});
export interface Cluster { symbol: Club; cells: number[]; }
export interface Win extends Cluster { base: number; multiplier: number; score: number; }
export interface Step { board: SymbolId[]; hits: number[]; wins: Win[]; nextBoard: SymbolId[]; nextHits: number[]; score: number; capped: boolean; }
export interface Spin { initial: SymbolId[]; initialHits: number[]; steps: Step[]; board: SymbolId[]; hits: number[]; score: number; freeSpins: number; capped: boolean; }
export const freshHits = (): number[] => Array(CELLS).fill(0);
export function multiplier(hits: number): number { return hits < 2 ? 0 : Math.min(MAX_MULTIPLIER, 2 ** Math.min(hits-1,10)); }
export function bonusSpins(scatter: number): number { return scatter < 3 ? 0 : [10,12,15,20,30][Math.min(7,scatter)-3]!; }
function validate(board: Board, hits?: readonly number[]) {
  if(board.length !== CELLS || board.some(s=>s !== "cup" && !Object.hasOwn(PAYTABLE,s))) throw new Error("Invalid board");
  if(hits && (hits.length !== CELLS || hits.some(n=>!Number.isInteger(n)||n<0||n>11))) throw new Error("Invalid hit map");
}
function neighbors(i: number): number[] {
  const r=Math.floor(i/SIZE), c=i%SIZE;
  return [...(r>0?[i-SIZE]:[]), ...(r<SIZE-1?[i+SIZE]:[]), ...(c>0?[i-1]:[]), ...(c<SIZE-1?[i+1]:[])];
}
export function findClusters(board: Board): Cluster[] {
  validate(board);
  const seen=new Set<number>(), result: Cluster[]=[];
  for(let i=0;i<CELLS;i++){
    const symbol=board[i]!;
    if(seen.has(i)||symbol==="cup")continue;
    const cells=[i]; seen.add(i);
    for(let j=0;j<cells.length;j++)for(const n of neighbors(cells[j]!)){
      if(!seen.has(n)&&board[n]===symbol){seen.add(n);cells.push(n);}
    }
    if(cells.length>=4)result.push({symbol,cells});
  }
  return result;
}
export function generateBoard(draw: Draw): SymbolId[] {
  const board=Array<SymbolId>(CELLS);
  for(let c=0;c<SIZE;c++){
    let scatter=false;
    for(let r=SIZE-1;r>=0;r--){
      const s=draw(c,scatter,board[(r+1)*SIZE+c],board[(r+2)*SIZE+c],c===0&&r===SIZE-1); if(s==="cup"&&scatter)throw new Error("Duplicate cup in column");
      board[r*SIZE+c]=s; scatter ||= s==="cup";
    }
  }
  validate(board);return board;
}
export function refill(board: Board, removed: ReadonlySet<number>, draw: Draw): SymbolId[] {
  const next=Array<SymbolId>(CELLS);
  for(let c=0;c<SIZE;c++){
    const kept: SymbolId[]=[];
    for(let r=SIZE-1;r>=0;r--)if(!removed.has(r*SIZE+c))kept.push(board[r*SIZE+c]!);
    let scatter=kept.includes("cup");
    while(kept.length<SIZE){
      const s=draw(c,scatter,kept.at(-1),kept.at(-2));if(s==="cup"&&scatter)throw new Error("Duplicate cup in column");
      kept.push(s);scatter ||= s==="cup";
    }
    kept.forEach((s,i)=>next[(SIZE-1-i)*SIZE+c]=s);
  }
  validate(next);return next;
}
export function settleStep(board: Board, hits: readonly number[], draw: Draw, remaining=MAX_SCORE,paytable=PAYTABLE): Step|null {
  validate(board,hits);
  if(!Number.isSafeInteger(remaining)||remaining<1||remaining>MAX_SCORE)throw new Error("Invalid score cap");
  const clusters=findClusters(board);if(!clusters.length)return null;
  const removed=new Set<number>(), nextHits=[...hits];
  // Existing multipliers apply to the current cluster; newly created multipliers
  // apply from the next tumble. This ordering is a prototype interpretation.
  const wins=clusters.map(cluster=>{
    const base=paytable[cluster.symbol][Math.min(cluster.cells.length,15)-4]!;
    const factor=cluster.cells.reduce((sum,i)=>sum+multiplier(hits[i]!),0)||1;
    for(const i of cluster.cells){removed.add(i);nextHits[i]=Math.min(11,nextHits[i]!+1);}
    return {...cluster,base,multiplier:factor,score:base*factor};
  });
  const raw=wins.reduce((sum,w)=>sum+w.score,0), score=Math.min(raw,remaining), capped=score===remaining;
  return {board:[...board],hits:[...hits],wins,nextBoard:capped?[...board]:refill(board,removed,draw),nextHits,score,capped};
}
export function playSpin(draw: Draw, initialHits=freshHits(), remaining=MAX_SCORE, initialBoard?:Board,paytable=PAYTABLE): Spin {
  const initial=initialBoard?[...initialBoard]:generateBoard(draw);
  validate(initial,initialHits);
  if(!Number.isSafeInteger(remaining)||remaining<1||remaining>MAX_SCORE)throw new Error("Invalid score cap");
  let board=initial,hits=[...initialHits],score=0,capped=false;
  const steps:Step[]=[];
  while(true){
    const step=settleStep(board,hits,draw,remaining-score,paytable);if(!step)break;
    steps.push(step);board=step.nextBoard;hits=step.nextHits;score+=step.score;capped=step.capped;
    if(capped)break;
    if(steps.length>=1000)throw new Error("Prototype cascade guard reached");
  }
  return {initial,initialHits:[...initialHits],steps,board,hits,score,capped,freeSpins:capped?0:bonusSpins(board.filter(s=>s==="cup").length)};
}
// Fixed virtual-credit preview distribution, never player-dependent.
export const V1_MATH_VERSION="GR_WEIGHTED_PREVIEW_V1";
export const V2_MATH_VERSION="GR_PAIR_PREVIEW_V2";
export const V3_MATH_VERSION="GR_PAIR_PREVIEW_V3";
export const V4_MATH_VERSION="GR_PAIR_PREVIEW_V4_FOUR75";
export const V5_MATH_VERSION="GR_PAIR_PREVIEW_V5_FIVE_UP";
export const MATH_VERSION="GR_PAIR_PREVIEW_V6_RANKED_FOUR60";
export type DrawProfile="normal"|"extra"|"boost";
export const V5_SYMBOL_WEIGHTS:Readonly<Record<DrawProfile,readonly number[]>>=Object.freeze({
 normal:Object.freeze([10,11,12,13,15,18,21]),
 extra:Object.freeze([10,10,11,13,15,19,22]),
 boost:Object.freeze([11,12,13,14,15,16,19])
});
export const SYMBOL_WEIGHTS:Readonly<Record<DrawProfile,readonly number[]>>=Object.freeze({
 normal:Object.freeze([18,10,11,12,13,21,15]),
 extra:Object.freeze([19,9,10,11,13,23,15]),
 boost:Object.freeze([16,11,12,13,14,19,15])
});
export const CUP_TICKETS:Readonly<Record<DrawProfile,number>>=Object.freeze({normal:75,extra:30,boost:30});
export function weightedClub(profile:DrawProfile,ticket:number,version:string=MATH_VERSION):Club {
 if(!Number.isInteger(ticket)||ticket<0||ticket>=100)throw Error("Invalid symbol ticket");
 for(let i=0;i<CLUBS.length;i++){ticket-=(version===MATH_VERSION?SYMBOL_WEIGHTS:V5_SYMBOL_WEIGHTS)[profile][i]!;if(ticket<0)return CLUBS[i]!.id;}
 throw Error("Invalid profile weights");
}
export function makeDraw(profile:DrawProfile,randomTicket:(max:number)=>number,version:string=MATH_VERSION):Draw {
 return (_column,scatterPresent)=>!scatterPresent&&randomTicket(10000)<CUP_TICKETS[profile]?"cup":weightedClub(profile,randomTicket(100),version);
}
// Pick one pair-enabled column independently at each spin start, keep it for
// every refill in that spin. No adaptive odds, payout targets or forced wins.
export const PAIR_COPY:Readonly<Record<DrawProfile,number>>=Object.freeze({normal:85,extra:85,boost:85});
const V2_PAIR_COPY:Readonly<Record<DrawProfile,number>>=Object.freeze({normal:85,extra:50,boost:50});
export const THIRD_REPEAT_WEIGHT_FACTOR=.25;
export function makePairDraw(profile:DrawProfile,randomTicket:(max:number)=>number,version:string=MATH_VERSION):Draw{
 const pairCopy=version===V2_MATH_VERSION?V2_PAIR_COPY:PAIR_COPY;
 let pairColumn=-1;
 return (column,scatterPresent,below,secondBelow,newSpin)=>{
  if(newSpin)pairColumn=randomTicket(SIZE);
  if(!scatterPresent&&randomTicket(10000)<CUP_TICKETS[profile])return "cup";
  if(!below||below==="cup")return weightedClub(profile,randomTicket(100),version);
  if(below!==secondBelow&&column===pairColumn&&randomTicket(100)<pairCopy[profile])return below;
  if(below!==secondBelow)return weightedClub(profile,randomTicket(100),version);
  const weights=CLUBS.map((club,i)=>(version===MATH_VERSION?SYMBOL_WEIGHTS:V5_SYMBOL_WEIGHTS)[profile][i]!*(club.id===below?1:4));
  let ticket=randomTicket(weights.reduce((a,b)=>a+b,0));
  for(let i=0;i<CLUBS.length;i++){ticket-=weights[i]!;if(ticket<0)return CLUBS[i]!.id;}
  throw Error("Invalid pair ticket");
 };
}
export const demoDraw=makePairDraw("normal",max=>Math.floor(Math.random()*max));
