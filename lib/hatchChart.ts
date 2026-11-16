export interface FlyRecommendation {
  name: string;
  pattern: string;
  size: string;
  type: 'dry' | 'nymph' | 'streamer' | 'emerger';
  confidence: 'high' | 'medium' | 'low';
  notes: string;
  // Beginner-friendly fields
  imitates?: string;        // "a small olive mayfly nymph drifting underwater"
  looksLike?: string;       // "small, dark, fuzzy" (3 words max)
  rigInstructions?: string; // step-by-step rig setup
  howToFish?: string;       // where to stand, how to cast, strike detection
}

export interface HatchInfo {
  insect: string;
  latinName: string;
  months: number[];
  waterTempMin: number; // °F
  waterTempMax: number;
  timeOfDay: 'morning' | 'midday' | 'afternoon' | 'evening' | 'all-day';
  flies: FlyRecommendation[];
}

// ── Region types ──────────────────────────────────────────────────────────────

export type RegionKey =
  | 'appalachian'
  | 'rockymountain'
  | 'pacificnw'
  | 'midwest'
  | 'southwest';

export const REGION_LABELS: Record<RegionKey, string> = {
  appalachian: 'Appalachian / Eastern',
  rockymountain: 'Rocky Mountain',
  pacificnw: 'Pacific Northwest',
  midwest: 'Great Lakes / Midwest',
  southwest: 'Southwest Tailwaters',
};

/**
 * Detect US trout region from lat/lng using bounding-box logic.
 * Falls back to 'appalachian' for anything unmatched (Eastern US default).
 */
export function detectRegion(lat: number, lng: number): RegionKey {
  // Pacific coast states (west of -116)
  if (lng < -116) return 'pacificnw';
  // Rocky Mountain corridor: CO, WY, MT, ID, UT — east of -116, north of 36
  if (lng >= -116 && lng < -102 && lat >= 36) return 'rockymountain';
  // Southwest tailwaters: AZ, NM, NV — south of 36
  if (lng >= -114 && lng < -102 && lat < 36) return 'southwest';
  // Great Lakes / Midwest belt: MN, WI, MI, north-central
  if (lat >= 41 && lng >= -97 && lng < -80) return 'midwest';
  // Default: Appalachian / Eastern (SE, Mid-Atlantic, NE)
  return 'appalachian';
}

// ── Appalachian / Eastern ─────────────────────────────────────────────────────
// Western NC, Southern Appalachian, Catskills, Mid-Atlantic
// Davidson River, Tuckasegee, Delaware River, Beaverkill area patterns

