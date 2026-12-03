import { describe,it,expect } from "vitest";
import { BETS,fallOffsets,playRound,scoreToCents } from "./round";
import { CLUBS,MAX_SCORE,CLUB_WEIGHTS,weightedSymbol } from "./engine";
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

it("fixed ticket mapping exactly matches the declared probabilities",()=>{const counts=CLUBS.map(c=>Array.from({length:100},(_,i)=>weightedSymbol(i)).filter(x=>x===c.id).length);expect(counts).toEqual([...CLUB_WEIGHTS]);expect(()=>weightedSymbol(100)).toThrow();});
