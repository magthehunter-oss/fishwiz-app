import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getRecommendedFlies, detectRegion, ATTRACTOR_PATTERNS, HatchInfo, FlyRecommendation, getTimeOfDayAdvice } from '../lib/hatchChart';
import { useLocationStore } from '../lib/locationStore';
import { useSkillLevel } from '../lib/skillLevel';
import { Colors } from '../constants/Colors';

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function FlyTypeIcon({ type }: { type: string }) {
  const map: Record<string, { label: string; color: string }> = {
    dry:      { label: 'DRY', color: Colors.statusGood },
    nymph:    { label: 'NYM', color: Colors.gold },
    streamer: { label: 'STR', color: Colors.accent },
    emerger:  { label: 'EMG', color: Colors.statusWarn },
  };
  const { label, color } = map[type] ?? { label: 'FLY', color: Colors.creamDim };
  return (
    <View style={{
      backgroundColor: color + '22',
      borderWidth: 1.5,
      borderColor: color + '66',
      borderRadius: 4,
      paddingHorizontal: 5,
      paddingVertical: 2,
      minWidth: 30,
      alignItems: 'center',
    }}>
      <Text style={{ fontSize: 8, color, fontFamily: 'DM_Sans_900Black', letterSpacing: 0.8 }}>
        {label}
      </Text>
    </View>
  );
}

const vintageBorder = {
  borderWidth: 2,
  borderColor: Colors.cardBorder,
  shadowColor: '#000',
  shadowOffset: { width: 4, height: 4 },
  shadowOpacity: 0.2,
  shadowRadius: 0,
  elevation: 4,
};

