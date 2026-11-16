// Trout fishing season database — 24 US states, multiple water types
// Computed dates (Nth weekday of month) auto-adjust every year.
// Fixed dates (April 1, Oct 15, etc.) don't change year to year.
// Always verify with state agency before fishing.

export type WaterStatus = 'open' | 'closed' | 'catch_release' | 'check';

export interface WaterTypeResult {
  name: string;
  status: WaterStatus;
  statusLabel: string;   // "Harvest Open", "C&R Only", "Closed", etc.
  nextChange?: string;   // "Opens Apr 5", "Harvest opens Jun 7", etc.
}

export interface SeasonResult {
  waterTypes: WaterTypeResult[];
  agencyUrl: string;
}

// ── Date computation helpers ──────────────────────────────────────────────────

interface FixedDate    { type: 'fixed';        month: number; day: number }
interface NthWeekday   { type: 'nth_weekday';  month: number; weekday: number; n: number }
interface LastWeekday  { type: 'last_weekday'; month: number; weekday: number }
interface MemorialSat  { type: 'memorial_sat' }  // Saturday before Memorial Day

type DateSpec = FixedDate | NthWeekday | LastWeekday | MemorialSat;

function resolveDate(spec: DateSpec, year: number): Date {
  switch (spec.type) {
    case 'fixed':
      return new Date(year, spec.month, spec.day);
    case 'nth_weekday': {
      let count = 0;
      const d = new Date(year, spec.month, 1);
      while (d.getMonth() === spec.month) {
        if (d.getDay() === spec.weekday) { count++; if (count === spec.n) return new Date(d); }
        d.setDate(d.getDate() + 1);
      }
      return new Date(year, spec.month, 1);
    }
    case 'last_weekday': {
      const d = new Date(year, spec.month + 1, 0);
      while (d.getDay() !== spec.weekday) d.setDate(d.getDate() - 1);
      return new Date(d);
    }
    case 'memorial_sat': {
      // Memorial Day = last Monday of May; Saturday before it
      const memorial = new Date(year, 4, 31);
      while (memorial.getDay() !== 1) memorial.setDate(memorial.getDate() - 1);
      memorial.setDate(memorial.getDate() - 2);
      return memorial;
    }
  }
}

