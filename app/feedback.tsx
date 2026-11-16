import React, { useState } from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/Colors';
import { supabase } from '../lib/supabase';

const vintageBorder = {
  borderWidth: 2,
  borderColor: Colors.cardBorder,
  shadowColor: '#000',
  shadowOffset: { width: 4, height: 4 },
  shadowOpacity: 0.2,
  shadowRadius: 0,
  elevation: 4,
};

type CatchResult = 'yes' | 'some' | 'none';
type WaterType = 'riffle' | 'pool' | 'run' | 'tailout' | 'pocket';
type TimeOfDay = 'early_morning' | 'mid_morning' | 'afternoon' | 'evening';

const CATCH_OPTIONS: { value: CatchResult; label: string; emoji: string }[] = [
  { value: 'yes',  label: 'Got \'em!',       emoji: '🎣' },
  { value: 'some', label: 'A few bites',     emoji: '🎯' },
  { value: 'none', label: 'Blanked today',   emoji: '🤷' },
];

const WATER_TYPES: { value: WaterType; label: string }[] = [
  { value: 'riffle',   label: 'Riffle' },
  { value: 'pool',     label: 'Pool' },
  { value: 'run',      label: 'Run' },
  { value: 'tailout',  label: 'Tailout' },
  { value: 'pocket',   label: 'Pocket Water' },
];

const TIME_OPTIONS: { value: TimeOfDay; label: string }[] = [
  { value: 'early_morning', label: 'Early Morning (before 9am)' },
  { value: 'mid_morning',   label: 'Mid Morning (9am–noon)' },
  { value: 'afternoon',     label: 'Afternoon (noon–4pm)' },
  { value: 'evening',       label: 'Evening (4pm+)' },
];

interface FlyChip {
  name: string;
  worked: boolean | null; // null = not rated
}

const QUICK_FLIES = [
  'Pheasant Tail', 'Copper John', 'Hare\'s Ear', 'San Juan Worm',
  'Zebra Midge', 'Elk Hair Caddis', 'Parachute Adams', 'Woolly Bugger',
  'Stimulator', 'Prince Nymph', 'RS2', 'BWO Sparkle Dun',
];

