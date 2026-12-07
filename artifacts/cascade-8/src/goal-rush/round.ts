import { CELLS, MAX_SCORE, freshHits, playSpin, MATH_VERSION, V5_MATH_VERSION, V4_MATH_VERSION, PAYTABLE, V5_PAYTABLE, V4_PAYTABLE, LEGACY_PAYTABLE } from "./engine";
import type { Draw, Spin } from "./engine";
// Preview limits: no free-money spins or bonus purchases. All denominations are
// in hundredths of the same virtual currency used by the other BokGame games.
export const MAX_STAKE_CENTS = 100_000_000;
export const BETS = [20,50,100,200,500,1000,2000,5000,10000,20000,50000,100000,200000,500000,1000000,2000000,5000000,10000000,20000000,50000000,MAX_STAKE_CENTS] as const;
export const BONUS_PRICE_MULTIPLIER = 100;
export const PURCHASE_MODES=["buy-random","buy-boost"] as const;
export const RANDOM_FS_WEIGHTS=[5,20,28,30,6,4,3,2,1,1] as const;
export function randomFreeSpins(ticket:number):number{if(!Number.isInteger(ticket)||ticket<0||ticket>=100)throw Error("INVALID_RANDOM_FS_TICKET");for(let i=0;i<RANDOM_FS_WEIGHTS.length;i++){ticket-=RANDOM_FS_WEIGHTS[i]!;if(ticket<0)return 11+i;}throw Error("INVALID_RANDOM_FS_WEIGHTS");}
export type PurchaseMode=typeof PURCHASE_MODES[number];
export type RoundMode = "normal"|"bonus"|"buy-ten"|"buy-extra"|PurchaseMode;
export function isPurchaseMode(mode:unknown):mode is PurchaseMode{return (PURCHASE_MODES as readonly unknown[]).includes(mode);}
export const PURCHASE_PRICES:Record<PurchaseMode,number>={"buy-random":150,"buy-boost":150};
export function roundCost(stakeCents:number,mode:RoundMode="normal"){if(!(BETS as readonly number[]).includes(stakeCents))throw Error("INVALID_GOAL_RUSH_STAKE");return stakeCents*(isPurchaseMode(mode)?PURCHASE_PRICES[mode]:mode==="bonus"||mode==="buy-ten"?BONUS_PRICE_MULTIPLIER:mode==="buy-extra"?150:1);}
export type BonusChoice="extra"|"boost";
export interface Round { mathVersion?:string; pendingBonus?:number; bonusChoice?:BonusChoice; bonusStart?:number; mode?:RoundMode; costCents?:number; stakeCents:number; payoutCents:number; score:number; spins:Spin[]; capped:boolean; }
export function scoreToCents(score:number,stakeCents:number) {
 if(!Number.isSafeInteger(score)||score<0||score>MAX_SCORE||!Number.isSafeInteger(stakeCents)||stakeCents<0||stakeCents>MAX_STAKE_CENTS)throw Error("Invalid virtual amount");
 return Math.floor(score*stakeCents/100);
}
export function playRound(stakeCents:number,draw:Draw,mode:RoundMode="normal",randomTicket?:(max:number)=>number):Round {
 if(!(BETS as readonly number[]).includes(stakeCents))throw Error("INVALID_GOAL_RUSH_STAKE");
 if(isPurchaseMode(mode))return purchaseRound(stakeCents,draw,mode,randomTicket);
 if(mode==="buy-ten"||mode==="buy-extra")throw Error("RETIRED_PURCHASE_MODE");
 const spins:Spin[]=[];let score=0,free=10,hits=freshHits();
 if(mode==="normal"){const first=playSpin(draw);spins.push(first);score=first.score;free=first.freeSpins;}
 while(free>0&&score<MAX_SCORE){
  if(spins.length>=300)throw Error("GOAL_RUSH_ROUND_LIMIT");
  const s=playSpin(draw,hits,MAX_SCORE-score);spins.push(s);score+=s.score;
  hits=s.hits;free=free-1+s.freeSpins;
 }
 return {mode,costCents:roundCost(stakeCents,mode),stakeCents,payoutCents:scoreToCents(score,stakeCents),score,spins,capped:score>=MAX_SCORE};
}
export function beginRound(stakeCents:number,draw:Draw,mode:RoundMode):Round{
 if(isPurchaseMode(mode)||mode==="buy-ten"||mode==="buy-extra")throw Error("USE_DIRECT_PURCHASE");
 const costCents=roundCost(stakeCents,mode);
 const first=mode==="normal"?playSpin(draw):null;
 const score=first?.score??0;
 const count=mode==="bonus"?10:first?.freeSpins??0;
 return {mathVersion:MATH_VERSION,mode,costCents,stakeCents,score,spins:first?[first]:[],payoutCents:count?0:scoreToCents(score,stakeCents),capped:!!first?.capped,...(count?{pendingBonus:count}:{})};
}
export function finishBonus(round:Round,draw:Draw,choice:BonusChoice):Round{
 if(!round.pendingBonus||round.bonusChoice)throw Error("NO_PENDING_BONUS");
 const start=round.pendingBonus+(choice==="extra"?5:0);
 let free=start,score=round.score,hits=choice==="boost"?Array(CELLS).fill(2):freshHits();
 const spins=[...round.spins];
 while(free>0&&score<MAX_SCORE){
  if(spins.length>=300)throw Error("GOAL_RUSH_ROUND_LIMIT");
  const s=playSpin(draw,hits,MAX_SCORE-score,undefined,round.mathVersion===MATH_VERSION?PAYTABLE:round.mathVersion===V5_MATH_VERSION?V5_PAYTABLE:round.mathVersion===V4_MATH_VERSION?V4_PAYTABLE:LEGACY_PAYTABLE);spins.push(s);score+=s.score;hits=s.hits;free=free-1+s.freeSpins;
 }
 const {pendingBonus,...rest}=round;
 return {...rest,bonusChoice:choice,bonusStart:start,spins,score,payoutCents:scoreToCents(score,round.stakeCents),capped:score>=MAX_SCORE};
}
export function purchaseRound(stakeCents:number,draw:Draw,mode:PurchaseMode,randomTicket?:(max:number)=>number):Round{
 if(!isPurchaseMode(mode))throw Error("RETIRED_PURCHASE_MODE");
 if(mode==="buy-random"&&!randomTicket)throw Error("RANDOM_FS_SOURCE_REQUIRED");
 const pendingBonus=mode==="buy-random"?randomFreeSpins(randomTicket!(100))-5:10;
 const base:Round={mathVersion:MATH_VERSION,mode,costCents:roundCost(stakeCents,mode),stakeCents,score:0,payoutCents:0,spins:[],capped:false,pendingBonus};
 return finishBonus(base,draw,mode==="buy-boost"?"boost":"extra");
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