function fmt(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ── Rule types ────────────────────────────────────────────────────────────────

// Seasonal: opens on openDate, closes on closeDate; closed the rest of year
interface SeasonalRule {
  type: 'seasonal';
  open: DateSpec;
  close: DateSpec;
}

// Delayed harvest: two phases per year
//   Phase A (C&R only): crOpen → harvestOpen
//   Phase B (harvest):  harvestOpen → harvestClose
//   Closed:             harvestClose → crOpen (next year)
interface DelayedHarvestRule {
  type: 'delayed_harvest';
  crOpen: DateSpec;         // when C&R season opens
  harvestOpen: DateSpec;    // when harvest opens (C&R ends)
  harvestClose: DateSpec;   // when harvest closes
}

// Reversed delayed harvest: harvest first, then C&R, then closed
interface HarvestThenCRRule {
  type: 'harvest_then_cr';
  harvestOpen: DateSpec;
  crOpen: DateSpec;         // C&R starts when harvest ends
  crClose: DateSpec;        // C&R ends / season closes
}

type WaterRule =
  | { type: 'year_round' }
  | SeasonalRule
  | DelayedHarvestRule
  | HarvestThenCRRule
  | { type: 'check' };

interface WaterTypeDef {
  name: string;
  rule: WaterRule;
}

// ── Status computation ────────────────────────────────────────────────────────

function computeWaterStatus(def: WaterTypeDef, date: Date): WaterTypeResult {
  const year = date.getFullYear();
  const ts = date.getTime();
  const { name, rule } = def;

  if (rule.type === 'year_round') {
    return { name, status: 'open', statusLabel: 'Open Year-Round' };
  }

  if (rule.type === 'check') {
    return { name, status: 'check', statusLabel: 'Check Regulations' };
  }

  if (rule.type === 'seasonal') {
    let openDate  = resolveDate(rule.open, year);
    let closeDate = resolveDate(rule.close, year);

    // Cross-year season (e.g. opens April, closes February) — adjust to correct year
    if (closeDate < openDate) {
      if (ts >= openDate.getTime()) {
        // We're in the open half — close is next year
        closeDate = resolveDate(rule.close, year + 1);
      } else {
        // We might be in the open half from last year — open was last year
        const prevOpen  = resolveDate(rule.open, year - 1);
        const prevClose = resolveDate(rule.close, year);
        if (ts >= prevOpen.getTime() && ts <= prevClose.getTime()) {
          return { name, status: 'open', statusLabel: 'Harvest Open', nextChange: `Closes ${fmt(prevClose)}` };
        }
      }
    }

    if (ts >= openDate.getTime() && ts <= closeDate.getTime()) {
      return { name, status: 'open', statusLabel: 'Harvest Open', nextChange: `Closes ${fmt(closeDate)}` };
    }
    // Closed — find next open date
    const nextOpen = ts < openDate.getTime() ? openDate : resolveDate(rule.open, year + 1);
    return { name, status: 'closed', statusLabel: 'Closed', nextChange: `Opens ${fmt(nextOpen)}` };
  }

  if (rule.type === 'delayed_harvest') {
    const crOpen      = resolveDate(rule.crOpen, year);
    const harvestOpen = resolveDate(rule.harvestOpen, year);
    const harvestClose = resolveDate(rule.harvestClose, year);

    if (ts >= harvestOpen.getTime() && ts <= harvestClose.getTime()) {
      return { name, status: 'open', statusLabel: 'Harvest Open', nextChange: `C&R starts ${fmt(harvestClose)}` };
    }
    if (ts >= crOpen.getTime() && ts < harvestOpen.getTime()) {
      return { name, status: 'catch_release', statusLabel: 'C&R Only', nextChange: `Harvest opens ${fmt(harvestOpen)}` };
    }
    // Closed between harvestClose and next crOpen
    const nextCROpen = ts < crOpen.getTime() ? crOpen : resolveDate(rule.crOpen, year + 1);
    return { name, status: 'closed', statusLabel: 'Closed', nextChange: `C&R opens ${fmt(nextCROpen)}` };
  }

  if (rule.type === 'harvest_then_cr') {
    const harvestOpen  = resolveDate(rule.harvestOpen, year);
    const crOpen       = resolveDate(rule.crOpen, year);
    const crClose      = resolveDate(rule.crClose, year);

    if (ts >= harvestOpen.getTime() && ts < crOpen.getTime()) {
      return { name, status: 'open', statusLabel: 'Harvest Open', nextChange: `C&R starts ${fmt(crOpen)}` };
    }
    if (ts >= crOpen.getTime() && ts <= crClose.getTime()) {
      return { name, status: 'catch_release', statusLabel: 'C&R Only', nextChange: `Closes ${fmt(crClose)}` };
    }
    const nextOpen = ts < harvestOpen.getTime() ? harvestOpen : resolveDate(rule.harvestOpen, year + 1);
    return { name, status: 'closed', statusLabel: 'Closed', nextChange: `Opens ${fmt(nextOpen)}` };
  }

  return { name, status: 'check', statusLabel: 'Check Regulations' };
}

// ── State database ────────────────────────────────────────────────────────────

interface StateInfo {
  waters: WaterTypeDef[];
  agencyUrl: string;
}

const STATES: Record<string, StateInfo> = {

  NC: {
    agencyUrl: 'https://www.ncwildlife.gov/Fishing/Trout',
    waters: [
      {
        name: 'Hatchery Supported',
        rule: {
          type: 'seasonal',
          open:  { type: 'nth_weekday', month: 3, weekday: 6, n: 1 },  // 1st Sat April
          close: { type: 'fixed', month: 1, day: 28 },                  // Feb 28
        },
      },
      {
        name: 'Delayed Harvest',
        rule: {
          type: 'delayed_harvest',
          crOpen:       { type: 'fixed', month: 9, day: 1 },                      // Oct 1
          harvestOpen:  { type: 'nth_weekday', month: 5, weekday: 6, n: 1 },      // 1st Sat June
          harvestClose: { type: 'fixed', month: 8, day: 30 },                     // Sept 30
        },
      },
      {
        name: 'Wild Trout',
        rule: { type: 'year_round' },
      },
    ],
  },

  VA: {
    agencyUrl: 'https://dwr.virginia.gov/fishing/trout/',
    waters: [
      {
        name: 'Stocked Waters',
        rule: {
          type: 'seasonal',
          open:  { type: 'nth_weekday', month: 3, weekday: 6, n: 2 },  // 2nd Sat April
          close: { type: 'fixed', month: 5, day: 15 },                  // June 15
        },
      },
      {
        name: 'Delayed Harvest',
        rule: {
          type: 'delayed_harvest',
          crOpen:       { type: 'fixed', month: 9, day: 1 },    // Oct 1
          harvestOpen:  { type: 'fixed', month: 5, day: 1 },    // June 1
          harvestClose: { type: 'fixed', month: 8, day: 30 },   // Sept 30
        },
      },
      {
        name: 'Wild / C&R Waters',
        rule: { type: 'year_round' },
      },
    ],
  },

  WV: {
    agencyUrl: 'https://wvdnr.gov/fishing/',
    waters: [
      {
        name: 'General Stocked Waters',
        rule: { type: 'year_round' },
      },
      {
        name: 'Delayed Harvest',
        rule: {
          type: 'delayed_harvest',
          crOpen:       { type: 'fixed', month: 10, day: 1 },   // Nov 1
          harvestOpen:  { type: 'fixed', month: 4, day: 16 },   // May 16
          harvestClose: { type: 'fixed', month: 9, day: 31 },   // Oct 31
        },
      },
    ],
  },

  PA: {
    agencyUrl: 'https://www.pa.gov/agencies/fishandboat/fishing/regulations',
    waters: [
      {
        name: 'Regular Stocked Waters',
        rule: {
          type: 'harvest_then_cr',
          harvestOpen: { type: 'nth_weekday', month: 3, weekday: 6, n: 1 },  // 1st Sat April
          crOpen:      { type: 'fixed', month: 8, day: 7 },                   // ~Labor Day
          crClose:     { type: 'fixed', month: 1, day: 15 },                  // Feb 15
        },
      },
      {
        name: 'DHALO / Wild Trout',
        rule: { type: 'year_round' },
      },
    ],
  },

  NY: {
    agencyUrl: 'https://dec.ny.gov/things-to-do/freshwater-fishing/regulations',
    waters: [
      {
        name: 'Inland Streams (Harvest)',
        rule: {
          type: 'seasonal',
          open:  { type: 'fixed', month: 3, day: 1 },    // April 1
          close: { type: 'fixed', month: 9, day: 15 },   // Oct 15
        },
      },
      {
        name: 'Off-Season (C&R)',
        rule: {
          type: 'delayed_harvest',
          crOpen:       { type: 'fixed', month: 9, day: 16 },  // Oct 16
          harvestOpen:  { type: 'fixed', month: 3, day: 1 },   // April 1
          harvestClose: { type: 'fixed', month: 9, day: 15 },  // Oct 15
        },
      },
    ],
  },

  NJ: {
    agencyUrl: 'https://dep.nj.gov/njfw/',
    waters: [
      {
        name: 'Stocked Streams',
        rule: {
          type: 'seasonal',
          open:  { type: 'nth_weekday', month: 3, weekday: 6, n: 1 },  // 1st Sat on/after Apr 1
          close: { type: 'fixed', month: 11, day: 31 },
        },
      },
      {
        name: 'Trout Conservation Areas',
        rule: { type: 'year_round' },
      },
    ],
  },

  MD: {
    agencyUrl: 'https://dnr.maryland.gov/fisheries/pages/trout/',
    waters: [
      {
        name: 'Put-and-Take Waters',
        rule: {
          type: 'seasonal',
          open:  { type: 'last_weekday', month: 2, weekday: 6 },   // Last Sat March
          close: { type: 'fixed', month: 8, day: 30 },
        },
      },
      {
        name: 'Delayed Harvest',
        rule: {
          type: 'delayed_harvest',
          crOpen:       { type: 'fixed', month: 9, day: 1 },    // Oct 1
          harvestOpen:  { type: 'fixed', month: 5, day: 1 },    // June 1
          harvestClose: { type: 'fixed', month: 8, day: 30 },   // Sept 30
        },
      },
      {
        name: 'C&R / Fly-Only Waters',
        rule: { type: 'year_round' },
      },
    ],
  },

  CT: {
    agencyUrl: 'https://portal.ct.gov/deep/fishing',
    waters: [
      {
        name: 'Stocked Waters',
        rule: {
          type: 'seasonal',
          open:  { type: 'nth_weekday', month: 3, weekday: 6, n: 2 },  // 2nd Sat April
          close: { type: 'fixed', month: 11, day: 31 },
        },
      },
      {
        name: 'C&R Pre-Season',
        rule: {
          type: 'delayed_harvest',
          crOpen:       { type: 'fixed', month: 2, day: 1 },                        // Mar 1
          harvestOpen:  { type: 'nth_weekday', month: 3, weekday: 6, n: 2 },        // 2nd Sat April
          harvestClose: { type: 'fixed', month: 11, day: 31 },
        },
      },
    ],
  },

  MA: {
    agencyUrl: 'https://www.mass.gov/info-details/freshwater-fishing-regulations',
    waters: [
      {
        name: 'Rivers & Brooks',
        rule: {
          type: 'seasonal',
          open:  { type: 'fixed', month: 3, day: 1 },    // April 1
          close: { type: 'fixed', month: 8, day: 10 },   // Sept 10
        },
      },
      {
        name: 'C&R Designated Waters',
        rule: { type: 'year_round' },
      },
    ],
  },

  VT: {
    agencyUrl: 'https://www.vtfishandwildlife.com/fish/fishing-regulations',
    waters: [
      {
        name: 'Rivers & Streams',
        rule: {
          type: 'seasonal',
          open:  { type: 'nth_weekday', month: 3, weekday: 6, n: 2 },  // 2nd Sat April
          close: { type: 'fixed', month: 9, day: 31 },                  // Oct 31
        },
      },
    ],
  },

  NH: {
    agencyUrl: 'https://www.wildlife.nh.gov/fishing-new-hampshire/trout-fishing-new-hampshire',
    waters: [
      {
        name: 'General Trout Waters',
        rule: {
          type: 'seasonal',
          open:  { type: 'fixed', month: 0, day: 1 },    // Jan 1
          close: { type: 'fixed', month: 9, day: 15 },   // Oct 15
        },
      },
      {
        name: 'Wild Trout Streams',
        rule: {
          type: 'seasonal',
          open:  { type: 'nth_weekday', month: 3, weekday: 6, n: 4 },  // 4th Sat April
          close: { type: 'fixed', month: 8, day: 1 },                   // ~Labor Day
        },
      },
    ],
  },

  ME: {
    agencyUrl: 'https://www.maine.gov/ifw/fishing-boating/fishing/',
    waters: [
      {
        name: 'Rivers & Streams',
        rule: {
          type: 'seasonal',
          open:  { type: 'fixed', month: 3, day: 1 },    // April 1
          close: { type: 'fixed', month: 8, day: 15 },   // Sept 15
        },
      },
      {
        name: 'Lakes & Ponds (North Zone)',
        rule: {
          type: 'seasonal',
          open:  { type: 'fixed', month: 3, day: 1 },
          close: { type: 'fixed', month: 8, day: 30 },
        },
      },
    ],
  },

  OH: {
    agencyUrl: 'https://ohiodnr.gov/discover-and-learn/fish-wildlife/fish',
    waters: [
      {
        name: 'Stocked Waters (Put-and-Take)',
        rule: { type: 'year_round' },
      },
      {
        name: 'Special Regulation Streams',
        rule: { type: 'check' },
      },
    ],
  },

  MI: {
    agencyUrl: 'https://www.michigan.gov/dnr/things-to-do/fishing/fishing-regulations',
    waters: [
      {
        name: 'LP Type 1 & 2 Streams',
        rule: {
          type: 'seasonal',
          open:  { type: 'last_weekday', month: 3, weekday: 6 },  // Last Sat April
          close: { type: 'fixed', month: 8, day: 30 },             // Sept 30
        },
      },
      {
        name: 'LP Type 3 & 4 Streams',
        rule: { type: 'year_round' },
      },
      {
        name: 'Upper Peninsula',
        rule: {
          type: 'seasonal',
          open:  { type: 'nth_weekday', month: 4, weekday: 6, n: 3 },  // 3rd Sat May
          close: { type: 'fixed', month: 9, day: 31 },
        },
      },
    ],
  },

  WI: {
    agencyUrl: 'https://dnr.wisconsin.gov/topic/Fishing/trout',
    waters: [
      {
        name: 'Early C&R Season',
        rule: {
          type: 'delayed_harvest',
          crOpen:       { type: 'nth_weekday', month: 0, weekday: 6, n: 1 },  // 1st Sat Jan
          harvestOpen:  { type: 'nth_weekday', month: 4, weekday: 6, n: 1 },  // 1st Sat May
          harvestClose: { type: 'fixed', month: 9, day: 15 },
        },
      },
      {
        name: 'Inland Streams (Harvest)',
        rule: {
          type: 'seasonal',
          open:  { type: 'nth_weekday', month: 4, weekday: 6, n: 1 },  // 1st Sat May
          close: { type: 'fixed', month: 9, day: 15 },
        },
      },
    ],
  },

  MN: {
    agencyUrl: 'https://www.dnr.state.mn.us/fishing/index.html',
    waters: [
      {
        name: 'General Streams',
        rule: {
          type: 'seasonal',
          open:  { type: 'fixed', month: 3, day: 12 },   // April 12
          close: { type: 'fixed', month: 8, day: 30 },   // Sept 30
        },
      },
      {
        name: 'SE MN Streams (C&R Fall)',
        rule: {
          type: 'harvest_then_cr',
          harvestOpen: { type: 'fixed', month: 3, day: 12 },   // April 12
          crOpen:      { type: 'fixed', month: 8, day: 15 },   // Sept 15
          crClose:     { type: 'fixed', month: 9, day: 15 },   // Oct 15
        },
      },
    ],
  },

  // ── Western / Mountain states ─────────────────────────────────────────────

  CO: {
    agencyUrl: 'https://cpw.state.co.us/fishing',
    waters: [
      {
        name: 'General Streams',
        rule: { type: 'year_round' },
      },
      {
        name: 'Gold Medal / Wild Trout',
        rule: { type: 'year_round' },
      },
      {
        name: 'Spawning Closures (some waters)',
        rule: { type: 'check' },
      },
    ],
  },

  WY: {
    agencyUrl: 'https://wgfd.wyo.gov/Regulations/Fish/Fishing-Regulation',
    waters: [
      {
        name: 'General Streams',
        rule: { type: 'year_round' },
      },
      {
        name: 'Snake R. / GTNP (seasonal closures)',
        rule: { type: 'check' },
      },
    ],
  },

  MT: {
    agencyUrl: 'https://fwp.mt.gov/fish/regulations',
    waters: [
      {
        name: 'Western District Streams',
        rule: {
          type: 'seasonal',
          open:  { type: 'nth_weekday', month: 4, weekday: 6, n: 3 },  // 3rd Sat May
          close: { type: 'fixed', month: 10, day: 30 },                  // Nov 30
        },
      },
      {
        name: 'Central & Eastern Streams',
        rule: { type: 'year_round' },
      },
      {
        name: 'Lakes & Reservoirs',
        rule: { type: 'year_round' },
      },
    ],
  },

  ID: {
    agencyUrl: 'https://idfg.idaho.gov/rules/fish',
    waters: [
      {
        name: 'General Waters',
        rule: { type: 'year_round' },
      },
      {
        name: 'Special Rule Streams (C&R winter)',
        rule: {
          type: 'delayed_harvest',
          crOpen:       { type: 'fixed', month: 11, day: 1 },                              // Dec 1
          harvestOpen:  { type: 'memorial_sat' },                                           // Sat before Memorial Day
          harvestClose: { type: 'fixed', month: 10, day: 30 },                             // Nov 30
        },
      },
    ],
  },

  WA: {
    agencyUrl: 'https://wdfw.wa.gov/fishing/regulations',
    waters: [
      {
        name: 'Rivers & Streams',
        rule: {
          type: 'seasonal',
          open:  { type: 'memorial_sat' },                         // Sat before Memorial Day
          close: { type: 'fixed', month: 9, day: 31 },            // Oct 31
        },
      },
      {
        name: 'Lakes & Ponds',
        rule: { type: 'year_round' },
      },
    ],
  },

  OR: {
    agencyUrl: 'https://myodfw.com/fishing',
    waters: [
      {
        name: 'General Streams (most zones)',
        rule: {
          type: 'seasonal',
          open:  { type: 'fixed', month: 4, day: 22 },   // May 22
          close: { type: 'fixed', month: 9, day: 31 },   // Oct 31
        },
      },
      {
        name: 'Year-Round Rivers (Deschutes, McKenzie etc.)',
        rule: { type: 'year_round' },
      },
      {
        name: 'Lakes',
        rule: { type: 'year_round' },
      },
    ],
  },

  CA: {
    agencyUrl: 'https://wildlife.ca.gov/Fishing/Inland',
    waters: [
      {
        name: 'General Streams',
        rule: {
          type: 'harvest_then_cr',
          harvestOpen: { type: 'last_weekday', month: 3, weekday: 6 },  // Last Sat April
          crOpen:      { type: 'fixed', month: 10, day: 16 },           // Nov 16
          crClose:     { type: 'fixed', month: 3, day: 24 },            // ~Fri before last Sat April
        },
      },
      {
        name: 'Lakes & Reservoirs',
        rule: { type: 'year_round' },
      },
      {
        name: 'Wild Trout / C&R Waters',
        rule: { type: 'year_round' },
      },
    ],
  },

  UT: {
    agencyUrl: 'https://wildlife.utah.gov/fishing/fishing-regulations.html',
    waters: [
      {
        name: 'General Waters',
        rule: { type: 'year_round' },
      },
      {
        name: 'Blue Ribbon / Special Waters',
        rule: { type: 'year_round' },
      },
    ],
  },

  // ── Year-round southern/other states ─────────────────────────────────────

  TN: {
    agencyUrl: 'https://www.tn.gov/twra/fishing.html',
    waters: [{ name: 'General Trout Waters', rule: { type: 'year_round' } }],
  },
  GA: {
    agencyUrl: 'https://georgiawildlife.com/fishing/regulations',
    waters: [{ name: 'General Trout Waters', rule: { type: 'year_round' } }],
  },
  SC: {
    agencyUrl: 'https://www.dnr.sc.gov/fishing.html',
    waters: [{ name: 'General Trout Waters', rule: { type: 'year_round' } }],
  },
  KY: {
    agencyUrl: 'https://fw.ky.gov/Fish/Pages/Trout-Fishing.aspx',
    waters: [{ name: 'General Trout Waters', rule: { type: 'year_round' } }],
  },
};

const DEFAULT_STATE: StateInfo = {
  agencyUrl: 'https://www.takemefishing.org/fishing/fishingregulations/',
  waters: [{ name: 'Trout Waters', rule: { type: 'check' } }],
};

// ── Public API ────────────────────────────────────────────────────────────────

export function getSeasonStatus(stateCode: string, date: Date = new Date()): SeasonResult {
  const info = STATES[stateCode.toUpperCase()] ?? DEFAULT_STATE;
  return {
    waterTypes: info.waters.map(w => computeWaterStatus(w, date)),
    agencyUrl: info.agencyUrl,
  };
}

// Extract 2-letter state code from "City, State Name" or "City, ST"
export function extractStateCode(locationCity: string): string | null {
  if (!locationCity) return null;
  const abbrev = locationCity.match(/,\s*([A-Z]{2})(?:\s|$)/);
  if (abbrev) return abbrev[1];
  const names: Record<string, string> = {
    'Alabama':'AL','Alaska':'AK','Arizona':'AZ','Arkansas':'AR','California':'CA',
    'Colorado':'CO','Connecticut':'CT','Delaware':'DE','Florida':'FL','Georgia':'GA',
    'Hawaii':'HI','Idaho':'ID','Illinois':'IL','Indiana':'IN','Iowa':'IA','Kansas':'KS',
    'Kentucky':'KY','Louisiana':'LA','Maine':'ME','Maryland':'MD','Massachusetts':'MA',
    'Michigan':'MI','Minnesota':'MN','Mississippi':'MS','Missouri':'MO','Montana':'MT',
    'Nebraska':'NE','Nevada':'NV','New Hampshire':'NH','New Jersey':'NJ','New Mexico':'NM',
    'New York':'NY','North Carolina':'NC','North Dakota':'ND','Ohio':'OH','Oklahoma':'OK',
    'Oregon':'OR','Pennsylvania':'PA','Rhode Island':'RI','South Carolina':'SC',
    'South Dakota':'SD','Tennessee':'TN','Texas':'TX','Utah':'UT','Vermont':'VT',
    'Virginia':'VA','Washington':'WA','West Virginia':'WV','Wisconsin':'WI','Wyoming':'WY',
  };
  for (const [name, code] of Object.entries(names)) {
    if (locationCity.includes(name)) return code;
  }
  return null;
}
