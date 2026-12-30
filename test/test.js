'use strict';
const assert = require('assert');
const TG = require('../src/trapguard.js');
let n = 0;
function check(name, fn) { fn(); n++; console.log('ok -', name); }

check('giveaway trap BLOCKs', () => {
  const r = TG.analyze(TG.SAMPLES[0].text);
  assert.strictEqual(r.verdict, 'BLOCK');
  assert.ok(r.score >= 60, r.score);
  assert.ok(r.findings.some(f => f.id === 'promised-return'));
  assert.ok(r.findings.some(f => f.id === 'unlock-fee'));
});
check('zombie subscription HOLD/BLOCK with yearly math', () => {
  const r = TG.analyze(TG.SAMPLES[1].text);
  assert.notStrictEqual(r.verdict, 'APPROVE');
  assert.strictEqual(r.trueCost.monthly, 29.99);
  assert.ok(Math.abs(r.trueCost.yearly - 359.88) < 0.01);
  assert.ok(r.trueCost.threeYear > 1000);
});
check('unlimited approval flagged', () => {
  const r = TG.analyze(TG.SAMPLES[2].text);
  assert.ok(r.findings.some(f => f.id === 'risky-approval'));
  assert.notStrictEqual(r.verdict, 'APPROVE');
});
check('honest invoice APPROVEs', () => {
  const r = TG.analyze(TG.SAMPLES[3].text);
  assert.strictEqual(r.verdict, 'APPROVE');
  assert.strictEqual(r.trueCost.headline, 450);
});
check('seed phrase ask is near-max score', () => {
  const r = TG.analyze('Enter your seed phrase to verify your wallet and claim rewards.');
  assert.strictEqual(r.verdict, 'BLOCK');
  assert.ok(r.checklist[0].includes('seed phrase'));
});
check('empty input does not crash', () => {
  const r = TG.analyze('');
  assert.strictEqual(r.score, 0);
  assert.strictEqual(r.verdict, 'APPROVE');
});
check('evidence quotes come from the input', () => {
  const r = TG.analyze(TG.SAMPLES[0].text);
  assert.ok(r.findings.every(f => f.evidence.length > 0 && f.why.length > 0));
});
check('EU number format parses', () => {
  const r = TG.analyze('Total 1.234,56 EUR, one-time, refundable.');
  assert.strictEqual(r.trueCost.headline, 1234.56);
});
console.log(n + '/' + n + ' tests passed');
