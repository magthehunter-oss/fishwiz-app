import Constants from 'expo-constants';
import { HatchInfo, FlyRecommendation, RegionKey } from './hatchChart';
import { NearbyGauge, flowCategoryLabel } from './usgs';
import { SkillLevel } from './skillLevel';

export interface FishingReportRequest {
  location: string;
  lat: number;
  lng: number;
  month: number;
  currentHour: number;
  waterTempF: number | null;
  flowCfs: number | null;
  flowCondition: string;
  gaugeStreamName: string;
  nearbyStreams: NearbyGauge[];
  activeHatches: HatchInfo[];
  attractorPatterns: FlyRecommendation[];
  timeOfDayAdvice: string;
  region: RegionKey;
  skillLevel: SkillLevel;
}

export interface FishingReport {
  conditions: string;
  flyRecommendations: string;
  topStreams: string;
  proTips: string;
  timing: string;
  generatedAt: string;
  /** true when the report failed to generate — do not count against free limit */
  isError?: boolean;
}

const REGION_DESCRIPTIONS: Record<RegionKey, string> = {
  appalachian: 'Appalachian and Eastern US trout streams',
  rockymountain: 'Rocky Mountain trout streams (Colorado, Wyoming, Montana, Idaho)',
  pacificnw: 'Pacific Northwest trout rivers (Washington, Oregon, Northern California)',
  midwest: 'Great Lakes and Midwest trout streams (Michigan, Wisconsin, Minnesota)',
  southwest: 'Southwest tailwater fisheries (San Juan, Lees Ferry, Green River area)',
};

function getMonthName(month: number): string {
  return [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ][month - 1] || 'Unknown';
}

function formatHour(hour: number): string {
  if (hour === 0) return '12:00 AM';
  if (hour < 12) return `${hour}:00 AM`;
  if (hour === 12) return '12:00 PM';
  return `${hour - 12}:00 PM`;
}