export const APPALACHIAN_HATCHES: HatchInfo[] = [
  {
    insect: 'Blue-Winged Olive (BWO)',
    latinName: 'Baetis spp.',
    months: [1, 2, 3, 4, 10, 11, 12],
    waterTempMin: 38,
    waterTempMax: 55,
    timeOfDay: 'midday',
    flies: [
      { name: 'BWO Sparkle Dun', pattern: 'Blue-Winged Olive Sparkle Dun', size: '18-22', type: 'dry', confidence: 'high', notes: 'Best during overcast skies and light rain.' },
      { name: 'Pheasant Tail Nymph', pattern: 'Pheasant Tail', size: '16-20', type: 'nymph', confidence: 'high', notes: 'Dead-drift in the film on the rise.',
        imitates: 'a BWO mayfly nymph drifting just under the surface',
        looksLike: 'slim, brown, natural',
        rigInstructions: '1. Add a small strike indicator 2x the water depth above the fly.\n2. Tie to 5x or 6x tippet with an improved clinch knot.\n3. Add a tiny split shot 6 inches above the fly in deeper water.',
        howToFish: 'Cast upstream. Let it drift at the same speed as the current, just beneath the surface. Watch the indicator for any pause or twitch — that\'s your strike. During hatches, fish will be near the surface.' },
      { name: 'RS2', pattern: 'RS2 Emerger', size: '18-22', type: 'emerger', confidence: 'high', notes: 'Deadly during emergence. Hang it off a dry fly.' },
    ],
  },
  {
    insect: 'Quill Gordon',
    latinName: 'Epeorus pleuralis',
    months: [2, 3, 4],
    waterTempMin: 45,
    waterTempMax: 55,
    timeOfDay: 'midday',
    flies: [
      { name: 'Quill Gordon Dry', pattern: 'Quill Gordon', size: '12-14', type: 'dry', confidence: 'high', notes: 'First major dry fly hatch of the season. Fish the riffles.' },
      { name: 'Hare\'s Ear Nymph', pattern: 'Gold-Ribbed Hare\'s Ear', size: '12-16', type: 'nymph', confidence: 'high', notes: 'Swing soft hackle variants in the current seam.',
        imitates: 'a mayfly nymph tumbling along the bottom during a hatch',
        looksLike: 'tan, fuzzy, buggy',
        rigInstructions: '1. Add a strike indicator 1.5–2x the depth of the water above the fly.\n2. Tie to 5x tippet. Add a split shot 8 inches above the fly.\n3. The gold bead sinks it — no need for heavy weight in moderate current.',
        howToFish: 'Wade into a riffle. Cast upstream at a 45° angle. Let it sink and drift along the bottom. When you reach the end of your drift, let the fly swing up through the current — fish often hit it then.' },
    ],
  },
  {
    insect: 'Hendrickson',
    latinName: 'Ephemerella subvaria',
    months: [3, 4, 5],
    waterTempMin: 50,
    waterTempMax: 60,
    timeOfDay: 'afternoon',
    flies: [
      { name: 'Hendrickson Dry', pattern: 'Hendrickson', size: '12-14', type: 'dry', confidence: 'high', notes: 'Classic afternoon hatch on the Tuckasegee and Delaware.' },
      { name: 'Red Quill', pattern: 'Red Quill', size: '12-14', type: 'dry', confidence: 'high', notes: 'Male dun imitation. Fish flat water.' },
      { name: 'Soft Hackle Pheasant Tail', pattern: 'Soft Hackle PT', size: '14-16', type: 'emerger', confidence: 'medium', notes: 'Swing in the current just before emergence.' },
    ],
  },
  {
    insect: 'Grannom (Mother\'s Day) Caddis',
    latinName: 'Brachycentrus spp.',
    months: [4, 5],
    waterTempMin: 52,
    waterTempMax: 65,
    timeOfDay: 'afternoon',
    flies: [
      { name: 'Elk Hair Caddis', pattern: 'Elk Hair Caddis', size: '14-16', type: 'dry', confidence: 'high', notes: 'Skitter on the surface. Massive hatches on Appalachian streams in late April/May.',
        imitates: 'an adult caddisfly sitting or skittering on the surface',
        looksLike: 'tan, tent-winged, buoyant',
        rigInstructions: '1. Tie to end of 9 ft 5x leader using improved clinch knot.\n2. Apply floatant (Gink or Loon) to the fly — it needs to float high.\n3. No indicator needed — watch the fly.',
        howToFish: 'During caddis hatches, fish get aggressive. Cast across the stream, then twitch the fly as it drifts — drag is OK here, unlike mayfly fishing. Fish will chase it. Set the hook the moment you see a splash.' },
      { name: 'Beadhead Caddis Larva', pattern: 'Green Caddis Larva', size: '14-16', type: 'nymph', confidence: 'high', notes: 'Green body with black bead. Deadly before the hatch.',
        imitates: 'a caddisfly larva in its case, drifting along the bottom',
        looksLike: 'small, green, beaded',
        rigInstructions: '1. Add a strike indicator 2x the depth above the fly.\n2. Tie to 5x tippet. Add a split shot 6 inches above the fly.\n3. This fly sinks well — don\'t over-weight it.',
        howToFish: 'Best before and during caddis hatches. Cast upstream into riffles and let it dead-drift along the bottom. Watch the indicator closely for any movement. Fish it through pool edges and seams.' },
      { name: 'X-Caddis', pattern: 'X-Caddis', size: '14-16', type: 'emerger', confidence: 'high', notes: 'Trailing shuck emerger. Fish in the surface film.' },
    ],
  },
  {
    insect: 'Yellow Sally (Little Yellow Stonefly)',
    latinName: 'Isoperla spp.',
    months: [5, 6, 7],
    waterTempMin: 58,
    waterTempMax: 72,
    timeOfDay: 'morning',
    flies: [
      { name: 'Yellow Sally Dry', pattern: 'Yellow Sally', size: '14-16', type: 'dry', confidence: 'high', notes: 'Summer staple in the Appalachians. Fish pocket water.' },
      { name: 'Stimulator (Yellow)', pattern: 'Yellow Stimulator', size: '12-16', type: 'dry', confidence: 'high', notes: 'Also imitates golden stoneflies. Great attractor pattern.' },
    ],
  },
  {
    insect: 'Light Cahill',
    latinName: 'Stenacron spp.',
    months: [5, 6, 7],
    waterTempMin: 58,
    waterTempMax: 70,
    timeOfDay: 'evening',
    flies: [
      { name: 'Light Cahill', pattern: 'Light Cahill', size: '12-16', type: 'dry', confidence: 'high', notes: 'Classic summer evening hatch. Fish until dark.' },
      { name: 'Parachute Adams', pattern: 'Parachute Adams', size: '14-18', type: 'dry', confidence: 'medium', notes: 'Good general attractor when you can\'t ID the hatch.' },
    ],
  },
  {
    insect: 'Sulphur',
    latinName: 'Ephemerella dorothea',
    months: [5, 6],
    waterTempMin: 55,
    waterTempMax: 68,
    timeOfDay: 'evening',
    flies: [
      { name: 'Sulphur Parachute', pattern: 'Sulphur Parachute', size: '14-18', type: 'dry', confidence: 'high', notes: 'Olive/yellow body. Key evening hatch on Eastern trout streams.' },
      { name: 'CDC Sulphur Emerger', pattern: 'CDC Sulphur', size: '16-18', type: 'emerger', confidence: 'high', notes: 'Fish in the surface film during emergence.' },
    ],
  },
  {
    insect: 'Isonychia',
    latinName: 'Isonychia bicolor',
    months: [6, 7, 8, 9],
    waterTempMin: 60,
    waterTempMax: 75,
    timeOfDay: 'evening',
    flies: [
      { name: 'Slate Drake', pattern: 'Slate Drake / Mahogany Dun', size: '10-12', type: 'dry', confidence: 'high', notes: 'Large mayfly. Excellent dry fly fishing late summer evenings.' },
      { name: 'Isonychia Nymph', pattern: 'Isonychia Nymph', size: '10-12', type: 'nymph', confidence: 'high', notes: 'Fast swimmer. Swing it through fast water.' },
    ],
  },
  {
    insect: 'Trico',
    latinName: 'Tricorythodes spp.',
    months: [7, 8, 9],
    waterTempMin: 58,
    waterTempMax: 70,
    timeOfDay: 'morning',
    flies: [
      { name: 'Trico Spinner', pattern: 'Trico Poly Spinner', size: '20-24', type: 'dry', confidence: 'high', notes: 'Early morning spinner falls. Long leaders, fine tippet (6X-7X).' },
      { name: 'Trico Dun', pattern: 'Black/Olive Trico', size: '20-24', type: 'dry', confidence: 'medium', notes: 'Very small. Fish flat calm pools.' },
    ],
  },
  {
    insect: 'Fall Caddis (October Caddis)',
    latinName: 'Pycnopsyche spp.',
    months: [9, 10, 11],
    waterTempMin: 45,
    waterTempMax: 60,
    timeOfDay: 'afternoon',
    flies: [
      { name: 'Orange Stimulator', pattern: 'Orange Stimulator', size: '8-12', type: 'dry', confidence: 'high', notes: 'Largest caddis of the year. Fish riffles and pocketwater.' },
      { name: 'Goddard Caddis', pattern: 'Goddard Caddis', size: '10-12', type: 'dry', confidence: 'high', notes: 'High-floating pattern, easy to track in broken water.' },
    ],
  },
];

