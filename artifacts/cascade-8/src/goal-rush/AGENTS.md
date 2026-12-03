# Goal Rush 1000 — development
Canonical project: hazardyk27-sudo/bok; feature/goal-rush; central preview integration branch integration/goal-rush-bootstrap.
Current milestones:
- Virtual-only preview wallet route: server-authoritative complete rounds with locked shared_wallets row, persisted per-session idempotency, bounded denomination list, no bonus purchases or free-money test button. Explicit GOAL_RUSH_PREVIEW_WALLET=true gate and refusal when USE_SUPABASE_DATABASE=true. Additive preview schema only. Production wallet recovery/migration integration remains pending.
- Real column-specific gravity/refill animation, fixed cell multiplier backgrounds, integer-cents payout display and per-cluster calculation; seven verified crest assets. Reference source: https://chr-cdn.pragmaticplay.fun/2024/01/Sugar-Rush-1000.pdf pages 11–16; original reel distribution not published, provisional uniform club sampler with 1.2% per eligible draw scatter. No certified RTP; no public deployment.
- Original game screenshots and documented controls reviewed, not full trailer playback. Existing Slot's GameConfig and settlement patterns used for UI pacing and common virtual-wallet design.

- Visual-only revision based on the actually deployed preview (1b300168). Navy native Slot reference, Phaser canvas renderer with persistent survivor objects and separate fixed cell graphics, compact HUD/deck. No math, API, wallet or schema changes. Pending math branch remains separate.

- Native Slot animation reference: GameScene.ts animateDrop/animateCascade/highlightCells/burstCells and GameConfig.ts ANIMATION. Ported per-column driver, Back.easeOut entry, Cubic.easeInOut survivor movement, 820/380/560ms base timings, 340ms highlight, 330ms expansion burst, pooled club-colored rings/particles, watchdog completion. Presentation only.

- Goal Rush distinct motion: opaque off-board entrance, accelerating fall and bounded rebound; synchronized survivor/incoming columns prevent crossings; amber rings and club-color fragments with compact pulse/shrink; preserve final sprites. No math or wallet changes.

- Premium presentation pass: reference Sugar Rush 1000 official overview screenshots (pages 5, 8, 9, 11, 16) reviewed; original stadium artwork, framed board, desktop actual match ledger, mobile compact layout, visual motion setting and crest paytable. No odds, bonus purchase, autoplay, wallet or backend changes. Reference animation video not played.

- Sound cues synthesized locally; mute; 1.8x animation-only turbo; bounded opt-in 5-round auto with stop on hidden tab/error/insufficient credits; purchase confirmation, server price 100x virtual stake, 10 bonus spins with existing settlement/idempotency. Preview only, no calibrated RTP claim. Purchase disabled if server capability missing. No production deployment.

- Four-symbol cluster rule; provisional 4-symbol payouts half of 5-symbol payouts rounded down, old 5+ values unchanged. Persistent choice on first bonus entry: +5 spins or base count with all cells 2x. Purchased bonus uses 10 base spins; no extra charge for choice. Full payout settled once after choice under wallet lock. New original synthesized sound palette; explicit net result and bonus/large-win dialogs. RTP uncalibrated; preview only.

- Stadium art pass: locally generated high-resolution beveled medallion textures from existing club artwork, cached cell textures, revised motion curve/shorter delays, layered burst flash, cohesive cabinet and stadium SVG, accessible dialog motion. Presentation only; no math/wallet/API changes.

- Cell layout pass: each medallion occupies an upper fixed compartment and multiplier occupies a bounded lower plaque, with size adjustment for 1024x; all drop/refill destinations use the same offset. Payment formula remains in TUMBLE WIN/report instead of covering the board. Presentation only.

- Centering correction: full-size centered medallions with trimmed transparent source margins, thin metallic rims, no circular clipping; centered multiplier text without bottom plaque. Visual-only revision; preserve concurrent Blackjack preview assets.

- Render cell multiplier text between tile and opaque medallion layers (not over logos). Restore bounded cluster payout formula label during highlight, burst and empty-cell pause; clear on refill. No math changes.

- Slow normal animation pacing: 340ms exit, 790ms+ entrance, 500ms+66ms per hole refill, 340ms highlight plus 320ms formula hold, 460ms burst, 300ms empty-cell pause and 330ms settled hold. Keep 1.8x turbo, reduced motion, skip, rules and wallet unchanged. Preview only.

- Versioned virtual-credit odds experiment: fixed normal [10,11,12,13,15,18,21], extra [10,10,11,13,15,19,22], boost [11,12,13,14,15,16,19] club weights in CLUBS order; eligible cup 75/10000 normal, 30/10000 bonus. Original paytable, cost and choices unchanged. Disclose profiles in rules; pending legacy bonuses keep legacy draw. No player-dependent odds. Preview only; sampled estimates are not certified RTP.

- Cluster payout label now changes from base × multiplier to actual settled cash amount at the same position after burst; holds 650ms normal speed before refill/cap snapshot. Uses existing rounded and capped per-cluster settlement value, including cumulative rounding. No odds or wallet changes.

- V2 pair experiment: one uniformly selected column per spin, 85% copy branch normal / 50% bonus for a singleton below, all columns third-repeat weight quartered. Fixed through refill; original paytable, cups, wallet, and legacy V1 pending bonus distribution preserved. Auto menu matches Slot counts 10/25/50/100/250/500, displays max virtual spend, stops after current round, never resumes automatically after bonus/hidden tab/error. Preview only; estimates not certified RTP.

- V3 (preview only): normal, extra and boost use identical 85% pair-copy branch and existing quarter-weight third-repeat rule; single random column remains unchanged. V2 pending bonuses retain their original 50% bonus branch. No paytable changes; RTP requires recalibration.

- V4_FOUR75: four-symbol tier only is 75% of five-symbol tier, rounded to nearest 0.01x. Both normal and bonus use new tier for new rounds; old pending rounds retain previous tier and draw profile. No other odds or payout changes. Virtual-credit preview only; RTP not recalibrated.

- V5_FIVE_UP: increase 5-symbol tier by 20%, rounded and capped 0.01x below 6-symbol tier; recompute 4-symbol tier at 75% of revised 5-tier. Higher tiers and all draw rules unchanged. V4 pending bonuses retain V4 paytable. Preview only, RTP not yet recalibrated.

- Match Report: keep the eight largest revealed cluster payments of the current round, sorted descending by actual credited cents (including multiplier, rounding and cap); stable order for equal amounts. Reset on new round. No math changes.

- Visual burst: real medal textures split into six pre-rendered angular fragments, short impact flash/ring and radial debris. Normal burst nominal 460ms -> 414ms (10% shorter); turbo nominal duration, drop/refill, payout labels and math unchanged. Instant/skip bypass effects.
