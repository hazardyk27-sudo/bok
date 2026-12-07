import { describe,it,expect } from "vitest";
import { BETS,MAX_STAKE_CENTS,fallOffsets,playRound,scoreToCents,roundCost,beginRound,finishBonus,purchaseRound,randomFreeSpins,RANDOM_FS_WEIGHTS,PURCHASE_MODES } from "./round";
import { CLUBS,MAX_SCORE } from "./engine";
describe("Goal Rush round accounting",()=>{
 it("uses integer cents, caps and rejects invalid stakes",()=>{
  expect(scoreToCents(75,20)).toBe(15);expect(scoreToCents(MAX_SCORE,10000)).toBe(250000000);
  expect(()=>playRound(1,()=> "man-city")).toThrow();expect(BETS).not.toContain(0);
 });
 it("uses column-specific fall offsets for retained and new symbols",()=>{
  const o=fallOffsets(new Set([42,28]));expect(o[42]).toBe(-1);expect(o[35]).toBe(-2);expect(o[0]).toBe(-2);expect(o[7]).toBe(-2);expect(o[43]).toBe(0);
 });
 it("settles complete round and never exceeds cap",()=>{
  let a=42;const draw=(_c:number,s:boolean)=>{a=(Math.imul(a,1664525)+1013904223)>>>0;return !s&&a%1000<12?"cup":CLUBS[(a>>>8)%7]!.id;};
  for(let i=0;i<100;i++){const r=playRound(100,draw);expect(r.score).toBeLessThanOrEqual(MAX_SCORE);expect(r.score).toBe(r.spins.reduce((n,s)=>n+s.score,0));expect(r.payoutCents).toBe(r.score);}
 });
});

it("purchased bonus starts with ten spins and charges the declared price",()=>{let row=6,col=0;const draw=()=>{const id=CLUBS[(row+col)%7]!.id;row--;if(row<0){row=6;col=(col+1)%7;}return id;};const r=playRound(20,draw,"bonus");expect(r.mode).toBe("bonus");expect(r.costCents).toBe(2000);expect(r.spins.length).toBe(10);expect(r.payoutCents).toBe(0);expect(roundCost(100,"normal")).toBe(100);expect(roundCost(100,"bonus")).toBe(10000);});

it("offers base plus five or all cells two times, without a second charge",()=>{let row=6,col=0;const draw=()=>{const id=CLUBS[(row+col)%7]!.id;row--;if(row<0){row=6;col=(col+1)%7;}return id;};const start=beginRound(20,draw,"bonus");expect(start.pendingBonus).toBe(10);expect(start.costCents).toBe(2000);const extra=finishBonus(start,draw,"extra"),boost=finishBonus(start,draw,"boost");expect(extra.spins.length).toBe(15);expect(boost.spins.length).toBe(10);expect(boost.spins[0]!.initialHits.every(n=>n===2)).toBe(true);expect(extra.costCents).toBe(2000);expect(boost.pendingBonus).toBeUndefined();expect(()=>finishBonus(boost,draw,"extra")).toThrow();});

it("supports $1 million virtual stakes with safe capped payout and rejects higher stakes",()=>{
 expect(BETS.at(-1)).toBe(100_000_000);expect(MAX_STAKE_CENTS).toBe(100_000_000);
 expect(roundCost(MAX_STAKE_CENTS)).toBe(100_000_000);
 expect(roundCost(MAX_STAKE_CENTS,"bonus")).toBe(10_000_000_000);
 expect(scoreToCents(MAX_SCORE,MAX_STAKE_CENTS)).toBe(2_500_000_000_000);
 expect(()=>roundCost(MAX_STAKE_CENTS+1)).toThrow();expect(()=>scoreToCents(MAX_SCORE,MAX_STAKE_CENTS+1)).toThrow();
});

it("direct purchase packages debit exactly once with correct start state",()=>{for(const [mode,price,spins,boost] of [["buy-random",15000,11,false],["buy-boost",15000,10,true]] as const){let row=6,col=0;const draw=()=>{const id=CLUBS[(row+col)%7]!.id;row--;if(row<0){row=6;col=(col+1)%7;}return id;};const r=purchaseRound(100,draw,mode,()=>0);expect(r.mode).toBe(mode);expect(r.costCents).toBe(price);expect(r.bonusStart).toBe(spins);expect(r.spins.length).toBe(spins);expect(r.pendingBonus).toBeUndefined();expect(r.spins[0]!.initialHits.every(n=>n===(boost?2:0))).toBe(true);expect(r.payoutCents).toBe(0);}});

it("random free spins covers all 100 tickets with the exact approved weights",()=>{expect(PURCHASE_MODES).toEqual(["buy-random","buy-boost"]);const counts=Array.from({length:10},(_,j)=>Array.from({length:100},(_,k)=>randomFreeSpins(k)).filter(x=>x===11+j).length);expect(counts).toEqual([...RANDOM_FS_WEIGHTS]);expect(randomFreeSpins(99)).toBe(20);expect(()=>randomFreeSpins(100)).toThrow();expect(()=>randomFreeSpins(-1)).toThrow();expect(roundCost(100,"buy-random")).toBe(15000);});