// ── Rocky Mountain ────────────────────────────────────────────────────────────
// CO, WY, MT, ID, UT — South Platte, Big Horn, Madison, Henry's Fork, Green River

export const ROCKY_MOUNTAIN_HATCHES: HatchInfo[] = [
  {
    insect: 'Skwala Stonefly',
    latinName: 'Skwala spp.',
    months: [2, 3, 4],
    waterTempMin: 38,
    waterTempMax: 52,
    timeOfDay: 'midday',
    flies: [
      { name: 'Skwala Dry', pattern: 'Skwala Adult', size: '8-10', type: 'dry', confidence: 'high', notes: 'First big dry fly opportunity of the Rockies season. Fish runs and riffles.' },
      { name: 'Skwala Stonefly Nymph', pattern: 'Rubberlegs / Pat\'s Stone', size: '8-10', type: 'nymph', confidence: 'high', notes: 'Large stonefly nymph, dead drift along the bottom.' },
    ],
  },
  {
    insect: 'Blue-Winged Olive (BWO)',
    latinName: 'Baetis spp.',
    months: [3, 4, 5, 9, 10, 11],
    waterTempMin: 38,
    waterTempMax: 55,
    timeOfDay: 'midday',
    flies: [
      { name: 'BWO Parachute', pattern: 'Parachute BWO', size: '18-22', type: 'dry', confidence: 'high', notes: 'Overcast, rainy days produce the best hatches. Fish slow water.' },
      { name: 'Pheasant Tail', pattern: 'Pheasant Tail Nymph', size: '16-20', type: 'nymph', confidence: 'high', notes: 'Dead-drift near the surface during the hatch.' },
      { name: 'Sparkle Dun BWO', pattern: 'BWO Sparkle Dun', size: '18-22', type: 'emerger', confidence: 'high', notes: 'Deadly when fish are refusing dries — try a flush-floating emerger.' },
    ],
  },
  {
    insect: 'Pale Morning Dun (PMD)',
    latinName: 'Ephemerella inermis',
    months: [6, 7, 8],
    waterTempMin: 52,
    waterTempMax: 68,
    timeOfDay: 'morning',
    flies: [
      { name: 'PMD Parachute', pattern: 'PMD Parachute', size: '16-18', type: 'dry', confidence: 'high', notes: 'Henry\'s Fork / Big Horn staple. Yellow-olive body, match the size.' },
      { name: 'PMD Cripple', pattern: 'PMD Cripple', size: '16-18', type: 'emerger', confidence: 'high', notes: 'Trout key in on cripples. Very effective on selective fish.' },
      { name: 'Sparkle Dun PMD', pattern: 'PMD Sparkle Dun', size: '16-18', type: 'emerger', confidence: 'high', notes: 'Parachute-style with trailing shuck. Fish in flat water.' },
    ],
  },
  {
    insect: 'Green Drake',
    latinName: 'Drunella grandis',
    months: [6, 7],
    waterTempMin: 55,
    waterTempMax: 65,
    timeOfDay: 'midday',
    flies: [
      { name: 'Parachute Green Drake', pattern: 'Parachute Green Drake', size: '10-12', type: 'dry', confidence: 'high', notes: 'Biggest hatch of the Rockies. Fish go crazy — use stout tippet.' },
      { name: 'Olive CDC Comparadun', pattern: 'Green Drake Comparadun', size: '10-12', type: 'dry', confidence: 'high', notes: 'Low-riding pattern for picky fish in flat water.' },
      { name: 'Flashback Hare\'s Ear', pattern: 'Flashback GRHE', size: '10-14', type: 'nymph', confidence: 'medium', notes: 'Pre-hatch nymphing, fish deep then rising.' },
    ],
  },
  {
    insect: 'Golden Stonefly',
    latinName: 'Hesperoperla / Calineuria spp.',
    months: [6, 7],
    waterTempMin: 58,
    waterTempMax: 72,
    timeOfDay: 'morning',
    flies: [
      { name: 'Stimulator (Golden)', pattern: 'Golden Stimulator', size: '6-10', type: 'dry', confidence: 'high', notes: 'Egg-laying adults skitter on the surface. Cover water fast.' },
      { name: 'Pat\'s Rubber Legs', pattern: 'Pat\'s Rubber Legs', size: '6-10', type: 'nymph', confidence: 'high', notes: 'Big, heavy nymph — dead drift along the bottom in fast water.' },
    ],
  },
  {
    insect: 'Trico',
    latinName: 'Tricorythodes spp.',
    months: [7, 8, 9],
    waterTempMin: 58,
    waterTempMax: 70,
    timeOfDay: 'morning',
    flies: [
      { name: 'Trico Spinner', pattern: 'Trico Poly Spinner', size: '20-24', type: 'dry', confidence: 'high', notes: 'Spinner fall from 7–10am on flat tailwaters. 6X-7X tippet required.' },
      { name: 'Trico CDC Dun', pattern: 'Trico CDC', size: '22-24', type: 'dry', confidence: 'medium', notes: 'Fish when spinners aren\'t yet on the water.' },
    ],
  },
];

