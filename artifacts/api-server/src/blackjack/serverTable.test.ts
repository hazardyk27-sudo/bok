import { describe, expect, it } from "vitest";
import {
  type BlackjackCard,
  type BlackjackRank,
  type BlackjackSuit,
} from "../../../cascade-8/src/blackjack/blackjackCore";
import type {
  BlackjackDealSeat,
  BlackjackServerActionName,
  BlackjackServerActionRequest,
} from "../../../cascade-8/src/blackjack/serverContract";
import { BlackjackServerTableStore } from "./serverTable";
import type { BlackjackShoe } from "../../../cascade-8/src/blackjack/shoe";

function card(
  rank: BlackjackRank,
  index: number,
  suit: BlackjackSuit = "spades",
): BlackjackCard {
  return {
    id: `server-test:${index}:${rank}:${suit}`,
    rank,
    suit,
    deck: 1,
  };
}

function shoeWith(cards: BlackjackCard[], cutIndex = cards.length): BlackjackShoe {
  return {
    cards,
    nextIndex: 0,
    cutIndex,
    deckCount: 6,
    shufflePending: false,
  };
}

let keyCounter = 0;
function action(
  expectedRevision: number,
  name: BlackjackServerActionName,
  seats?: BlackjackDealSeat[],
): BlackjackServerActionRequest {
  keyCounter += 1;
  return {
    expectedRevision,
    idempotencyKey: `server-test-key-${keyCounter}`,
    action: name,
    seats,
  };
}

