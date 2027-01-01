import type { AuthUser } from '@/types/api';

export function hasActivePlan(user: AuthUser | null | undefined): boolean {
  return Boolean(user && user.planStatus === 'active' && user.planTier);
}

export function hasProPlan(user: AuthUser | null | undefined): boolean {
  return hasActivePlan(user) && user?.planTier === 'pro';
}
