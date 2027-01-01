'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "au-payg-net",
  "revision": "1.1.0",
  "mode": "production",
  "templates": [
    "A",
    "B",
    "D"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "AU",
    "jurisdiction": "Australia",
    "taxYear": 2026,
    "effectiveFrom": "2026-07-01",
    "effectiveTo": "2027-06-30",
    "reviewDue": "2027-06-30",
    "authority": "Australian Taxation Office (ATO) — Income Tax Rates Act 1986 (2026–27 Resident Tax Rates, 2% Medicare Levy & 12% Superannuation Guarantee)",
    "officialUrl": "https://www.ato.gov.au/tax-rates-and-codes/tax-rates-australian-residents",
    "checkedAt": "2026-12-31",
    "timeZone": "Australia/Sydney",
    "sources": [
      "Australian Taxation Office (ATO) — Tax rates – Australian resident (2026–27 FY eff. 1 July 2026: 0% up to $18,200; 15% $18,201–$45,000; 30% $45,001–$135,000; 37% $135,001–$190,000; 45% over $190,000).",
      "Australian Taxation Office (ATO) — Medicare Levy (2% standard rate, low-income exemption <= $27,222, 10% shade-in $27,223–$34,027) and 12% Superannuation Guarantee (SG)."
    ],
    "exclusions": [
      "Excludes Low Income Tax Offset (LITO up to $700 below $66,667), compulsory HELP/HECS study-loan repayments, and Medicare Levy Surcharge (1%–1.5% without private hospital cover over $101,000).",
      "Excludes Superannuation Guarantee Maximum Contribution Base (MCB) cap for high earners and potential annual Federal Budget indexing of the Medicare Levy low-income threshold."
    ],
    "assumptions": [
      "All monetary amounts are computed in exact integer Australian cents (BigInt, A$1 = 100 cents) with HALF_UP cent rounding.",
      "Total-package mode strips 12% Superannuation Guarantee using taxableGross = round(annualSalary * 100 / 112) and super = annualSalary - taxableGross so taxableGross + super = totalPackage exactly."
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "ruleSets": [
    {
      "id": "au-ato-payg-2026-27",
      "from": "2026-07-01",
      "toExclusive": "2027-07-01",
      "paramsRef": "au2026Fy"
    }
  ],
  "format": {
    "currency": "AUD",
    "moneyDigits": 2,
    "decimal": ".",
    "group": ",",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "annualSalaryAud",
      "type": "money",
      "min": "0",
      "max": "100000000",
      "default": "100000.00",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "includesSuper",
      "type": "enum",
      "options": [
        "no",
        "yes"
      ],
      "default": "no",
      "privacy": "private",
      "required": true
    }
  ],
  "params": {
    "au2026Fy": {
      "zero": "0",
      "one": "1",
      "two": "2",
      "ten": "10",
      "twelve": "12",
      "fifteen": "15",
      "twentySix": "26",
      "thirty": "30",
      "thirtySeven": "37",
      "fortyFive": "45",
      "fiftyTwo": "52",
      "hundred": "100",
      "oneTwelve": "112",
      "bpScale": "10000",
      "t1": "1820000",
      "t2": "4500000",
      "t3": "13500000",
      "t4": "19000000",
      "baseT2": "402000",
      "baseT3": "3102000",
      "baseT4": "5137000",
      "medLow": "2722200",
      "medHigh": "3402700"
    }
  },
  "nodes": [
    {
      "id": "zero",
      "op": "math.add",
      "args": [
        "$p.zero",
        "$p.zero"
      ]
    },
    {
      "id": "guardSalary",
      "op": "round.clamp",
      "args": [
        "$in.annualSalaryAud"
      ],
      "hardMin": "0",
      "hardMax": "100000000",
      "errorField": "annualSalaryAud"
    },
    {
      "id": "isPackage",
      "op": "logic.eq",
      "args": [
        "$in.includesSuper",
        {
          "literal": "yes"
        }
      ]
    },
    {
      "id": "grossFromPackage",
      "op": "math.mulDivRound",
      "rounding": "HALF_UP",
      "args": [
        "$in.annualSalaryAud",
        "$p.hundred",
        "$p.oneTwelve"
      ]
    },
    {
      "id": "taxableGrossCents",
      "op": "logic.if",
      "requires": [
        "$n.guardSalary"
      ],
      "args": [
        "$n.isPackage",
        "$n.grossFromPackage",
        "$in.annualSalaryAud"
      ]
    },
    {
      "id": "superFromPackage",
      "op": "math.sub",
      "args": [
        "$in.annualSalaryAud",
        "$n.taxableGrossCents"
      ]
    },
    {
      "id": "superOnTop",
      "op": "math.mulDivRound",
      "rounding": "HALF_UP",
      "args": [
        "$n.taxableGrossCents",
        "$p.twelve",
        "$p.hundred"
      ]
    },
    {
      "id": "superCents",
      "op": "logic.if",
      "args": [
        "$n.isPackage",
        "$n.superFromPackage",
        "$n.superOnTop"
      ]
    },
    {
      "id": "packageOnTop",
      "op": "math.add",
      "args": [
        "$n.taxableGrossCents",
        "$n.superCents"
      ]
    },
    {
      "id": "totalPackageCents",
      "op": "logic.if",
      "args": [
        "$n.isPackage",
        "$in.annualSalaryAud",
        "$n.packageOnTop"
      ]
    },
    {
      "id": "gtT4",
      "op": "logic.gt",
      "args": [
        "$n.taxableGrossCents",
        "$p.t4"
      ]
    },
    {
      "id": "gtT3",
      "op": "logic.gt",
      "args": [
        "$n.taxableGrossCents",
        "$p.t3"
      ]
    },
    {
      "id": "gtT2",
      "op": "logic.gt",
      "args": [
        "$n.taxableGrossCents",
        "$p.t2"
      ]
    },
    {
      "id": "gtT1",
      "op": "logic.gt",
      "args": [
        "$n.taxableGrossCents",
        "$p.t1"
      ]
    },
    {
      "id": "subT4",
      "op": "math.sub",
      "args": [
        "$n.taxableGrossCents",
        "$p.t4"
      ]
    },
    {
      "id": "exT4",
      "op": "math.max",
      "args": [
        "$n.zero",
        "$n.subT4"
      ]
    },
    {
      "id": "tax45Part",
      "op": "math.mulDivRound",
      "rounding": "HALF_UP",
      "args": [
        "$n.exT4",
        "$p.fortyFive",
        "$p.hundred"
      ]
    },
    {
      "id": "taxBracket4",
      "op": "math.add",
      "args": [
        "$p.baseT4",
        "$n.tax45Part"
      ]
    },
    {
      "id": "subT3",
      "op": "math.sub",
      "args": [
        "$n.taxableGrossCents",
        "$p.t3"
      ]
    },
    {
      "id": "exT3",
      "op": "math.max",
      "args": [
        "$n.zero",
        "$n.subT3"
      ]
    },
    {
      "id": "tax37Part",
      "op": "math.mulDivRound",
      "rounding": "HALF_UP",
      "args": [
        "$n.exT3",
        "$p.thirtySeven",
        "$p.hundred"
      ]
    },
    {
      "id": "taxBracket3",
      "op": "math.add",
      "args": [
        "$p.baseT3",
        "$n.tax37Part"
      ]
    },
    {
      "id": "subT2",
      "op": "math.sub",
      "args": [
        "$n.taxableGrossCents",
        "$p.t2"
      ]
    },
    {
      "id": "exT2",
      "op": "math.max",
      "args": [
        "$n.zero",
        "$n.subT2"
      ]
    },
    {
      "id": "tax30Part",
      "op": "math.mulDivRound",
      "rounding": "HALF_UP",
      "args": [
        "$n.exT2",
        "$p.thirty",
        "$p.hundred"
      ]
    },
    {
      "id": "taxBracket2",
      "op": "math.add",
      "args": [
        "$p.baseT2",
        "$n.tax30Part"
      ]
    },
    {
      "id": "subT1",
      "op": "math.sub",
      "args": [
        "$n.taxableGrossCents",
        "$p.t1"
      ]
    },
    {
      "id": "exT1",
      "op": "math.max",
      "args": [
        "$n.zero",
        "$n.subT1"
      ]
    },
    {
      "id": "taxBracket1",
      "op": "math.mulDivRound",
      "rounding": "HALF_UP",
      "args": [
        "$n.exT1",
        "$p.fifteen",
        "$p.hundred"
      ]
    },
    {
      "id": "taxStep1",
      "op": "logic.if",
      "args": [
        "$n.gtT1",
        "$n.taxBracket1",
        "$n.zero"
      ]
    },
    {
      "id": "taxStep2",
      "op": "logic.if",
      "args": [
        "$n.gtT2",
        "$n.taxBracket2",
        "$n.taxStep1"
      ]
    },
    {
      "id": "taxStep3",
      "op": "logic.if",
      "args": [
        "$n.gtT3",
        "$n.taxBracket3",
        "$n.taxStep2"
      ]
    },
    {
      "id": "incomeTaxCents",
      "op": "logic.if",
      "args": [
        "$n.gtT4",
        "$n.taxBracket4",
        "$n.taxStep3"
      ]
    },
    {
      "id": "mrStep1",
      "op": "logic.if",
      "args": [
        "$n.gtT1",
        "$p.fifteen",
        "$n.zero"
      ]
    },
    {
      "id": "mrStep2",
      "op": "logic.if",
      "args": [
        "$n.gtT2",
        "$p.thirty",
        "$n.mrStep1"
      ]
    },
    {
      "id": "mrStep3",
      "op": "logic.if",
      "args": [
        "$n.gtT3",
        "$p.thirtySeven",
        "$n.mrStep2"
      ]
    },
    {
      "id": "marginalRatePct",
      "op": "logic.if",
      "args": [
        "$n.gtT4",
        "$p.fortyFive",
        "$n.mrStep3"
      ]
    },
    {
      "id": "gtMedHigh",
      "op": "logic.gt",
      "args": [
        "$n.taxableGrossCents",
        "$p.medHigh"
      ]
    },
    {
      "id": "gtMedLow",
      "op": "logic.gt",
      "args": [
        "$n.taxableGrossCents",
        "$p.medLow"
      ]
    },
    {
      "id": "medFull",
      "op": "math.mulDivRound",
      "rounding": "HALF_UP",
      "args": [
        "$n.taxableGrossCents",
        "$p.two",
        "$p.hundred"
      ]
    },
    {
      "id": "subMedLow",
      "op": "math.sub",
      "args": [
        "$n.taxableGrossCents",
        "$p.medLow"
      ]
    },
    {
      "id": "exMedLow",
      "op": "math.max",
      "args": [
        "$n.zero",
        "$n.subMedLow"
      ]
    },
    {
      "id": "medShade",
      "op": "math.mulDivRound",
      "rounding": "HALF_UP",
      "args": [
        "$n.exMedLow",
        "$p.ten",
        "$p.hundred"
      ]
    },
    {
      "id": "medStep1",
      "op": "logic.if",
      "args": [
        "$n.gtMedLow",
        "$n.medShade",
        "$n.zero"
      ]
    },
    {
      "id": "medicareLevyCents",
      "op": "logic.if",
      "args": [
        "$n.gtMedHigh",
        "$n.medFull",
        "$n.medStep1"
      ]
    },
    {
      "id": "medStatusStep1",
      "op": "logic.if",
      "args": [
        "$n.gtMedLow",
        {
          "literal": "SHADE_IN"
        },
        {
          "literal": "EXEMPT"
        }
      ]
    },
    {
      "id": "medicareStatus",
      "op": "logic.if",
      "args": [
        "$n.gtMedHigh",
        {
          "literal": "FULL_2PCT"
        },
        "$n.medStatusStep1"
      ]
    },
    {
      "id": "totalTaxAndLevyCents",
      "op": "math.add",
      "args": [
        "$n.incomeTaxCents",
        "$n.medicareLevyCents"
      ]
    },
    {
      "id": "annualNetCents",
      "op": "math.sub",
      "args": [
        "$n.taxableGrossCents",
        "$n.totalTaxAndLevyCents"
      ]
    },
    {
      "id": "monthlyNetCents",
      "op": "math.mulDivRound",
      "rounding": "HALF_UP",
      "args": [
        "$n.annualNetCents",
        "$p.one",
        "$p.twelve"
      ]
    },
    {
      "id": "fortnightlyNetCents",
      "op": "math.mulDivRound",
      "rounding": "HALF_UP",
      "args": [
        "$n.annualNetCents",
        "$p.one",
        "$p.twentySix"
      ]
    },
    {
      "id": "weeklyNetCents",
      "op": "math.mulDivRound",
      "rounding": "HALF_UP",
      "args": [
        "$n.annualNetCents",
        "$p.one",
        "$p.fiftyTwo"
      ]
    },
    {
      "id": "hasPositiveGross",
      "op": "logic.gt",
      "args": [
        "$n.taxableGrossCents",
        "$n.zero"
      ]
    },
    {
      "id": "safeGrossDivisor",
      "op": "math.max",
      "args": [
        "$n.taxableGrossCents",
        "$p.one"
      ]
    },
    {
      "id": "rawEffRateBp",
      "op": "math.mulDivRound",
      "rounding": "HALF_UP",
      "args": [
        "$n.totalTaxAndLevyCents",
        "$p.bpScale",
        "$n.safeGrossDivisor"
      ]
    },
    {
      "id": "effectiveTaxRateBp",
      "op": "logic.if",
      "args": [
        "$n.hasPositiveGross",
        "$n.rawEffRateBp",
        "$n.zero"
      ]
    }
  ],
  "outputs": [
    {
      "id": "medicareStatus",
      "ref": "$n.medicareStatus",
      "type": "text",
      "primary": false
    },
    {
      "id": "marginalRatePct",
      "ref": "$n.marginalRatePct",
      "type": "integer",
      "primary": false
    },
    {
      "id": "taxableGrossCents",
      "ref": "$n.taxableGrossCents",
      "type": "money",
      "primary": false
    },
    {
      "id": "superCents",
      "ref": "$n.superCents",
      "type": "money",
      "primary": false
    },
    {
      "id": "totalPackageCents",
      "ref": "$n.totalPackageCents",
      "type": "money",
      "primary": false
    },
    {
      "id": "incomeTaxCents",
      "ref": "$n.incomeTaxCents",
      "type": "money",
      "primary": false
    },
    {
      "id": "medicareLevyCents",
      "ref": "$n.medicareLevyCents",
      "type": "money",
      "primary": false
    },
    {
      "id": "totalTaxAndLevyCents",
      "ref": "$n.totalTaxAndLevyCents",
      "type": "money",
      "primary": false
    },
    {
      "id": "annualNetCents",
      "ref": "$n.annualNetCents",
      "type": "money",
      "primary": true
    },
    {
      "id": "monthlyNetCents",
      "ref": "$n.monthlyNetCents",
      "type": "money",
      "primary": false
    },
    {
      "id": "fortnightlyNetCents",
      "ref": "$n.fortnightlyNetCents",
      "type": "money",
      "primary": false
    },
    {
      "id": "weeklyNetCents",
      "ref": "$n.weeklyNetCents",
      "type": "money",
      "primary": false
    },
    {
      "id": "effectiveTaxRateBp",
      "ref": "$n.effectiveTaxRateBp",
      "type": "integer",
      "primary": false
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "advanced"
      },
      {
        "type": "kpi"
      },
      {
        "type": "breakdown"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ]
  },
  "oracles": {
    "file": "tools/oracles/index.json"
  },
  "acceptance": {
    "desktopMaxWidth": 1280,
    "mobileMinWidth": 360,
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ]
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
