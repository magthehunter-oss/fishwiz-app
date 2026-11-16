import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Colors } from '../constants/Colors';
import { signInWithApple, signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } from '../lib/auth';
import { useSkillLevel, SkillLevel } from '../lib/skillLevel';

// Steps: 0=welcome, 1=auth options, 2=email form, 3=skill level.
// There is deliberately NO location step: App Review guideline 5.1.1(iv)
// forbids a custom pre-permission message the user can skip or exit.
// Location permission is only requested in context, when the user taps
// "Use My Live Location" in the location picker.
type Step = 0 | 1 | 2 | 3;

interface Props {
  onDone: () => void;
  returningUser?: boolean;
}

export function OnboardingOverlay({ onDone, returningUser }: Props) {
  const insets = useSafeAreaInsets();
  const { setSkillLevel } = useSkillLevel();
  const [step, setStep] = useState<Step>(returningUser ? 1 : 0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Email form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);

  function afterSignIn() {
    if (returningUser) {
      onDone();
    } else {
      setStep(3); // skill level
    }
  }

  async function handleApple() {
    setLoading(true);
    setError(null);
    try {
      await signInWithApple();
      afterSignIn();
    } catch (e: any) {
      if (e?.code !== 'ERR_REQUEST_CANCELED') {
        setError('Sign in failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setLoading(true);
    setError(null);
    try {
      const success = await signInWithGoogle();
      if (success) afterSignIn();
    } catch {
      setError('Sign in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      setError('Enter your email address above first.');
      return;
    }
    try {
      await resetPassword(email.trim());
      Alert.alert('Password Reset', 'Check your email for a password reset link.');
    } catch {
      setError('Could not send reset email. Check the address and try again.');
    }
  }

  async function handleEmail() {
    if (!email.trim() || !password.trim()) {
      setError('Please enter your email and password.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (isSignUp) {
        await signUpWithEmail(email.trim(), password);
        // Supabase sends a confirmation email — let the user know
        setError('');
        Alert.alert(
          'Check Your Email',
          'We sent a confirmation link to ' + email.trim() + '. Tap the link, then come back and sign in.',
          [{ text: 'OK' }]
        );
        setIsSignUp(false);
      } else {
        await signInWithEmail(email.trim(), password);
        afterSignIn();
      }
    } catch (e: any) {
      const msg = e?.message ?? '';
      if (msg.includes('Invalid login') || msg.includes('invalid_grant')) {
        setError('Incorrect email or password.');
      } else if (msg.includes('already registered')) {
        setError('An account with this email already exists. Sign in instead.');
      } else if (msg.includes('Password should')) {
        setError('Password must be at least 6 characters.');
      } else if (msg.includes('Email not confirmed')) {
        setError('Please confirm your email first. Check your inbox for the link we sent.');
      } else {
        setError('Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSkillSelect(level: SkillLevel) {
    try {
      await setSkillLevel(level);
    } catch {}
    onDone();
  }

  return (
    <KeyboardAvoidingView
      style={[styles.overlay, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >

        {/* Step 0 — Welcome */}
        {step === 0 && (
          <View style={styles.screen}>
            <Text style={styles.heroIcon}>🎣</Text>
            <Text style={styles.title}>FishWiz</Text>
            <Text style={styles.subtitle}>Your AI fly fishing guide.</Text>

            <View style={styles.divider} />

            <View style={styles.features}>
              <FeatureRow icon="🌊" text="Live stream conditions from USGS gauges" />
              <FeatureRow icon="🪰" text="Regional hatch charts updated by season" />
              <FeatureRow icon="✨" text="AI-powered fishing reports for your water" />
            </View>

            <TouchableOpacity style={styles.primaryBtn} onPress={() => setStep(1)} activeOpacity={0.85}>
              <Text style={styles.primaryBtnText}>Get Started →</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Step 1 — Auth options */}
        {step === 1 && (
          <View style={styles.screen}>
            <Text style={styles.heroIcon}>👤</Text>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.body}>
              Save your location and settings across all your devices.
            </Text>

            <View style={styles.divider} />

            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={10}
              style={styles.appleBtn}
              onPress={handleApple}
            />

            <TouchableOpacity
              style={[styles.socialBtn, loading && styles.btnDisabled]}
              onPress={handleGoogle}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#3c4043" />
              ) : (
                <>
                  <Ionicons name="logo-google" size={20} color="#4285F4" style={styles.socialIcon} />
                  <Text style={styles.socialBtnText}>Sign in with Google</Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>or</Text>
              <View style={styles.orLine} />
            </View>

            <TouchableOpacity
              style={styles.emailOptionBtn}
              onPress={() => { setStep(2); setError(null); }}
              activeOpacity={0.85}
            >
              <Ionicons name="mail-outline" size={20} color={Colors.cream} style={styles.socialIcon} />
              <Text style={styles.emailOptionBtnText}>Continue with Email</Text>
            </TouchableOpacity>

            {error && <Text style={styles.errorText}>{error}</Text>}
          </View>
        )}

        {/* Step 2 — Email form */}
        {step === 2 && (
          <View style={styles.screen}>
            <Text style={styles.heroIcon}>✉️</Text>
            <Text style={styles.title}>{isSignUp ? 'Sign Up' : 'Sign In'}</Text>

            <View style={styles.divider} />

            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={Colors.creamDim}
              value={email}
              onChangeText={(t) => { setEmail(t); setError(null); }}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor={Colors.creamDim}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
            />

            {error && <Text style={styles.errorText}>{error}</Text>}

            <TouchableOpacity
              style={[styles.primaryBtn, { marginTop: 8 }, loading && styles.btnDisabled]}
              onPress={handleEmail}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator size="small" color={Colors.bgPrimary} />
              ) : (
                <Text style={styles.primaryBtnText}>{isSignUp ? 'Create Account' : 'Sign In'}</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.toggleBtn}
              onPress={() => { setIsSignUp(!isSignUp); setError(null); }}
            >
              <Text style={styles.toggleBtnText}>
                {isSignUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
              </Text>
            </TouchableOpacity>

            {!isSignUp && (
              <TouchableOpacity style={styles.toggleBtn} onPress={handleForgotPassword}>
                <Text style={[styles.toggleBtnText, { opacity: 0.7 }]}>Forgot password?</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.backBtn} onPress={() => { setStep(1); setError(null); }}>
              <Ionicons name="arrow-back" size={16} color={Colors.creamMuted} />
              <Text style={styles.backBtnText}>Other sign in options</Text>
            </TouchableOpacity>
          </View>
        )}


        {/* Step 3 — Skill Level */}
        {step === 3 && (
          <View style={styles.screen}>
            <Text style={styles.heroIcon}>🎣</Text>
            <Text style={styles.title}>Your Experience</Text>
            <Text style={styles.body}>
              FishWiz tailors advice to your skill level — from plain-English beginner guidance to expert tactics.
            </Text>

            <View style={styles.divider} />

            {([
              { level: 'beginner' as SkillLevel, label: 'Beginner', sub: 'New to fly fishing — simple rigs, plain language, no jargon' },
              { level: 'intermediate' as SkillLevel, label: 'Intermediate', sub: 'Know the basics — ready for tactics and technique details' },
              { level: 'expert' as SkillLevel, label: 'Expert', sub: 'Experienced angler — nuanced tactics, mends, and presentation' },
            ]).map(({ level, label, sub }) => (
              <TouchableOpacity
                key={level}
                style={styles.skillCard}
                onPress={() => handleSkillSelect(level)}
                activeOpacity={0.85}
              >
                <View style={styles.skillCardInner}>
                  <Text style={styles.skillCardLabel}>{label}</Text>
                  <Text style={styles.skillCardSub}>{sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={Colors.gold} />
              </TouchableOpacity>
            ))}

            <TouchableOpacity style={styles.secondaryBtn} onPress={() => handleSkillSelect('beginner')} activeOpacity={0.7}>
              <Text style={styles.secondaryBtnText}>Skip — I'll set this later</Text>
            </TouchableOpacity>
          </View>
        )}

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function FeatureRow({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.featureRow}>
      <Text style={styles.featureIcon}>{icon}</Text>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: Colors.bgPrimary,
    zIndex: 100,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 24,
  },
  screen: {
    width: '100%',
    alignItems: 'center',
  },
  heroIcon: {
    fontSize: 56,
    marginBottom: 16,
  },
  title: {
    fontFamily: 'Fraunces_900Black',
    fontSize: 52,
    color: Colors.cream,
    letterSpacing: -2,
    lineHeight: 52,
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 16,
    color: Colors.creamMuted,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  body: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 15,
    color: Colors.creamMuted,
    textAlign: 'center',
    lineHeight: 24,
  },
  divider: {
    width: 60,
    height: 3,
    backgroundColor: Colors.gold + '4d',
    borderRadius: 2,
    marginVertical: 28,
  },
  features: {
    width: '100%',
    gap: 16,
    marginBottom: 40,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  featureIcon: {
    fontSize: 20,
    width: 28,
    textAlign: 'center',
  },
  featureText: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 15,
    color: Colors.cream,
    flex: 1,
    lineHeight: 22,
    opacity: 0.85,
  },
  primaryBtn: {
    backgroundColor: Colors.gold,
    borderRadius: 10,
    paddingVertical: 16,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryBtnText: {
    fontFamily: 'DM_Sans_900Black',
    fontSize: 14,
    color: Colors.bgPrimary,
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  appleBtn: {
    width: '100%',
    height: 50,
    marginBottom: 12,
  },
  socialBtn: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    height: 50,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  socialIcon: {
    marginRight: 10,
  },
  socialBtnText: {
    fontFamily: 'DM_Sans_700Bold',
    fontSize: 15,
    color: '#3c4043',
    letterSpacing: 0.2,
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginVertical: 4,
    gap: 12,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.cream + '22',
  },
  orText: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 12,
    color: Colors.creamDim,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  emailOptionBtn: {
    borderWidth: 1.5,
    borderColor: Colors.cream + '33',
    borderRadius: 10,
    height: 50,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  emailOptionBtnText: {
    fontFamily: 'DM_Sans_700Bold',
    fontSize: 15,
    color: Colors.cream,
    letterSpacing: 0.2,
  },
  input: {
    width: '100%',
    height: 50,
    backgroundColor: Colors.bgSecondary,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.cream + '22',
    paddingHorizontal: 16,
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 15,
    color: Colors.cream,
    marginBottom: 12,
  },
  toggleBtn: {
    paddingVertical: 12,
  },
  toggleBtnText: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 13,
    color: Colors.gold,
    textDecorationLine: 'underline',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    marginTop: 4,
  },
  backBtnText: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 13,
    color: Colors.creamMuted,
  },
  secondaryBtn: {
    paddingVertical: 14,
    width: '100%',
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 14,
    color: Colors.creamMuted,
    letterSpacing: 0.3,
  },
  skillCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgSecondary,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.cream + '22',
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  skillCardInner: { flex: 1 },
  skillCardLabel: {
    fontFamily: 'DM_Sans_900Black',
    fontSize: 14,
    color: Colors.cream,
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  skillCardSub: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 12,
    color: Colors.creamMuted,
    lineHeight: 17,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  errorText: {
    fontFamily: 'DM_Sans_400Regular',
    fontSize: 13,
    color: Colors.accent,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 4,
  },
});
