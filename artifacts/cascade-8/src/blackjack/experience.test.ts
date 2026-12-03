import { describe, expect, it } from "vitest";
import { createEmptySeatState, sitAtSeat, addSeatChip, getTotalSeatBet } from "./seatState";
import { emptyWagers, repeatWagers, sessionTotals, completedRound } from "./experience";
import type { BlackjackServerSnapshot } from "./serverContract";

describe("Blackjack experience", () => {
  const wager = addSeatChip(sitAtSeat(createEmptySeatState(),2),2,25,10);
  it("does not automatically repeat a wager or remove occupied seats", () => {
    const next=emptyWagers(wager);
    expect(getTotalSeatBet(next)).toBe(0);
    expect(next.seats[1]?.status).toBe("seated");
    expect(wager.seats[1]?.bet).toBe(25);
  });
  it("requires an empty betting draft and sufficient funds to repeat", () => {
    const next=emptyWagers(wager);
    expect(repeatWagers(next,wager,24,10)).toBeNull();
    expect(repeatWagers(wager,wager,100,10)).toBeNull();
    expect(repeatWagers(next,wager,100,30)).toBeNull();
    expect(repeatWagers(next,null,100,10)).toBeNull();
    const restored=repeatWagers(next,wager,25,10);
    expect(restored?.seats[1]?.bet).toBe(25);
    expect(restored?.seats[1]?.chips).not.toBe(wager.seats[1]?.chips);
  });
  it("summarizes only completed rounds, including insurance in net", () => {
    const s={roundId:"test",round:{phase:"complete",hands:[
      {seatId:1,wager:25,insuranceWager:0,returnAmount:50,insuranceReturnAmount:0,result:"win"},
      {seatId:2,wager:25,insuranceWager:12.5,returnAmount:0,insuranceReturnAmount:0,result:"lose"}
    ]}} as unknown as BlackjackServerSnapshot;
    const r=completedRound(s)!;
    expect(r.net).toBe(-12.5);
    expect(sessionTotals([r])).toMatchObject({rounds:1,wins:1,losses:1,pushes:0,stake:62.5,returned:50,net:-12.5});
    expect(completedRound({...s,roundId:null})).toBeNull();
    expect(completedRound({...s,round:{...s.round!,phase:"playerTurns"}})).toBeNull();
  });
});