describe("BlackjackServerTableStore", () => {
  it("starts with only DEAL allowed and keeps independent session revisions", () => {
    const store = new BlackjackServerTableStore({ random: () => 0.5 });

    const first = store.getState("session-a");
    const second = store.getState("session-b");

    expect(first).toMatchObject({
      revision: 0,
      roundId: null,
      round: null,
      wallet: { balanceCents: 0 },
    });
    expect(first.allowedActions).toEqual(["deal"]);
    expect(first.shoe.cardsRemaining).toBe(312);
    expect(second.revision).toBe(0);
  });

  it("owns the deal and redacts the dealer hole card from the public snapshot", () => {
    const cards = [
      card("10", 0),
      card("9", 1, "hearts"),
      card("7", 2, "clubs"),
      card("8", 3, "diamonds"),
      card("4", 4),
    ];
    const store = new BlackjackServerTableStore({
      createShoe: () => shoeWith(cards),
      createRoundId: () => "round-1",
      now: () => 123,
    });

    const dealt = store.applyAction(
      "session-a",
      action(0, "deal", [{ seatId: 1, wager: 50 }]),
    );

    expect(dealt.revision).toBe(1);
    expect(dealt.roundId).toBe("round-1");
    expect(dealt.serverTimeMs).toBe(123);
    expect(dealt.round?.dealer.cards[0]?.rank).toBe("9");
    expect(dealt.round?.dealer.cards[1]).toBeNull();
    expect(dealt.round?.dealer.blackjack).toBeNull();
    expect(dealt.round?.hands[0]?.cards.map((candidate) => candidate.rank)).toEqual([
      "10",
      "7",
    ]);
    expect(dealt.allowedActions).toContain("hit");
    expect(dealt.allowedActions).toContain("stand");
  });

  it("does not reveal a dealer natural or end the round before a playable hand acts", () => {
    // Exact live bug reproduction: player has 7+5=12, dealer shows K with hidden A.
    const cards = [
      card("7", 0),
      card("K", 1, "hearts"),
      card("5", 2, "clubs"),
      card("A", 3, "diamonds"),
      card("6", 4),
    ];
    const store = new BlackjackServerTableStore({
      createShoe: () => shoeWith(cards),
      createRoundId: () => "no-peek-round",
    });

    const dealt = store.applyAction(
      "session-a",
      action(0, "deal", [{ seatId: 3, wager: 1000 }]),
    );

    expect(dealt.round?.phase).toBe("playerTurns");
    expect(dealt.round?.activeSeatId).toBe(3);
    expect(dealt.round?.hands[0]?.cards.map((candidate) => candidate.rank)).toEqual(["7", "5"]);
    expect(dealt.round?.dealer.cards[0]?.rank).toBe("K");
    expect(dealt.round?.dealer.cards[1]).toBeNull();
    expect(dealt.round?.dealer.blackjack).toBeNull();
    expect(dealt.allowedActions).toEqual(expect.arrayContaining(["hit", "stand", "double"]));

    const hit = store.applyAction("session-a", action(1, "hit"));
    expect(hit.round?.phase).toBe("playerTurns");
    expect(hit.round?.hands[0]?.cards.map((candidate) => candidate.rank)).toEqual(["7", "5", "6"]);
    expect(hit.round?.dealer.cards[1]).toBeNull();
    expect(hit.round?.dealer.blackjack).toBeNull();

    const stood = store.applyAction("session-a", action(2, "stand"));
    expect(stood.round?.phase).toBe("complete");
    expect(stood.round?.dealer.cards[1]?.rank).toBe("A");
    expect(stood.round?.dealer.blackjack).toBe(true);
    expect(stood.round?.hands[0]).toMatchObject({ result: "lose", returnAmount: 0 });
    expect(stood.allowedActions).toEqual(["next"]);
  });

  it("offers only stand or resplit for split-Ace pairs; settles after resplitting", () => {
    const cards = ["A","10","A","7","A","K","3","Q"].map((rank,i)=>card(rank as BlackjackRank,i));
    const store = new BlackjackServerTableStore({createShoe:()=>shoeWith(cards)});
    const dealt = store.applyAction("rsa",action(0,"deal",[{seatId:1,wager:50}]));
    const split = store.applyAction("rsa",action(dealt.revision,"split"));
    expect(split.allowedActions).toEqual(["stand","split"]);
    expect(split.round?.dealer.cards[1]).toBeNull();
    expect(()=>store.applyAction("rsa",action(split.revision,"hit"))).toThrow("BLACKJACK_ACTION_NOT_ALLOWED");
    expect(()=>store.applyAction("rsa",action(split.revision,"double"))).toThrow("BLACKJACK_ACTION_NOT_ALLOWED");
    const resplit = store.applyAction("rsa",action(split.revision,"split"));
    expect(resplit.round?.phase).toBe("complete");
    expect(resplit.round?.hands).toHaveLength(3);
    expect(resplit.round?.hands.map(h=>h.wager)).toEqual([50,50,50]);
    expect(resplit.round?.hands.map(h=>h.returnAmount)).toEqual([0,100,100]);
    expect(resplit.allowedActions).toEqual(["next"]);
  });

  it("rejects stale revisions instead of replaying an action", () => {
    const cards = [
      card("5", 0),
      card("10", 1),
      card("6", 2),
      card("7", 3),
      card("4", 4),
    ];
    const store = new BlackjackServerTableStore({ createShoe: () => shoeWith(cards) });

    store.applyAction(
      "session-a",
      action(0, "deal", [{ seatId: 1, wager: 50 }]),
    );

    expect(() => store.applyAction("session-a", action(0, "hit"))).toThrow(
      "BLACKJACK_STALE_REVISION",
    );
  });

  it("allows only one of two same-revision tab actions to advance the round", () => {
    const cards = [
      card("5", 0),
      card("10", 1),
      card("6", 2),
      card("7", 3),
      card("4", 4),
      card("3", 5),
    ];
    const store = new BlackjackServerTableStore({ createShoe: () => shoeWith(cards) });

    store.applyAction(
      "session-a",
      action(0, "deal", [{ seatId: 1, wager: 50 }]),
    );

    const tabA = action(1, "hit");
    const tabB = action(1, "stand");
    const afterA = store.applyAction("session-a", tabA);

    expect(afterA.revision).toBe(2);
    expect(() => store.applyAction("session-a", tabB)).toThrow(
      "BLACKJACK_STALE_REVISION",
    );
    expect(store.getState("session-a").revision).toBe(2);
  });

  it("keeps dealer blackjack secret after insurance until the player hand finishes", () => {
    const cards = [
      card("10", 0),
      card("A", 1, "hearts"),
      card("7", 2, "clubs"),
      card("K", 3, "diamonds"),
    ];
    const store = new BlackjackServerTableStore({
      createShoe: () => shoeWith(cards),
      createRoundId: () => "insurance-round",
    });

    const dealt = store.applyAction(
      "session-a",
      action(0, "deal", [{ seatId: 1, wager: 50 }]),
    );

    expect(dealt.round?.phase).toBe("insurance");
    expect(dealt.round?.dealer.cards[1]).toBeNull();
    expect(dealt.round?.dealer.blackjack).toBeNull();
    expect(dealt.allowedActions).toEqual(["insurance", "declineInsurance"]);

    const insured = store.applyAction("session-a", action(1, "insurance"));

    expect(insured.round?.phase).toBe("playerTurns");
    expect(insured.round?.dealer.cards[1]).toBeNull();
    expect(insured.round?.dealer.blackjack).toBeNull();
    expect(insured.round?.hands[0]).toMatchObject({
      insuranceWager: 25,
      insuranceReturnAmount: null,
      insuranceNetAmount: null,
      result: null,
    });
    expect(insured.allowedActions).toEqual(expect.arrayContaining(["hit", "stand"]));

    const settled = store.applyAction("session-a", action(2, "stand"));
    expect(settled.round?.phase).toBe("complete");
    expect(settled.round?.dealer.cards[1]?.rank).toBe("K");
    expect(settled.round?.dealer.blackjack).toBe(true);
    expect(settled.round?.hands[0]).toMatchObject({
      insuranceWager: 25,
      insuranceReturnAmount: 75,
      insuranceNetAmount: 50,
      result: "lose",
    });
    expect(settled.allowedActions).toEqual(["next"]);
  });

  it("has no configured table maximum while preserving numeric safety", () => {
    const store = new BlackjackServerTableStore({ random: () => 0.5 });

    expect(() => store.applyAction(
      "session-a",
      action(0, "deal", [{ seatId: 1, wager: 9 }]),
    )).toThrow("BLACKJACK_INVALID_WAGER");

    expect(() => store.applyAction(
      "session-b",
      action(0, "deal", [
        { seatId: 1, wager: 10 },
        { seatId: 1, wager: 20 },
      ]),
    )).toThrow("BLACKJACK_DUPLICATE_SEAT");

    expect(() => store.applyAction("session-legacy", action(0, "deal", [{ seatId: 4, wager: 10 }]))).toThrow("BLACKJACK_INVALID_SEAT");
    expect(() => store.applyAction(
      "session-c",
      action(0, "deal", [{ seatId: 3, wager: 1_000_000_000_000 }]),
    )).not.toThrow();
  });
});
