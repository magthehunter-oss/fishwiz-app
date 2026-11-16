import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  Linking,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';
import { FREE_REPORT_LIMIT } from '../lib/purchases';
import { usePurchaseStore, ensureConfigured } from '../lib/purchaseStore';

const IS_NATIVE_BUILD = Constants.appOwnership !== 'expo';
let Purchases: typeof import('react-native-purchases').default | null = null;
if (IS_NATIVE_BUILD) {
  try { Purchases = require('react-native-purchases').default; } catch {}
}

interface Props {
  visible: boolean;
  onClose: () => void;
  reason: 'report' | 'radius' | 'upgrade';
}

const FEATURES = [
  { icon: '✨', text: 'Unlimited AI fishing reports' },
  { icon: '📍', text: '100mi stream search radius' },
  { icon: '🌊', text: 'All nearby gauges & conditions' },
  { icon: '🪰', text: 'Full regional hatch charts' },
];

export function PaywallModal({ visible, onClose, reason }: Props) {
  const insets = useSafeAreaInsets();
  const { redeemCode } = usePurchaseStore();
  const [plan, setPlan] = useState<'monthly' | 'annual'>('annual');
  const [loading, setLoading] = useState(false);
  const [monthlyPriceStr, setMonthlyPriceStr] = useState('$4.99/mo');
  const [annualPriceStr, setAnnualPriceStr] = useState('$44.99/yr');

  // Fetch real prices from RevenueCat so non-US users see correct local currency
  React.useEffect(() => {
    if (!Purchases) return;
    try {
      ensureConfigured();
      Purchases.getOfferings().then((offerings) => {
        const monthly = offerings.current?.monthly;
        const annual = offerings.current?.annual;
        if (monthly?.product?.priceString) setMonthlyPriceStr(`${monthly.product.priceString}/mo`);
        if (annual?.product?.priceString) setAnnualPriceStr(`${annual.product.priceString}/yr`);
      }).catch(() => {});
    } catch (e) {
      console.warn('[paywall] price fetch/configure failed:', e);
    }
  }, []);

  const headline = reason === 'report'
    ? `You've used your ${FREE_REPORT_LIMIT} free reports`
    : reason === 'radius'
    ? 'Expand your search radius'
    : 'Unlock everything FishWiz Pro offers';

  async function handleSubscribe() {
    if (!Purchases) {
      Alert.alert('Not Available', 'Purchases require a production build.');
      return;
    }
    setLoading(true);
    try {
      // Ensure the SDK is configured first; surfaces the real init error
      // instead of a downstream "no singleton instance".
      ensureConfigured();
      const offerings = await Purchases.getOfferings();
      const pkg = plan === 'monthly'
        ? offerings.current?.monthly
        : offerings.current?.annual;

      if (!pkg) {
        Alert.alert('Unavailable', 'This subscription is not available right now. Please try again later.');
        return;
      }

      await Purchases.purchasePackage(pkg);
      onClose();
    } catch (err: any) {
      // User cancelled — don't show an error
      if (err?.userCancelled) return;
      Alert.alert('Purchase Failed', err?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRestore() {
    if (!Purchases) {
      Alert.alert('Not Available', 'Restoring requires a production build.');
      return;
    }
    setLoading(true);
    try {
      ensureConfigured();
      const info = await Purchases.restorePurchases();
      if (info.entitlements.active['pro']) {
        Alert.alert('Restored!', 'Your Pro subscription has been restored.', [
          { text: 'OK', onPress: onClose },
        ]);
      } else {
        Alert.alert('No Active Subscription', 'No previous FishWiz Pro purchase found for this Apple ID.');
      }
    } catch (err: any) {
      Alert.alert('Restore Failed', err?.message ?? 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRedeemCode() {
    try {
      // Opens Apple's native redemption sheet. A successful redemption
      // activates the 'pro' entitlement via the customer-info listener.
      await redeemCode();
      onClose();
    } catch (err: any) {
      Alert.alert('Redeem a Code', err?.message ?? 'Could not open the redemption screen. Please try again.');
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>

        {/* Close button */}
        <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
          <Ionicons name="close" size={20} color={Colors.creamMuted} />
        </TouchableOpacity>

        {/* Header */}
        <Text style={styles.emoji}>🎣</Text>
        <Text style={styles.title}>FishWiz Pro</Text>
        <Text style={styles.headline}>{headline}</Text>

        <View style={styles.divider} />

        {/* Feature list */}
        <View style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f.text} style={styles.featureRow}>
              <Text style={styles.featureIcon}>{f.icon}</Text>
              <Text style={styles.featureText}>{f.text}</Text>
            </View>
          ))}
        </View>

        <View style={styles.divider} />

        {/* Plan toggle */}
        <View style={styles.planRow}>
          <TouchableOpacity
            style={[styles.planCard, plan === 'monthly' && styles.planCardSelected]}
            onPress={() => setPlan('monthly')}
            activeOpacity={0.8}
          >
            <Text style={[styles.planLabel, plan === 'monthly' && styles.planLabelSelected]}>Monthly</Text>
            <Text style={[styles.planPrice, plan === 'monthly' && styles.planPriceSelected]}>{monthlyPriceStr.split('/')[0]}</Text>
            <Text style={[styles.planSub, plan === 'monthly' && styles.planSubSelected]}>per month</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.planCard, plan === 'annual' && styles.planCardSelected]}
            onPress={() => setPlan('annual')}
            activeOpacity={0.8}
          >
            <View style={styles.saveBadge}>
              <Text style={styles.saveBadgeText}>SAVE 25%</Text>
            </View>
            <Text style={[styles.planLabel, plan === 'annual' && styles.planLabelSelected]}>Annual</Text>
            <Text style={[styles.planPrice, plan === 'annual' && styles.planPriceSelected]}>{annualPriceStr.split('/')[0]}</Text>
            <Text style={[styles.planSub, plan === 'annual' && styles.planSubSelected]}>per year</Text>
          </TouchableOpacity>
        </View>

        {/* Subscribe CTA */}
        <TouchableOpacity style={styles.subscribeBtn} onPress={handleSubscribe} activeOpacity={0.85} disabled={loading}>
          {loading ? (
            <ActivityIndicator color={Colors.bgPrimary} />
          ) : (
            <Text style={styles.subscribeBtnText}>
              {plan === 'monthly' ? `Subscribe — ${monthlyPriceStr}` : `Subscribe — ${annualPriceStr}`}
            </Text>
          )}
        </TouchableOpacity>

        {/* Restore + Redeem */}
        <View style={styles.secondaryRow}>
          <TouchableOpacity style={styles.restoreBtn} onPress={handleRestore} activeOpacity={0.7} disabled={loading}>
            <Text style={styles.restoreBtnText}>Restore Purchases</Text>
          </TouchableOpacity>
          {Platform.OS === 'ios' && (
            <>
              <Text style={styles.restoreDot}>·</Text>
              <TouchableOpacity style={styles.restoreBtn} onPress={handleRedeemCode} activeOpacity={0.7} disabled={loading}>
                <Text style={styles.restoreBtnText}>Redeem a Code</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Apple-required auto-renewal disclosure */}
        <Text style={styles.disclosureText}>
          Subscription automatically renews unless cancelled at least 24 hours before the end of the current period. Manage or cancel anytime in your App Store account settings.
        </Text>

        {/* Legal */}
        <View style={styles.legalRow}>
          <TouchableOpacity onPress={() => Linking.openURL('https://magthehunter-oss.github.io/fishwiz-privacy')}>
            <Text style={styles.legalLink}>Privacy Policy</Text>
          </TouchableOpacity>
          <Text style={styles.legalDot}>·</Text>
          <TouchableOpacity onPress={() => Linking.openURL('https://www.apple.com/legal/internet-services/itunes/dev/stdeula/')}>
            <Text style={styles.legalLink}>Terms of Use</Text>
          </TouchableOpacity>
        </View>

      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#00000066',
  },
  sheet: {
    backgroundColor: Colors.bgPrimary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 28,
    paddingTop: 24,
    alignItems: 'center',
    borderTopWidth: 2,
    borderColor: Colors.gold + '33',
  },
  closeBtn: {
    position: 'absolute',
    top: 16,
    right: 20,
    padding: 4,
  },
  emoji: {
    fontSize: 40,
    marginBottom: 8,
  },
  title: {
    fontFamily: 'Fraunces_900Black',
    fontSize: 36,
    color: Colors.cream,
    letterSpacing: -1,
    marginBottom: 6,
  },
  headline: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 14,
    color: Colors.creamMuted,
    textAlign: 'center',
  },
  divider: {
    width: 48,
    height: 3,
    backgroundColor: Colors.gold + '4d',
    borderRadius: 2,
    marginVertical: 20,
  },
  features: {
    width: '100%',
    gap: 12,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featureIcon: {
    fontSize: 18,
    width: 26,
    textAlign: 'center',
  },
  featureText: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 14,
    color: Colors.cream,
    opacity: 0.9,
  },
  planRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginBottom: 20,
  },
  planCard: {
    flex: 1,
    borderWidth: 2,
    borderColor: Colors.cream + '22',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    position: 'relative',
  },
  planCardSelected: {
    borderColor: Colors.gold,
    backgroundColor: Colors.gold + '18',
  },
  saveBadge: {
    position: 'absolute',
    top: -10,
    backgroundColor: Colors.gold,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  saveBadgeText: {
    fontFamily: 'DM_Sans_900Black',
    fontSize: 9,
    color: Colors.bgPrimary,
    letterSpacing: 0.5,
  },
  planLabel: {
    fontFamily: 'DM_Sans_700Bold',
    fontSize: 12,
    color: Colors.creamMuted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 6,
    marginTop: 4,
  },
  planLabelSelected: {
    color: Colors.gold,
  },
  planPrice: {
    fontFamily: 'Fraunces_900Black',
    fontSize: 26,
    color: Colors.cream,
    letterSpacing: -1,
  },
  planPriceSelected: {
    color: Colors.cream,
  },
  planSub: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 11,
    color: Colors.creamDim,
    marginTop: 2,
  },
  planSubSelected: {
    color: Colors.creamMuted,
  },
  subscribeBtn: {
    backgroundColor: Colors.gold,
    borderRadius: 12,
    paddingVertical: 16,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  subscribeBtnText: {
    fontFamily: 'DM_Sans_900Black',
    fontSize: 14,
    color: Colors.bgPrimary,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  secondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  restoreBtn: {
    paddingVertical: 10,
  },
  restoreBtnText: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 13,
    color: Colors.creamMuted,
    textDecorationLine: 'underline',
  },
  restoreDot: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 13,
    color: Colors.creamDim,
  },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  legalLink: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 11,
    color: Colors.creamDim,
    textDecorationLine: 'underline',
  },
  legalDot: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 11,
    color: Colors.creamDim,
  },
  disclosureText: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 10,
    color: Colors.creamDim,
    textAlign: 'center',
    lineHeight: 15,
    opacity: 0.6,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 8,
  },
});