export default function FliesScreen() {
  const insets = useSafeAreaInsets();
  const { location } = useLocationStore();
  const { skillLevel } = useSkillLevel();
  const isBeginner = skillLevel === 'beginner';
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [waterTemp, setWaterTemp] = useState<number | null>(null);
  const [expandedHatch, setExpandedHatch] = useState<string | null>(null);
  const [showAttractors, setShowAttractors] = useState(false);
  const [showRigGuide, setShowRigGuide] = useState(false);

  const region = location ? detectRegion(location.lat, location.lng) : 'appalachian';
  const { hatches, regionLabel } = getRecommendedFlies(selectedMonth, waterTemp, region);
  const hour = now.getHours();
  const timeAdvice = getTimeOfDayAdvice(hour);

  const confidenceColor = (c: FlyRecommendation['confidence']): string => {
    if (c === 'high') return Colors.statusGood;
    if (c === 'medium') return Colors.statusWarn;
    return Colors.statusDanger;
  };

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top + 8 }]}
      contentContainerStyle={styles.content}
    >
      {/* Header */}
      <Text style={styles.screenTitle}>What's Hatching</Text>

      {/* Month Selector */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.monthScroll}>
        {MONTH_NAMES.map((name, i) => {
          const m = i + 1;
          return (
            <TouchableOpacity
              key={m}
              style={[styles.monthBtn, selectedMonth === m && styles.monthBtnActive]}
              onPress={() => setSelectedMonth(m)}
            >
              <Text style={[styles.monthText, selectedMonth === m && styles.monthTextActive]}>{name}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Time of Day */}
      <View style={styles.timeCard}>
        <Ionicons name="time-outline" size={16} color={Colors.gold} />
        <Text style={styles.timeText}>{timeAdvice}</Text>
      </View>

      {/* Section heading */}
      <Text style={styles.sectionTitle}>
        Active Hatches — {MONTH_NAMES[selectedMonth - 1]}
        {hatches.length > 0 ? `  (${hatches.length})` : ''}
      </Text>
      <Text style={styles.regionLabel}>Region: {regionLabel}</Text>

      {/* Legend */}
      <View style={styles.legendCard}>
        <View style={styles.legendRow}>
          <FlyTypeIcon type="dry" />
          <FlyTypeIcon type="nymph" />
          <FlyTypeIcon type="streamer" />
          <FlyTypeIcon type="emerger" />
          <Text style={styles.legendTypeNote}>= fly type</Text>
        </View>
        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: Colors.statusGood }]} />
          <Text style={styles.legendText}>High</Text>
          <View style={[styles.legendDot, { backgroundColor: Colors.statusWarn }]} />
          <Text style={styles.legendText}>Medium</Text>
          <View style={[styles.legendDot, { backgroundColor: Colors.statusDanger }]} />
          <Text style={styles.legendText}>Low confidence</Text>
        </View>
        <Text style={styles.legendSizeNote}>#18-22 = recommended hook size</Text>
      </View>

      {hatches.length === 0 && (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            No major hatches this month — fish attractor patterns below. BWO nymphs are always worth a shot.
          </Text>
        </View>
      )}

      {hatches.map((hatch) => isBeginner ? (
        hatch.flies.filter((f) => f.confidence === 'high' && (f.imitates || f.rigInstructions)).map((fly) => (
          <BeginnerFlyCard key={fly.name} fly={fly} hatch={hatch} />
        ))
      ) : (
        <HatchCard
          key={hatch.insect}
          hatch={hatch}
          expanded={expandedHatch === hatch.insect}
          onToggle={() => setExpandedHatch(expandedHatch === hatch.insect ? null : hatch.insect)}
          confidenceColor={confidenceColor}
        />
      ))}

      {/* Rig Guide — Beginners only */}
      {isBeginner && (
        <>
          <TouchableOpacity style={styles.attractorHeader} onPress={() => setShowRigGuide(!showRigGuide)}>
            <Text style={styles.sectionTitle}>How to Set Up Your Rig</Text>
            <Ionicons name={showRigGuide ? 'chevron-up' : 'chevron-down'} size={18} color={Colors.gold} />
          </TouchableOpacity>
          {showRigGuide && <RigGuide />}
        </>
      )}

      {/* Attractor Patterns */}
      <TouchableOpacity
        style={styles.attractorHeader}
        onPress={() => setShowAttractors(!showAttractors)}
      >
        <Text style={styles.sectionTitle}>Year-Round Attractors</Text>
        <Ionicons name={showAttractors ? 'chevron-up' : 'chevron-down'} size={18} color={Colors.gold} />
      </TouchableOpacity>

      {showAttractors && (
        <View style={styles.attractorCard}>
          {ATTRACTOR_PATTERNS.map((fly, idx) => isBeginner && (fly.imitates || fly.rigInstructions) ? (
            <BeginnerFlyCard key={fly.name} fly={fly} />
          ) : (
            <View key={fly.name} style={[styles.flyRow, idx > 0 && styles.flyRowBorder]}>
              <FlyTypeIcon type={fly.type} />
              <Text style={styles.flyName} numberOfLines={1}>{fly.name}</Text>
              <View style={styles.flySizeBadge}>
                <Text style={styles.flySizeText}>#{fly.size}</Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function HatchCard({
  hatch, expanded, onToggle, confidenceColor,
}: {
  hatch: HatchInfo;
  expanded: boolean;
  onToggle: () => void;
  confidenceColor: (c: FlyRecommendation['confidence']) => string;
}) {
  return (
    <View style={styles.hatchCard}>
      <TouchableOpacity style={styles.hatchHeader} onPress={onToggle} activeOpacity={0.7}>
        <View style={styles.hatchTitleBlock}>
          <Text style={styles.hatchName}>{hatch.insect}</Text>
          <Text style={styles.hatchLatin}>{hatch.latinName}</Text>
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={Colors.cardTextDim} />
      </TouchableOpacity>

      <View style={styles.timingStrip}>
        <View style={styles.timingPill}>
          <Ionicons name="time-outline" size={11} color={Colors.gold} />
          <Text style={styles.timingText}>
            {hatch.timeOfDay.charAt(0).toUpperCase() + hatch.timeOfDay.slice(1)}
          </Text>
        </View>
        <View style={styles.timingPill}>
          <Ionicons name="water-outline" size={11} color={Colors.gold} />
          <Text style={styles.timingText}>{hatch.waterTempMin}–{hatch.waterTempMax}°F</Text>
        </View>
      </View>

      {expanded ? (
        <View style={styles.flyList}>
          {hatch.flies.map((fly, idx) => (
            <View key={fly.name} style={[styles.flyRow, idx > 0 && styles.flyRowBorder]}>
              <FlyTypeIcon type={fly.type} />
              <Text style={styles.flyName} numberOfLines={1}>{fly.name}</Text>
              <View style={[styles.confDot, { backgroundColor: confidenceColor(fly.confidence) }]} />
              <View style={styles.flySizeBadge}>
                <Text style={styles.flySizeText}>#{fly.size}</Text>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.flyPreviewList}>
          {hatch.flies.slice(0, 3).map((fly, idx) => (
            <View key={fly.name} style={[styles.flyRow, idx > 0 && styles.flyRowBorder]}>
              <FlyTypeIcon type={fly.type} />
              <Text style={styles.flyName} numberOfLines={1}>{fly.name}</Text>
              <View style={styles.flySizeBadge}>
                <Text style={styles.flySizeText}>#{fly.size}</Text>
              </View>
            </View>
          ))}
          {hatch.flies.length > 3 && (
            <Text style={styles.moreFlies}>+{hatch.flies.length - 3} more — tap to expand</Text>
          )}
        </View>
      )}
    </View>
  );
}

function BeginnerFlyCard({ fly, hatch }: { fly: FlyRecommendation; hatch?: HatchInfo }) {
  const [expanded, setExpanded] = useState(false);
  const typeColors: Record<string, string> = {
    dry: Colors.statusGood, nymph: Colors.gold, streamer: Colors.accent, emerger: Colors.statusWarn,
  };
  const color = typeColors[fly.type] ?? Colors.creamDim;
  return (
    <View style={[styles.beginnerCard, { borderColor: color + '55' }]}>
      <TouchableOpacity style={styles.beginnerCardHeader} onPress={() => setExpanded(!expanded)} activeOpacity={0.75}>
        <View style={{ flex: 1 }}>
          {hatch && <Text style={styles.beginnerHatchLabel}>{hatch.insect}</Text>}
          <Text style={styles.beginnerFlyName}>{fly.name} <Text style={styles.beginnerFlySize}>#{fly.size}</Text></Text>
          {fly.looksLike && (
            <Text style={styles.beginnerLooksLike}>{fly.looksLike}</Text>
          )}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <View style={[styles.beginnerTypePill, { backgroundColor: color + '22', borderColor: color + '55' }]}>
            <Text style={[styles.beginnerTypeText, { color }]}>{fly.type.toUpperCase()}</Text>
          </View>
          <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={Colors.cardTextDim} />
        </View>
      </TouchableOpacity>

      {fly.imitates && (
        <View style={styles.beginnerImitatesRow}>
          <Ionicons name="eye-outline" size={13} color={Colors.gold} />
          <Text style={styles.beginnerImitatesText}>Looks like: {fly.imitates}</Text>
        </View>
      )}

      {expanded && (
        <View style={styles.beginnerExpanded}>
          {fly.rigInstructions && (
            <View style={styles.beginnerSection}>
              <Text style={styles.beginnerSectionTitle}>How to Rig It</Text>
              <Text style={styles.beginnerBody}>{fly.rigInstructions}</Text>
            </View>
          )}
          {fly.howToFish && (
            <View style={[styles.beginnerSection, { marginTop: 10 }]}>
              <Text style={styles.beginnerSectionTitle}>How to Fish It</Text>
              <Text style={styles.beginnerBody}>{fly.howToFish}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const RIGS = [
  {
    name: 'Single Nymph',
    diagram: `
  [indicator]
       |
    ~3 ft
       |
  [split shot]
       |
    ~6 in
       |
    [nymph]`,
    tip: 'Best starting rig. Simple to set up and covers most trout situations. Use a Pheasant Tail or Copper John.',
  },
  {
    name: 'Two-Nymph Rig',
    diagram: `
  [indicator]
       |
    ~3 ft
       |
  [split shot]
       |
    ~8 in
       |
  [point fly]
       |
    ~12 in
       |
 [dropper fly]`,
    tip: 'Most effective rig for catching trout. Use a heavier fly (like Copper John) on top and a smaller fly (like Zebra Midge) below.',
  },
  {
    name: 'Dry-Dropper',
    diagram: `
  [dry fly]
       |
    ~18 in
       |
  [nymph]`,
    tip: 'No indicator needed — the dry fly floats and acts as one. Use an Elk Hair Caddis or Adams on top, Pheasant Tail below.',
  },
  {
    name: 'Streamer',
    diagram: `
  [7.5 ft leader]
       |
  [3x–4x tippet]
       |
  [Woolly Bugger]
  → strip, pause, strip`,
    tip: 'No indicator. Cast across or downstream, strip back in short pulses. Fish the deepest, slowest pools.',
  },
];

function RigGuide() {
  const [openRig, setOpenRig] = useState<string | null>(null);
  return (
    <View style={styles.rigGuide}>
      {RIGS.map((rig) => (
        <View key={rig.name} style={styles.rigCard}>
          <TouchableOpacity style={styles.rigHeader} onPress={() => setOpenRig(openRig === rig.name ? null : rig.name)} activeOpacity={0.75}>
            <Text style={styles.rigName}>{rig.name}</Text>
            <Ionicons name={openRig === rig.name ? 'chevron-up' : 'chevron-down'} size={16} color={Colors.cardTextDim} />
          </TouchableOpacity>
          {openRig === rig.name && (
            <View style={styles.rigBody}>
              <Text style={styles.rigDiagram}>{rig.diagram}</Text>
              <Text style={styles.rigTip}>{rig.tip}</Text>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bgPrimary },
  content: { paddingHorizontal: 20, paddingBottom: 36 },

  screenTitle: {
    fontSize: 28,
    fontFamily: 'Fraunces_900Black',
    color: Colors.cream,
    letterSpacing: -0.5,
    marginBottom: 16,
    textTransform: 'uppercase',
  },

  // Month selector
  monthScroll: { marginBottom: 14 },
  monthBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 100,
    borderWidth: 2,
    borderColor: Colors.cream + '1a',
    marginRight: 6,
    backgroundColor: Colors.bgSecondary,
  },
  monthBtnActive: { backgroundColor: Colors.gold, borderColor: Colors.gold },
  monthText: { fontSize: 11, fontFamily: 'DM_Sans_900Black', color: Colors.creamMuted, letterSpacing: 1, textTransform: 'uppercase' },
  monthTextActive: { color: Colors.bgPrimary },

  // Time of day card
  timeCard: {
    flexDirection: 'row', gap: 10, alignItems: 'flex-start',
    backgroundColor: Colors.cardBg, borderRadius: 10, padding: 14,
    marginBottom: 20, ...vintageBorder,
  },
  timeText: { flex: 1, fontSize: 13, color: Colors.cardTextMuted, lineHeight: 19, fontFamily: 'DM_Sans_400Regular' },

  // Section titles
  sectionTitle: {
    fontSize: 14, fontFamily: 'DM_Sans_900Black', color: Colors.cream,
    marginBottom: 10, marginTop: 4, textTransform: 'uppercase', letterSpacing: 1.5,
  },
  attractorHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginTop: 8, marginBottom: 4,
  },

  regionLabel: {
    fontSize: 11,
    color: Colors.creamMuted,
    fontFamily: 'DM_Sans_400Regular',
    marginBottom: 12,
    marginTop: -6,
    opacity: 0.7,
  },

  // Legend
  legendCard: {
    backgroundColor: Colors.cardBg,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
    ...vintageBorder,
    gap: 6,
  },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 10, color: Colors.cardTextMuted, fontFamily: 'DM_Sans_900Black', textTransform: 'uppercase', letterSpacing: 0.8, marginRight: 8 },
  legendTypeNote: { fontSize: 10, color: Colors.cardTextDim, fontFamily: 'DM_Sans_400Regular', opacity: 0.7, marginLeft: 4 },
  legendSizeNote: { fontSize: 10, color: Colors.cardTextDim, fontFamily: 'DM_Sans_400Regular', opacity: 0.7 },

  // Empty state
  emptyCard: {
    backgroundColor: Colors.cardBg, borderRadius: 12, padding: 16,
    marginBottom: 12, ...vintageBorder,
  },
  emptyText: { fontSize: 13, color: Colors.cardTextMuted, lineHeight: 20, fontFamily: 'DM_Sans_400Regular' },

  // Hatch card
  hatchCard: {
    backgroundColor: Colors.cardBg, borderRadius: 12,
    marginBottom: 12, ...vintageBorder, overflow: 'hidden',
  },
  hatchHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start', padding: 16, paddingBottom: 10,
  },
  hatchTitleBlock: { flex: 1, paddingRight: 8 },
  hatchName: { fontSize: 20, fontFamily: 'Fraunces_900Black', color: Colors.cardText, marginBottom: 2, letterSpacing: -0.3 },
  hatchLatin: { fontSize: 12, color: Colors.cardTextMuted, fontStyle: 'italic', fontFamily: 'DM_Sans_400Regular' },

  // Timing
  timingStrip: {
    flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 14, flexWrap: 'wrap',
  },
  timingPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: Colors.bgPrimary, borderWidth: 2, borderColor: Colors.gold + '33',
    borderRadius: 100, paddingHorizontal: 10, paddingVertical: 4,
  },
  timingText: { fontSize: 10, color: Colors.gold, fontFamily: 'DM_Sans_900Black', letterSpacing: 1, textTransform: 'uppercase' },

  // Fly rows
  flyList: { borderTopWidth: 2, borderTopColor: Colors.cardBorder, paddingVertical: 4 },
  flyPreviewList: { borderTopWidth: 2, borderTopColor: Colors.cardBorder, paddingVertical: 4 },
  flyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  flyRowBorder: { borderTopWidth: 1, borderTopColor: Colors.cardBorder },
  flyEmoji: { fontSize: 18, width: 24, textAlign: 'center' },
  flyName: { flex: 1, fontSize: 14, color: Colors.cardText, fontFamily: 'DM_Sans_700Bold', letterSpacing: -0.2 },
  flySizeBadge: {
    backgroundColor: Colors.gold + '1a',
    borderWidth: 2,
    borderColor: Colors.gold + '33',
    borderRadius: 100,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  flySizeText: { fontSize: 9, color: Colors.gold, fontFamily: 'DM_Sans_900Black', letterSpacing: 1, textTransform: 'uppercase' },
  confDot: { width: 7, height: 7, borderRadius: 4 },
  moreFlies: { fontSize: 11, color: Colors.gold, paddingHorizontal: 16, paddingBottom: 10, fontFamily: 'DM_Sans_900Black', letterSpacing: 0.5 },

  // Attractor card
  attractorCard: {
    backgroundColor: Colors.cardBg, borderRadius: 12,
    ...vintageBorder, overflow: 'hidden',
  },

  // Beginner fly card
  beginnerCard: {
    backgroundColor: Colors.cardBg, borderRadius: 12, marginBottom: 14,
    borderWidth: 2, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 0.2, shadowRadius: 0, elevation: 4,
  },
  beginnerCardHeader: { flexDirection: 'row', alignItems: 'flex-start', padding: 16, gap: 10 },
  beginnerHatchLabel: { fontSize: 10, fontFamily: 'DM_Sans_900Black', color: Colors.gold, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 3 },
  beginnerFlyName: { fontSize: 17, fontFamily: 'Fraunces_900Black', color: Colors.cardText, letterSpacing: -0.3 },
  beginnerFlySize: { fontSize: 14, color: Colors.cardTextMuted, fontFamily: 'DM_Sans_400Regular' },
  beginnerLooksLike: { fontSize: 12, color: Colors.cardTextMuted, fontFamily: 'DM_Sans_400Regular', marginTop: 3, fontStyle: 'italic' },
  beginnerTypePill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 100, borderWidth: 1.5 },
  beginnerTypeText: { fontSize: 9, fontFamily: 'DM_Sans_900Black', letterSpacing: 1 },
  beginnerImitatesRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  beginnerImitatesText: { flex: 1, fontSize: 12, color: Colors.cardTextMuted, fontFamily: 'DM_Sans_400Regular', lineHeight: 17 },
  beginnerExpanded: { borderTopWidth: 1, borderTopColor: Colors.cardBorder, padding: 16, gap: 4 },
  beginnerSection: {},
  beginnerSectionTitle: { fontSize: 10, fontFamily: 'DM_Sans_900Black', color: Colors.gold, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 8 },
  beginnerBody: { fontSize: 13, color: Colors.cardText, fontFamily: 'DM_Sans_400Regular', lineHeight: 20 },

  // Rig guide
  rigGuide: { gap: 10, marginBottom: 16 },
  rigCard: { backgroundColor: Colors.cardBg, borderRadius: 12, overflow: 'hidden', borderWidth: 2, borderColor: Colors.cardBorder },
  rigHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  rigName: { fontSize: 15, fontFamily: 'Fraunces_900Black', color: Colors.cardText, letterSpacing: -0.2 },
  rigBody: { borderTopWidth: 1, borderTopColor: Colors.cardBorder, padding: 16, gap: 12 },
  rigDiagram: { fontFamily: 'DM_Sans_400Regular', fontSize: 13, color: Colors.gold, lineHeight: 20 },
  rigTip: { fontSize: 13, fontFamily: 'DM_Sans_400Regular', color: Colors.cardTextMuted, lineHeight: 19 },
});