export async function generateFishingReport(req: FishingReportRequest, webhookOverride?: string): Promise<FishingReport> {
  const webhookUrl = webhookOverride || (Constants.expoConfig?.extra?.n8nWebhookUrl as string | undefined);
  const webhookSecret = (Constants.expoConfig?.extra?.n8nWebhookSecret as string | undefined) ?? '';

  if (!webhookUrl) {
    return {
      conditions: 'AI reports are temporarily unavailable. Please try again later.',
      flyRecommendations: '',
      topStreams: '',
      proTips: '',
      timing: '',
      generatedAt: new Date().toISOString(),
      isError: true,
    };
  }

  const monthName = getMonthName(req.month);
  const now = new Date();
  const dateStr = now.toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });

  const regionDesc = REGION_DESCRIPTIONS[req.region] ?? 'US trout streams';

  const hatchLines = req.activeHatches.length
    ? req.activeHatches.map((h) => {
        const flies = h.flies
          .map((f) => `      - ${f.name} #${f.size} (${f.type}): ${f.notes}`)
          .join('\n');
        return `  • ${h.insect} (${h.latinName}) — peaks ${h.timeOfDay}\n${flies}`;
      }).join('\n')
    : '  No confirmed hatches active — rely on attractors';

  const attractorLines = req.attractorPatterns
    .map((f) => `  • ${f.name} #${f.size}: ${f.notes}`)
    .join('\n');

  const streamLines = req.nearbyStreams.slice(0, 8).map((s, i) => {
    const flow = s.flowCfs !== null ? `${Math.round(s.flowCfs)} cfs (${flowCategoryLabel(s.flowCategory).split(' —')[0]})` : 'flow N/A';
    const temp = s.waterTempF !== null ? ` | ${s.waterTempF}°F` : '';
    return `  ${i + 1}. ${s.siteName} (${s.distanceMiles.toFixed(1)} mi) — ${flow}${temp}`;
  }).join('\n');

  const tempStr = req.waterTempF
    ? `${req.waterTempF}°F (${req.gaugeStreamName})`
    : 'not available';
  const flowStr = req.flowCfs
    ? `${Math.round(req.flowCfs)} cfs at ${req.gaugeStreamName} — ${req.flowCondition}`
    : req.flowCondition;

  const contextBlock = `Today: ${dateStr}, ${formatHour(req.currentHour)} local time
Location: ${req.location} (${req.lat.toFixed(4)}°N, ${Math.abs(req.lng).toFixed(4)}°W)

LIVE CONDITIONS:
- Water temperature: ${tempStr}
- Flow: ${flowStr}
- Time of day context: ${req.timeOfDayAdvice}

ACTIVE HATCHES (confirmed for ${monthName} at current temp):
${hatchLines}

ATTRACTOR PATTERNS (year-round producers):
${attractorLines}

NEARBY STREAMS (closest first):
${streamLines}`;

  let prompt: string;

  if (req.skillLevel === 'beginner') {
    prompt = `You are a patient fly fishing guide helping a first-time angler. Use plain English only — no jargon without explanation. Be encouraging and specific.

${contextBlock}

Write a mobile fishing briefing with exactly these 5 sections. Use the bold header exactly as written:

**Right Now**
One plain-English sentence: are fish likely feeding? Mention water temp and what it means in simple terms (e.g. "cold water = slow fish").

**Best Rig to Start With**
Recommend ONE specific rig setup (e.g. "Two-nymph rig"). Then give exactly 3 numbered steps to set it up, including: what tippet size to use (e.g. "6x"), how far above the fly to add split shot if needed, and whether to use a strike indicator (yes/no and why). Do NOT list multiple fly options — give the single best setup for right now.

**What Your Fly Looks Like**
For the main fly in your rig: describe it in 3 plain words (e.g. "small, dark, fuzzy"). Then explain in one sentence what it imitates (e.g. "It looks like a tiny insect nymph drifting underwater").

**Where to Stand and How to Cast**
One paragraph: where to physically stand relative to the water. Which direction to cast. How long to let it drift. How to tell when a fish takes the fly (what to watch for, what to feel).

**When to Fish Today**
The best 1-2 hour window remaining today in plain terms (e.g. "Fish from 2pm to 4pm when the sun gets off the water").

Keep everything simple. Assume the reader has never fly fished before.`;

  } else if (req.skillLevel === 'intermediate') {
    prompt = `You are an experienced fly fishing guide specializing in ${regionDesc}.

${contextBlock}

Write a tight mobile fishing briefing with exactly these 5 sections. Use the bold header exactly as written:

**Right Now**
What the current temperature, flow, and time of day mean for fish behavior. 2-3 sentences, specific and actionable.

**Flies to Tie On**
The 4-5 best flies for RIGHT NOW. Format each as: Fly Name #size — what it imitates, recommended tippet size (e.g. 5x), and whether to fish it on a single, dry-dropper, or two-nymph rig.

**Best Bets Today**
Top 3 streams from the list above. For each: stream name, why it's the pick, which section to target, and any regulation note (Delayed Harvest, C&R, etc.).

**Tactics for Today**
3-4 tactical points: presentation style for this flow level, where fish are holding, tippet/leader setup, and any light or weather consideration.

**When to Fish**
Best time windows remaining today and tomorrow morning. Reference hatch timing and conditions.

Be specific and local. No generic advice.`;

  } else {
    prompt = `You are an expert fly fishing guide specializing in ${regionDesc}.

${contextBlock}

Write a tight mobile fishing briefing with exactly these 5 sections. Use the bold header exactly as written:

**Right Now**
What the current temperature, flow, and time of day mean for fish behavior. 2-3 sentences, specific and actionable.

**Flies to Tie On**
The 5-7 best flies for RIGHT NOW given active hatches and conditions. Format each as: Fly Name #size — one tactical sentence on how/where to fish it. Lead with highest-confidence patterns.

**Best Bets Today**
Top 3-4 streams from the list above. For each: stream name, why it's the pick today, which section to target, and any key regulation note.

**Tactics for Today**
4-5 specific tactical points: exact mends for this flow level, drift windows and seam locations, indicator vs. high-stick nymphing preference, sight-fishing conditions if applicable, and tippet/leader setup.

**When to Fish**
Best time windows remaining today and tomorrow. Reference hatch timing, light conditions, and any temperature-driven feeding windows.

Be precise, technical, and local. Assume an experienced angler who wants specifics.`;
  }

  const fullPrompt = prompt;

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-FishWiz-Secret': webhookSecret,
      },
      body: JSON.stringify({
        prompt: fullPrompt,
        lat: req.lat,
        lng: req.lng,
        locationName: req.location,
        region: req.region,
        month: req.month,
        hour: req.currentHour,
        waterTempF: req.waterTempF,
        flowCfs: req.flowCfs,
        flowCondition: req.flowCondition,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Webhook error ${response.status}: ${error}`);
    }

    const raw = await response.text();
    if (!raw || !raw.trim()) {
      throw new Error('Webhook returned an empty response. Check your n8n workflow has a "Respond to Webhook" node.');
    }

    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      // Response is plain text — use it directly
      data = { text: raw };
    }

    // n8n returns an array — unwrap it
    const item = Array.isArray(data) ? (data as any)[0] : data;

    // If n8n already structured the report, return it directly
    if (item?.conditions || item?.flyRecommendations) {
      return {
        conditions: item.conditions || '',
        flyRecommendations: item.flyRecommendations || '',
        topStreams: item.topStreams || '',
        proTips: item.proTips || '',
        timing: item.timing || '',
        generatedAt: item.generatedAt || new Date().toISOString(),
      };
    }

    // Fallback: extract sections from raw text response
    const text: string =
      (typeof item?.text === 'string' ? item.text : null) ||
      (typeof item?.output === 'string' ? item.output : null) ||
      (typeof item?.choices?.[0]?.message?.content === 'string' ? item.choices[0].message.content : null) ||
      JSON.stringify(data);

    const extract = (header: string): string => {
      const regex = new RegExp(`\\*\\*${header}\\*\\*\\s*\\n([\\s\\S]*?)(?=\\n\\*\\*|$)`, 'i');
      const match = text.match(regex);
      return match ? match[1].trim() : '';
    };

    // Beginner uses different section headers
    const isBeginner = req.skillLevel === 'beginner';
    return {
      conditions: extract('Right Now'),
      flyRecommendations: isBeginner ? extract('Best Rig to Start With') : extract('Flies to Tie On'),
      topStreams: isBeginner ? extract('What Your Fly Looks Like') : extract('Best Bets Today'),
      proTips: isBeginner ? extract('Where to Stand and How to Cast') : extract('Tactics for Today'),
      timing: extract('When to Fish Today') || extract('When to Fish'),
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    const isNetworkError = err instanceof TypeError && err.message.includes('fetch');
    return {
      conditions: isNetworkError
        ? 'No internet connection. Check your signal and try again.'
        : 'Report generation failed. Please try again in a moment.',
      flyRecommendations: 'Check the Flies tab for hatch-chart based recommendations.',
      topStreams: '',
      proTips: '',
      timing: '',
      generatedAt: new Date().toISOString(),
      isError: true,
    };
  }
}