// ── Pacific Northwest ─────────────────────────────────────────────────────────
// WA, OR, N. CA — Deschutes, Yakima, McKenzie, Trinity, Upper Sacramento

export const PACIFIC_NW_HATCHES: HatchInfo[] = [
  {
    insect: 'Skwala Stonefly',
    latinName: 'Skwala americana',
    months: [2, 3, 4],
    waterTempMin: 38,
    waterTempMax: 52,
    timeOfDay: 'midday',
    flies: [
      { name: 'Skwala Dry', pattern: 'Skwala Adult', size: '8-10', type: 'dry', confidence: 'high', notes: 'Yakima and other PNW tailwaters come alive. First dry fly hatch of the year.' },
      { name: 'Stonefly Nymph', pattern: 'Pat\'s Rubber Legs', size: '8-10', type: 'nymph', confidence: 'high', notes: 'Dead-drift near the bottom before emergence.' },
    ],
  },
  {
    insect: 'March Brown',
    latinName: 'Rhithrogena morrisoni',
    months: [3, 4, 5],
    waterTempMin: 45,
    waterTempMax: 58,
    timeOfDay: 'afternoon',
    flies: [
      { name: 'March Brown Parachute', pattern: 'Parachute March Brown', size: '12-14', type: 'dry', confidence: 'high', notes: 'Classic spring hatch on PNW rivers. Brown/tan body, heavy hackle.' },
      { name: 'Hare\'s Ear Soft Hackle', pattern: 'Hare\'s Ear Soft Hackle', size: '12-14', type: 'emerger', confidence: 'high', notes: 'Swing wet through the current seam — deadly approach.' },
    ],
  },
  {
    insect: 'Salmonfly (Giant Stonefly)',
    latinName: 'Pteronarcys californica',
    months: [5, 6],
    waterTempMin: 50,
    waterTempMax: 62,
    timeOfDay: 'afternoon',
    flies: [
      { name: 'Sofa Pillow', pattern: 'Sofa Pillow', size: '4-6', type: 'dry', confidence: 'high', notes: 'Deschutes specialty. Biggest dry fly fishing of the year — fish near the banks.' },
      { name: 'Bird\'s Stonefly', pattern: 'Bird\'s Stone', size: '4-6', type: 'dry', confidence: 'high', notes: 'Orange/red body. Watch for egg-laying adults in the morning.' },
      { name: 'Stonefly Nymph', pattern: 'Kaufmann Stone (black)', size: '4-6', type: 'nymph', confidence: 'high', notes: 'Large dark nymph — fish it deep weeks before the adult hatch.' },
    ],
  },
  {
    insect: 'Golden Stonefly',
    latinName: 'Acroneuria / Calineuria spp.',
    months: [6, 7],
    waterTempMin: 55,
    waterTempMax: 70,
    timeOfDay: 'morning',
    flies: [
      { name: 'Stimulator (Golden)', pattern: 'Golden Stimulator', size: '6-10', type: 'dry', confidence: 'high', notes: 'Follows the salmonfly hatch. Cover water quickly along the banks.' },
      { name: 'Rubber Legs', pattern: 'Pat\'s Rubber Legs', size: '6-10', type: 'nymph', confidence: 'medium', notes: 'High-stick nymph in pocket water and riffles.' },
    ],
  },
  {
    insect: 'Pale Morning Dun (PMD)',
    latinName: 'Ephemerella inermis',
    months: [6, 7, 8],
    waterTempMin: 52,
    waterTempMax: 65,
    timeOfDay: 'evening',
    flies: [
      { name: 'PMD Parachute', pattern: 'PMD Parachute', size: '16-18', type: 'dry', confidence: 'high', notes: 'Yakima and Deschutes tailout staple. Match the olive-yellow body closely.' },
      { name: 'CDC PMD Cripple', pattern: 'PMD CDC Cripple', size: '16-18', type: 'emerger', confidence: 'high', notes: 'Fish refuse dries during heavy emergence — try a cripple.' },
    ],
  },
  {
    insect: 'Pale Evening Dun',
    latinName: 'Heptagenia spp.',
    months: [6, 7, 8],
    waterTempMin: 55,
    waterTempMax: 68,
    timeOfDay: 'evening',
    flies: [
      { name: 'Pale Evening Dun', pattern: 'Light Cahill / PED', size: '14-16', type: 'dry', confidence: 'high', notes: 'Best fishing 6–9pm. Light yellow body, delicate presentation.' },
      { name: 'CDC Comparadun', pattern: 'PED Comparadun', size: '14-16', type: 'dry', confidence: 'medium', notes: 'Flush-floating style for selective evening risers.' },
    ],
  },
  {
    insect: 'October Caddis',
    latinName: 'Dicosmoecus spp.',
    months: [9, 10, 11],
    waterTempMin: 45,
    waterTempMax: 60,
    timeOfDay: 'afternoon',
    flies: [
      { name: 'Orange Stimulator', pattern: 'Orange Stimulator', size: '6-10', type: 'dry', confidence: 'high', notes: 'Giant orange caddis — one of the best hatches of the Deschutes fall season.' },
      { name: 'Goddard Caddis', pattern: 'Goddard Caddis', size: '8-10', type: 'dry', confidence: 'high', notes: 'Highly buoyant. Skitter on the surface to trigger strikes.' },
    ],
  },
];

