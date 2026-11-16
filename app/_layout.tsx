import { View } from 'react-native';
import { Tabs, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import {
  Fraunces_900Black,
  Fraunces_900Black_Italic,
} from '@expo-google-fonts/fraunces';
import {
  DMSans_400Regular,
  DMSans_700Bold,
  DMSans_900Black,
} from '@expo-google-fonts/dm-sans';
import { Colors } from '../constants/Colors';
import { LocationProvider } from '../lib/locationStore';
import { PurchaseProvider } from '../lib/purchaseStore';
import { SkillLevelProvider } from '../lib/skillLevel';
import { supabase } from '../lib/supabase';
import { OnboardingOverlay } from './onboarding';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

function TabIcon({ name, color, size }: { name: IoniconsName; color: string; size: number }) {
  return <Ionicons name={name} color={color} size={size} />;
}

export default function RootLayout() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  // A password-recovery deep link lands here while the user is signed out —
  // don't let the sign-in overlay cover the "set new password" screen.
  const onResetPasswordScreen = pathname === '/reset-password';
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [showOnboarding, setShowOnboarding] = useState<boolean | null>(null);
  // Separate from showOnboarding — true when a returning user has no session and must sign in
  const [requiresSignIn, setRequiresSignIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const s = data.session ?? null;
      setSession(s);
      // Check onboarding flag and decide whether to show overlay
      AsyncStorage.getItem('@fishwiz_onboarded').then((val) => {
        const onboarded = val === 'true';
        setShowOnboarding(!onboarded);
        // Returning user who signed out — prompt sign-in but don't re-run onboarding
        if (onboarded && !s) setRequiresSignIn(true);
      });
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, s) => {
      setSession(s);
      if (s) {
        setRequiresSignIn(false);
      } else {
        const onboarded = (await AsyncStorage.getItem('@fishwiz_onboarded')) === 'true';
        if (onboarded) setRequiresSignIn(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const [fontsLoaded] = useFonts({
    Fraunces_900Black,
    Fraunces_900Black_Italic,
    // Register with the key names used in fontFamily across all screens
    DM_Sans_400Regular: DMSans_400Regular,
    DM_Sans_700Bold: DMSans_700Bold,
    DM_Sans_900Black: DMSans_900Black,
  });

  if (!fontsLoaded || session === undefined || showOnboarding === null) {
    return <View style={{ flex: 1, backgroundColor: Colors.bgPrimary }} />;
  }

  return (
    <SkillLevelProvider>
    <PurchaseProvider>
    <LocationProvider>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: Colors.gold,
          tabBarInactiveTintColor: Colors.cream + '66',
          tabBarStyle: {
            backgroundColor: Colors.bgPrimary,
            borderTopWidth: 4,
            borderTopColor: Colors.cream + '1a',
            paddingTop: 6,
            paddingBottom: insets.bottom + 6,
            height: 64 + insets.bottom,
          },
          tabBarLabelStyle: {
            fontFamily: 'DM_Sans_900Black',
            fontSize: 9,
            letterSpacing: 1.5,
            textTransform: 'uppercase',
            marginTop: 2,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            tabBarLabel: 'Home',
            tabBarIcon: ({ color, size }) => <TabIcon name="home" color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="streams"
          options={{
            tabBarLabel: 'Streams',
            tabBarIcon: ({ color, size }) => <TabIcon name="water-outline" color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="flies"
          options={{
            tabBarLabel: 'Flies',
            tabBarIcon: ({ color, size }) => <TabIcon name="bug-outline" color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="report"
          options={{
            tabBarLabel: 'AI Report',
            tabBarIcon: ({ color, size }) => <TabIcon name="sparkles-outline" color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            tabBarLabel: 'Settings',
            tabBarIcon: ({ color, size }) => <TabIcon name="settings-outline" color={color} size={size} />,
          }}
        />
        <Tabs.Screen name="privacy" options={{ href: null }} />
        <Tabs.Screen name="onboarding" options={{ href: null }} />
        <Tabs.Screen name="feedback" options={{ href: null }} />
        <Tabs.Screen name="paywall" options={{ href: null }} />
        <Tabs.Screen name="reset-password" options={{ href: null }} />
      </Tabs>
      {(showOnboarding || requiresSignIn) && !onResetPasswordScreen && (
        <OnboardingOverlay
          returningUser={requiresSignIn}
          onDone={async () => {
            await AsyncStorage.setItem('@fishwiz_onboarded', 'true');
            setShowOnboarding(false);
            setRequiresSignIn(false);
          }}
        />
      )}
    </LocationProvider>
    </PurchaseProvider>
    </SkillLevelProvider>
  );
}
