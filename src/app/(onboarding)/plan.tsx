import { router } from 'expo-router';
import {
  ErrorCode,
  finishTransaction,
  getAvailablePurchases,
  useIAP,
  type ProductSubscription,
  type Purchase,
} from 'expo-iap';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { LegalLinks } from '@/components/legal/LegalLinks';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import {
  PaywallFeatureList,
  PaywallHeroCard,
  PaywallPerksRow,
  PlanSwitcher,
} from '@/components/onboarding/PaywallSections';
import { PrimaryButton } from '@/components/onboarding/PrimaryButton';
import { OnboardingColors, PLANS, type PlanTier } from '@/constants/onboarding';
import {
  ALL_PLAY_PRODUCT_IDS,
  PLAY_PACKAGE_NAME,
  openPlaySubscriptions,
  planFromProductId,
  productIdForPlan,
} from '@/constants/playBilling';
import { useOnboarding } from '@/context/onboarding-context';
import { useDeleteAccount } from '@/hooks/use-delete-account';
import { confirmGooglePurchase } from '@/services/api/billing';
import { hasActivePlan } from '@/utils/billing';

/** The plain monthly offer, ignoring promotional offers on the same product. */
function baseOffer(subscription: ProductSubscription | undefined) {
  if (subscription?.platform !== 'android') return null;
  const offers = subscription.subscriptionOffers.filter((offer) => offer.offerTokenAndroid);
  return (
    offers.find((offer) => !offer.id || offer.id === offer.basePlanIdAndroid) ?? offers[0] ?? null
  );
}

async function findPlayPurchases(): Promise<Purchase[]> {
  const purchases = await getAvailablePurchases();
  return purchases.filter((purchase) => planFromProductId(purchase.productId) !== null);
}

