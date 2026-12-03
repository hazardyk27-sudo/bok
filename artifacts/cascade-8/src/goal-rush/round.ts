import { CELLS, MAX_SCORE, freshHits, playSpin } from "./engine";
import type { Draw, Spin } from "./engine";
// Preview limits: no free-money spins or bonus purchases. All denominations are
// in hundredths of the same virtual currency used by the other BokGame games.
export const BETS = [20,50,100,200,500,1000,2000,5000,10000] as const;
export const BONUS_PRICE_MULTIPLIER = 100;
export type RoundMode = "normal"|"bonus";
export function roundCost(stakeCents:number,mode:RoundMode="normal"){if(!(BETS as readonly number[]).includes(stakeCents))throw Error("INVALID_GOAL_RUSH_STAKE");return stakeCents*(mode==="bonus"?BONUS_PRICE_MULTIPLIER:1);}
export interface Round { mode?:RoundMode; costCents?:number; stakeCents:number; payoutCents:number; score:number; spins:Spin[]; capped:boolean; }
export function scoreToCents(score:number,stakeCents:number) {
 if(!Number.isSafeInteger(score)||score<0||score>MAX_SCORE||!Number.isSafeInteger(stakeCents)||stakeCents<0||stakeCents>10000)throw Error("Invalid virtual amount");
 return Math.floor(score*stakeCents/100);
}
export function playRound(stakeCents:number,draw:Draw,mode:RoundMode="normal"):Round {
 if(!(BETS as readonly number[]).includes(stakeCents))throw Error("INVALID_GOAL_RUSH_STAKE");
 const spins:Spin[]=[];let score=0,free=10,hits=freshHits();
 if(mode==="normal"){const first=playSpin(draw);spins.push(first);score=first.score;free=first.freeSpins;}
 while(free>0&&score<MAX_SCORE){
  if(spins.length>=300)throw Error("GOAL_RUSH_ROUND_LIMIT");
  const s=playSpin(draw,hits,MAX_SCORE-score);spins.push(s);score+=s.score;
  hits=s.hits;free=free-1+s.freeSpins;
 }
 return {mode,costCents:roundCost(stakeCents,mode),stakeCents,payoutCents:scoreToCents(score,stakeCents),score,spins,capped:score>=MAX_SCORE};
}
// Destination-index -> original row offset. Newly supplied symbols begin above
// the board; survivors keep their relative order and move only down their column.
export function fallOffsets(removed:ReadonlySet<number>):number[] {
 const offsets=Array(CELLS).fill(0);
 for(let col=0;col<7;col++){
  let dest=6;
  for(let row=6;row>=0;row--)if(!removed.has(row*7+col)){offsets[dest*7+col]=row-dest;dest--;}
  const count=dest+1;for(;dest>=0;dest--)offsets[dest*7+col]=-count;
 }
 return offsets;
}
