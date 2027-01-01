import { router } from 'expo-router';
import { useCallback } from 'react';

import { useOnboarding } from '@/context/onboarding-context';

/** Opens the plan screen with Pro selected. */
export function useUpgrade() {
  const { updateDraft } = useOnboarding();
  return useCallback(() => {
    updateDraft({ selectedPlanId: 'pro' });
    router.push('/(onboarding)/plan');
  }, [updateDraft]);
}
