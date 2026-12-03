// Goal Rush 1000: pure, virtual-point-only prototype engine.
// No wallet, persistence, or production random distribution.
export const SIZE = 7;
export const CELLS = SIZE * SIZE;
export const MAX_MULTIPLIER = 1024;
export const MAX_SCORE = 2_500_000; // 25,000x in hundredths of a nominal unit
export const CLUBS = [
  { id: "man-city", name: "Manchester City", short: "MCI", color: "#73b9e3" },
  { id: "man-united", name: "Manchester United", short: "MUN", color: "#e94742" },
  { id: "inter", name: "Inter", short: "INT", color: "#2467d9" },
  { id: "milan", name: "Milan", short: "MIL", color: "#b92b40" },
  { id: "dortmund", name: "Dortmund", short: "BVB", color: "#e6ca2b" },
  { id: "fenerbahce", name: "Fenerbahçe", short: "FB", color: "#f1da46" },
  { id: "marseille", name: "Marsilya", short: "OM", color: "#bdeaff" },
] as const;
export type Club = typeof CLUBS[number]["id"];
export type SymbolId = Club | "cup";
export type Board = readonly SymbolId[];
export type Draw = (column: number, scatterPresent: boolean) => SymbolId;
// Prototype tier mapping, publicly documented reference amounts in hundredths.
// Mapping to clubs is provisional; not a statement of original symbol odds.
export const PAYTABLE: Record<Club, readonly number[]> = {
  "man-city": [100,150,175,200,250,500,750,1500,3500,7000,15000],
  "man-united": [75,100,125,150,200,400,600,1250,3000,6000,10000],
  inter: [50,75,100,125,150,300,450,1000,2000,4000,6000],
  milan: [40,50,75,100,125,200,300,500,1000,2000,4000],
  dortmund: [30,40,50,75,100,150,250,350,800,1500,3000],
  fenerbahce: [25,30,40,50,75,125,200,300,600,1200,2500],
  marseille: [20,25,30,40,50,100,150,250,500,1000,2000],
};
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
    if(cells.length>=5)result.push({symbol,cells});
  }
  return result;
}
export function generateBoard(draw: Draw): SymbolId[] {
  const board=Array<SymbolId>(CELLS);
  for(let c=0;c<SIZE;c++){
    let scatter=false;
    for(let r=SIZE-1;r>=0;r--){
      const s=draw(c,scatter); if(s==="cup"&&scatter)throw new Error("Duplicate cup in column");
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
      const s=draw(c,scatter);if(s==="cup"&&scatter)throw new Error("Duplicate cup in column");
      kept.push(s);scatter ||= s==="cup";
    }
    kept.forEach((s,i)=>next[(SIZE-1-i)*SIZE+c]=s);
  }
  validate(next);return next;
}
export function settleStep(board: Board, hits: readonly number[], draw: Draw, remaining=MAX_SCORE): Step|null {
  validate(board,hits);
  if(!Number.isSafeInteger(remaining)||remaining<1||remaining>MAX_SCORE)throw new Error("Invalid score cap");
  const clusters=findClusters(board);if(!clusters.length)return null;
  const removed=new Set<number>(), nextHits=[...hits];
  // Existing multipliers apply to the current cluster; newly created multipliers
  // apply from the next tumble. This ordering is a prototype interpretation.
  const wins=clusters.map(cluster=>{
    const base=PAYTABLE[cluster.symbol][Math.min(cluster.cells.length,15)-5]!;
    const factor=cluster.cells.reduce((sum,i)=>sum+multiplier(hits[i]!),0)||1;
    for(const i of cluster.cells){removed.add(i);nextHits[i]=Math.min(11,nextHits[i]!+1);}
    return {...cluster,base,multiplier:factor,score:base*factor};
  });
  const raw=wins.reduce((sum,w)=>sum+w.score,0), score=Math.min(raw,remaining), capped=score===remaining;
  return {board:[...board],hits:[...hits],wins,nextBoard:capped?[...board]:refill(board,removed,draw),nextHits,score,capped};
}
export function playSpin(draw: Draw, initialHits=freshHits(), remaining=MAX_SCORE, initialBoard?:Board): Spin {
  const initial=initialBoard?[...initialBoard]:generateBoard(draw);
  validate(initial,initialHits);
  if(!Number.isSafeInteger(remaining)||remaining<1||remaining>MAX_SCORE)throw new Error("Invalid score cap");
  let board=initial,hits=[...initialHits],score=0,capped=false;
  const steps:Step[]=[];
  while(true){
    const step=settleStep(board,hits,draw,remaining-score);if(!step)break;
    steps.push(step);board=step.nextBoard;hits=step.nextHits;score+=step.score;capped=step.capped;
    if(capped)break;
    if(steps.length>=1000)throw new Error("Prototype cascade guard reached");
  }
  return {initial,initialHits:[...initialHits],steps,board,hits,score,capped,freeSpins:capped?0:bonusSpins(board.filter(s=>s==="cup").length)};
}
// Fixed, transparent virtual-credit preview distribution. It never uses
// a wallet balance, player history, loss streak, or desired per-round outcome.
export const MATH_VERSION = "gr-virtual-v2";
export const CLUB_WEIGHTS = [22,14,13,13,13,13,12] as const;
export const CUP_PER_THOUSAND = 12;
export function weightedSymbol(ticket:number):Club {
  if(!Number.isInteger(ticket)||ticket<0||ticket>=100)throw Error("Invalid symbol ticket");
  for(let i=0;i<CLUB_WEIGHTS.length;i++){ticket-=CLUB_WEIGHTS[i]!;if(ticket<0)return CLUBS[i]!.id;}
  throw Error("Invalid weights");
}
export function demoDraw(_column:number, scatterPresent:boolean):SymbolId {
  if(!scatterPresent&&Math.random()*1000<CUP_PER_THOUSAND)return "cup";
  return weightedSymbol(Math.floor(Math.random()*100));
}
