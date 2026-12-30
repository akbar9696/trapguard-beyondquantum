# TrapGuard — BEYONDQUANTUM

**Check the offer before you sign or pay.**

TrapGuard is an AI-agent-style money-trap detector: paste an offer, checkout
text, subscription pitch, or wallet prompt and get a traffic-light verdict
(APPROVE / HOLD / BLOCK) with the exact evidence quoted from your own text,
a plain-language explanation of each warning, and the true cost over time.

- **Live demo:** https://akbar9696.github.io/trapguard-beyondquantum/
- **Hackathon project:** https://hackathon.parano1d.org/projects/trapguard-c64b270b (Finance track, Accepted)

## What it detects (12 deterministic signals)

Promised-return multiples ("send 500, get 1000"), unlock/advance fees,
seed-phrase asks, unlimited wallet approvals, fake urgency, drip fees named
away from the headline price, auto-renewals, card-required free trials,
pre-checked add-ons, inflated anchor prices, vague totals, gift-card /
irreversible-payment demands — plus a headline-vs-largest-number price-gap
check. Recurring prices are expanded to monthly / yearly / 3-year true cost.

## Why deterministic first

A verdict you act on must be reproducible. Every warning quotes the evidence
and names the rule that fired; there is no black box between the offer text
and the score. An LLM explanation layer can sit on top, but the checks
themselves are auditable code with tests.

## Parano1d angle

TrapGuard never asks users to connect funds or sign to get a verdict — that
is the point. Saved trap reports are designed to be tied to the Parano1d
builder-wallet address as identity (who checked what, when), without moving
any NOID. The public MVP stores reports in the browser; wallet-identity
anchoring is the next step during the Jan 1–14 build window.

## Run it

No build step, no dependencies, no API keys.

```bash
# open the demo
open index.html            # or serve: python3 -m http.server

# run the test suite (Node >= 18)
node test/test.js          # 8/8 tests
```

Sample verdicts: Giveaway trap → BLOCK 100 · Zombie subscription → BLOCK 85 ·
Risky approval → HOLD 55 · Honest invoice → APPROVE 0.

## Honest scope

Real and working: the scoring engine, evidence extraction, true-cost math,
sample cases, local report saving, full test suite. Not yet: OCR/screenshot
input, LLM explanations, on-chain report anchoring. Those are build-window
items, labelled as such — nothing here pretends to be live that is not.

MIT licensed. Built by Akbar Maulana (Trap Proof).
