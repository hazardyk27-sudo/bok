import { describe,it,expect } from "vitest";
import { BETS,fallOffsets,playRound,scoreToCents,roundCost } from "./round";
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