export default function PlanScreen() {
  const { draft, updateDraft, isAuthenticated, user, refreshUser, signOut } = useOnboarding();
  const { deleting, confirmDelete } = useDeleteAccount();
  const [loading, setLoading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'confirming' | 'success'>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const inFlightTokens = useRef(new Set<string>());
  const checkedUnfinished = useRef(false);

  const subscribed = hasActivePlan(user);
  const currentTier = subscribed ? user?.planTier ?? null : null;

  const plan = useMemo(
    () => PLANS.find((p) => p.id === draft.selectedPlanId) ?? PLANS[0],
    [draft.selectedPlanId]
  );

  const enterApp = useCallback(async () => {
    const me = await refreshUser();
    if (!hasActivePlan(me)) {
      setPhase('idle');
      setMessage('Your payment is not confirmed yet. Tap Restore purchase to try again.');
      return;
    }
    setPhase('success');
    await new Promise((r) => setTimeout(r, 400));
    router.replace('/(tabs)/home');
  }, [refreshUser]);

  const completePurchase = useCallback(
    async (purchase: Purchase) => {
      const { productId, purchaseToken } = purchase;
      if (!purchaseToken || inFlightTokens.current.has(purchaseToken)) return;

      if (purchase.purchaseState === 'pending') {
        setLoading(false);
        setMessage(
          'Google Play is still processing your payment. Your plan starts once it goes through.'
        );
        return;
      }

      inFlightTokens.current.add(purchaseToken);
      setPhase('confirming');
      setMessage(null);

      try {
        const confirmed = await confirmGooglePurchase({
          productId,
          purchaseToken,
          packageName: PLAY_PACKAGE_NAME,
        });
        if (!confirmed.paid) {
          throw new Error('Google Play did not confirm an active subscription.');
        }

        try {
          await finishTransaction({ purchase, isConsumable: false });
        } catch (error) {
          // The server acknowledges the purchase too, so this must not block access.
          console.warn('Could not finish the Play transaction', error);
        }
        await enterApp();
      } catch (error) {
        setPhase('idle');
        setMessage(
          `${error instanceof Error ? error.message : 'Could not confirm your purchase.'} If you were charged, tap Restore purchase.`
        );
      } finally {
        inFlightTokens.current.delete(purchaseToken);
        setLoading(false);
      }
    },
    [enterApp]
  );

  const { connected, subscriptions, fetchProducts, requestPurchase, reconnect } = useIAP({
    onPurchaseSuccess: (purchase) => {
      void completePurchase(purchase);
    },
    onPurchaseError: (error) => {
      setLoading(false);
      setPhase('idle');
      setMessage(
        error.code === ErrorCode.UserCancelled
          ? 'Checkout closed before payment finished.'
          : error.message || 'Purchase failed. Please try again.'
      );
    },
  });

  useEffect(() => {
    if (!connected || Platform.OS !== 'android') return;
    void fetchProducts({ skus: ALL_PLAY_PRODUCT_IDS, type: 'subs' });
  }, [connected, fetchProducts]);

  // Finish a purchase that was paid for but never confirmed, for example
  // because the app closed or the connection dropped.
  useEffect(() => {
    if (!connected || !isAuthenticated || Platform.OS !== 'android') return;
    if (checkedUnfinished.current) return;
    checkedUnfinished.current = true;

    void (async () => {
      try {
        const unfinished = (await findPlayPurchases()).find(
          (purchase) =>
            'isAcknowledgedAndroid' in purchase && purchase.isAcknowledgedAndroid === false
        );
        if (unfinished) await completePurchase(unfinished);
      } catch (error) {
        console.warn('Could not check for unfinished purchases', error);
      }
    })();
  }, [connected, isAuthenticated, completePurchase]);

  const selectedProductId = productIdForPlan(plan.id);
  const selectedProduct = subscriptions.find((item) => item.id === selectedProductId);
  const offer = baseOffer(selectedProduct);
  const price = offer?.displayPrice ?? null;
  const isCurrentPlan = currentTier === plan.id;

  const onCheckout = async () => {
    if (!isAuthenticated) {
      router.replace('/(onboarding)/login');
      return;
    }
    if (Platform.OS !== 'android') {
      setMessage('Plans can be bought in the Android app.');
      return;
    }
    if (!connected && !(await reconnect())) {
      setMessage('Could not connect to Google Play. Check that you are signed in to the Play Store.');
      return;
    }
    if (!selectedProduct || !offer?.offerTokenAndroid) {
      void fetchProducts({ skus: ALL_PLAY_PRODUCT_IDS, type: 'subs' });
      setMessage('This plan is not available from Google Play right now. Please try again shortly.');
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      // Switching plans must replace the old one, or Google bills for both.
      const owned = (await findPlayPurchases()).find(
        (purchase) => purchase.productId !== selectedProductId && purchase.purchaseToken
      );
      if (subscribed && !owned) {
        setLoading(false);
        setMessage(
          'Your current plan was bought with a different Google account. Switch to it in the Play Store to change plans.'
        );
        return;
      }

      await requestPurchase({
        type: 'subs',
        request: {
          google: {
            skus: [selectedProductId],
            subscriptionOffers: [
              { sku: selectedProductId, offerToken: offer.offerTokenAndroid },
            ],
            ...(owned
              ? {
                  purchaseToken: owned.purchaseToken,
                  subscriptionProductReplacementParams: {
                    oldProductId: owned.productId,
                    replacementMode: 'with-time-proration',
                  },
                }
              : {}),
          },
        },
      });
    } catch (error) {
      setLoading(false);
      setPhase('idle');
      setMessage(error instanceof Error ? error.message : 'Could not start the purchase.');
    }
  };

  const onRestore = async () => {
    if (restoring) return;
    setRestoring(true);
    setMessage(null);
    try {
      if (!connected && !(await reconnect())) {
        throw new Error('Could not connect to Google Play.');
      }
      const purchases = await findPlayPurchases();
      const purchase =
        purchases.find((item) => planFromProductId(item.productId) === 'pro') ?? purchases[0];
      if (purchase) {
        await completePurchase(purchase);
      } else {
        setMessage('No active plan was found for the Google account signed in to the Play Store.');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not restore your purchase.');
    } finally {
      setRestoring(false);
    }
  };

  const onSelectPlan = (id: PlanTier['id']) => {
    updateDraft({ selectedPlanId: id });
    setMessage(null);
  };

  const onClose = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/home');
  };

  if (phase === 'success' || phase === 'confirming') {
    return (
      <View style={styles.successWrap}>
        <Text style={styles.successTitle}>
          {phase === 'success' ? 'Payment completed' : 'Confirming payment…'}
        </Text>
        <Text style={styles.successBody}>
          {phase === 'success' ? 'Taking you into the app…' : 'Almost there'}
        </Text>
        <ActivityIndicator color={OnboardingColors.link} style={{ marginTop: 16 }} />
      </View>
    );
  }

  return (
    <OnboardingShell
      footer={
        <>
          <PrimaryButton
            label={isCurrentPlan ? 'Your current plan' : plan.cta}
            loading={loading}
            disabled={isCurrentPlan}
            onPress={onCheckout}
          />
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <Text style={styles.legal}>
            {price ? `${price} per month. ` : ''}Renews automatically through Google Play until you
            cancel. Cancel anytime in Google Play.
          </Text>
          <View style={styles.accountLinks}>
            {subscribed ? <FooterLink label="Not now" onPress={onClose} /> : null}
            <FooterLink
              label={restoring ? 'Restoring…' : 'Restore purchase'}
              onPress={() => void onRestore()}
            />
            {subscribed ? (
              <FooterLink label="Cancel plan" onPress={() => void openPlaySubscriptions()} />
            ) : null}
          </View>
          <View style={styles.legalLinks}>
            <LegalLinks tone="onboarding" />
          </View>
        </>
      }>
      <Text style={styles.title}>{subscribed ? 'Change plan' : 'Select plan'}</Text>
      <Text style={styles.subtitle}>
        {subscribed
          ? 'Your new plan replaces the current one. You are never billed for both.'
          : 'Choose a plan to continue. There’s no free tier.'}
      </Text>

      <PlanSwitcher plans={PLANS} selectedId={plan.id} onSelect={onSelectPlan} />

      <PaywallHeroCard plan={plan} price={price ? `${price}/month` : 'Price shown in Google Play'} />
      <PaywallPerksRow planName={plan.name} benefits={plan.benefits} />
      <PaywallFeatureList benefits={plan.benefits} />

      {isAuthenticated && !subscribed ? (
        <View style={styles.accountBlock}>
          <Text style={styles.legal}>Signed in as {user?.email}</Text>
          <View style={styles.accountLinks}>
            <FooterLink
              label="Sign out"
              onPress={() => {
                void (async () => {
                  await signOut();
                  router.replace('/(onboarding)/welcome');
                })();
              }}
            />
            <FooterLink label={deleting ? 'Deleting…' : 'Delete account'} onPress={confirmDelete} />
          </View>
        </View>
      ) : null}
    </OnboardingShell>
  );
}

function FooterLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button">
      <Text style={styles.accountLink}>{label}</Text>
    </Pressable>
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
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 4,
  },
  message: {
    color: '#F5A623',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 18,
  },
  legal: {
    color: OnboardingColors.textMuted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 8,
  },
  legalLinks: {
    marginTop: 10,
  },
  accountBlock: {
    marginTop: 20,
    gap: 10,
  },
  accountLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 20,
  },
  accountLink: {
    color: OnboardingColors.link,
    fontSize: 13,
    fontWeight: '600',
  },
  successWrap: {
    flex: 1,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  successTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
  },
  successBody: {
    color: OnboardingColors.textSecondary,
    fontSize: 15,
    marginTop: 8,
  },
});
