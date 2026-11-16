export interface Stream {
  id: string;
  name: string;
  type: 'tailwater' | 'freestone' | 'spring_creek';
  lat: number;
  lng: number;
  county: string;
  usgsGaugeId?: string;
  stocked: boolean;
  wildTrout: boolean;
  accessNotes: string;
  targetSpecies: string[];
  regulations?: string;
  difficulty: 'easy' | 'moderate' | 'challenging';
}

export interface AccessPoint {
  name: string;
  lat: number;
  lng: number;
  streamId: string;
  parking: boolean;
  notes: string;
}

export const STREAMS: Stream[] = [
  {
    id: 'tuckasegee',
    name: 'Tuckasegee River',
    type: 'tailwater',
    lat: 35.4776,
    lng: -83.1071,
    county: 'Jackson',
    usgsGaugeId: '03439000',
    stocked: true,
    wildTrout: true,
    accessNotes: 'Multiple access points in Dillsboro and Sylva. Good wading.',
    targetSpecies: ['Rainbow Trout', 'Brown Trout'],
    regulations: 'Catch-and-release section near Dillsboro. Check NCWRC regs.',
    difficulty: 'easy',
  },
  {
    id: 'davidson',
    name: 'Davidson River',
    type: 'freestone',
    lat: 35.2787,
    lng: -82.6407,
    county: 'Transylvania',
    usgsGaugeId: '03441000',
    stocked: true,
    wildTrout: true,
    accessNotes: 'Access via Davidson River Recreation Area (Pisgah NF). Parking at hatchery.',
    targetSpecies: ['Rainbow Trout', 'Brown Trout', 'Brook Trout'],
    regulations: 'Hatchery-supported waters. C&R section above NCWRC hatchery.',
    difficulty: 'moderate',
  },
  {
    id: 'deep_creek',
    name: 'Deep Creek',
    type: 'freestone',
    lat: 35.4706,
    lng: -83.4851,
    county: 'Swain',
    stocked: false,
    wildTrout: true,
    accessNotes: 'Access from GSMNP Deep Creek campground near Bryson City.',
    targetSpecies: ['Rainbow Trout', 'Brook Trout'],
    regulations: 'Great Smoky Mountains NP regulations apply. Artificial lures only.',
    difficulty: 'moderate',
  },
  {
    id: 'hazel_creek',
    name: 'Hazel Creek',
    type: 'freestone',
    lat: 35.5003,
    lng: -83.6481,
    county: 'Swain',
    stocked: false,
    wildTrout: true,
    accessNotes: 'Boat or hike access only. Boat across Fontana Lake or hike from Appalachian Trail.',
    targetSpecies: ['Rainbow Trout', 'Brown Trout', 'Brook Trout'],
    regulations: 'Great Smoky Mountains NP regulations. Remote wilderness fishing.',
    difficulty: 'challenging',
  },
  {
    id: 'west_fork_pigeon',
    name: 'West Fork Pigeon River',
    type: 'tailwater',
    lat: 35.4593,
    lng: -82.9287,
    county: 'Haywood',
    usgsGaugeId: '03453500',
    stocked: true,
    wildTrout: true,
    accessNotes: 'Access via Sunburst Recreation Area on NC 215. Haywood County.',
    targetSpecies: ['Rainbow Trout', 'Brown Trout'],
    regulations: 'Catch-and-release sections present. Check NCWRC current regs.',
    difficulty: 'easy',
  },
  {
    id: 'east_fork_pigeon',
    name: 'East Fork Pigeon River',
    type: 'freestone',
    lat: 35.4201,
    lng: -82.9876,
    county: 'Haywood',
    stocked: true,
    wildTrout: false,
    accessNotes: 'Accessible via US-276 near Cruso. Good roadside access.',
    targetSpecies: ['Rainbow Trout'],
    difficulty: 'easy',
  },
  {
    id: 'cataloochee',
    name: 'Cataloochee Creek',
    type: 'freestone',
    lat: 35.6234,
    lng: -83.0892,
    county: 'Haywood',
    stocked: false,
    wildTrout: true,
    accessNotes: 'Access via Cataloochee Valley road in GSMNP (seasonal). Check road conditions.',
    targetSpecies: ['Rainbow Trout', 'Brook Trout'],
    regulations: 'Great Smoky Mountains NP regulations. Artificial lures only.',
    difficulty: 'moderate',
  },
  {
    id: 'jonathan_creek',
    name: 'Jonathan Creek',
    type: 'freestone',
    lat: 35.5654,
    lng: -82.9123,
    county: 'Haywood',
    stocked: true,
    wildTrout: false,
    accessNotes: 'Flows through Maggie Valley area. Multiple roadside pulloffs.',
    targetSpecies: ['Rainbow Trout'],
    difficulty: 'easy',
  },
  {
    id: 'mills_river',
    name: 'Mills River (North Fork)',
    type: 'freestone',
    lat: 35.3876,
    lng: -82.6234,
    county: 'Henderson',
    usgsGaugeId: '03444500',
    stocked: true,
    wildTrout: true,
    accessNotes: 'Access via Mills River Recreation Area in Pisgah NF.',
    targetSpecies: ['Rainbow Trout', 'Brown Trout'],
    regulations: 'Special regulations section. Artificial lures only in upper section.',
    difficulty: 'moderate',
  },
  {
    id: 'nantahala',
    name: 'Nantahala River',
    type: 'tailwater',
    lat: 35.3712,
    lng: -83.6543,
    county: 'Macon',
    usgsGaugeId: '03500000',
    stocked: true,
    wildTrout: true,
    accessNotes: 'Access via US-19 west of Bryson City. Whitewater operations share the river — fish early morning.',
    targetSpecies: ['Rainbow Trout', 'Brown Trout'],
    regulations: 'Check NCWRC for special regs. Cold tailwater fishes year-round.',
    difficulty: 'moderate',
  },
];

export const ACCESS_POINTS: AccessPoint[] = [
  {
    name: 'Dillsboro River Access',
    lat: 35.3697,
    lng: -83.2531,
    streamId: 'tuckasegee',
    parking: true,
    notes: 'Town park with good wading access. Handicap accessible.',
  },
  {
    name: 'Davidson River Campground',
    lat: 35.2787,
    lng: -82.6407,
    streamId: 'davidson',
    parking: true,
    notes: 'Fee area. Access to multiple miles of C&R water.',
  },
  {
    name: 'Sunburst Campground',
    lat: 35.4593,
    lng: -82.9287,
    streamId: 'west_fork_pigeon',
    parking: true,
    notes: 'Pisgah NF campground. Beautiful gorge section downstream.',
  },
];

// Waynesville, NC center coordinates
export const WAYNESVILLE_CENTER = {
  lat: 35.4887,
  lng: -82.9888,
};