// ── Great Lakes / Midwest ─────────────────────────────────────────────────────
// MN, WI, MI, Great Lakes tributaries — Au Sable, Brule, spring creeks

export const MIDWEST_HATCHES: HatchInfo[] = [
  {
    insect: 'Hendrickson',
    latinName: 'Ephemerella subvaria',
    months: [4, 5],
    waterTempMin: 48,
    waterTempMax: 60,
    timeOfDay: 'afternoon',
    flies: [
      { name: 'Hendrickson Dry', pattern: 'Hendrickson', size: '12-14', type: 'dry', confidence: 'high', notes: 'First major hatch of the Midwest. Au Sable and Brule River classic.' },
      { name: 'Red Quill', pattern: 'Red Quill', size: '12-14', type: 'dry', confidence: 'high', notes: 'Male dun. Fish flat water and slow runs.' },
    ],
  },
  {
    insect: 'Sulphur / Pale Evening Dun',
    latinName: 'Ephemerella dorothea',
    months: [5, 6],
    waterTempMin: 55,
    waterTempMax: 68,
    timeOfDay: 'evening',
    flies: [
      { name: 'Sulphur Parachute', pattern: 'Sulphur Parachute', size: '16-18', type: 'dry', confidence: 'high', notes: 'Classic evening hatch on Great Lakes tributaries. Fish rises in slower water.' },
      { name: 'Comparadun Sulphur', pattern: 'Sulphur Comparadun', size: '16-18', type: 'dry', confidence: 'high', notes: 'Low-profile pattern for selective risers.' },
    ],
  },
  {
    insect: 'Brown Drake',
    latinName: 'Ephemera simulans',
    months: [6],
    waterTempMin: 58,
    waterTempMax: 68,
    timeOfDay: 'evening',
    flies: [
      { name: 'Brown Drake Parachute', pattern: 'Brown Drake', size: '10-12', type: 'dry', confidence: 'high', notes: 'Michigan Au Sable specialty. Large yellow-brown mayfly. Heavy spinner falls at dusk.' },
      { name: 'Brown Drake Spinner', pattern: 'Brown Drake Poly Spinner', size: '10-12', type: 'dry', confidence: 'high', notes: 'Spent-wing spinner. Fish the spinner fall after sunset.' },
    ],
  },
  {
    insect: 'Hex (Hexagenia)',
    latinName: 'Hexagenia limbata',
    months: [6, 7],
    waterTempMin: 62,
    waterTempMax: 72,
    timeOfDay: 'evening',
    flies: [
      { name: 'Hex Dry', pattern: 'Hexagenia Dry / Parachute Hex', size: '4-8', type: 'dry', confidence: 'high', notes: 'The Midwest epic hatch. Enormous yellow mayfly — comes off after dark. Fish by sound.' },
      { name: 'Hex Wiggle Nymph', pattern: 'Hex Wiggle Nymph', size: '4-8', type: 'nymph', confidence: 'high', notes: 'Burrowing nymph imitation. Use a strip-and-pause retrieve in the evening.' },
      { name: 'Hex Spinner', pattern: 'Poly Hex Spinner', size: '4-8', type: 'dry', confidence: 'high', notes: 'Spent-wing late at night. Some of the biggest browns of the year eat Hex spinners.' },
    ],
  },
  {
    insect: 'Trico',
    latinName: 'Tricorythodes spp.',
    months: [7, 8, 9],
    waterTempMin: 58,
    waterTempMax: 70,
    timeOfDay: 'morning',
    flies: [
      { name: 'Trico Spinner', pattern: 'Trico Poly Spinner', size: '20-24', type: 'dry', confidence: 'high', notes: 'Spinner fall from 7–10am on flat spring creeks. Use 6X-7X tippet.' },
      { name: 'Trico Dun', pattern: 'Olive/Black Trico', size: '22-24', type: 'dry', confidence: 'medium', notes: 'Very small — light tippet, long leader, careful approach.' },
    ],
  },
  {
    insect: 'White Fly (White Mayfly)',
    latinName: 'Ephoron leukon',
    months: [8, 9],
    waterTempMin: 62,
    waterTempMax: 72,
    timeOfDay: 'evening',
    flies: [
      { name: 'White Wulff', pattern: 'White Wulff', size: '12-14', type: 'dry', confidence: 'high', notes: 'Massive August evening hatch. Pure white fly. Fish rises after 8pm.' },
      { name: 'CDC White Emerger', pattern: 'White CDC Emerger', size: '14-16', type: 'emerger', confidence: 'high', notes: 'Fish in the surface film — trout target cripples heavily during this hatch.' },
    ],
  },
  {
    insect: 'Blue-Winged Olive (BWO)',
    latinName: 'Baetis spp.',
    months: [10, 11],
    waterTempMin: 38,
    waterTempMax: 55,
    timeOfDay: 'midday',
    flies: [
      { name: 'BWO Parachute', pattern: 'Parachute BWO', size: '18-22', type: 'dry', confidence: 'high', notes: 'Late season classic. Best on cloudy, cool days. Fish slow water.' },
      { name: 'Pheasant Tail Nymph', pattern: 'Pheasant Tail', size: '16-20', type: 'nymph', confidence: 'high', notes: 'Dead-drift near the surface during the hatch.' },
    ],
  },
];

