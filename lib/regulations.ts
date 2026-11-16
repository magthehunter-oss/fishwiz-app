export type RegulationType = 'delayed_harvest' | 'catch_release' | 'wild_trout' | 'hatchery' | 'special';

export interface RegulationRule {
  /** Lowercase fragments to match against gauge site name */
  fragments: string[];
  stateCode: string;
  type: RegulationType;
  label: string;
  note: string;
  agencyUrl: string;
}

export interface RegulationMatch {
  type: RegulationType;
  label: string;
  note: string;
  agencyUrl: string;
}

// Badge display config by type
export const REGULATION_BADGE: Record<RegulationType, { color: string; bg: string }> = {
  delayed_harvest: { color: '#B18943', bg: '#B1894322' },
  catch_release:  { color: '#4CAF50', bg: '#4CAF5022' },
  wild_trout:     { color: '#26A69A', bg: '#26A69A22' },
  hatchery:       { color: '#90A4AE', bg: '#90A4AE22' },
  special:        { color: '#CE93D8', bg: '#CE93D822' },
};

const RULES: RegulationRule[] = [
  // ── North Carolina ───────────────────────────────────────────────────────────
  {
    fragments: ['davidson river'],
    stateCode: 'NC',
    type: 'delayed_harvest',
    label: 'Delayed Harvest',
    note: 'Delayed Harvest waters: artificial lures only Oct–Jun. Harvest (natural/artificial) permitted Jun–Sep with a Trout Fishing License. No size/creel limit during harvest season.',
    agencyUrl: 'https://www.ncwildlife.org/Fishing/Species/Trout/Regulations',
  },
  {
    fragments: ['big south fork', 'nolichucky', 'french broad'],
    stateCode: 'NC',
    type: 'hatchery',
    label: 'Hatchery Supported',
    note: 'Hatchery-supported waters. Stocked with hatchery trout. Minimum 7 in., creel limit 7/day. Standard NC Trout License required. Season typically Apr–Feb.',
    agencyUrl: 'https://www.ncwildlife.org/Fishing/Species/Trout/Regulations',
  },
  {
    fragments: ['linville river', 'upper little river', 'chattooga', 'roaring fork', 'lost cove'],
    stateCode: 'NC',
    type: 'wild_trout',
    label: 'Wild Trout',
    note: 'Wild Trout waters: year-round, artificial lures only (no bait). Minimum 7 in., creel limit 4/day. Protects naturally reproducing wild trout populations.',
    agencyUrl: 'https://www.ncwildlife.org/Fishing/Species/Trout/Regulations',
  },
  {
    fragments: ['south toe', 'north toe', 'cane river', 'watauga', 'new river'],
    stateCode: 'NC',
    type: 'hatchery',
    label: 'Hatchery Supported',
    note: 'Hatchery-supported waters. Minimum 7 in., creel limit 7/day with NC Trout License. Season typically Apr–Feb.',
    agencyUrl: 'https://www.ncwildlife.org/Fishing/Species/Trout/Regulations',
  },

  // ── Virginia ─────────────────────────────────────────────────────────────────
  {
    fragments: ['rapidan', 'rose river', 'upper staunton', 'mountain run'],
    stateCode: 'VA',
    type: 'catch_release',
    label: 'C&R Only',
    note: 'Catch-and-release only. Artificial lures with single, barbless hooks required. No trout may be kept. Year-round access.',
    agencyUrl: 'https://dwr.virginia.gov/fishing/trout/',
  },
  {
    fragments: ['big stoney', 'maury river', 'north fork moormans', 'south fork moormans', 'back creek'],
    stateCode: 'VA',
    type: 'delayed_harvest',
    label: 'Delayed Harvest',
    note: 'Virginia Delayed Harvest: artificial lures only Oct 1–Jun 15. General regulations (harvest allowed) Jun 16–Sep 30.',
    agencyUrl: 'https://dwr.virginia.gov/fishing/trout/',
  },
  {
    fragments: ['staunton river', 'jackson river', 'bullpasture'],
    stateCode: 'VA',
    type: 'hatchery',
    label: 'Hatchery Stocked',
    note: 'Stocked trout waters. License and Trout Fishing License required. Season: first Sat of April through last day of February.',
    agencyUrl: 'https://dwr.virginia.gov/fishing/trout/',
  },

  // ── Pennsylvania ─────────────────────────────────────────────────────────────
  {
    fragments: ['penns creek', 'big fishing creek', 'young womans creek'],
    stateCode: 'PA',
    type: 'wild_trout',
    label: 'Wild Trout',
    note: 'Pennsylvania Wild Trout Stream: naturally reproducing population. Artificial lures only (Class A or Enhanced Harvest). Check special regs for specific sections.',
    agencyUrl: 'https://www.fishandboat.com/Fish/Trout-Salmon/Pages/TroutRegulations.aspx',
  },
  {
    fragments: ['kettle creek', 'loyalsock', 'brodhead creek', 'bushkill creek'],
    stateCode: 'PA',
    type: 'hatchery',
    label: 'Hatchery Stocked',
    note: 'Stocked trout waters. Season opens early April (opening day). 8-trout daily creel limit during early season; standard limits after Memorial Day.',
    agencyUrl: 'https://www.fishandboat.com/Fish/Trout-Salmon/Pages/TroutRegulations.aspx',
  },

  // ── Colorado ──────────────────────────────────────────────────────────────────
  {
    fragments: ['frying pan', 'roaring fork', 'gunnison', 'black canyon', 'taylor river', 'cimarron'],
    stateCode: 'CO',
    type: 'catch_release',
    label: 'Gold Medal C&R',
    note: 'Colorado Gold Medal water: catch-and-release only for trout. Artificial flies and lures only. No bait, no harvest. Year-round access.',
    agencyUrl: 'https://cpw.state.co.us/thingstodo/Pages/Fishing-Regulations.aspx',
  },
  {
    fragments: ['south platte', 'cheesman', 'elevenmile', 'spinney'],
    stateCode: 'CO',
    type: 'wild_trout',
    label: 'Wild Trout / Special',
    note: 'Wild Trout Management water or Catch-and-Release section. Artificial flies and lures only. Check CPW regulations for bag/size limits by section.',
    agencyUrl: 'https://cpw.state.co.us/thingstodo/Pages/Fishing-Regulations.aspx',
  },
  {
    fragments: ['colorado river', 'eagle river', 'blue river', 'arkansas river'],
    stateCode: 'CO',
    type: 'hatchery',
    label: 'Stocked Trout',
    note: 'Gold Medal or stocked section. Standard CO trout regs unless posted otherwise. License + Habitat Stamp required.',
    agencyUrl: 'https://cpw.state.co.us/thingstodo/Pages/Fishing-Regulations.aspx',
  },

  // ── Montana ───────────────────────────────────────────────────────────────────
  {
    fragments: ['madison river', 'upper madison', 'lower madison'],
    stateCode: 'MT',
    type: 'special',
    label: 'Special Regs',
    note: 'Madison River: catch-and-release only for brown trout above Quake Lake. Rainbow trout 18 in. minimum, 1/day. Artificial lures only in many sections. Check MFWP for exact reach boundaries.',
    agencyUrl: 'https://fwp.mt.gov/fish/regulations/fishingRegions',
  },
  {
    fragments: ['yellowstone river', 'gallatin', 'bighorn river', 'missouri river'],
    stateCode: 'MT',
    type: 'wild_trout',
    label: 'Wild Trout',
    note: 'Wild trout fishery. Standard Montana regulations apply unless section-specific rules are posted. Montana fishing license required.',
    agencyUrl: 'https://fwp.mt.gov/fish/regulations/fishingRegions',
  },
  {
    fragments: ['rock creek mt', 'flathead', 'bitterroot', 'clark fork'],
    stateCode: 'MT',
    type: 'hatchery',
    label: 'Mixed / Stocked',
    note: 'Mix of wild and hatchery trout. Standard Montana trout regs. Check for any site-specific special regs before fishing.',
    agencyUrl: 'https://fwp.mt.gov/fish/regulations/fishingRegions',
  },

  // ── Oregon ────────────────────────────────────────────────────────────────────
  {
    fragments: ['deschutes', 'north umpqua', 'mckenzie river', 'metolius'],
    stateCode: 'OR',
    type: 'wild_trout',
    label: 'Wild Trout / Fly Only',
    note: 'Oregon Fly Fishing Only or Wild Trout management section. Artificial flies only in designated reaches. Check ODFW regulations for wild fish retention rules.',
    agencyUrl: 'https://myodfw.com/fishing/regulations',
  },
  {
    fragments: ['sandy river', 'clackamas', 'wilson river', 'tillamook'],
    stateCode: 'OR',
    type: 'hatchery',
    label: 'Hatchery Stocked',
    note: 'Hatchery stocked waters. Clipped (hatchery) fish may be retained. Wild fish must be released in many sections. Oregon fishing license required.',
    agencyUrl: 'https://myodfw.com/fishing/regulations',
  },

  // ── Washington ────────────────────────────────────────────────────────────────
  {
    fragments: ['yakima river', 'lower yakima', 'upper yakima'],
    stateCode: 'WA',
    type: 'catch_release',
    label: 'C&R / Selective',
    note: 'Yakima River selective gear rules: artificial lures with single barbless hook only. Wild trout must be released. Hatchery trout (clipped) may be kept in some sections.',
    agencyUrl: 'https://wdfw.wa.gov/fishing/regulations',
  },
  {
    fragments: ['methow', 'wenatchee', 'skykomish', 'sauk', 'stillaguamish'],
    stateCode: 'WA',
    type: 'wild_trout',
    label: 'Wild Trout',
    note: 'Wild steelhead/trout fishery. Wild fish must be released. Hatchery fish may be retained where regulations allow. Washington fishing license required.',
    agencyUrl: 'https://wdfw.wa.gov/fishing/regulations',
  },

  // ── Wyoming ───────────────────────────────────────────────────────────────────
  {
    fragments: ['north fork shoshone', 'shoshone river'],
    stateCode: 'WY',
    type: 'wild_trout',
    label: 'Wild Trout',
    note: 'Wild trout waters. Standard Wyoming trout regulations apply. Wyoming fishing license required.',
    agencyUrl: 'https://wgfd.wyo.gov/Fishing/Fishing-Regulations',
  },
  {
    fragments: ['snake river wy', 'hoback', 'greys river', 'salt river wy'],
    stateCode: 'WY',
    type: 'catch_release',
    label: 'C&R Sections',
    note: 'Catch-and-release only in designated sections. Artificial lures only. Check WGFD for boundary markers at access points.',
    agencyUrl: 'https://wgfd.wyo.gov/Fishing/Fishing-Regulations',
  },
  {
    fragments: ['north platte', 'miracle mile', 'grey reef', 'alcova'],
    stateCode: 'WY',
    type: 'wild_trout',
    label: 'Blue Ribbon',
    note: 'Wyoming Blue Ribbon trout fishery. Catch-and-release encouraged; check current season bag limits. Artificial lures/flies only in some sections.',
    agencyUrl: 'https://wgfd.wyo.gov/Fishing/Fishing-Regulations',
  },
];

/**
 * Returns the first matching regulation for a gauge site name, or null if none found.
 * Matching is case-insensitive and fragment-based.
 */
export function getRegulation(siteName: string): RegulationMatch | null {
  const lower = siteName.toLowerCase();
  for (const rule of RULES) {
    if (rule.fragments.some((f) => lower.includes(f))) {
      return {
        type: rule.type,
        label: rule.label,
        note: rule.note,
        agencyUrl: rule.agencyUrl,
      };
    }
  }
  return null;
}
