# Goal Rush 1000 — development
Canonical project: hazardyk27-sudo/bok; feature/goal-rush; central preview integration branch integration/goal-rush-bootstrap.
Current milestones:
- Virtual-only preview wallet route: server-authoritative complete rounds with locked shared_wallets row, persisted per-session idempotency, bounded denomination list, no bonus purchases or free-money test button. Explicit GOAL_RUSH_PREVIEW_WALLET=true gate and refusal when USE_SUPABASE_DATABASE=true. Additive preview schema only. Production wallet recovery/migration integration remains pending.
- Real column-specific gravity/refill animation, fixed cell multiplier backgrounds, integer-cents payout display and per-cluster calculation; seven verified crest assets. Reference source: https://chr-cdn.pragmaticplay.fun/2024/01/Sugar-Rush-1000.pdf pages 11–16; original reel distribution not published, provisional uniform club sampler with 1.2% per eligible draw scatter. No certified RTP; no public deployment.
- Original game screenshots and documented controls reviewed, not full trailer playback. Existing Slot's GameConfig and settlement patterns used for UI pacing and common virtual-wallet design.

- v2: previous virtual return measured ~25.36% across 100k seeded rounds. New fixed weights [22,14,13,13,13,13,12], eligible cup 12/1000; no player-specific controls. Initial candidate sample 94.66% with high uncertainty; not certified original RTP. Three independent board layers, column gravity, burst particles and enlarged field. Preview only.

- Independent holdout: 500,000 rounds, seed xorshift32 0x5871bc93, fixed v2 distribution, $1 virtual stake: observed RTP 91.01415%, approximate standard error 2.84234 percentage points, 95% normal interval 85.44–96.59%; hit 33.8288%, bonus 1.6858%, base multiple tumbles 5.1838%, rounds with multiplier win 1.1184%; no simulation errors. This is a sampled estimate, not certification or exact original odds. Preview only.