// ── Southwest Tailwaters ──────────────────────────────────────────────────────
// AZ, NM, NV — San Juan, Lees Ferry, Frying Pan, Roaring Fork, Green River (UT)
// Year-round tailwater fisheries, dominated by midges and BWO

export const SOUTHWEST_HATCHES: HatchInfo[] = [
  {
    insect: 'Midge',
    latinName: 'Chironomidae spp.',
    months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    waterTempMin: 34,
    waterTempMax: 65,
    timeOfDay: 'midday',
    flies: [
      { name: 'Zebra Midge', pattern: 'Zebra Midge', size: '18-24', type: 'nymph', confidence: 'high', notes: 'San Juan staple. Red or black body with silver wire rib. Fish under an indicator.' },
      { name: 'Mercury Midge', pattern: 'Mercury Midge', size: '20-24', type: 'nymph', confidence: 'high', notes: 'Silver bead, clear body. Deadly in the surface film just below.' },
      { name: 'Griffith\'s Gnat', pattern: 'Griffith\'s Gnat', size: '18-24', type: 'dry', confidence: 'high', notes: 'Cluster midge pattern. Best during heavy surface activity.' },
    ],
  },
  {
    insect: 'Blue-Winged Olive (BWO)',
    latinName: 'Baetis spp.',
    months: [1, 2, 3, 4, 10, 11, 12],
    waterTempMin: 38,
    waterTempMax: 55,
    timeOfDay: 'midday',
    flies: [
      { name: 'Parachute BWO', pattern: 'Parachute BWO', size: '18-22', type: 'dry', confidence: 'high', notes: 'Best on cloudy, breezy afternoons on the San Juan and Lees Ferry.' },
      { name: 'RS2 Emerger', pattern: 'RS2', size: '20-22', type: 'emerger', confidence: 'high', notes: 'Classic San Juan emerger. Hang in the surface film.' },
      { name: 'Pheasant Tail Soft Hackle', pattern: 'PT Soft Hackle', size: '18-20', type: 'emerger', confidence: 'high', notes: 'Swing or dead-drift just subsurface during the hatch.' },
    ],
  },
  {
    insect: 'Caddis',
    latinName: 'Hydropsychidae spp.',
    months: [4, 5, 6],
    waterTempMin: 50,
    waterTempMax: 68,
    timeOfDay: 'afternoon',
    flies: [
      { name: 'Elk Hair Caddis', pattern: 'Elk Hair Caddis', size: '14-18', type: 'dry', confidence: 'high', notes: 'Spring caddis activity on Southwest tailwaters. Fish riffled sections.' },
      { name: 'Green Caddis Larva', pattern: 'Green Caddis Larva', size: '14-18', type: 'nymph', confidence: 'high', notes: 'Dead-drift in the gravel. Year-round producer.' },
    ],
  },
  {
    insect: 'Pale Morning Dun (PMD)',
    latinName: 'Ephemerella inermis',
    months: [6, 7, 8],
    waterTempMin: 55,
    waterTempMax: 68,
    timeOfDay: 'morning',
    flies: [
      { name: 'PMD Parachute', pattern: 'PMD Parachute', size: '16-18', type: 'dry', confidence: 'high', notes: 'Summer tailwater hatch. Fish the slower, flatter sections early morning.' },
      { name: 'PMD Nymph', pattern: 'PMD Emerger / Barr Emerger', size: '16-18', type: 'emerger', confidence: 'high', notes: 'Barr\'s PMD emerger is a staple. Fish it just below the surface.' },
    ],
  },
  {
    insect: 'Trico',
    latinName: 'Tricorythodes spp.',
    months: [7, 8, 9],
    waterTempMin: 60,
    waterTempMax: 72,
    timeOfDay: 'morning',
    flies: [
      { name: 'Trico Spinner', pattern: 'Trico Poly Spinner', size: '20-24', type: 'dry', confidence: 'high', notes: 'Morning spinner falls on tailwaters. Use 6X or 7X tippet, long leader.' },
    ],
  },
];