export default function FeedbackScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [catchResult, setCatchResult] = useState<CatchResult | null>(null);
  const [waterTypes, setWaterTypes] = useState<WaterType[]>([]);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay | null>(null);
  const [flyChips, setFlyChips] = useState<FlyChip[]>([]);
  const [customFly, setCustomFly] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  function toggleWaterType(w: WaterType) {
    setWaterTypes((prev) =>
      prev.includes(w) ? prev.filter((x) => x !== w) : [...prev, w]
    );
  }

  function addFly(name: string) {
    if (!name.trim()) return;
    if (flyChips.some((f) => f.name.toLowerCase() === name.toLowerCase())) return;
    setFlyChips((prev) => [...prev, { name: name.trim(), worked: null }]);
  }

  function rateFly(name: string, worked: boolean) {
    setFlyChips((prev) =>
      prev.map((f) => f.name === name ? { ...f, worked: f.worked === worked ? null : worked } : f)
    );
  }

  function removeFly(name: string) {
    setFlyChips((prev) => prev.filter((f) => f.name !== name));
  }

  async function handleSave() {
    if (!catchResult) {
      Alert.alert('Missing Info', 'Please select how the fishing went.');
      return;
    }

    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Sign In Required', 'Please sign in to save your session.');
        return;
      }
      const { error } = await supabase.from('fishing_sessions').insert({
        user_id: user.id,
        catch_result: catchResult,
        water_types: waterTypes,
        time_of_day: timeOfDay,
        flies_used: flyChips.map((f) => ({ name: f.name, worked: f.worked })),
        notes: notes.trim() || null,
        fished_at: new Date().toISOString(),
      });

      if (error) throw error;

      Alert.alert('Saved!', 'Your session has been logged. Thanks for the feedback!', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      Alert.alert('Error', `Could not save session: ${msg}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={[styles.container, { paddingTop: insets.top + 8 }]}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="chevron-back" size={24} color={Colors.cream} />
          </TouchableOpacity>
          <Text style={styles.pageTitle}>How'd It Go?</Text>
          <View style={{ width: 24 }} />
        </View>
        <View style={styles.divider} />

        {/* Catch Result */}
        <Text style={styles.sectionLabel}>How was the fishing?</Text>
        <View style={styles.catchRow}>
          {CATCH_OPTIONS.map(({ value, label, emoji }) => (
            <TouchableOpacity
              key={value}
              style={[styles.catchCard, catchResult === value && styles.catchCardActive]}
              onPress={() => setCatchResult(value)}
              activeOpacity={0.75}
            >
              <Text style={styles.catchEmoji}>{emoji}</Text>
              <Text style={[styles.catchLabel, catchResult === value && styles.catchLabelActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Time of Day */}
        <Text style={styles.sectionLabel}>When did you fish?</Text>
        <View style={styles.pillGroup}>
          {TIME_OPTIONS.map(({ value, label }) => (
            <TouchableOpacity
              key={value}
              style={[styles.pill, timeOfDay === value && styles.pillActive]}
              onPress={() => setTimeOfDay(timeOfDay === value ? null : value)}
              activeOpacity={0.75}
            >
              <Text style={[styles.pillText, timeOfDay === value && styles.pillTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Water Type */}
        <Text style={styles.sectionLabel}>Where were the fish holding? <Text style={styles.optionalNote}>(pick all that apply)</Text></Text>
        <View style={styles.pillGroup}>
          {WATER_TYPES.map(({ value, label }) => (
            <TouchableOpacity
              key={value}
              style={[styles.pill, waterTypes.includes(value) && styles.pillActive]}
              onPress={() => toggleWaterType(value)}
              activeOpacity={0.75}
            >
              <Text style={[styles.pillText, waterTypes.includes(value) && styles.pillTextActive]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Flies */}
        <Text style={styles.sectionLabel}>What did you fish? <Text style={styles.optionalNote}>(tap to rate)</Text></Text>
        <View style={styles.quickFliesWrap}>
          {QUICK_FLIES.map((name) => (
            <TouchableOpacity
              key={name}
              style={[styles.quickFlyChip, flyChips.some((f) => f.name === name) && styles.quickFlyChipActive]}
              onPress={() => flyChips.some((f) => f.name === name) ? removeFly(name) : addFly(name)}
              activeOpacity={0.75}
            >
              <Text style={[styles.quickFlyText, flyChips.some((f) => f.name === name) && styles.quickFlyTextActive]}>{name}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Custom fly input */}
        <View style={styles.customFlyRow}>
          <TextInput
            style={styles.customFlyInput}
            placeholder="Add a fly..."
            placeholderTextColor={Colors.creamDim}
            value={customFly}
            onChangeText={setCustomFly}
            onSubmitEditing={() => { addFly(customFly); setCustomFly(''); }}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={styles.customFlyBtn}
            onPress={() => { addFly(customFly); setCustomFly(''); }}
            activeOpacity={0.75}
          >
            <Ionicons name="add" size={20} color={Colors.bgPrimary} />
          </TouchableOpacity>
        </View>

        {/* Rated fly chips */}
        {flyChips.length > 0 && (
          <View style={[styles.card, { marginBottom: 20 }]}>
            <Text style={styles.cardSubtitle}>Rate what worked:</Text>
            {flyChips.map((fly) => (
              <View key={fly.name} style={styles.flyRatingRow}>
                <Text style={styles.flyRatingName}>{fly.name}</Text>
                <View style={styles.flyRatingBtns}>
                  <TouchableOpacity
                    style={[styles.ratingBtn, fly.worked === true && styles.ratingBtnWorked]}
                    onPress={() => rateFly(fly.name, true)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.ratingBtnText, fly.worked === true && { color: Colors.statusGood }]}>Worked</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.ratingBtn, fly.worked === false && styles.ratingBtnDidnt]}
                    onPress={() => rateFly(fly.name, false)}
                    activeOpacity={0.75}
                  >
                    <Text style={[styles.ratingBtnText, fly.worked === false && { color: Colors.accent }]}>Didn't</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => removeFly(fly.name)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Ionicons name="close-circle-outline" size={18} color={Colors.creamDim} />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Notes */}
        <Text style={styles.sectionLabel}>Notes <Text style={styles.optionalNote}>(optional)</Text></Text>
        <TextInput
          style={styles.notesInput}
          placeholder="Water conditions, what worked, spots to remember..."
          placeholderTextColor={Colors.creamDim}
          value={notes}
          onChangeText={setNotes}
          multiline
          numberOfLines={4}
          textAlignVertical="top"
        />

        {/* Save */}
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} activeOpacity={0.85} disabled={saving}>
          {saving ? (
            <ActivityIndicator color={Colors.bgPrimary} />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={20} color={Colors.bgPrimary} />
              <Text style={styles.saveBtnText}>Save Session</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelBtn} onPress={() => router.back()} activeOpacity={0.75}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bgPrimary },
  content: { paddingHorizontal: 20, paddingBottom: 48 },

  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  pageTitle: {
    fontSize: 28,
    fontFamily: 'Fraunces_900Black',
    color: Colors.cream,
    letterSpacing: -0.5,
  },
  divider: {
    width: 60, height: 4, backgroundColor: Colors.gold + '4d',
    borderRadius: 2, marginBottom: 28,
  },

  sectionLabel: {
    fontSize: 11,
    fontFamily: 'DM_Sans_900Black',
    color: Colors.gold,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: 12,
  },
  optionalNote: {
    fontSize: 10,
    fontFamily: 'DM_Sans_400Regular',
    color: Colors.creamDim,
    textTransform: 'none',
    letterSpacing: 0,
  },

  // Catch cards
  catchRow: { flexDirection: 'row', gap: 10, marginBottom: 28 },
  catchCard: {
    flex: 1, alignItems: 'center', paddingVertical: 16, borderRadius: 12,
    backgroundColor: Colors.cardBg, ...vintageBorder,
  },
  catchCardActive: { borderColor: Colors.gold, backgroundColor: Colors.gold + '15' },
  catchEmoji: { fontSize: 24, marginBottom: 6 },
  catchLabel: { fontSize: 11, fontFamily: 'DM_Sans_900Black', color: Colors.cardTextMuted, textAlign: 'center', letterSpacing: 0.5 },
  catchLabelActive: { color: Colors.gold },

  // Pills
  pillGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 },
  pill: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100,
    borderWidth: 2, borderColor: Colors.cream + '1a', backgroundColor: Colors.cardBg,
  },
  pillActive: { borderColor: Colors.gold, backgroundColor: Colors.gold + '15' },
  pillText: { fontSize: 12, fontFamily: 'DM_Sans_700Bold', color: Colors.cardTextMuted },
  pillTextActive: { color: Colors.gold },

  // Quick fly chips
  quickFliesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  quickFlyChip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 100,
    borderWidth: 1.5, borderColor: Colors.cream + '1a', backgroundColor: Colors.bgSecondary,
  },
  quickFlyChipActive: { borderColor: Colors.gold + '88', backgroundColor: Colors.gold + '15' },
  quickFlyText: { fontSize: 12, fontFamily: 'DM_Sans_400Regular', color: Colors.creamMuted },
  quickFlyTextActive: { color: Colors.gold },

  // Custom fly input
  customFlyRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  customFlyInput: {
    flex: 1, backgroundColor: Colors.cardBg, borderRadius: 10,
    borderWidth: 2, borderColor: Colors.cardBorder,
    paddingHorizontal: 14, paddingVertical: 10,
    fontSize: 13, fontFamily: 'DM_Sans_400Regular', color: Colors.cardText,
  },
  customFlyBtn: {
    backgroundColor: Colors.gold, borderRadius: 10,
    width: 44, alignItems: 'center', justifyContent: 'center',
  },

  // Fly rating
  card: { backgroundColor: Colors.cardBg, borderRadius: 12, padding: 16, ...vintageBorder },
  cardSubtitle: { fontSize: 10, fontFamily: 'DM_Sans_900Black', color: Colors.cardTextDim, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 10 },
  flyRatingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: Colors.cardBorder },
  flyRatingName: { flex: 1, fontSize: 14, fontFamily: 'DM_Sans_700Bold', color: Colors.cardText },
  flyRatingBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ratingBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100, borderWidth: 1.5, borderColor: Colors.cream + '22' },
  ratingBtnWorked: { borderColor: Colors.statusGood + '88', backgroundColor: Colors.statusGood + '15' },
  ratingBtnDidnt:  { borderColor: Colors.accent + '88', backgroundColor: Colors.accent + '15' },
  ratingBtnText: { fontSize: 11, fontFamily: 'DM_Sans_700Bold', color: Colors.cardTextMuted },

  // Notes
  notesInput: {
    backgroundColor: Colors.cardBg, borderRadius: 12,
    borderWidth: 2, borderColor: Colors.cardBorder,
    paddingHorizontal: 14, paddingVertical: 12,
    fontSize: 13, fontFamily: 'DM_Sans_400Regular', color: Colors.cardText,
    minHeight: 100, marginBottom: 28,
  },

  // Buttons
  saveBtn: {
    backgroundColor: Colors.gold, borderRadius: 12, padding: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginBottom: 10,
  },
  saveBtnText: { fontSize: 15, fontFamily: 'DM_Sans_900Black', color: Colors.bgPrimary, textTransform: 'uppercase', letterSpacing: 1 },
  cancelBtn: {
    backgroundColor: Colors.bgSecondary, borderRadius: 12, padding: 14,
    alignItems: 'center', borderWidth: 2, borderColor: Colors.cream + '1a',
  },
  cancelBtnText: { fontSize: 14, color: Colors.creamMuted, fontFamily: 'DM_Sans_700Bold' },
});
