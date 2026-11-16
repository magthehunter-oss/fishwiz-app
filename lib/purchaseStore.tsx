import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { getFreeReportsUsed } from './purchases';

// react-native-purchases requires a native build (EAS dev build or production).
// In Expo Go (appOwnership === 'expo') we skip RevenueCat entirely and fall back
// to the free-report counter only.
const IS_NATIVE_BUILD = Constants.appOwnership !== 'expo';

let Purchases: typeof import('react-native-purchases').default | null = null;
if (IS_NATIVE_BUILD) {
  try {
    Purchases = require('react-native-purchases').default;
  } catch {
    // graceful no-op if native module not linked
  }
}

let didConfigure = false;

/**
 * Configures RevenueCat exactly once, surfacing the REAL reason it fails
 * instead of letting callers hit a downstream "no singleton instance" error.
 * `configure()` is synchronous; if it throws, that error propagates to the
 * caller so it can be shown. Safe to call before every purchase action.
 */
export function ensureConfigured(): void {
  if (!Purchases) {
    throw new Error('In-app purchases are unavailable in this build. Install FishWiz from TestFlight or the App Store.');
  }
  if (didConfigure) return;
  const apiKey = Constants.expoConfig?.extra?.revenueCatKey as string | undefined;
  if (!apiKey) {
    throw new Error('RevenueCat API key is missing from the app configuration (extra.revenueCatKey).');
  }
  Purchases.configure({ apiKey });
  didConfigure = true;
}

interface PurchaseState {
  isSubscribed: boolean;
  freeReportsUsed: number;
  refreshCount: () => Promise<void>;
  /**
   * Opens Apple's native offer-code redemption sheet (iOS only). Codes are
   * generated in App Store Connect → Subscriptions → Offer Codes. On success
   * the customer-info listener flips `isSubscribed`. Throws on unsupported
   * platforms so callers can surface a message.
   */
  redeemCode: () => Promise<void>;
}

const PurchaseContext = createContext<PurchaseState>({
  isSubscribed: false,
  freeReportsUsed: 0,
  refreshCount: async () => {},
  redeemCode: async () => {},
});

export function PurchaseProvider({ children }: { children: React.ReactNode }) {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [freeReportsUsed, setFreeReportsUsed] = useState(0);

  const refreshCount = useCallback(async () => {
    const count = await getFreeReportsUsed();
    setFreeReportsUsed(count);
  }, []);

  const redeemCode = useCallback(async () => {
    if (Platform.OS !== 'ios') {
      throw new Error('Code redemption is available on iPhone and iPad.');
    }
    // Surfaces the real configure() failure if the SDK never initialized.
    ensureConfigured();
    if (!Purchases || typeof Purchases.presentCodeRedemptionSheet !== 'function') {
      throw new Error('Code redemption requires the App Store version of FishWiz.');
    }
    // Opens Apple's native redemption sheet. The result (an activated
    // subscription) arrives via addCustomerInfoUpdateListener, which updates
    // isSubscribed — nothing to return here.
    await Purchases.presentCodeRedemptionSheet();
  }, []);

  useEffect(() => {
    refreshCount();

    if (!Purchases) return;

    const apiKey = Constants.expoConfig?.extra?.revenueCatKey as string | undefined;
    if (!apiKey) return;

    let unsub: (() => void) | undefined;

    // Defer RevenueCat init slightly so it doesn't run during the initial
    // render/layout pass — avoids a Hermes crash on iOS 26 when a native
    // module throws an NSException before the JS runtime is fully ready.
    const timer = setTimeout(() => {
      try {
        Purchases.setLogLevel((Purchases as any).LOG_LEVEL?.WARN ?? 3);
        ensureConfigured();

        Purchases.getCustomerInfo().then((info) => {
          setIsSubscribed(!!info.entitlements.active['pro']);
        }).catch(() => {});

        const listener = Purchases.addCustomerInfoUpdateListener((info) => {
          setIsSubscribed(!!info.entitlements.active['pro']);
        });
        if (typeof listener === 'function') unsub = listener;
      } catch (e) {
        // Don't crash — but log the real reason so it's visible in device logs.
        console.warn('[purchases] RevenueCat configure failed:', e);
      }
    }, 1500);

    return () => {
      clearTimeout(timer);
      if (unsub) unsub();
    };
  }, []);

  return (
    <PurchaseContext.Provider value={{ isSubscribed, freeReportsUsed, refreshCount, redeemCode }}>
      {children}
    </PurchaseContext.Provider>
  );
}

export function usePurchaseStore() {
  return useContext(PurchaseContext);
}
