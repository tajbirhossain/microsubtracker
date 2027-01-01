import { Linking } from 'react-native';

import type { PlanTier } from '@/constants/onboarding';

const PLUS = process.env.EXPO_PUBLIC_PLAY_PRODUCT_PLUS?.trim() || 'plus_monthly';
const PRO = process.env.EXPO_PUBLIC_PLAY_PRODUCT_PRO?.trim() || 'pro_monthly';

export const PLAY_PACKAGE_NAME =
  process.env.EXPO_PUBLIC_PLAY_PACKAGE_NAME?.trim() ||
  'com.tajbirhossain.microsubtracker';

export const PLAY_PRODUCT_IDS: Record<PlanTier['id'], string> = {
  plus: PLUS,
  pro: PRO,
};

export const ALL_PLAY_PRODUCT_IDS = Object.values(PLAY_PRODUCT_IDS);

export function productIdForPlan(plan: PlanTier['id']): string {
  return PLAY_PRODUCT_IDS[plan];
}

export function planFromProductId(productId: string): PlanTier['id'] | null {
  if (productId === PLAY_PRODUCT_IDS.plus) return 'plus';
  if (productId === PLAY_PRODUCT_IDS.pro) return 'pro';
  return null;
}

/** Google Play's own page for canceling or changing the Plus/Pro plan. */
export function openPlaySubscriptions(): Promise<void> {
  return Linking.openURL(
    `https://play.google.com/store/account/subscriptions?package=${PLAY_PACKAGE_NAME}`
  );
}