// ── Region map ────────────────────────────────────────────────────────────────

export const REGION_HATCHES: Record<RegionKey, HatchInfo[]> = {
  appalachian: APPALACHIAN_HATCHES,
  rockymountain: ROCKY_MOUNTAIN_HATCHES,
  pacificnw: PACIFIC_NW_HATCHES,
  midwest: MIDWEST_HATCHES,
  southwest: SOUTHWEST_HATCHES,
};

// ── Year-round attractor patterns ─────────────────────────────────────────────

export const ATTRACTOR_PATTERNS: FlyRecommendation[] = [
  { name: 'Royal Wulff', pattern: 'Royal Wulff', size: '10-14', type: 'dry', confidence: 'medium', notes: 'Classic attractor. Always worth trying in pocket water and riffles.',
    imitates: 'no specific bug — a bright, flashy fly that triggers curiosity strikes',
    looksLike: 'white wing, red body',
    rigInstructions: '1. Tie to end of 9 ft leader with 5x tippet using an improved clinch knot.\n2. Apply floatant (like Gink) to the fly before casting.\n3. No indicator needed — watch the fly on the surface.',
    howToFish: 'Stand downstream and cast upstream at a 45° angle. Let the fly drift naturally with the current — don\'t drag it. When it disappears or you see a splash, lift the rod immediately.' },
  { name: 'Parachute Adams', pattern: 'Parachute Adams', size: '12-18', type: 'dry', confidence: 'medium', notes: 'All-purpose dry fly. Never leave home without it.',
    imitates: 'a generic adult mayfly sitting on the surface',
    looksLike: 'gray, white wing post',
    rigInstructions: '1. Tie to end of 9 ft leader with 5x tippet using an improved clinch knot.\n2. Apply floatant to the fly before every few casts.\n3. No indicator — watch the white wing post on the water.',
    howToFish: 'Wade into a riffle or run. Cast upstream and slightly across. Let it drift over where fish are holding (behind rocks, in seams). When it goes under or a fish jumps, set the hook.' },
  { name: 'Woolly Bugger (Olive/Black)', pattern: 'Woolly Bugger', size: '4-10', type: 'streamer', confidence: 'medium', notes: 'Strip through deep pools for large trout. Especially effective after rain.',
    imitates: 'a small baitfish, leech, or large crayfish',
    looksLike: 'big, dark, wiggly',
    rigInstructions: '1. Use a 7.5 ft leader and 3x–4x tippet (heavier than for nymphs — big fly, big fish).\n2. Tie on with a loop knot (not a clinch knot) so the fly swims freely.\n3. No indicator — you\'ll feel the strike.',
    howToFish: 'Cast across the stream or downstream. Let it sink 2–3 seconds, then strip it back in short 6-inch pulls with pauses. Hold on — strikes are aggressive. Fish the deepest, slowest pools.' },
  { name: 'Copper John', pattern: 'Copper John', size: '14-18', type: 'nymph', confidence: 'high', notes: 'Heavy nymph, gets deep fast. Year-round producer on any trout stream.',
    imitates: 'a stonefly or mayfly nymph crawling along the bottom',
    looksLike: 'shiny copper, slim',
    rigInstructions: '1. Add a strike indicator 1.5–2x the water depth above the fly (e.g., 4 ft deep = 6–8 ft above).\n2. Tie Copper John to 5x–6x tippet using an improved clinch knot.\n3. Optional: add a small split shot 6 inches above the fly in fast water.',
    howToFish: 'Cast upstream and slightly across. Keep the indicator drifting at the same speed as the current (dead drift). If the indicator dips, hesitates, or moves sideways — set the hook immediately.' },
  { name: 'San Juan Worm', pattern: 'San Juan Worm (Red)', size: '10-14', type: 'nymph', confidence: 'high', notes: 'Deadly after rain and high water. Works everywhere.',
    imitates: 'a real worm washed into the stream by rain',
    looksLike: 'red, wiggly, simple',
    rigInstructions: '1. Add a strike indicator 1.5x the water depth above the fly.\n2. Tie the worm to 4x–5x tippet — it\'s a big fly that attracts big fish.\n3. Add a split shot 8 inches above the fly to get it to the bottom.',
    howToFish: 'Best after rain or when the water looks slightly murky. Cast upstream and let it dead-drift along the bottom. Watch the indicator — any twitch or pause is a fish. Great for beginners.' },
  { name: 'Zebra Midge', pattern: 'Zebra Midge', size: '18-22', type: 'nymph', confidence: 'high', notes: 'Year-round tailwater and spring creek nymph. Fish under an indicator.',
    imitates: 'a tiny midge larva — the most abundant food trout eat year-round',
    looksLike: 'tiny, black, ribbed',
    rigInstructions: '1. Add a strike indicator about 3 ft above the fly.\n2. Tie to 6x or 7x tippet — very fine, for tiny flies.\n3. No split shot needed; the bead head sinks it. Use two midges on the same rig if allowed.',
    howToFish: 'Cast upstream into slow to medium current. Let it drift naturally near the bottom. The indicator will only move slightly when a fish eats it — watch closely. Good in tailwaters and pools.' },
];

