import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton } from '@/components/onboarding/BackButton';
import { OnboardingInput } from '@/components/onboarding/OnboardingInput';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { PrimaryButton } from '@/components/onboarding/PrimaryButton';
import { OnboardingColors } from '@/constants/onboarding';
import { useOnboarding } from '@/context/onboarding-context';
import { fetchMe } from '@/services/api/auth';
import { updateStoredUser } from '@/services/session';
import { hasActivePlan } from '@/utils/billing';

export default function LoginScreen() {
  const { draft, updateDraft, setAuthMode, submitCredentials } = useOnboarding();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim());
  const passwordOk = draft.password.length >= 8;
  const canContinue = emailOk && passwordOk;

  const onLogin = async () => {
    setAuthMode('login');
    setLoading(true);
    setError(null);
    const result = await submitCredentials();
    setLoading(false);

    if (!result.ok) {
      setError(result.error ?? 'Unable to log in');
      return;
    }

    if (result.requiresOtp) {
      router.push('/(onboarding)/verify-code');
      return;
    }

    try {
      const me = await fetchMe();
      await updateStoredUser(me);
      router.replace(hasActivePlan(me) ? '/(tabs)/home' : '/(onboarding)/plan');
    } catch {
      router.replace('/(onboarding)/plan');
    }
  };

  return (
    <OnboardingShell
      footer={
        <PrimaryButton label="Log in" disabled={!canContinue} loading={loading} onPress={onLogin} />
      }>
      <BackButton />
      <Text style={styles.title}>Welcome back</Text>
      <Text style={styles.subtitle}>Log in with the email linked to your account</Text>

      <View style={styles.fields}>
        <OnboardingInput
          floatingLabel="Email"
          value={draft.email}
          onChangeText={(text) => updateDraft({ email: text })}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
        />
        <OnboardingInput
          floatingLabel="Password"
          value={draft.password}
          onChangeText={(text) => updateDraft({ password: text })}
          placeholder="Your password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="password"
          textContentType="password"
        />
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        onPress={() => {
          setAuthMode('signup');
          router.push('/(onboarding)/register' as Href);
        }}
        style={styles.linkWrap}>
        <Text style={styles.link}>New here? Create account</Text>
      </Pressable>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  title: {
    color: OnboardingColors.text,
    fontSize: 32,
    fontWeight: '700',
    marginTop: 12,
  },
  subtitle: {
    color: OnboardingColors.textSecondary,
    fontSize: 16,
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 28,
  },
  fields: {
    gap: 12,
  },
  error: {
    color: OnboardingColors.error,
    marginTop: 12,
    fontSize: 14,
  },
  linkWrap: {
    marginTop: 18,
  },
  link: {
    color: OnboardingColors.link,
    fontSize: 15,
  },
});
