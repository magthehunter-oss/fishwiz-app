import React, { useEffect, useState } from 'react';
import Constants from 'expo-constants';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import type { Session } from '@supabase/supabase-js';
import { Colors } from '../constants/Colors';
import { supabase } from '../lib/supabase';
import { signOut, deleteAccount } from '../lib/auth';
import { useSkillLevel, SkillLevel } from '../lib/skillLevel';
import { usePurchaseStore } from '../lib/purchaseStore';
import { PaywallModal } from './paywall';

const vintageBorder = {
  borderWidth: 2,
  borderColor: Colors.cardBorder,
  shadowColor: '#000',
  shadowOffset: { width: 4, height: 4 },
  shadowOpacity: 0.2,
  shadowRadius: 0,
  elevation: 4,
};

function SettingsRow({ label, value, onPress, url }: {
  label: string;
  value?: string;
  onPress?: () => void;
  url?: string;
}) {
  const handlePress = url ? () => Linking.openURL(url) : onPress;
  if (handlePress) {
    return (
      <TouchableOpacity style={styles.row} onPress={handlePress} activeOpacity={0.7}>
        <Text style={styles.rowLabel}>{label}</Text>
        <View style={styles.rowRight}>
          {value && <Text style={styles.rowValue}>{value}</Text>}
          <Ionicons name="open-outline" size={14} color={Colors.gold} />
        </View>
      </TouchableOpacity>
    );
  }
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {value && <Text style={styles.rowValue}>{value}</Text>}
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const { skillLevel, setSkillLevel } = useSkillLevel();
  const { isSubscribed, redeemCode } = usePurchaseStore();
  const [deleting, setDeleting] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  async function handleRedeemCode() {
    try {
      await redeemCode();
    } catch (err: any) {
      Alert.alert('Redeem a Code', err?.message ?? 'Could not open the redemption screen. Please try again.');
    }
  }

  function handleSignOut() {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => signOut() },
    ]);
  }

  function handleDeleteAccount() {
    Alert.alert(
      'Delete Account',
      'This permanently deletes your account and all of your data. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Are you sure?',
              'Your account and saved data will be permanently deleted.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: async () => {
                    setDeleting(true);
                    try {
                      await deleteAccount();
                    } catch (err) {
                      const msg = err instanceof Error ? err.message : 'Unknown error';
                      Alert.alert('Error', `Could not delete account: ${msg}`);
                    } finally {
                      setDeleting(false);
                    }
                  },
                },
              ]
            );
          },
        },
      ]
    );
  }

  return (
    <>
    <ScrollView
      style={[styles.container, { paddingTop: insets.top + 8 }]}
      contentContainerStyle={styles.content}
    >
      <Text style={styles.pageTitle}>Settings</Text>
      <View style={styles.divider} />

      {/* FishWiz Pro */}
      <Section title="FishWiz Pro">
        {isSubscribed ? (
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Pro Member</Text>
            <Ionicons name="star" size={16} color={Colors.gold} />
          </View>
        ) : (
          <TouchableOpacity style={styles.row} onPress={() => setShowPaywall(true)} activeOpacity={0.7}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Upgrade to Pro</Text>
              <Text style={styles.rowNote}>Unlimited AI reports, full stream radius & more</Text>
            </View>
            <Ionicons name="star-outline" size={18} color={Colors.gold} />
          </TouchableOpacity>
        )}
        {Platform.OS === 'ios' && (
          <TouchableOpacity
            style={[styles.row, { borderBottomWidth: 0 }]}
            onPress={handleRedeemCode}
            activeOpacity={0.7}
          >
            <Text style={styles.rowLabel}>Redeem a Code</Text>
            <Ionicons name="pricetag-outline" size={16} color={Colors.gold} />
          </TouchableOpacity>
        )}
      </Section>

      {/* Account */}
      {session && (
        <Section title="Account">
          <SettingsRow label="Signed in as" value={session.user.email ?? session.user.id.slice(0, 8)} />
          <TouchableOpacity style={[styles.row, styles.signOutRow]} onPress={handleSignOut} activeOpacity={0.7}>
            <Text style={styles.signOutText}>Sign Out</Text>
            <Ionicons name="log-out-outline" size={16} color={Colors.accent} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.row, styles.signOutRow, { borderBottomWidth: 0 }]}
            onPress={handleDeleteAccount}
            disabled={deleting}
            activeOpacity={0.7}
          >
            <Text style={styles.signOutText}>Delete Account</Text>
            {deleting
              ? <ActivityIndicator size="small" color={Colors.accent} />
              : <Ionicons name="trash-outline" size={16} color={Colors.accent} />
            }
          </TouchableOpacity>
        </Section>
      )}

      {/* Angler Profile */}
      <Section title="Angler Profile">
        {([
          { level: 'beginner' as SkillLevel, label: 'Beginner', sub: 'Simple rigs, plain language, no jargon' },
          { level: 'intermediate' as SkillLevel, label: 'Intermediate', sub: 'Tactics, technique details, rig options' },
          { level: 'expert' as SkillLevel, label: 'Expert', sub: 'Nuanced tactics, mends, presentation' },
        ]).map(({ level, label, sub }) => (
          <TouchableOpacity key={level} style={styles.row} onPress={() => setSkillLevel(level)} activeOpacity={0.7}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>{label}</Text>
              <Text style={styles.rowNote}>{sub}</Text>
            </View>
            <Ionicons
              name={skillLevel === level ? 'checkmark-circle' : 'ellipse-outline'}
              size={20}
              color={skillLevel === level ? Colors.gold : Colors.cardTextDim}
            />
          </TouchableOpacity>
        ))}
      </Section>

      {/* App Info */}
      <Section title="About">
        <SettingsRow label="App" value="FishWiz" />
        <SettingsRow label="Version" value={Constants.expoConfig?.version ?? '—'} />
        <SettingsRow label="Build" value={Constants.expoConfig?.ios?.buildNumber ?? '—'} />
      </Section>

      {/* Data Sources */}
      <Section title="Data Sources">
        <SettingsRow
          label="Stream Flow & Temp"
          value="USGS Water Services"
          url="https://waterservices.usgs.gov"
        />
        <SettingsRow
          label="Location Search"
          value="OpenStreetMap Nominatim"
          url="https://nominatim.openstreetmap.org"
        />
        <SettingsRow
          label="Weather"
          value="Open-Meteo"
          url="https://open-meteo.com"
        />
        <SettingsRow
          label="Maps"
          value="OpenStreetMap / Leaflet"
          url="https://www.openstreetmap.org"
        />
      </Section>

      {/* Hatch Data */}
      <Section title="Hatch Chart">
        <View style={styles.row}>
          <Text style={styles.rowNote}>
            Hatch data is based on Southern Appalachian trout stream emergence patterns and is applicable to cold-water trout streams throughout the US. Water temperature thresholds are used to filter hatches for current conditions.
          </Text>
        </View>
      </Section>

      {/* Legal */}
      <Section title="Legal">
        <SettingsRow
          label="Privacy Policy"
          onPress={() => router.push('/privacy')}
        />
        <SettingsRow
          label="USGS Data"
          value="Public Domain"
          url="https://www.usgs.gov/policies-and-notices"
        />
        <SettingsRow
          label="OpenStreetMap"
          value="© ODbL Contributors"
          url="https://www.openstreetmap.org/copyright"
        />
        <View style={styles.row}>
          <Text style={styles.rowNote}>
            Stream gauge data is provided by the US Geological Survey (USGS) and is in the public domain. Weather data provided by Open-Meteo under CC BY 4.0.
          </Text>
        </View>
      </Section>

    </ScrollView>
    <PaywallModal visible={showPaywall} onClose={() => setShowPaywall(false)} reason="upgrade" />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bgPrimary },
  content: { paddingHorizontal: 20, paddingBottom: 48 },

  pageTitle: {
    fontSize: 40,
    fontFamily: 'Fraunces_900Black',
    color: Colors.cream,
    letterSpacing: -1,
    marginBottom: 16,
  },
  divider: {
    width: 60,
    height: 4,
    backgroundColor: Colors.gold + '4d',
    borderRadius: 2,
    marginBottom: 32,
  },

  section: { marginBottom: 28 },
  sectionTitle: {
    fontSize: 10,
    fontFamily: 'DM_Sans_900Black',
    color: Colors.gold,
    textTransform: 'uppercase',
    letterSpacing: 2,
    marginBottom: 10,
  },
  sectionCard: {
    backgroundColor: Colors.cardBg,
    borderRadius: 12,
    overflow: 'hidden',
    ...vintageBorder,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  rowLabel: {
    fontSize: 14,
    fontFamily: 'DM_Sans_700Bold',
    color: Colors.cardText,
    flex: 1,
  },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowValue: {
    fontSize: 12,
    fontFamily: 'DM_Sans_400Regular',
    color: Colors.cardTextMuted,
  },
  signOutRow: {
    justifyContent: 'space-between',
  },
  signOutText: {
    fontSize: 14,
    fontFamily: 'DM_Sans_700Bold',
    color: Colors.accent,
  },
  rowNote: {
    fontSize: 12,
    fontFamily: 'DM_Sans_400Regular',
    color: Colors.cardTextMuted,
    lineHeight: 18,
    flex: 1,
  },
});
