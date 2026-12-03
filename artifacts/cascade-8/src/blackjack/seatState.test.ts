import { describe, expect, it } from "vitest";
import {
  addSeatChip,
  clearSeatBet,
  createInitialSeatState,
  createEmptySeatState,
  doubleSeatBet,
  getOccupiedSeats,
  getTotalSeatBet,
  leaveSeat,
  selectSeat,
  sitAtSeat,
  undoSeatChip,
} from "./seatState";

describe("blackjack seat state", () => {
  it("offers exactly three seats on a new live table", () => {
    expect(createEmptySeatState().seats.map((seat) => seat.id)).toEqual([1, 2, 3]);
  });
  it("starts with three occupied demo seats and seat 3 selected", () => {
    const state = createInitialSeatState();

    expect(getOccupiedSeats(state).map((seat) => seat.id)).toEqual([1, 3, 5]);
    expect(state.selectedSeatId).toBe(3);
    expect(getTotalSeatBet(state)).toBe(275);
  });

  it("lets the same player occupy another empty seat and selects it", () => {
    const state = sitAtSeat(createInitialSeatState(), 2);

    expect(getOccupiedSeats(state).map((seat) => seat.id)).toEqual([1, 2, 3, 5]);
    expect(state.selectedSeatId).toBe(2);
    expect(state.seats.find((seat) => seat.id === 2)).toMatchObject({
      status: "seated",
      bet: 0,
      chips: [],
    });
  });

  it("selects an already occupied seat without changing its wager", () => {
    const state = selectSeat(createInitialSeatState(), 5);

    expect(state.selectedSeatId).toBe(5);
    expect(state.seats.find((seat) => seat.id === 5)?.bet).toBe(125);
    expect(state.seats.find((seat) => seat.id === 5)?.chips).toEqual([100, 25]);
  });

  it("adds selected chip denominations and becomes ready at table minimum", () => {
    let state = sitAtSeat(createInitialSeatState(), 2);
    state = addSeatChip(state, 2, 5, 10);

    expect(state.seats.find((seat) => seat.id === 2)).toMatchObject({
      status: "seated",
      bet: 5,
      chips: [5],
    });

    state = addSeatChip(state, 2, 5, 10);

    expect(state.seats.find((seat) => seat.id === 2)).toMatchObject({
      status: "betReady",
      bet: 10,
      chips: [5, 5],
    });
  });

  it("undo removes the last exact chip and can drop a seat below table minimum", () => {
    let state = sitAtSeat(createInitialSeatState(), 2);
    state = addSeatChip(state, 2, 5, 10);
    state = addSeatChip(state, 2, 25, 10);
    state = undoSeatChip(state, 2, 10);

    expect(state.seats.find((seat) => seat.id === 2)).toMatchObject({
      status: "seated",
      bet: 5,
      chips: [5],
    });
  });

  it("clear removes every chip but keeps the player seated", () => {
    let state = selectSeat(createInitialSeatState(), 5);
    state = clearSeatBet(state, 5);

    expect(state.seats.find((seat) => seat.id === 5)).toMatchObject({
      status: "seated",
      bet: 0,
      chips: [],
    });
    expect(state.selectedSeatId).toBe(5);
  });

  it("x2 duplicates the exact pre-deal chip composition", () => {
    const state = doubleSeatBet(createInitialSeatState(), 5, 10);

    expect(state.seats.find((seat) => seat.id === 5)).toMatchObject({
      status: "betReady",
      bet: 250,
      chips: [100, 25, 100, 25],
    });
  });

  it("undo clear and x2 are no-ops on a seated zero-bet seat", () => {
    const seated = sitAtSeat(createInitialSeatState(), 2);

    expect(undoSeatChip(seated, 2, 10)).toEqual(seated);
    expect(clearSeatBet(seated, 2)).toEqual(seated);
    expect(doubleSeatBet(seated, 2, 10)).toEqual(seated);
  });

  it("keeps each seat's chip history independent", () => {
    let state = sitAtSeat(createInitialSeatState(), 2);
    state = addSeatChip(state, 2, 25, 10);
    state = selectSeat(state, 5);
    state = addSeatChip(state, 5, 500, 10);

    expect(state.seats.find((seat) => seat.id === 2)?.chips).toEqual([25]);
    expect(state.seats.find((seat) => seat.id === 5)?.chips).toEqual([100, 25, 500]);
    expect(getTotalSeatBet(state)).toBe(800);
  });

  it("leaves a seat, clears its wager, and selects another occupied seat", () => {
    const state = leaveSeat(createInitialSeatState(), 3);

    expect(state.seats.find((seat) => seat.id === 3)).toMatchObject({
      status: "empty",
      bet: 0,
      chips: [],
    });
    expect(state.selectedSeatId).toBe(1);
    expect(getTotalSeatBet(state)).toBe(175);
  });

  it("allows one player to occupy all five seats", () => {
    let state = createInitialSeatState();
    state = sitAtSeat(state, 2);
    state = sitAtSeat(state, 4);

    expect(getOccupiedSeats(state)).toHaveLength(5);
  });
});
