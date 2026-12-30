// TrapGuard — deterministic money-trap detector.
// Paste an offer, checkout text, or wallet prompt. Get a traffic-light
// verdict with evidence quotes and the true cost over time.
// No wallet connection, no signing, no funds move to get a verdict.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TrapGuard = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MONEY = /(?:[$€£]|USD|EUR|IDR|Rp\.?)\s?([\d][\d.,]*)|([\d][\d.,]*)\s?(?:USD|EUR|IDR)\b/gi;

  function parseAmount(raw) {
    var s = String(raw).replace(/\s/g, '');
    // 1.234,56 (EU) vs 1,234.56 (US) vs 12.99
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  function amounts(text) {
    var out = [], m;
    MONEY.lastIndex = 0;
    while ((m = MONEY.exec(text)) !== null) {
      var v = parseAmount(m[1] || m[2]);
      if (v !== null) out.push({ value: v, raw: m[0], index: m.index });
    }
    return out;
  }

  function quote(text, index, len) {
    var start = Math.max(0, index - 40), end = Math.min(text.length, index + (len || 40) + 40);
    return text.slice(start, end).replace(/\s+/g, ' ').trim();
  }

  var RULES = [
    { id: 'promised-return', weight: 45, label: 'Promised return multiple',
      re: /(send|pay|deposit|invest)\b[^.]{0,60}\b(get|receive|earn|double|triple|guaranteed)\b|double your|guaranteed (return|profit|income)|\d+\s?x your money/i,
      why: 'Nobody can guarantee a return. "Send X, get more back" is the oldest money trap there is.' },
    { id: 'fake-urgency', weight: 20, label: 'Fake urgency / pressure',
      re: /act now|only \d+ (left|spots|seats)|offer expires|limited time|hurry|last chance|price goes up (in|tonight)|countdown/i,
      why: 'Pressure exists to stop you checking. A real offer survives a night of sleep.' },
    { id: 'hidden-fee', weight: 25, label: 'Fee mentioned away from the headline price',
      re: /(service|processing|convenience|booking|resort|facility|handling|platform|checkout|transaction) fee|plus tax(es)? and fees|fees apply|additional charges/i,
      why: 'Fees named in small print are not in the headline price. The real total is higher.' },
    { id: 'auto-renew', weight: 25, label: 'Auto-renewing charge',
      re: /auto[- ]?renew|renews? (automatically|at)|recurring (charge|billing|payment)|subscription (renews|continues)|billed (monthly|yearly|annually) (after|until)/i,
      why: 'This keeps charging until you cancel. One payment becomes a standing drain.' },
    { id: 'free-trial-trap', weight: 20, label: 'Free trial that needs a card',
      re: /free trial[^.]{0,80}(card|payment|billing)|card required[^.]{0,40}trial|trial[^.]{0,60}then \$|cancel anytime[^.]{0,60}(charge|billed)/i,
      why: 'A trial that needs a card is a subscription wearing a costume. Forget once, pay full price.' },
    { id: 'risky-approval', weight: 35, label: 'Risky wallet approval scope',
      re: /unlimited (approval|allowance|spending)|approve (all|unlimited|max)|setApprovalForAll|permit2|spending cap[: ]*(unlimited|max|∞)|allow this (site|contract) to spend/i,
      why: 'An unlimited approval lets a contract move your tokens later, without asking again.' },
    { id: 'seed-ask', weight: 60, label: 'Asks for seed phrase / private key',
      re: /seed phrase|recovery phrase|private key|mnemonic/i,
      why: 'No legitimate service ever needs your seed phrase. Whoever has it owns the wallet.' },
    { id: 'unlock-fee', weight: 35, label: 'Pay to unlock your own money',
      re: /(unlock|release|withdrawal|activation|verification) fee|pay[^.]{0,40}to (unlock|release|withdraw|claim)|deposit[^.]{0,40}to withdraw/i,
      why: 'Paying a fee to release "your" money is advance-fee fraud. The money behind it does not exist.' },
    { id: 'gift-card', weight: 30, label: 'Gift-card / irreversible payment',
      re: /gift card|pay with (crypto|bitcoin|usdt) only|wire transfer only|no refunds?|all sales final|non[- ]refundable/i,
      why: 'Irreversible payment rails remove your chargeback. Scammers insist on them for a reason.' },
    { id: 'prechecked-addon', weight: 15, label: 'Pre-checked add-on / upsell',
      re: /add (protection|insurance|warranty|priority)[^.]{0,40}(selected|included|added)|pre[- ]?selected|we added|recommended add[- ]?on/i,
      why: 'Add-ons ticked for you are priced to be missed at checkout.' },
    { id: 'price-anchor', weight: 10, label: 'Inflated anchor price',
      re: /(was|regular price|msrp|value)[: ]*[$€£][\d.,]+[^.]{0,40}(now|today|only)|\d{2,3}% off/i,
      why: 'A huge discount off a price nobody paid is theatre, not savings.' },
    { id: 'vague-total', weight: 15, label: 'No clear total price',
      re: /starting (at|from)|as low as|from \$[\d.,]+\s?\/|prices? (may|can) (vary|change)|final price (at|shown at) checkout/i,
      why: 'If the total only appears at the last step, the first number was bait.' }
  ];

  function analyze(text, opts) {
    opts = opts || {};
    var input = String(text || '');
    var findings = [], score = 0;
    RULES.forEach(function (rule) {
      var m = rule.re.exec(input);
      if (m) {
        score += rule.weight;
        findings.push({ id: rule.id, label: rule.label, weight: rule.weight,
          evidence: quote(input, m.index, m[0].length), why: rule.why });
      }
    });

    var found = amounts(input);
    var headline = found.length ? Math.min.apply(null, found.map(function (a) { return a.value; })) : null;
    var largest = found.length ? Math.max.apply(null, found.map(function (a) { return a.value; })) : null;

    // Recurring math: $X/month or $X/year found in text
    var monthly = null, yearly = null, rm;
    if ((rm = /[$€£]\s?([\d][\d.,]*)\s*(?:\/|per\s+)(month|mo\b)/i.exec(input))) monthly = parseAmount(rm[1]);
    if ((rm = /[$€£]\s?([\d][\d.,]*)\s*(?:\/|per\s+)(year|yr|annum)/i.exec(input))) yearly = parseAmount(rm[1]);
    if (monthly && !yearly) yearly = monthly * 12;
    if (yearly && !monthly) monthly = yearly / 12;

    var trueCost = {
      headline: headline,
      largestMentioned: largest,
      monthly: monthly, yearly: yearly,
      threeYear: yearly ? Math.round(yearly * 3 * 100) / 100 : null
    };
    if (headline && largest && largest > headline * 1.5) {
      score += 15;
      findings.push({ id: 'price-gap', label: 'Small headline, much bigger number inside', weight: 15,
        evidence: 'Headline-sized amount ' + headline + ' vs largest amount ' + largest,
        why: 'The number that sells it is not the number you end up paying.' });
    }

    score = Math.min(100, score);
    var verdict = score >= 60 ? 'BLOCK' : score >= 30 ? 'HOLD' : 'APPROVE';
    var light = verdict === 'BLOCK' ? 'red' : verdict === 'HOLD' ? 'amber' : 'green';

    var checklist = [
      'What is the full total, including every fee and tax?',
      'Does it renew or charge again automatically? How do I cancel?',
      'What exactly am I approving, and can I revoke it?',
      'Can I sleep on it and still get this price tomorrow?'
    ];
    if (findings.some(function (f) { return f.id === 'risky-approval' || f.id === 'seed-ask'; }))
      checklist.unshift('Never enter a seed phrase anywhere. Revoke old approvals after use.');

    return {
      verdict: verdict, light: light, score: score,
      findings: findings.sort(function (a, b) { return b.weight - a.weight; }),
      trueCost: trueCost, checklist: checklist,
      summary: verdict === 'BLOCK'
        ? 'Do not sign or pay. ' + findings.length + ' trap signal(s) found.'
        : verdict === 'HOLD'
          ? 'Cooling-off: check the evidence below before paying.'
          : 'No strong trap signals found. Still confirm the total before paying.'
    };
  }

  var SAMPLES = [
    { name: 'Giveaway trap', text: 'Send 500 USDT and get 1000 USDT back, guaranteed return! Act now, only 3 spots left. Pay the unlock fee to claim your prize.' },
    { name: 'Zombie subscription', text: 'Start your free trial today, card required. Then $29.99/month, auto-renews at $359.88/year until cancelled. Cancel anytime. Service fee applies.' },
    { name: 'Risky approval', text: 'Connect wallet and approve unlimited spending so the contract can swap for you. Permit2 signature required. Limited time offer expires soon.' },
    { name: 'Honest invoice', text: 'Invoice: website design, total $450 including tax. One-time payment, no subscription, 14-day refund policy. Pay when the work is delivered.' }
  ];

  return { analyze: analyze, SAMPLES: SAMPLES, RULES: RULES.map(function (r) { return r.id; }) };
});
