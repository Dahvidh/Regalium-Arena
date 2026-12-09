# Regalium Arena — Secure Reward Service Design

**Status:** design baseline only. No automated reward endpoint or signing key is implemented by this document.

## Why the current browser flow cannot pay production rewards

The current Arena runs movement, enemy positions, hit detection, score, health, timer, and mission completion in the browser. A user controls that runtime and can alter those values with developer tools or a modified client. A browser-side `completed` flag, score, screenshot, transaction, or signed client payload is not proof that a mission was legitimately played.

The connected-wallet `rewardUser()` panel is retained strictly as an operator-driven Polygon Amoy integration test. Do not use it as the production reward pipeline.

## Required trust boundaries

1. **Browser:** untrusted input and presentation only. It may send player controls, but never decides score, kills, elapsed time, mission success, reward amount, or payout eligibility.
2. **Game API:** owns session state and validates every input against an authoritative simulation. It computes the result and reward from server-owned rules.
3. **Database:** durable source of truth for sessions, consumed nonces, result records, reward claims, and transaction outbox. Uniqueness constraints provide replay/idempotency protection across concurrent requests and serverless instances.
4. **Reward worker:** the only component permitted to use the operator signing credential. It submits an already-validated, database-approved reward and records the transaction hash/receipt.
5. **GameStore contract:** final on-chain enforcement for `GAME_OPERATOR_ROLE`, player/global daily caps, pause state, outstanding liabilities, and available reserve.

Never place a private key, seed phrase, signer credential, or privileged RPC secret in Vite `VITE_*` variables or browser bundles.

## Session and result lifecycle

`CREATED → ACTIVE → SUBMITTED → VERIFIED → QUEUED → PAID`

Terminal alternatives: `REJECTED`, `EXPIRED`, `FAILED_RETRYABLE`, `FAILED_FINAL`.

- Create a session only after the player proves wallet ownership with a short-lived, single-use EIP-4361-style message containing the expected domain, URI, chain ID, nonce, issued-at, and expiration.
- Generate a cryptographically random session ID and nonce on the server. Persist the nonce with a unique constraint, player address, game/rules version, seed, creation time, and expiry.
- The server, not the browser, chooses the mission seed and rules version.
- Accept bounded control/input frames with monotonic sequence numbers and server receipt timestamps. Reject duplicate, out-of-order, oversized, late, or impossible inputs.
- Run the same deterministic simulation on the server. Server state determines movement, collision, enemy state, health, remaining time, kills, score, and completion. Client snapshots are display hints only.
- On completion, atomically consume the session and persist the server-computed result. A unique constraint on session ID and a unique payout idempotency key prevent replay and duplicate claims.
- Compute reward from a versioned server-side policy. Enforce per-player, per-day, global, per-day, and reserve budgets in a serializable database transaction, then re-check the GameStore's on-chain limits/reserve before submission.
- Queue the payout in a transactional outbox. A worker submits it from the isolated operator account, waits for the required receipt/finality policy, and stores the transaction hash and status.
- Retries reuse the same claim/outbox record; they must never create a second reward for the same verified result.

## API shape (proposed; not implemented yet)

- `POST /api/game/sessions`: wallet challenge verification; returns a session ID, expiry, and server-issued game configuration.
- `POST /api/game/sessions/:id/inputs`: accepts sequenced control frames; returns authoritative state needed to render the game.
- `POST /api/game/sessions/:id/finish`: requests finalization; server calculates the result and creates at most one claim.
- `GET /api/game/sessions/:id`: returns the authenticated player's session/result state, never privileged signer details.
- `GET /api/game/rewards/:claimId`: returns claim and transaction status for its owning player.

Do not add a public endpoint that accepts `{ wallet, score, completed, amount }` and signs a reward. That would merely automate the current client-trust flaw.

## Minimum persistent records

- **game_sessions:** session ID, player address, nonce hash, issued/expiry timestamps, seed, rules version, lifecycle status, last accepted input sequence.
- **game_inputs** (or compact replay log): session ID, sequence, server receipt time, validated input frame. Retain enough data to reproduce and investigate results.
- **game_results:** unique session ID, computed score/kills/time/terminal state, simulation version, verification status, result digest.
- **reward_claims:** unique result/session ID, player, policy version, calculated amount, status, idempotency key.
- **reward_outbox:** unique claim ID, retry count, transaction nonce/hash, receipt status, last error. Outbox writes must be in the same DB transaction as claim creation.

Store wallet addresses normalized; never store raw wallet signatures longer than needed to verify them. Hash session nonces at rest where practical.

## Anti-cheat and abuse controls

- Authoritative simulation must be deterministic and versioned; test it against known input/replay fixtures.
- Validate input cadence, bounds, legal state transitions, collision rules, mission duration, and impossible movement/fire rates.
- Apply per-wallet, per-IP, and global session creation/input rate limits.
- Expire abandoned sessions; cap concurrent active sessions per wallet.
- Detect repeated identical input traces, implausible completion times, automation patterns, and multi-account farming. Detection can trigger review, but must not silently rewrite authoritative outcomes.
- Keep an auditable event trail for session creation, verification, rejection, reward calculation, operator submission, and settlement.
- Add a global service kill switch and stop issuing claims if the database, simulation version, RPC, or contract configuration is unhealthy.
- Do not promise fixed USD earnings. Reward policy must be budget-based and explicitly versioned; RGLM market price is not guaranteed.

## Deployment/security requirements

- Keep the Vite frontend and server API in separate trust domains even if deployed in one repository.
- Use a durable transactional database. An in-memory map, process-local cache, or serverless instance memory is not replay protection.
- Keep the operator key in a managed secret store/KMS/HSM-backed signer where available. Restrict the account to the required GameStore role and use a dedicated hot-wallet balance limit.
- Use a dedicated RPC endpoint with timeouts, chain ID checks, contract address allowlisting, and transaction monitoring.
- Configure production secrets only in server-side Vercel environment settings. No secret values belong in source control or client environment variables.
- Verify contract proxy address, implementation, access controller, operator role, pause state, daily caps, and uncommitted reserve before enabling payouts.
- Do not enable mainnet payouts until the simulation, persistence, worker, contract integration, monitoring, and independent security review have passed.

## Implementation gates

1. Select and provision the durable database for Regalium Arena (not an in-memory store).
2. Extract the current gameplay rules into a deterministic simulation module and create replay fixtures.
3. Implement and test the server session/input/result API against that simulation.
4. Add database constraints, transactional claim/outbox processing, and concurrency/replay tests.
5. Add an isolated operator worker and contract integration tests on Amoy.
6. Run adversarial tests, load tests, failure/retry tests, and an independent security review.
7. Only then replace the manual testnet operator flow with server-verified rewards.

## Current limitations

- This design is not a deployed backend and does not issue or sign rewards.
- The existing game is not yet server-authoritative.
- No durable database has been selected or provisioned for Arena.
- No production signer, RPC secret, or payout worker has been configured.
- No production reward amount or guaranteed USD return is promised.
