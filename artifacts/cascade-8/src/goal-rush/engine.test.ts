import { describe,it } from "vitest";
import assert from "node:assert/strict";
import { CELLS,CLUBS,MAX_SCORE,findClusters,freshHits,multiplier,bonusSpins,refill,settleStep,playSpin,generateBoard } from "./engine.ts";
import type { SymbolId } from "./engine.ts";
const clean=():SymbolId[]=>Array.from({length:CELLS},(_,i)=>CLUBS[(Math.floor(i/7)+i%7)%7]!.id);
const group=(cells:number[],s:SymbolId="man-city")=>{const b=clean();for(const i of cells)b[i]=s;return b;};
const draw=()=>"marseille" as const;
describe("Goal Rush pure prototype",()=>{
 it("finds orthogonal clusters, not diagonal chains",()=>{
  assert.equal(findClusters(clean()).length,0);
  const b=group([0,1,2,9,16]);const c=findClusters(b);assert.equal(c.length,1);assert.equal(c[0]!.cells.length,5);
  const diagonal=clean().map(s=>s==="man-city"?"cup" as const:s);for(const i of [0,8,16,24,32])diagonal[i]="man-city";assert.equal(findClusters(diagonal).filter(c=>c.symbol==="man-city").length,0);
 });
 it("does not wrap across row boundaries",()=>{const b=clean().map(s=>s==="man-city"?"cup" as const:s);for(const i of [5,6,7,8])b[i]="man-city";assert.equal(findClusters(b).filter(c=>c.symbol==="man-city").length,0);});
 it("excludes scatter from regular clusters",()=>{assert.equal(findClusters(Array(CELLS).fill("cup")).length,0);});
 it("marks, doubles and caps cell multipliers",()=>{assert.deepEqual(Array.from({length:12},(_,i)=>multiplier(i)),[0,0,2,4,8,16,32,64,128,256,512,1024]);assert.equal(multiplier(20),1024);});
 it("adds existing multipliers and keeps cell positions fixed",()=>{
  const b=group([0,1,2,9,16]),hits=freshHits();hits[0]=2;hits[1]=3;hits[2]=1;
  const s=settleStep(b,hits,draw)!;assert.equal(s.wins[0]!.multiplier,6);assert.equal(s.score,174);
  assert.equal(s.nextHits[0],3);assert.equal(s.nextHits[2],2);assert.equal(hits[0],2);assert.equal(s.nextHits[48],0);
 });
 it("drops retained symbols by column without moving hit maps",()=>{
  const b=clean(),out=refill(b,new Set([42,28]),draw);
  assert.equal(out[42],b[35]);assert.equal(out[35],b[21]);assert.equal(out[0],"marseille");assert.equal(out[7],"marseille");assert.equal(out[43],b[43]);
 });
 it("caps aggregate payout before further random draws",()=>{
  const s=settleStep(Array(CELLS).fill("man-city"),Array(CELLS).fill(11),()=>{throw Error("must not draw");},123)!;
  assert.equal(s.score,123);assert.equal(s.capped,true);
 });
 it("awards documented scatter tiers and keeps provided bonus hits",()=>{
  assert.deepEqual([0,1,2,3,4,5,6,7].map(bonusSpins),[0,0,0,10,12,15,20,30]);
  const b=clean();b[0]="cup";b[1]="cup";b[2]="cup";const hits=freshHits();hits[40]=4;
  const s=playSpin(draw,hits,MAX_SCORE,b);assert.equal(s.freeSpins,10);assert.equal(s.hits[40],4);assert.equal(s.score,0);
 });
 it("rejects invalid boards and duplicate scatter draws",()=>{
  assert.throws(()=>findClusters([]));assert.throws(()=>generateBoard(()=>"cup"));
 });
});

it("pays four orthogonally connected symbols but not three",()=>{const four=group([0,1,2,9]);assert.equal(findClusters(four)[0]?.cells.length,4);assert.equal(settleStep(four,freshHits(),draw)?.wins[0]?.base,17);assert.equal(findClusters(group([0,1,2])).length,0);});

