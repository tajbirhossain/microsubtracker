import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { CurrencySelector } from '@/components/engagement/CurrencySelector';
import { NotificationContentPrefs } from '@/components/engagement/NotificationContentPrefs';
import { NotificationPermissionCard } from '@/components/engagement/NotificationPermissionCard';
import { LegalLinks } from '@/components/legal/LegalLinks';
import { StatePanel } from '@/components/ui/StatePanel';
import { formatCachedRateLabel } from '@/constants/currency';
import { DashboardColors } from '@/constants/dashboard';
import { openLegalPage } from '@/constants/legal';
import { useOnboarding } from '@/context/onboarding-context';
import { usePreferences } from '@/context/preferences-context';
import { openPlaySubscriptions } from '@/constants/playBilling';
import { useDeleteAccount } from '@/hooks/use-delete-account';
import { useUpgrade } from '@/hooks/use-upgrade';
import { hasProPlan } from '@/utils/billing';

type Props = {
  monthlyTotalUsd: number;
};

export function PreferencesForm({ monthlyTotalUsd }: Props) {
  const { ratesStatus, currencyCode, notificationPermission } = usePreferences();
  const { user, signOut, isAuthenticated } = useOnboarding();
  const { deleting, confirmDelete } = useDeleteAccount();
  const openUpgrade = useUpgrade();
  const isPro = hasProPlan(user);
  const needsPermission =
    notificationPermission === 'unknown' || notificationPermission === 'denied';

  return (
    <View style={styles.wrap}>
      {isAuthenticated && user ? (
        <>
          <Text style={styles.sectionLabel}>Account</Text>
          {user.displayName ? (
            <Text style={styles.sectionHint}>{user.displayName}</Text>
          ) : null}
          <Text style={styles.sectionHint}>{user.email}</Text>
          <StatePanel
            title="Signed in"
            body="Sign out to switch accounts. Your subscription data stays on the server."
            ctaLabel="Sign out"
            onCtaPress={() => {
              void (async () => {
                await signOut();
                router.replace('/(onboarding)/welcome');
              })();
            }}
          />
          <StatePanel
            title={isPro ? 'Your plan: Pro' : 'Your plan: Plus'}
            body="Cancelling takes a few taps in Google Play. You keep access until the period you paid for ends."
            ctaLabel="Cancel or manage plan"
            onCtaPress={() => void openPlaySubscriptions()}
            secondaryLabel={isPro ? undefined : 'Upgrade to Pro'}
            onSecondaryPress={isPro ? undefined : openUpgrade}
          />
          <StatePanel
            title="Delete account"
            body={
              deleting
                ? 'Deleting your account…'
                : 'Permanently remove your account and everything you track.'
            }
            ctaLabel={deleting ? 'Deleting…' : 'Delete account'}
            onCtaPress={confirmDelete}
            tone="danger"
            style={styles.deletePanel}
          />
        </>
      ) : null}

      {needsPermission ? (
        <>
          <Text style={[styles.sectionLabel, styles.sectionSpaced]}>Notifications</Text>
          <Text style={styles.sectionHint}>
            Push alerts are off. Enable them so renewal and trial reminders can reach this device.
          </Text>
          <NotificationPermissionCard />
        </>
      ) : null}

      <Text style={styles.sectionLabel}>Display currency</Text>
      <Text style={styles.sectionHint}>
        Convert your burn rate into the currency you think in. Active: {currencyCode}.
      </Text>
      <CurrencySelector monthlyTotalUsd={monthlyTotalUsd} />

      {ratesStatus === 'cached' ? (
        <View style={styles.cacheBanner}>
          <Text style={styles.cacheTitle}>Using saved rates</Text>
          <Text style={styles.cacheBody}>
            Live FX is temporarily unavailable. Showing last saved rates from{' '}
            {formatCachedRateLabel()}.
          </Text>
        </View>
      ) : null}

      {!needsPermission ? (
        <>
          <Text style={[styles.sectionLabel, styles.sectionSpaced]}>Push permission</Text>
          <Text style={styles.sectionHint}>
            When the system blocks alerts, open Settings to re-enable them on this device.
          </Text>
          <NotificationPermissionCard />
        </>
      ) : null}

      <Text style={[styles.sectionLabel, styles.sectionSpaced]}>Notification content</Text>
      <NotificationContentPrefs />

      <Text style={[styles.sectionLabel, styles.sectionSpaced]}>Legal & support</Text>
      <Text style={styles.sectionHint}>
        Policies and help open in your browser. Google Play subscriptions are managed in Play Store.
      </Text>
      <View style={styles.legalBlock}>
        <LegalLinks compact />
      </View>
      <StatePanel
        title="Need help?"
        body="Billing, canceling Plus/Pro, or account questions — open Support or email us from that page."
        ctaLabel="Open Support"
        onCtaPress={() => {
          void openLegalPage('support');
        }}
        tone="accent"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  sectionLabel: {
    color: DashboardColors.text,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 8,
  },
  sectionSpaced: {
    marginTop: 20,
  },
  sectionHint: {
    color: DashboardColors.textMuted,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 4,
  },
  deletePanel: {
    marginTop: 8,
  },
  legalBlock: {
    marginTop: 4,
    marginBottom: 8,
  },
  cacheBanner: {
    marginTop: 4,
    backgroundColor: DashboardColors.macroSoft,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(251,191,36,0.3)',
    gap: 4,
  },
  cacheTitle: {
    color: DashboardColors.macro,
    fontSize: 13,
    fontWeight: '700',
  },
  cacheBody: {
    color: DashboardColors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
});
