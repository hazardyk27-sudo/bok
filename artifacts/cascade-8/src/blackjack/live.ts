import "./blackjack.css";
import "./mobile.css";
import "./seatState.css";
import "./betting.css";
import "./round.css";
import "./cardAnimation.css";
import "./chipAnimation.css";
import "./polish.css";
import "./live.css";
import "./threeSeat.css";
import "./tableLayout.css";
import "./experience.css";
import "./studio.css";
import "./viewportFit.css";
import { fitBlackjackViewport, observeBlackjackViewport } from "./viewportFit";
import { readPreferences, savePreferences, emptyWagers, repeatWagers, completedRound, createTableAudio, installExperienceMenu, type SessionRound } from "./experience";
import { summarizeBlackjackRound } from "./roundSummary";
import {
  animateBlackjackCardPlan,
  buildBlackjackCardAnimationPlan,
  type BlackjackCardAnimationAction,
  type BlackjackCardAnimationPlan,
} from "./cardAnimation";
import {
  animateBlackjackChipPlan,
  buildBlackjackBetChipAnimationPlan,
  buildBlackjackRoundChipAnimationPlan,
  type BlackjackBetChipAnimationAction,
  type BlackjackRoundChipAnimationAction,
} from "./chipAnimation";
import {
  evaluateBlackjackHand,
  type BlackjackCard,
  type BlackjackSuit,
} from "./blackjackCore";
import { formatBlackjackRanksTotal, isBlackjackRank } from "./canonicalRules";
import type { BlackjackRoundState } from "./roundState";
import {
  addSeatChip,
  clearSeatBet,
  createEmptySeatState,
  doubleSeatBet,
  getOccupiedSeats,
  getSeat,
  getTotalSeatBet,
  isBlackjackChipValue,
  leaveSeat,
  selectSeat,
  sitAtSeat,
  undoSeatChip,
  type BlackjackChipValue,
  type BlackjackSeat,
  type BlackjackSeatId,
  type BlackjackSeatState,
} from "./seatState";
import {
  BlackjackServerClient,
  BlackjackStaleActionError,
  installBlackjackReconnectListeners,
} from "./serverClient";
import type {
  BlackjackPublicHand,
  BlackjackPublicRound,
  BlackjackServerActionName,
  BlackjackServerSnapshot,
} from "./serverContract";

const FALLBACK_TABLE_MIN = 10;
const CHIP_VARIANT: Record<BlackjackChipValue, string> = {
  1: "white",
  5: "red",
  25: "green",
  100: "blue",
  500: "black",
};
const SUIT_SYMBOL: Record<BlackjackSuit, string> = {
  clubs: "♣",
  diamonds: "♦",
  hearts: "♥",
  spades: "♠",
};