import { makeDraw,weightedClub,SYMBOL_WEIGHTS,CUP_TICKETS } from "./engine";
it("fixed draw profiles cover exactly 100 tickets and honor cup eligibility",()=>{for(const profile of ["normal","extra","boost"] as const){const counts=CLUBS.map(c=>Array.from({length:100},(_,i)=>weightedClub(profile,i)).filter(s=>s===c.id).length);assert.deepEqual(counts,[...SYMBOL_WEIGHTS[profile]]);assert.equal(makeDraw(profile,()=>CUP_TICKETS[profile]-1)(0,false),"cup");assert.notEqual(makeDraw(profile,()=>0)(0,true),"cup");}});

import {makePairDraw,PAIR_COPY,THIRD_REPEAT_WEIGHT_FACTOR} from "./engine";
it("pair column persists through refill and suppresses third repeats",()=>{const calls:number[]=[];const d=makePairDraw("normal",max=>{calls.push(max);return 0;});assert.equal(d(0,true,undefined,undefined,true),"man-city");assert.equal(d(0,true,"marseille","inter"),"marseille");assert.equal(d(1,true,"marseille","inter"),"man-city");assert.equal(d(0,true,"marseille","marseille"),"man-city");assert.equal(calls.at(-1),355);assert.deepEqual(PAIR_COPY,{normal:85,extra:85,boost:85});assert.equal(THIRD_REPEAT_WEIGHT_FACTOR,.25);});
it("passes visible column context into initial and refill draws",()=>{let resets=0,previous:SymbolId|undefined;const d:import("./engine").Draw=(_c,_s,below,_second,start)=>{if(start)resets++;previous=below;return "inter";};generateBoard(d);assert.equal(resets,1);assert.equal(previous,"inter");refill(clean(),new Set([0]),d);assert.equal(resets,1);assert.equal(previous,clean()[7]);});

it("uses identical pair branch and third-repeat rule in all current profiles",()=>{for(const profile of ["normal","extra","boost"] as const){const d=makePairDraw(profile,max=>max===100?84:0);d(0,true,undefined,undefined,true);assert.equal(d(0,true,"marseille","inter"),"marseille");assert.equal(d(0,true,"marseille","marseille"),"man-city");}});

import {PAYTABLE,LEGACY_PAYTABLE,V4_PAYTABLE,V5_PAYTABLE,V5_SYMBOL_WEIGHTS,V5_MATH_VERSION,PAYOUT_ORDER} from "./engine";
it("new tiers retain historical V5, reduce four to 60 percent and rank payouts and weights",()=>{for(const club of CLUBS){const p=V5_PAYTABLE[club.id],old=LEGACY_PAYTABLE[club.id];assert.equal(p[0],Math.round(p[1]!*0.75));assert.equal(p[1],Math.min(Math.round(old[1]!*1.20),old[2]!-1));assert.deepEqual(p.slice(2),old.slice(2));assert.equal(V4_PAYTABLE[club.id][0],Math.round(old[1]!*.75));}PAYOUT_ORDER.forEach((id,rank)=>{const p=PAYTABLE[id],tier=V5_PAYTABLE[CLUBS[rank]!.id];assert.equal(p[0],Math.round(tier[1]!*.6));assert.deepEqual(p.slice(1),tier.slice(1));if(rank){const prev=PAYOUT_ORDER[rank-1]!;assert.ok(PAYTABLE[prev].every((v,j)=>v>=p[j]!));for(const profile of ["normal","extra","boost"] as const){assert.ok(SYMBOL_WEIGHTS[profile][CLUBS.findIndex(c=>c.id===prev)]!<SYMBOL_WEIGHTS[profile][CLUBS.findIndex(c=>c.id===id)]!);}}});for(const profile of ["normal","extra","boost"] as const){assert.deepEqual(CLUBS.map(c=>Array.from({length:100},(_,j)=>weightedClub(profile,j,V5_MATH_VERSION)).filter(s=>s===c.id).length),[...V5_SYMBOL_WEIGHTS[profile]]);}const b=group([0,1,2,9]);assert.equal(settleStep(b,freshHits(),draw,MAX_SCORE,LEGACY_PAYTABLE)?.wins[0]?.base,50);});