// ── Main function ─────────────────────────────────────────────────────────────

export function getRecommendedFlies(
  month: number,
  waterTempF: number | null,
  region: RegionKey = 'appalachian',
  includeAttractors = true
): { hatches: HatchInfo[]; attractors: FlyRecommendation[]; regionLabel: string } {
  const allHatches = REGION_HATCHES[region];

  const activeHatches = allHatches.filter((hatch) => {
    const monthMatch = hatch.months.includes(month);
    if (!monthMatch) return false;
    if (waterTempF !== null) {
      return waterTempF >= hatch.waterTempMin && waterTempF <= hatch.waterTempMax;
    }
    return true;
  });

  return {
    hatches: activeHatches,
    attractors: includeAttractors ? ATTRACTOR_PATTERNS : [],
    regionLabel: REGION_LABELS[region],
  };
}

export function getTimeOfDayAdvice(hour: number): string {
  if (hour < 6) return 'Pre-dawn: streamer fishing with big flies can produce big trout.';
  if (hour < 9) return 'Early morning: check for Trico or Hex spinner falls. Nymph rigs work well.';
  if (hour < 12) return 'Mid-morning: BWO hatches on overcast days. Nymphing remains productive.';
  if (hour < 14) return 'Midday: dry fly action on warm days. Look for rises. Caddis adults active in summer.';
  if (hour < 17) return 'Afternoon: prime time. Most afternoon hatches peak 2–4pm. Watch for rising fish.';
  if (hour < 20) return 'Evening: best dry fly fishing of the day. Sulphur, PMD, and Isonychia peak now.';
  return 'After dark: brown trout feed aggressively on streamers. Use a mouse pattern in summer.';
}
