(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.auPaygNetCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const LAW_META = Object.freeze({
    ruleSetId: 'au-ato-payg-2026-27',
    region: 'AU',
    taxYear: 2026,
    effectiveFrom: '2026-07-01',
    effectiveTo: '2027-06-30',
    reviewDue: '2027-06-30',
    authority: 'Australian Taxation Office (ATO) — Income Tax Rates Act 1986 (2026–27 Resident Tax Rates, 2% Medicare Levy & 12% Superannuation Guarantee)',
    officialUrl: 'https://www.ato.gov.au/tax-rates-and-codes/tax-rates-australian-residents',
    currency: 'AUD',
    timeZone: 'Australia/Sydney'
  });

  const STORAGE_KEYS = Object.freeze({
    stateV2: 'au-payg-net-state-v2',
    mirrorV2: 'au-payg-net-mirror-v2',
    optIn: 'au-payg-net-optin-v2',
    optInGen: 'au-payg-net-optingen-v2',
    lang: 'au-payg-net-lang-v1'
  });

  const MIN_SALARY_CENTS = 0n;
  const MAX_SALARY_CENTS = 100000000n; // A$1,000,000.00
  const T1_CENTS = 1820000n;   // A$18,200.00
  const T2_CENTS = 4500000n;   // A$45,000.00
  const T3_CENTS = 13500000n;  // A$135,000.00
  const T4_CENTS = 19000000n;  // A$190,000.00
  const BASE_T2_CENTS = 402000n;   // A$4,020.00
  const BASE_T3_CENTS = 3102000n;  // A$31,020.00
  const BASE_T4_CENTS = 5137000n;  // A$51,370.00
  const MED_LOW_CENTS = 2722200n;  // A$27,222.00
  const MED_HIGH_CENTS = 3402700n; // A$34,027.00

  const VALID_YES_NO = new Set(['no', 'yes']);
  const MONEY_RE = /^\d+(?:\.\d{1,2})?$/;

  const DEFAULTS = Object.freeze({
    annualSalaryAud: '100000.00',
    includesSuper: 'no'
  });

  const PRESETS = Object.freeze({
    base60k: Object.freeze({ annualSalaryAud: '60000.00', includesSuper: 'no' }),
    base100k: Object.freeze({ ...DEFAULTS }),
    pkg112k: Object.freeze({ annualSalaryAud: '112000.00', includesSuper: 'yes' }),
    base190k: Object.freeze({ annualSalaryAud: '190000.00', includesSuper: 'no' })
  });

  function divRoundHalfUp(num, den) {
    if (num < 0n) return -divRoundHalfUp(-num, den);
    return (num + (den / 2n)) / den;
  }

  function parseExactMoneyCents(raw, minCents = MIN_SALARY_CENTS, maxCents = MAX_SALARY_CENTS) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw) || raw < 0) return null;
      raw = String(raw);
    }
    if (typeof raw !== 'string') return null;
    const t = raw.trim();
    if (!MONEY_RE.test(t)) return null;
    const parts = t.split('.');
    const whole = BigInt(parts[0]);
    const frac = BigInt((parts[1] || '').padEnd(2, '0'));
    const cents = whole * 100n + frac;
    if (cents < minCents || cents > maxCents) return null;
    return cents;
  }

  function parseStrictEnum(raw, validSet) {
    if (typeof raw !== 'string') return null;
    const t = raw.trim();
    return validSet.has(t) ? t : null;
  }

  function formatGroupInt(str) {
    return str.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatCentsToInput(cents) {
    const n = BigInt(cents);
    const neg = n < 0n;
    const abs = neg ? -n : n;
    return (neg ? '-' : '') + (abs / 100n).toString() + '.' + String(abs % 100n).padStart(2, '0');
  }

  function formatAudCents(cents) {
    const n = BigInt(cents);
    const neg = n < 0n;
    const abs = neg ? -n : n;
    const whole = formatGroupInt((abs / 100n).toString());
    const frac = String(abs % 100n).padStart(2, '0');
    return (neg ? '-A$' : 'A$') + whole + '.' + frac;
  }

  function formatAudCompact(cents) {
    const n = BigInt(cents);
    const neg = n < 0n;
    const abs = neg ? -n : n;
    const whole = formatGroupInt((abs / 100n).toString());
    const frac = abs % 100n;
    if (frac === 0n) return (neg ? '-A$' : 'A$') + whole;
    return (neg ? '-A$' : 'A$') + whole + '.' + String(frac).padStart(2, '0');
  }

  function formatBpPercent(bp) {
    const pct = Number(bp) / 100;
    return pct.toFixed(2).replace(/\.?0+$/, '') + '%';
  }

  function createDefaultRuntimeState() {
    return { ...DEFAULTS };
  }

  function isValidV2(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
    if (obj.schemaVersion !== 2) return false;
    const inp = obj.inputs;
    if (!inp || typeof inp !== 'object' || Array.isArray(inp)) return false;
    if (parseExactMoneyCents(inp.annualSalaryAud, MIN_SALARY_CENTS, MAX_SALARY_CENTS) === null) return false;
    if (parseStrictEnum(inp.includesSuper, VALID_YES_NO) === null) return false;
    return true;
  }

  function v2ToRuntime(obj) {
    const inp = obj.inputs;
    return {
      annualSalaryAud: formatCentsToInput(parseExactMoneyCents(inp.annualSalaryAud, MIN_SALARY_CENTS, MAX_SALARY_CENTS)),
      includesSuper: parseStrictEnum(inp.includesSuper, VALID_YES_NO)
    };
  }

  function runtimeToV2(rt) {
    return {
      schemaVersion: 2,
      ruleSetId: LAW_META.ruleSetId,
      inputs: { ...rt }
    };
  }

  function fail(reason, errorField) {
    return { ok: false, actionsAllowed: false, reason, errorField: errorField || null, ruleSetId: LAW_META.ruleSetId };
  }

  function isValidIsoDate(iso) {
    if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    const [y, m, d] = iso.split('-').map(Number);
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toISOString().slice(0, 10) === iso;
  }

  function computeAuPaygNet(input, options = {}) {
    if (!input || typeof input !== 'object') return fail('invalid-input', null);
    const evaluationDate = options.evaluationDate === undefined ? '2026-10-15' : options.evaluationDate;
    if (!isValidIsoDate(evaluationDate)) {
      return fail('invalid-evaluation-date', 'evaluationDate');
    }
    if (evaluationDate < LAW_META.effectiveFrom || evaluationDate > LAW_META.effectiveTo) {
      return fail('date-outside-all-rulesets', null);
    }

    const salaryCents = parseExactMoneyCents(input.annualSalaryAud, MIN_SALARY_CENTS, MAX_SALARY_CENTS);
    if (salaryCents === null) return fail('invalid-annual-salary', 'annualSalaryAud');

    const includesSuper = parseStrictEnum(input.includesSuper, VALID_YES_NO);
    if (includesSuper === null) return fail('invalid-includes-super', 'includesSuper');

    const isPackage = includesSuper === 'yes';
    const taxableGrossCents = isPackage
      ? divRoundHalfUp(salaryCents * 100n, 112n)
      : salaryCents;
    const superCents = isPackage
      ? (salaryCents - taxableGrossCents)
      : divRoundHalfUp(taxableGrossCents * 12n, 100n);
    const totalPackageCents = isPackage
      ? salaryCents
      : (taxableGrossCents + superCents);

    let incomeTaxCents = 0n;
    let marginalRatePct = 0;
    if (taxableGrossCents > T4_CENTS) {
      incomeTaxCents = BASE_T4_CENTS + divRoundHalfUp((taxableGrossCents - T4_CENTS) * 45n, 100n);
      marginalRatePct = 45;
    } else if (taxableGrossCents > T3_CENTS) {
      incomeTaxCents = BASE_T3_CENTS + divRoundHalfUp((taxableGrossCents - T3_CENTS) * 37n, 100n);
      marginalRatePct = 37;
    } else if (taxableGrossCents > T2_CENTS) {
      incomeTaxCents = BASE_T2_CENTS + divRoundHalfUp((taxableGrossCents - T2_CENTS) * 30n, 100n);
      marginalRatePct = 30;
    } else if (taxableGrossCents > T1_CENTS) {
      incomeTaxCents = divRoundHalfUp((taxableGrossCents - T1_CENTS) * 15n, 100n);
      marginalRatePct = 15;
    }

    let medicareLevyCents = 0n;
    let medicareStatus = 'EXEMPT';
    if (taxableGrossCents > MED_HIGH_CENTS) {
      medicareLevyCents = divRoundHalfUp(taxableGrossCents * 2n, 100n);
      medicareStatus = 'FULL_2PCT';
    } else if (taxableGrossCents > MED_LOW_CENTS) {
      medicareLevyCents = divRoundHalfUp((taxableGrossCents - MED_LOW_CENTS) * 10n, 100n);
      medicareStatus = 'SHADE_IN';
    }

    const totalTaxAndLevyCents = incomeTaxCents + medicareLevyCents;
    const annualNetCents = taxableGrossCents - totalTaxAndLevyCents;
    const monthlyNetCents = divRoundHalfUp(annualNetCents, 12n);
    const fortnightlyNetCents = divRoundHalfUp(annualNetCents, 26n);
    const weeklyNetCents = divRoundHalfUp(annualNetCents, 52n);
    const effectiveTaxRateBp = taxableGrossCents > 0n
      ? divRoundHalfUp(totalTaxAndLevyCents * 10000n, taxableGrossCents)
      : 0n;

    return {
      ok: true,
      actionsAllowed: true,
      reason: null,
      errorField: null,
      ruleSetId: LAW_META.ruleSetId,
      evaluationDate,
      medicareStatus,
      marginalRatePct,
      taxableGrossCents: Number(taxableGrossCents),
      superCents: Number(superCents),
      totalPackageCents: Number(totalPackageCents),
      incomeTaxCents: Number(incomeTaxCents),
      medicareLevyCents: Number(medicareLevyCents),
      totalTaxAndLevyCents: Number(totalTaxAndLevyCents),
      annualNetCents: Number(annualNetCents),
      monthlyNetCents: Number(monthlyNetCents),
      fortnightlyNetCents: Number(fortnightlyNetCents),
      weeklyNetCents: Number(weeklyNetCents),
      effectiveTaxRateBp: Number(effectiveTaxRateBp)
    };
  }

  function evaluateRuntimeWithDrafts(runtimeState, drafts = {}, options = {}) {
    const draftKeys = Object.keys(drafts || {});
    if (draftKeys.length > 0) return fail('invalid-draft', draftKeys[0]);
    return computeAuPaygNet(runtimeState, options);
  }

  const stateSchema = Object.freeze({ isValidV2, v2ToRuntime, runtimeToV2 });

  return Object.freeze({
    LAW_META,
    STORAGE_KEYS,
    DEFAULTS,
    PRESETS,
    stateSchema,
    parseExactMoneyCents,
    parseStrictEnum,
    formatCentsToInput,
    formatAudCents,
    formatAudCompact,
    formatBpPercent,
    createDefaultRuntimeState,
    computeAuPaygNet,
    evaluateRuntimeWithDrafts
  });
});