function money(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

function centsMoney(cents: number): string {
  return `$${(cents / 100).toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function resultLabel(result: string): string {
  return ({ win: "KAZANDI", lose: "KAYBETTİ", push: "BERABERE", blackjack: "BLACKJACK" } as Record<string, string>)[result] ?? "—";
}

function renderCard(card: BlackjackCard) {
  const suit = SUIT_SYMBOL[card.suit];
  const red = card.suit === "diamonds" || card.suit === "hearts";
  return `
    <div class="bj-card${red ? " bj-card--red" : ""}" data-card-id="${card.id}" aria-label="${card.rank}${suit}">
      <span class="bj-card__rank">${card.rank}</span>
      <span class="bj-card__suit">${suit}</span>
      <span class="bj-card__pip">${suit}</span><span class="bj-card__corner" aria-hidden="true">${card.rank}<br>${suit}</span>
    </div>
  `;
}

function renderHiddenCard() {
  return `<div class="bj-card bj-card--back" data-card-hidden="true" aria-label="Krupiyerin kapalı kartı"></div>`;
}

function renderWagerChips(seat: BlackjackSeat) {
  if (seat.chips.length === 0) return "";
  return `
    <div class="bj-seat__chip-stack" aria-label="${seat.id}. koltuğun fişleri">
      ${seat.chips.slice(-4).map((chip, index) => `
        <span
          class="bj-wager-chip bj-wager-chip--${CHIP_VARIANT[chip]}"
          style="--bj-chip-index:${index}"
          aria-label="$${chip} fiş"
        ><span>${chip}</span></span>
      `).join("")}
    </div>
  `;
}

function renderEmptySeat(seat: BlackjackSeat, locked = false, finished = false) {
  return `
    <div class="bj-seat bj-seat--${seat.id} bj-seat--empty" data-seat="${seat.id}" data-seat-status="empty">
      <div class="bj-seat__bet-circle">
        <div class="bj-seat__empty-icon" aria-hidden="true">♣</div>
        <div class="bj-seat__empty-copy">KOLTUK ${seat.id}</div>
        ${locked
          ? `<span class="bj-round-lock-note">${finished ? "BOŞ" : "TUR DIŞI"}</span>`
          : `<button class="bj-seat__take-seat" type="button" data-seat-action="sit" data-seat-id="${seat.id}">OTUR</button>`}
      </div>
    </div>
  `;
}

function renderBettingSeat(
  seat: BlackjackSeat,
  selectedSeatId: BlackjackSeatId | null,
  tableMin: number,
) {
  const selected = seat.id === selectedSeatId;
  if (seat.status === "empty") return renderEmptySeat(seat);

  if (seat.status === "seated") {
    const remaining = Math.max(0, tableMin - seat.bet);
    return `
      <div class="bj-seat bj-seat--${seat.id} bj-seat--active bj-seat--seated${selected ? " is-selected" : ""}" data-seat="${seat.id}" data-seat-status="seated">
        <button type="button" class="bj-seat__bet-circle" data-table-bet="${seat.id}" aria-label="Koltuk ${seat.id}, seçili fişi ekle">
          <span class="bj-seat__waiting-icon" aria-hidden="true"></span>
          <strong class="bj-seat__waiting-title">KOLTUK ${seat.id}</strong>
          <span class="bj-seat__waiting-copy">${seat.bet > 0 ? `En az $${remaining} daha` : "Fiş seç, masaya dokun"}</span>
        </button>
        ${renderWagerChips(seat)}
        ${seat.bet > 0 ? `<div class="bj-seat__bet">$${seat.bet}</div>` : ""}
        <button class="bj-seat__badge" type="button" data-seat-action="select" data-seat-id="${seat.id}" aria-pressed="${selected}">
          <span class="bj-seat__person" aria-hidden="true"></span>
          <span><strong>Koltuk ${seat.id}</strong><small>${selected ? "SEÇİLİ" : "OTURULDU"}</small></span>
        </button>
        ${selected ? `<button class="bj-seat__leave" type="button" data-seat-action="leave" data-seat-id="${seat.id}">KALK</button>` : ""}
      </div>
    `;
  }

  return `
    <div class="bj-seat bj-seat--${seat.id} bj-seat--active${selected ? " is-selected" : ""}" data-seat="${seat.id}" data-seat-status="betReady">
      <button type="button" class="bj-seat__bet-circle" data-table-bet="${seat.id}" aria-label="Koltuk ${seat.id}, seçili fişi ekle"></button>
      ${renderWagerChips(seat)}
      <div class="bj-seat__bet">$${seat.bet}</div>
      <button class="bj-seat__badge" type="button" data-seat-action="select" data-seat-id="${seat.id}" aria-pressed="${selected}">
        <span class="bj-seat__person" aria-hidden="true"></span>
        <span><strong>Koltuk ${seat.id}</strong><small>${selected ? "SEÇİLİ" : "HAZIR"}</small></span>
      </button>
      ${selected ? `<button class="bj-seat__leave" type="button" data-seat-action="leave" data-seat-id="${seat.id}">KALK</button>` : ""}
    </div>
  `;
}

function handStateCopy(hand: BlackjackPublicHand, active: boolean) {
  if (hand.result) return `${resultLabel(hand.result)} · İADE ${money(hand.returnAmount ?? 0)}`;
  if (hand.status === "blackjack") return "BLACKJACK";
  if (hand.status === "bust") return hand.doubled ? "İKİ KAT · EL YANDI" : "YANDI";
  if (hand.status === "stood" && hand.splitFromAces) return "AS BÖLME · TEK KART";
  if (hand.status === "stood") return hand.doubled ? "İKİ KAT · DURDU" : "DURDU";
  return active ? "SIRA SENDE" : "OYUNDA";
}

function insuranceCopy(hand: BlackjackPublicHand) {
  if (hand.insuranceDecision !== "taken") return "";
  if (hand.insuranceNetAmount === null) return `SİGORTA ${money(hand.insuranceWager)}`;
  if (hand.insuranceNetAmount > 0) return `SİGORTA KAZANCI +${money(hand.insuranceNetAmount)}`;
  return `SİGORTA KAYBI ${money(hand.insuranceWager)}`;
}

function handClasses(hand: BlackjackPublicHand, active: boolean) {
  const resultClass = hand.result ? ` is-result-${hand.result}` : "";
  const actionClass = hand.status === "bust" ? " is-bust" : hand.status === "stood" ? " is-stood" : "";
  return `${active ? " is-active-subhand" : ""}${hand.status === "blackjack" ? " is-blackjack" : ""}${actionClass}${hand.doubled ? " is-doubled" : ""}${hand.splitFromAces ? " is-ace-split" : ""}${resultClass}`;
}

function insuranceBadge(hand: BlackjackPublicHand) {
  const copy = insuranceCopy(hand);
  return copy ? `<div class="bj-hand-insurance">${copy}</div>` : "";
}

function renderRoundSeat(
  seat: BlackjackSeat,
  round: BlackjackPublicRound,
) {
  const hands = round.hands
    .filter((hand) => hand.seatId === seat.id)
    .sort((left, right) => left.handIndex - right.handIndex);

  if (hands.length === 0) {
    if (seat.status === "empty") return renderEmptySeat(seat, true, round.phase === "complete");
    return `
      <div class="bj-seat bj-seat--${seat.id} bj-seat--active bj-seat--sitting-out" data-seat="${seat.id}" data-seat-status="sittingOut">
        <div class="bj-seat__bet-circle">TUR DIŞI</div>
        <div class="bj-seat__badge bj-seat__round-badge">
          <span class="bj-seat__person" aria-hidden="true"></span>
          <span><strong>Koltuk ${seat.id}</strong><small>BAHİS YOK</small></span>
        </div>
      </div>
    `;
  }

  if (hands.length === 1) {
    const hand = hands[0]!;
    const active = round.activeHandId === hand.handId;
    const value = evaluateBlackjackHand(hand.cards);
    return `
      <div class="bj-seat bj-seat--${seat.id} bj-seat--active${active ? " is-active-hand" : ""}${handClasses(hand, false)}" data-seat="${seat.id}" data-seat-status="inRound" data-hand-id="${hand.handId}">
        <div class="bj-seat__total">${value.total}</div>
        <div class="bj-seat__cards">${hand.cards.map(renderCard).join("")}</div>
        ${renderWagerChips(seat)}
        <div class="bj-seat__bet">$${hand.wager}${hand.doubled ? " · X2" : ""}</div>
        ${insuranceBadge(hand)}
        <div class="bj-seat__badge bj-seat__round-badge">
          <span class="bj-seat__person" aria-hidden="true"></span>
          <span><strong>Koltuk ${seat.id}</strong><small>${handStateCopy(hand, active)}</small></span>
        </div>
      </div>
    `;
  }

  const seatActive = hands.some((hand) => hand.handId === round.activeHandId);
  const totalWager = hands.reduce((total, hand) => total + hand.wager, 0);
  const aceSplit = hands.every((hand) => hand.splitFromAces);
  return `
    <div class="bj-seat bj-seat--${seat.id} bj-seat--active bj-seat--split${hands.length > 2 ? " bj-seat--split-many" : ""}${seatActive ? " is-active-hand" : ""}${aceSplit ? " is-ace-split" : ""}" data-seat="${seat.id}" data-seat-status="split" data-hand-count="${hands.length}">
      <div class="bj-split-hands">
        ${hands.map((hand) => {
          const active = round.activeHandId === hand.handId;
          return `
            <div class="bj-split-hand${handClasses(hand, active)}" data-hand-id="${hand.handId}">
              <div class="bj-split-hand__label">EL ${hand.handIndex + 1}${hand.splitFromAces ? " · AS" : ""}</div>
              <div class="bj-seat__total">${evaluateBlackjackHand(hand.cards).total}</div>
              <div class="bj-seat__cards">${hand.cards.map(renderCard).join("")}</div>
              <div class="bj-split-hand__bet">$${hand.wager}${hand.doubled ? " · X2" : ""}</div>
              ${insuranceBadge(hand)}
              <div class="bj-split-hand__status">${handStateCopy(hand, active)}</div>
            </div>
          `;
        }).join("")}
      </div>
      <div class="bj-seat__badge bj-seat__round-badge bj-seat__round-badge--split">
        <span class="bj-seat__person" aria-hidden="true"></span>
        <span><strong>Koltuk ${seat.id}</strong><small>${aceSplit ? "AS BÖLME" : `${hands.length} EL`} · $${totalWager}</small></span>
      </div>
    </div>
  `;
}

function chipButton(value: BlackjackChipValue, selected: BlackjackChipValue, locked: boolean) {
  return `
    <button class="bj-console-chip bj-console-chip--${CHIP_VARIANT[value]}${selected === value ? " is-selected" : ""}" type="button" data-chip-value="${value}" aria-label="$${value} fişi seç" aria-pressed="${selected === value}" ${locked ? "disabled" : ""}>
      <span>$${value}</span>
    </button>
  `;
}

function renderDealerHand(round: BlackjackPublicRound | null) {
  if (!round) {
    return `<div class="bj-dealer-hand"><div class="bj-dealer-hand__heading"><div class="bj-dealer-hand__label">KRUPİYER</div></div><div class="bj-dealer-hand__cards"><span class="bj-dealer-hand__waiting">Kartlar bekleniyor</span></div></div>`;
  }

  const revealed = round.phase === "complete";
  const actualCards = round.dealer.cards.filter((card): card is BlackjackCard => card !== null);
  const cardsHtml = revealed
    ? actualCards.map(renderCard).join("")
    : `${actualCards[0] ? renderCard(actualCards[0]) : ""}${renderHiddenCard()}`;
  const total = actualCards.length ? evaluateBlackjackHand(revealed ? actualCards : actualCards.slice(0, 1)).total : "—";

  return `
    <div class="bj-dealer-hand">
      <div class="bj-dealer-hand__heading"><div class="bj-dealer-hand__label">KRUPİYER</div><span class="bj-dealer-hand__total">${total}</span></div>
      <div class="bj-dealer-hand__cards">
        ${cardsHtml}
      </div>
    </div>
  `;
}

function activeHand(round: BlackjackPublicRound | null) {
  if (!round?.activeHandId) return null;
  return round.hands.find((hand) => hand.handId === round.activeHandId) ?? null;
}

function roundStatusCopy(round: BlackjackPublicRound) {
  const active = activeHand(round);
  if (round.phase === "insurance") {
    return active ? `Koltuk ${active.seatId} · Krupiyerde as · Sigorta ${money(active.wager / 2)}` : "Sigorta kararı bekleniyor";
  }
  if (round.phase === "complete") {
    const dealerCards = round.dealer.cards.filter((card): card is BlackjackCard => card !== null);
    const dealer = evaluateBlackjackHand(dealerCards);
    return round.dealer.blackjack
      ? "Krupiyerde Blackjack · Tur bitti"
      : `Krupiyer ${dealer.total}${dealer.bust ? " · Yandı" : ""} · Tur bitti`;
  }
  if (round.phase === "playerTurns" && active) {
    const sameSeat = round.hands.filter((hand) => hand.seatId === active.seatId);
    const handLabel = sameSeat.length > 1 ? ` · El ${active.handIndex + 1}/${sameSeat.length}` : "";
    return `Koltuk ${active.seatId}${handLabel} · Sıra sende · Toplam ${evaluateBlackjackHand(active.cards).total}`;
  }
  return "Krupiyer oynuyor";
}

function bettingReadiness(state: BlackjackSeatState, tableMin: number) {
  const participating = state.seats.filter((seat) => seat.bet >= tableMin && seat.status === "betReady");
  const blocking = state.seats.filter((seat) => seat.status !== "empty" && seat.bet > 0 && seat.bet < tableMin);
  return { participating, blocking };
}

function bettingStatusCopy(
  state: BlackjackSeatState,
  selectedChip: BlackjackChipValue,
  tableMin: number,
) {
  const readiness = bettingReadiness(state, tableMin);
  if (readiness.blocking.length > 0) {
    const seat = readiness.blocking[0]!;
    return `Koltuk ${seat.id} için $${tableMin - seat.bet} daha gerekli`;
  }
  if (readiness.participating.length > 0) {
    return `${readiness.participating.length} el hazır · Masaya dokun: +$${selectedChip}`;
  }
  if (getOccupiedSeats(state).length > 0) return `Masaya dokun: +$${selectedChip} · En az $${tableMin}`;
  return "Başlamak için koltuk seç";
}

function renderMobileSeatTabs(state: BlackjackSeatState, round: BlackjackPublicRound | null) {
  return `
    <nav class="bj-mobile-seat-tabs" aria-label="Blackjack koltukları">
      ${state.seats.map((seat) => {
        const hands = round?.hands.filter((hand) => hand.seatId === seat.id).sort((a, b) => a.handIndex - b.handIndex) ?? [];
        const active = hands.find((hand) => hand.handId === round?.activeHandId) ?? null;
        const selected = round ? active !== null : state.selectedSeatId === seat.id;
        const primary = hands[0] ?? null;
        const label = round?.phase === "insurance" && active
          ? "SİG."
          : round
            ? hands.length > 1
              ? active ? `EL ${active.handIndex + 1}` : `${hands.length} EL`
              : primary?.result === "blackjack" ? "BJ"
              : primary?.result ? resultLabel(primary.result)
              : primary?.status === "blackjack" ? "BJ"
              : primary?.status === "bust" ? "YANDI"
              : primary?.status === "stood" ? primary.doubled ? "X2" : "DURDU"
              : primary ? selected ? "SIRAN" : "OYUNDA"
              : seat.status === "empty" ? "BOŞ" : "TUR DIŞI"
            : seat.status === "betReady" ? "HAZIR" : seat.status === "seated" ? "OTURULDU" : "OTUR";
        return `
          <button class="bj-mobile-seat-tab${selected ? " is-selected" : ""}${seat.status !== "empty" ? " is-occupied is-seated" : ""}${seat.status === "betReady" ? " is-ready" : ""}" type="button" data-mobile-seat="${seat.id}" aria-label="Koltuk ${seat.id}, ${label.toLowerCase()}" aria-pressed="${selected}" ${round ? "disabled" : ""}>
            <strong>${seat.id}</strong><small>${label}</small>
          </button>
        `;
      }).join("")}
    </nav>
  `;
}

function publicToAnimationRound(round: BlackjackPublicRound | null): BlackjackRoundState | null {
  if (!round) return null;
  return {
    phase: round.phase,
    hands: round.hands.map((hand) => ({ ...hand, cards: [...hand.cards] })),
    dealer: {
      cards: round.dealer.cards.filter((card): card is BlackjackCard => card !== null),
      blackjack: round.dealer.blackjack ?? false,
    },
    activeHandId: round.activeHandId,
    activeSeatId: round.activeSeatId,
  };
}

function renderLiveTable(
  app: HTMLDivElement,
  state: BlackjackSeatState,
  selectedChip: BlackjackChipValue,
  snapshot: BlackjackServerSnapshot | null,
  pending: boolean,
  notice: string | null,
  previousWagers: BlackjackSeatState | null,
) {
  const round = snapshot?.round ?? null;
  const visibleSeats = [...state.seats];
  for (const hand of round?.hands ?? []) {
    if (!visibleSeats.some((seat) => seat.id === hand.seatId)) visibleSeats.push({ id: hand.seatId, status: "betReady", bet: hand.wager, chips: [] });
  }
  const tableMin = snapshot?.tableMin ?? FALLBACK_TABLE_MIN;
  const walletDollars = (snapshot?.wallet.balanceCents ?? 0) / 100;
  const selectedSeat = state.selectedSeatId ? getSeat(state, state.selectedSeatId) : null;
  const localTotal = getTotalSeatBet(state);
  const roundTotal = round
    ? round.hands.reduce((total, hand) => total + hand.wager + hand.insuranceWager, 0)
    : localTotal;
  const readiness = bettingReadiness(state, tableMin);
  const canDeal = Boolean(
    snapshot &&
    !round &&
    !pending &&
    readiness.participating.length > 0 &&
    readiness.blocking.length === 0 &&
    localTotal <= walletDollars,
  );
  const bettingLocked = Boolean(round || pending || !snapshot);
  const canPlace = Boolean(
    !bettingLocked &&
    selectedSeat &&
    selectedSeat.status !== "empty" &&
    localTotal + selectedChip <= walletDollars,
  );
  const canRepeat = !bettingLocked && repeatWagers(state, previousWagers, walletDollars, tableMin) !== null;
  const hasSelectedBet = Boolean(!bettingLocked && selectedSeat && selectedSeat.bet > 0);
  const canX2 = Boolean(hasSelectedBet && selectedSeat && localTotal + selectedSeat.bet <= walletDollars);
  const allowed = new Set(snapshot?.allowedActions ?? []);
  const active = activeHand(round);
  if (active && walletDollars < active.wager) { allowed.delete("double"); allowed.delete("split"); }
  if (active && walletDollars < active.wager / 2) allowed.delete("insurance");
  const phaseTitle = !snapshot
    ? "BAĞLANIYOR"
    : round?.phase === "insurance"
      ? "SİGORTA"
      : round?.phase === "complete"
        ? round.dealer.blackjack ? "KRUPİYER BLACKJACK" : "TUR BİTTİ"
        : round?.phase === "playerTurns"
          ? "SIRA SENDE"
          : round
            ? "KRUPİYER OYNUYOR"
            : "BAHİS SEÇ";
  const detail = notice
    ?? (round ? roundStatusCopy(round) : bettingStatusCopy(state, selectedChip, tableMin));
  const unavailableReason = (a: BlackjackServerActionName) => pending ? "Kartlar açılıyor" : active?.splitFromAces && (a === "hit" || a === "double") ? "As bölme: tek kart" : active && (a === "double" || a === "split") && walletDollars < active.wager ? "Bakiye yetersiz" : a === "split" ? "Bölmeye uygun değil" : a === "double" ? "Bu elde mümkün değil" : a === "insurance" ? "Bakiye yetersiz" : "Hamle uygun değil";
  const hint = (a: BlackjackServerActionName, label: string) => `<small>${allowed.has(a) && !pending ? label : unavailableReason(a)}</small>`;
  const splitLabel = active?.splitDepth && active.splitDepth > 0 ? "TEKRAR BÖL" : "BÖL";

  const summary = round?.phase === "complete" ? summarizeBlackjackRound(round) : null;
  const hasSplit = Boolean(round?.hands.some((hand) => hand.splitDepth > 0));
  const playingSeats = round ? [...new Set(round.hands.map(h => h.seatId))] : [];
  const solo = playingSeats.length === 1;

  app.innerHTML = `
    <main class="bj-root" data-phase="${round?.phase ?? "betting"}" data-blackjack-part="19" data-solo="${solo}" data-has-split="${hasSplit}" data-live-authority="server">
      <div class="bj-casino-backdrop" aria-hidden="true">
        <span class="bj-bokeh bj-bokeh--1"></span><span class="bj-bokeh bj-bokeh--2"></span>
        <span class="bj-bokeh bj-bokeh--3"></span><span class="bj-bokeh bj-bokeh--4"></span>
      </div>
      <section class="bj-stage" aria-label="Blackjack masası">
        <div class="bj-dashboard">
        <aside class="bj-hud bj-hud--bankroll">
          <div class="bj-hud__pair"><span>${round ? "BAKİYE" : "KULLANILABİLİR"}</span><strong data-bankroll-target>${snapshot ? centsMoney(Math.max(0, snapshot.wallet.balanceCents - (round ? 0 : localTotal * 100))) : "—"}</strong></div>
          <div class="bj-hud__pair"><span>TOPLAM BAHİS</span><strong>${money(roundTotal)}</strong></div>
          <div class="bj-hud__min"><span>EN AZ BAHİS</span><strong>$${tableMin}</strong></div>
        </aside>

        <aside class="bj-hud bj-hud--status">
          <span>TUR DURUMU</span><strong>${phaseTitle}</strong><small>${detail}</small>

        </aside>

        </div>
        <div class="bj-dealer-zone" aria-hidden="true">
          <div class="bj-chip-rack" aria-hidden="true">
            <span class="bj-rack-chip bj-rack-chip--black"></span><span class="bj-rack-chip bj-rack-chip--green"></span>
            <span class="bj-rack-chip bj-rack-chip--red"></span><span class="bj-rack-chip bj-rack-chip--purple"></span><span class="bj-rack-chip bj-rack-chip--gold"></span>
          </div>
          <div class="bj-discard" aria-hidden="true"><div class="bj-discard__cards"></div><span>ATILAN</span></div>
        </div>

        <div class="bj-table-shell">
          <div class="bj-rail bj-rail--outer"></div><div class="bj-rail bj-rail--inner"></div>
          <div class="bj-felt"><div class="bj-fit-content">
            <div class="bj-studio-dealer">${renderDealerHand(round)}<div class="bj-studio-deck" aria-hidden="true"><div class="bj-shoe"><div class="bj-shoe__deck"></div></div><span>DESTE</span></div></div>
            <div class="bj-table-copy" aria-hidden="true"><div>BLACKJACK 3:2 ÖDER</div><span>KRUPİYER YUMUŞAK 17’DE KART ÇEKER</span><div>SİGORTA 2:1 ÖDER</div></div>
            <div class="bj-table-arc bj-table-arc--outer" aria-hidden="true"></div><div class="bj-table-arc bj-table-arc--inner" aria-hidden="true"></div>
            <div class="bj-seats" style="--bj-seat-count:${visibleSeats.length}">
              ${visibleSeats.map((seat) => round ? renderRoundSeat(seat, round) : renderBettingSeat(seat, state.selectedSeatId, tableMin)).join("")}
            </div>
          </div></div>
        </div>

        ${renderMobileSeatTabs({ ...state, seats: visibleSeats }, round)}

        <section class="bj-console" aria-label="Blackjack kontrolleri">
          <div class="bj-console__chips" aria-label="Fiş seç">
            ${chipButton(1, selectedChip, bettingLocked)}${chipButton(5, selectedChip, bettingLocked)}${chipButton(25, selectedChip, bettingLocked)}${chipButton(100, selectedChip, bettingLocked)}${chipButton(500, selectedChip, bettingLocked)}
          </div>

          <div class="bj-console__bet-actions">
            <button class="bj-action bj-action--place" type="button" data-bet-action="place" ${canPlace ? "" : "disabled"}><span class="bj-action__icon">+</span><span><strong>BAHİS EKLE</strong><small>${state.selectedSeatId ? `Koltuk ${state.selectedSeatId} · +$${selectedChip}` : "Koltuk seç"}</small></span></button>
            <button class="bj-action bj-action--neutral" type="button" data-bet-action="undo" ${hasSelectedBet ? "" : "disabled"}><span class="bj-action__icon">↶</span><span><strong>GERİ AL</strong><small>Son fiş</small></span></button>
            <button class="bj-action bj-action--gold" type="button" data-bet-action="double" ${canX2 ? "" : "disabled"}><span class="bj-action__icon">X2</span><span><strong>BAHİS ×2</strong><small>${selectedSeat?.bet ? `+$${selectedSeat.bet}` : "Önce bahis ekle"}</small></span></button>
            <button class="bj-action bj-action--neutral" type="button" data-bet-action="clear" ${hasSelectedBet ? "" : "disabled"}><span class="bj-action__icon">⌫</span><span><strong>TEMİZLE</strong><small>${selectedSeat?.bet ? `İade $${selectedSeat.bet}` : "Bahis yok"}</small></span></button>
          </div>

          <div class="bj-console__round-actions${round?.phase === "insurance" ? " is-insurance-phase" : ""}" aria-label="Tur hamleleri">
            ${round?.phase === "insurance"
              ? `
                <button class="bj-round-action bj-round-action--insurance" type="button" data-server-action="insurance" ${allowed.has("insurance") && !pending ? "" : "disabled"}>SİGORTA${active ? ` · ${money(active.wager / 2)}` : ""}</button>
                <button class="bj-round-action bj-round-action--stand" type="button" data-server-action="declineInsurance" ${allowed.has("declineInsurance") && !pending ? "" : "disabled"}>SİGORTA YOK</button>
              `
              : `
                <button class="bj-round-action bj-round-action--hit" type="button" data-server-action="hit" ${allowed.has("hit") && !pending ? "" : "disabled"}>KART ÇEK${hint("hit","Bir kart al · H")}</button>
                <button class="bj-round-action bj-round-action--stand" type="button" data-server-action="stand" ${allowed.has("stand") && !pending ? "" : "disabled"}>DUR${hint("stand","Eli tamamla · S")}</button>
                <button class="bj-round-action bj-round-action--double" type="button" data-server-action="double" ${allowed.has("double") && !pending ? "" : "disabled"}>İKİ KAT${allowed.has("double") && active ? ` · +$${active.wager}` : ""}${hint("double","Bir kart al · D")}</button>
                <button class="bj-round-action bj-round-action--split" type="button" data-server-action="split" ${allowed.has("split") && !pending ? "" : "disabled"}>${splitLabel}${allowed.has("split") && active ? ` · +$${active.wager}` : ""}${hint("split",active?.cards.length === 2 && active.cards.every(c => c.rank === "A") ? "Aslara birer kart · P" : "İki el oluştur · P")}</button>
              `}
          </div>
          <div class="bj-console__primary">          ${round?.phase === "complete"
            ? `<div class="bj-result-inline" role="status" aria-live="polite"><div><span>${summary!.net > 0 ? "NET KAZANÇ" : summary!.net < 0 ? "NET KAYIP" : "BERABERE"}</span><strong class="${summary!.net > 0 ? "is-win" : summary!.net < 0 ? "is-loss" : ""}">${summary!.net > 0 ? "+" : summary!.net < 0 ? "−" : ""}${money(Math.abs(summary!.net))}</strong></div><small>${summary!.seatCount} KOLTUK · ${summary!.handCount} EL<br>BAHİS ${money(summary!.totalStake)} · İADE ${money(summary!.totalReturn)}</small></div><button class="bj-deal-round" type="button" data-server-action="next" ${pending ? "disabled" : ""}>YENİ TUR</button>`
            : !round
              ? `<div class="bj-wager-tools">${previousWagers ? `<button class="bj-repeat-bet" type="button" data-repeat-bet ${canRepeat ? "" : "disabled"} title="Önceki turun ilk bahislerini yerleştirir; kart dağıtmaz">BAHSİ TEKRARLA</button>` : ""}<button class="bj-deal-round" type="button" data-server-action="deal" ${canDeal ? "" : "disabled"} >KART DAĞIT${readiness.participating.length ? ` · ${readiness.participating.length} EL` : ""}</button></div>`
              : ""}
          </div>
          <div class="bj-live-authority" aria-live="polite">SUNUCU · REV ${snapshot?.revision ?? "—"}${snapshot?.shoe.shufflePending ? " · DESTE KARIŞACAK" : ""}</div>
        </section>
      </section>
    </main>
  `;
}


function presentCardPlan(app: HTMLDivElement, plan: BlackjackCardAnimationPlan, speed: number, sound: (kind: "card" | "flip") => void): Promise<void> {
  const elements = new Map([...app.querySelectorAll<HTMLElement>("[data-card-id]")].map((card) => [card.dataset.cardId, card]));
  const dealerCards = app.querySelector(".bj-dealer-hand__cards");
  const dealerTotal = app.querySelector<HTMLElement>(".bj-dealer-hand__total");
  const updateDealer = () => {
    if (!dealerCards || !dealerTotal) return;
    const ranks = [...dealerCards.querySelectorAll<HTMLElement>(".bj-card:not(.bj-card--back):not([data-pending-face])")]
      .map((card) => card.querySelector(".bj-card__rank")?.textContent ?? "")
      .filter(isBlackjackRank);
    dealerTotal.textContent = ranks.length ? formatBlackjackRanksTotal(ranks).replace("SOFT", "YUMUŞAK") : "—";
  };
  const steps = plan.steps.flatMap((step) => {
    const card = elements.get(step.cardId);
    if (!card) return [];
    card.dataset.pendingFace = "true";
    if (step.kind !== "holeReveal") card.dataset.inFlight = "true";
    const label = card.getAttribute("aria-label");
    card.setAttribute("aria-label", "Kapalı kart");
    return [{ step, card, label }];
  });
  updateDealer();
  animateBlackjackCardPlan(app, plan, speed);
  return new Promise((resolve) => {
    for (const { step, card, label } of steps) {
      // Reduced-motion disables travel, not the order in which information is revealed.
      const delay = (step.delayMs + (step.kind === "holeReveal" ? 220 : 520)) * speed;
      if (step.kind !== "holeReveal") window.setTimeout(() => { delete card.dataset.inFlight; }, step.delayMs * speed);
      window.setTimeout(() => {
        delete card.dataset.pendingFace;
        delete card.dataset.inFlight;
        if (label) card.setAttribute("aria-label", label);
        updateDealer();
        sound(step.kind === "holeReveal" ? "flip" : "card");
      }, delay);
    }
    window.setTimeout(resolve, plan.totalDurationMs * speed + 70);
  });
}

function parseSeatId(value: string | undefined): BlackjackSeatId | null {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 3 ? parsed as BlackjackSeatId : null;
}

function errorNotice(error: unknown): string {
  if (error instanceof BlackjackStaleActionError) return "Masa başka sekmede değişti. Güncellendi, hamle tekrarlanmadı.";
  const message = error instanceof Error ? error.message : "BLACKJACK_REQUEST_FAILED";
  if (message === "INSUFFICIENT_BLACKJACK_CREDITS") return "Bu hamle için bakiye yetersiz.";
  if (message === "BLACKJACK_ACTION_NOT_ALLOWED") return "Hamle artık geçerli değil. Masa güncellenmeli.";
  return "İşlem tamamlanamadı. Bağlantıyı kontrol edip yeniden deneyin.";
}

export function mountBlackjackLive(app: HTMLDivElement) {
  let state = createEmptySeatState();
  let selectedChip: BlackjackChipValue = 25;
  let snapshot: BlackjackServerSnapshot | null = null;
  let lastRenderedSnapshot: BlackjackServerSnapshot | null = null;
  let pending = false;
  let notice: string | null = null;
  let visualDelay: Promise<void> = Promise.resolve();
  const client = new BlackjackServerClient();
  const cleanupFit = observeBlackjackViewport(app);
  window.addEventListener("pagehide", cleanupFit, {once:true});
  let preferences = readPreferences();
  const audio = createTableAudio(() => preferences);
  let previousWagers: BlackjackSeatState | null = null;
  let rows: SessionRound[] = [];
  const recorded = new Set<string>();
  let started = Date.now();
  const cleanupMenu = installExperienceMenu(() => preferences, p => { preferences = p; savePreferences(p); audio.unlock(); }, () => rows, () => started, () => { rows = []; started = Date.now(); });
  window.addEventListener("pagehide", () => { cleanupMenu(); audio.close(); }, {once:true});
  const recordCompleted = () => {
    if (!snapshot) return;
    const result = completedRound(snapshot);
    if (result && !recorded.has(result.id)) { recorded.add(result.id); rows.push(result); }
  };
  const betUnlocked = () => Boolean(snapshot && !snapshot.round && !pending);
  const speed = () => preferences.speed === "fast" ? .55 : 1;


  const render = (
    previousSnapshot: BlackjackServerSnapshot | null = lastRenderedSnapshot,
    action: BlackjackServerActionName | null = null,
  ) => {
    const focused = document.activeElement;
    const focusData = focused instanceof HTMLElement && app.contains(focused)
      ? ["data-table-bet","data-chip-value","data-bet-action","data-repeat-bet"].map(k => [k,focused.getAttribute(k)] as const).find(([,v])=>v!==null)
      : null;
    renderLiveTable(app, state, selectedChip, snapshot, pending, notice, previousWagers);
    fitBlackjackViewport(app);
    if (focusData) {
      const control = [...app.querySelectorAll<HTMLButtonElement>("button")].find(b=>b.getAttribute(focusData[0])===focusData[1]&&!b.disabled);
      control?.focus({preventScroll:true});
    }
    if (!snapshot || !action) {
      lastRenderedSnapshot = snapshot;
      return;
    }

    const previousRound = publicToAnimationRound(previousSnapshot?.round ?? null);
    const nextRound = publicToAnimationRound(snapshot.round);
    const cardPlan = buildBlackjackCardAnimationPlan(
      previousRound,
      nextRound,
      action as BlackjackCardAnimationAction,
    );
    const chipPlan = buildBlackjackRoundChipAnimationPlan(
      previousRound,
      nextRound,
      action as BlackjackRoundChipAnimationAction,
      cardPlan.totalDurationMs,
    );
    lastRenderedSnapshot = snapshot;

    if (cardPlan.steps.length === 0 && chipPlan.steps.length === 0) return;
    const root = app.querySelector<HTMLElement>(".bj-root");
    if (!root) return;
    root.dataset.presenting = "true";
    const hiddenInitial = action === "deal" ? root.querySelector<HTMLElement>(".bj-dealer-hand .bj-card--back") : null;
    if (hiddenInitial) {
      hiddenInitial.style.visibility = "hidden";
      window.setTimeout(() => { hiddenInitial.style.visibility = "visible"; }, Math.max(0, cardPlan.totalDurationMs * speed() - 80));
    }
    if (snapshot.round?.phase === "complete" || cardPlan.steps.length > 0) {
      const title = root.querySelector(".bj-hud--status > strong");
      const detail = root.querySelector(".bj-hud--status > small");
      if (title) title.textContent = snapshot.round?.phase === "complete" ? "KRUPİYER OYNUYOR" : "KARTLAR AÇILIYOR";
      if (detail) detail.textContent = "Kartlar sırayla açılıyor";
      const wallet = root.querySelector("[data-bankroll-target]");
      if (wallet && previousSnapshot && snapshot.round?.phase === "complete") wallet.textContent = centsMoney(previousSnapshot.wallet.balanceCents);
    }
    const tempo = speed();
    visualDelay = Promise.all([
      presentCardPlan(app, cardPlan, tempo, audio.play),
      new Promise<void>(resolve => window.setTimeout(resolve, chipPlan.totalDurationMs * tempo + 70)),
    ]).then(() => {});
    animateBlackjackChipPlan(app, chipPlan, tempo);
    if (snapshot.round?.phase === "complete") window.setTimeout(() => audio.play("chip"), cardPlan.totalDurationMs * tempo);

  };

  client.subscribe((incoming) => {
    const previous = snapshot;
    snapshot = incoming;
    if (!pending) {
      if (previous?.roundId && previous.roundId === incoming.roundId && previous.round?.phase !== "complete") recordCompleted();
      render(previous, null);
    }
  });

  const cleanupReconnect = installBlackjackReconnectListeners(client);
  window.addEventListener("pagehide", cleanupReconnect, { once: true });

  const performServerAction = async (action: BlackjackServerActionName) => {
    if (!snapshot || pending) return;
    audio.unlock(); audio.play("button");
    notice = null;
    pending = true;
    const previous = snapshot;
    visualDelay = Promise.resolve();
    render();

    try {
      if (action === "next" && previous?.round?.phase === "complete" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const cards = [...app.querySelectorAll<HTMLElement>(".bj-felt .bj-card")];
        const deck = app.querySelector<HTMLElement>(".bj-studio-deck .bj-shoe__deck")?.getBoundingClientRect();
        if (deck && cards.length) {
          const duration = 300 * speed();
          await Promise.all(cards.map((card,i) => {
            const box = card.getBoundingClientRect();
            const zoom = Number(getComputedStyle(card.closest(".bj-fit-content")!).zoom) || 1;
            const dx = (deck.x+deck.width/2-box.x-box.width/2)/zoom, dy = (deck.y+deck.height/2-box.y-box.height/2)/zoom;
            return card.animate([{translate:"0 0",opacity:1},{translate:`${dx}px ${dy}px`,scale:".4",opacity:0}],{duration,delay:Math.min(i,10)*25*speed(),fill:"forwards",easing:"ease-in-out"}).finished.catch(()=>{});
          }));
          audio.play("card");
        }
      }
      const seats = action === "deal"
        ? state.seats
            .filter((seat) => seat.status === "betReady" && seat.bet >= snapshot!.tableMin)
            .map((seat) => ({ seatId: seat.id, wager: seat.bet }))
        : undefined;
      const dealtWagers = action === "deal" ? state : null;
      await client.action(action, seats);
      if (dealtWagers && snapshot?.roundId) {
        previousWagers = dealtWagers;
        if (previous?.shoe.shufflePending) audio.play("shuffle");
      }
      if (action === "next" && !snapshot?.round) state = emptyWagers(state);
      render(previous, action);
      await visualDelay;
      if (action !== "next") recordCompleted();
    } catch (error) {
      snapshot = client.getSnapshot() ?? snapshot;
      notice = errorNotice(error);
    } finally {
      pending = false;
      render();
    }
  };

  const placeAt = (seatId: BlackjackSeatId, chip: BlackjackChipValue, allowSit = false) => {
    if (!betUnlocked() || !snapshot) return;
    if (getTotalSeatBet(state) + chip > snapshot.wallet.balanceCents / 100) {
      notice = "Bu bahis için bakiye yetersiz."; render(); return;
    }
    if (getSeat(state,seatId).status === "empty" && !allowSit) return;
    const before = state;
    state = selectSeat(state,seatId);
    selectedChip = chip;
    state = addSeatChip(state,seatId,chip,snapshot.tableMin);
    notice = null; audio.unlock(); audio.play("chip"); render();
    animateBlackjackChipPlan(app,buildBlackjackBetChipAnimationPlan(before,state,"place",seatId),speed());
  };
  const undoAt = (id: BlackjackSeatId) => {
    if (!betUnlocked() || !snapshot || !getSeat(state,id).bet) return;
    const before=state;state=selectSeat(state,id);state=undoSeatChip(state,id,snapshot.tableMin);
    notice=null;audio.unlock();audio.play("chip");render();
    animateBlackjackChipPlan(app,buildBlackjackBetChipAnimationPlan(before,state,"undo",id),speed());
  };
  let drag: {id:number; chip:BlackjackChipValue; x:number;y:number; source:HTMLElement; ghost:HTMLElement|null} | null = null;
  let suppressClickUntil=0;
  const clearDrag=()=>{
    drag?.ghost?.remove();drag=null;app.querySelectorAll(".is-drop-target").forEach(e=>e.classList.remove("is-drop-target"));
  };
  const seatAt=(x:number,y:number)=>document.elementFromPoint(x,y)?.closest<HTMLElement>(".bj-seat[data-seat]")??null;
  app.addEventListener("pointerdown",e=>{
    if(!betUnlocked()||e.button!==0||!(e.target instanceof Element))return;
    const source=e.target.closest<HTMLElement>("[data-chip-value]");
    const chip=Number(source?.dataset.chipValue);
    if(!source||!isBlackjackChipValue(chip)||drag)return;
    audio.unlock();
    drag={id:e.pointerId,chip,x:e.clientX,y:e.clientY,source,ghost:null};
    try{source.setPointerCapture(e.pointerId);}catch{}
  });
  app.addEventListener("pointermove",e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.ghost&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8){
      drag.ghost=drag.source.cloneNode(true) as HTMLElement;
      drag.ghost.classList.add("bj-drag-chip");drag.ghost.removeAttribute("data-chip-value");drag.ghost.setAttribute("aria-hidden","true");document.body.append(drag.ghost);
    }
    if(!drag.ghost)return;
    e.preventDefault();drag.ghost.style.left=e.clientX+"px";drag.ghost.style.top=e.clientY+"px";
    app.querySelectorAll(".is-drop-target").forEach(el=>el.classList.remove("is-drop-target"));
    seatAt(e.clientX,e.clientY)?.classList.add("is-drop-target");
  });
  app.addEventListener("pointerup",e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const chip=drag.chip, moved=Boolean(drag.ghost);
    const id=parseSeatId(seatAt(e.clientX,e.clientY)?.dataset.seat);
    clearDrag();
    if(moved){suppressClickUntil=Date.now()+300;if(id)placeAt(id,chip,true);}
  });
  app.addEventListener("pointercancel",clearDrag);
  app.addEventListener("lostpointercapture",clearDrag);
  app.addEventListener("contextmenu",e=>{
    if(!betUnlocked()||!(e.target instanceof Element))return;
    const id=parseSeatId(e.target.closest<HTMLElement>(".bj-seat[data-seat]")?.dataset.seat);
    if(id){e.preventDefault();undoAt(id);}
  });
  const keyHandler=(e:KeyboardEvent)=>{
    if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||pending||document.querySelector("dialog[open]"))return;
    const t=e.target;if(t instanceof HTMLElement&&(t.matches("input,select,textarea")||t.isContentEditable))return;
    if(snapshot?.round?.phase!=="playerTurns")return;
    const action=({h:"hit",s:"stand",d:"double",p:"split"} as Record<string,string>)[e.key.toLowerCase()];
    const button=action?app.querySelector<HTMLButtonElement>('[data-server-action="'+action+'"]'):null;
    if(button&&!button.disabled){e.preventDefault();button.click();}
  };
  document.addEventListener("keydown",keyHandler);
  window.addEventListener("pagehide",()=>{clearDrag();document.removeEventListener("keydown",keyHandler);},{once:true});
  app.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (Date.now() < suppressClickUntil && event.detail > 0) return;
    audio.unlock();

    const serverAction = target.closest<HTMLElement>("[data-server-action]");
    if (serverAction) {
      if (serverAction.matches(":disabled")) return;
      const action = serverAction.dataset.serverAction as BlackjackServerActionName | undefined;
      if (action) void performServerAction(action);
      return;
    }

    if (snapshot?.round || pending || !snapshot) return;

    const repeat = target.closest<HTMLButtonElement>("[data-repeat-bet]");
    if (repeat) {
      if (!repeat.disabled) {
        const next = repeatWagers(state,previousWagers,snapshot.wallet.balanceCents/100,snapshot.tableMin);
        if (next) { state=next; notice="Önceki bahisler yerleştirildi. Kart dağıtmayı sen başlat."; audio.play("chip"); render(); }
      }
      return;
    }
    const tableBet = target.closest<HTMLElement>("[data-table-bet]");
    if (tableBet) { const id=parseSeatId(tableBet.dataset.tableBet); if(id)placeAt(id,selectedChip); return; }
    const chipControl = target.closest<HTMLElement>("[data-chip-value]");
    if (chipControl) {
      const value = Number(chipControl.dataset.chipValue);
      if (isBlackjackChipValue(value)) {
        selectedChip = value;
        audio.play("button");
        notice = null;
        render();
      }
      return;
    }

    const betAction = target.closest<HTMLElement>("[data-bet-action]");
    if (betAction && state.selectedSeatId) {
      if (betAction.matches(":disabled")) return;
      const seatId = state.selectedSeatId;
      const previous = state;
      let animationAction: BlackjackBetChipAnimationAction;
      switch (betAction.dataset.betAction) {
        case "place":
          placeAt(seatId, selectedChip);
          return;
        case "undo":
          undoAt(seatId);
          return;
        case "double":
          state = doubleSeatBet(state, seatId, snapshot.tableMin);
          animationAction = "x2";
          break;
        case "clear":
          state = clearSeatBet(state, seatId);
          animationAction = "clear";
          break;
        default:
          return;
      }
      notice = null;
      audio.play("chip");
      render();
      const chipPlan = buildBlackjackBetChipAnimationPlan(previous, state, animationAction, seatId);
      if (chipPlan.steps.length > 0) window.requestAnimationFrame(() => animateBlackjackChipPlan(app, chipPlan, speed()));
      return;
    }

    const mobileSeat = target.closest<HTMLElement>("[data-mobile-seat]");
    if (mobileSeat) {
      const seatId = parseSeatId(mobileSeat.dataset.mobileSeat);
      if (!seatId) return;
      state = getSeat(state, seatId).status === "empty" ? sitAtSeat(state, seatId) : selectSeat(state, seatId);
      notice = null;
      render();
      return;
    }

    const seatAction = target.closest<HTMLElement>("[data-seat-action]");
    if (!seatAction) return;
    const seatId = parseSeatId(seatAction.dataset.seatId);
    if (!seatId) return;
    switch (seatAction.dataset.seatAction) {
      case "sit": state = sitAtSeat(state, seatId); break;
      case "select": state = selectSeat(state, seatId); break;
      case "leave": state = leaveSeat(state, seatId); break;
      default: return;
    }
    notice = null;
    render();
  });

  render();
  void client.connect().catch((error) => {
    notice = `BAĞLANTI HATASI · ${errorNotice(error)}`;
    render();
  });
}
