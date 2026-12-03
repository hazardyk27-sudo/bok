import {
  evaluateBlackjackHand,
  type BlackjackCard,
  type BlackjackRank,
} from "./blackjackCore";

/**
 * Canonical table rules for OYUN Blackjack.
 *
 * Blackjack has table/casino variations, so this manifest deliberately fixes
 * one coherent ruleset instead of relying on ambiguous "standard" defaults.
 * The selected profile is a six-deck hole-card game with H17 and NO PEEK:
 * the dealer's hole card exists from the initial deal but is not revealed or
 * acted on until every playable player hand has finished.
 */
export const BLACKJACK_CANONICAL_RULES = {
  profile: "6-DECK HOLE-CARD NO-PEEK H17",
  deckCount: 6,
  dealerHoleCard: true,
  dealerPeeksForBlackjack: false,
  dealerHitsSoft17: true,
  blackjackProfitPayout: 1.5,
  blackjackTotalReturnMultiplier: 2.5,
  normalWinProfitPayout: 1,
  normalWinTotalReturnMultiplier: 2,
  pushTotalReturnMultiplier: 1,
  insuranceOfferedOnDealerAce: true,
  insuranceStakeFraction: 0.5,
  insuranceProfitPayout: 2,
  doubleOnAnyInitialTwoCards: true,
  doubleAfterSplit: true,
  splitEqualValueCards: true,
  maxHandsPerSeat: 4,
  resplitAces: true,
  hitSplitAces: false,
  splitTwentyOneIsNaturalBlackjack: false,
  surrender: false,
  cutCardPenetration: 0.75,
} as const;

const VALID_RANKS = new Set<BlackjackRank>([
  "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K",
]);

export function isBlackjackRank(value: string): value is BlackjackRank {
  return VALID_RANKS.has(value as BlackjackRank);
}

/**
 * Display the actual comparison value of the hand. A soft hand uses the highest
 * non-busting total; the SOFT label communicates that an Ace is currently 11
 * and can fall back to 1 if a later draw would otherwise bust the hand.
 */
export function formatBlackjackHandTotal(cards: readonly BlackjackCard[]): string {
  const value = evaluateBlackjackHand(cards);
  if (value.soft && !value.bust) {
    return `${value.total} · SOFT`;
  }
  return String(value.total);
}

export function formatBlackjackRanksTotal(ranks: readonly BlackjackRank[]): string {
  const cards: BlackjackCard[] = ranks.map((rank, index) => ({
    id: `display-${index}`,
    suit: "spades",
    rank,
    deck: 0,
  }));
  return formatBlackjackHandTotal(cards);
}

export const BLACKJACK_RULES_DISCLOSURE = [
  "6 deste; kapalı kart dağıtılır, krupiyer önceden bakmaz.",
  "As, el yanmadığı sürece 11; aksi halde 1 sayılır.",
  "Krupiyer yumuşak 17’de kart çeker; sert 17 ve üzeri ile yumuşak 18 ve üzerinde durur.",
  "Krupiyer tüm oyuncu elleri bitince kapalı kartını açar.",
  "İlk iki kart as ve 10 değerindeyse Blackjack 3:2 öder.",
  "Normal kazanç 1:1; beraberlikte bahis iade edilir.",
  "İlk iki kartta iki kat; tek kart çekilir. Bölmeden sonra iki kat mümkündür.",
  "Aynı değerli kartlar bölünebilir; koltuk başına en fazla 4 el.",
  "Bölünen aslara birer kart verilir. Yeniden iki as oluşursa, koltuk başına 4 el sınırına kadar tekrar bölünebilir; kart çekme ve iki kat yoktur.",
  "Bölme veya kart çekme sonrası 21, normal kazançtır.",
  "Sigorta yalnızca krupiyerde as varsa, bahsin yarısı; 2:1 öder.",
  "Teslim olma seçeneği yoktur.",
] as const;
