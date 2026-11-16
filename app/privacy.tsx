import React from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Colors } from '../constants/Colors';

const LAST_UPDATED = 'April 2026';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <ScrollView
      style={[styles.container, { paddingTop: insets.top + 8 }]}
      contentContainerStyle={styles.content}
    >
      {/* Back button */}
      <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
        <Ionicons name="chevron-back" size={20} color={Colors.cream} />
        <Text style={styles.backText}>Settings</Text>
      </TouchableOpacity>

      <Text style={styles.pageTitle}>Privacy Policy</Text>
      <Text style={styles.lastUpdated}>Last updated: {LAST_UPDATED}</Text>

      <View style={styles.divider} />

      <Section title="Overview">
        <Text style={styles.body}>
          FishWiz is a fly fishing conditions app. When you create an account, we collect and store the minimum data necessary to provide the service. We do not sell your data or use it for advertising.
        </Text>
      </Section>

      <Section title="Account Data">
        <Text style={styles.body}>
          When you sign in with Apple, Google, or email, we store your account credentials securely via Supabase (our backend provider). We collect and store:
        </Text>
        <View style={styles.listCard}>
          <Text style={styles.listItem}>• <Text style={styles.listBold}>Email address</Text> — used to identify your account and enable sign-in</Text>
          <Text style={styles.listItem}>• <Text style={styles.listBold}>Subscription status</Text> — whether you have FishWiz Pro, stored in your profile</Text>
          <Text style={styles.listItem}>• <Text style={styles.listBold}>Session logs</Text> (optional) — catch data you voluntarily submit via the Feedback tab</Text>
        </View>
        <Text style={[styles.body, { marginTop: 10 }]}>
          You may use FishWiz without creating an account. Account features (Pro status, sync) require sign-in. You can delete your account by contacting us at thefishwiz1@gmail.com.
        </Text>
      </Section>

      <Section title="Location Data">
        <Text style={styles.body}>
          FishWiz requests your device location to find nearby USGS stream gauges and provide relevant conditions. Your precise location is used only within the app and on-device. An approximate location (city or region) may be sent to our AI report workflow when you generate a report, but no personally identifying information is included. You may also enter a location manually without enabling GPS.
        </Text>
      </Section>

      <Section title="Third-Party Services">
        <Text style={styles.body}>
          FishWiz connects to the following services:
        </Text>
        <View style={styles.listCard}>
          <Text style={styles.listItem}>• <Text style={styles.listBold}>Supabase</Text> — account authentication and profile storage (supabase.com/privacy)</Text>
          <Text style={styles.listItem}>• <Text style={styles.listBold}>RevenueCat</Text> — subscription management and purchase verification (revenuecat.com/privacy)</Text>
          <Text style={styles.listItem}>• <Text style={styles.listBold}>USGS Water Services</Text> — stream flow and temperature data (US federal, public domain)</Text>
          <Text style={styles.listItem}>• <Text style={styles.listBold}>Open-Meteo</Text> — weather forecasts (open-source, no account required)</Text>
          <Text style={styles.listItem}>• <Text style={styles.listBold}>OpenStreetMap Nominatim</Text> — location search autocomplete</Text>
          <Text style={styles.listItem}>• <Text style={styles.listBold}>AI Report</Text> (optional) — when you tap "Generate Report," your approximate location, current month, and stream conditions are sent to our AI workflow to produce a fishing briefing. No personally identifying information is included.</Text>
        </View>
        <Text style={[styles.body, { marginTop: 10 }]}>
          These services have their own privacy policies. FishWiz does not control how they handle requests.
        </Text>
      </Section>

      <Section title="Data Retention">
        <Text style={styles.body}>
          Your chosen location and search radius are stored locally on your device. Account data (email, subscription status) is stored in Supabase and retained as long as your account is active. To request deletion of your account and associated data, contact us at thefishwiz1@gmail.com.
        </Text>
      </Section>

      <Section title="Analytics & Crash Reporting">
        <Text style={styles.body}>
          FishWiz does not use any third-party analytics, advertising, or crash reporting services. No usage data is tracked or sold.
        </Text>
      </Section>

      <Section title="Children">
        <Text style={styles.body}>
          FishWiz does not knowingly collect any information from children under 13.
        </Text>
      </Section>

      <Section title="Changes to This Policy">
        <Text style={styles.body}>
          If this policy changes, the updated version will appear in-app with a new "last updated" date.
        </Text>
      </Section>

      <Section title="Contact">
        <Text style={styles.body}>
          Questions about this policy? Email thefishwiz1@gmail.com or reach out through the App Store listing.
        </Text>
      </Section>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bgPrimary },
  content: { paddingHorizontal: 20, paddingBottom: 48 },

  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 24,
  },
  backText: { fontSize: 15, color: Colors.cream, fontFamily: 'DM_Sans_700Bold' },

  pageTitle: {
    fontSize: 40,
    fontFamily: 'Fraunces_900Black',
    color: Colors.cream,
    letterSpacing: -1,
    marginBottom: 4,
  },
  lastUpdated: {
    fontSize: 11,
    color: Colors.creamDim,
    fontFamily: 'DM_Sans_400Regular',
    marginBottom: 16,
    opacity: 0.6,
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
  body: {
    fontSize: 14,
    fontFamily: 'DM_Sans_400Regular',
    color: Colors.cardTextMuted,
    lineHeight: 22,
  },
  listCard: {
    backgroundColor: Colors.bgSecondary,
    borderRadius: 10,
    padding: 14,
    marginTop: 10,
    borderWidth: 2,
    borderColor: Colors.cream + '1a',
    gap: 10,
  },
  listItem: {
    fontSize: 13,
    fontFamily: 'DM_Sans_400Regular',
    color: Colors.cardTextMuted,
    lineHeight: 20,
  },
  listBold: {
    fontFamily: 'DM_Sans_700Bold',
    color: Colors.cardText,
  },
});
