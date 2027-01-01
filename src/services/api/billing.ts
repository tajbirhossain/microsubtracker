import { apiRequest } from '@/services/api/client';

export type PlanTierId = 'plus' | 'pro';

export type BillingStatus = {
  planTier: PlanTierId | null;
  planStatus: 'none' | 'active' | 'past_due' | 'canceled';
  googleProductId: string | null;
  googleOrderId: string | null;
};

export async function confirmGooglePurchase(input: {
  productId: string;
  purchaseToken: string;
  packageName?: string;
}): Promise<{
  planTier: PlanTierId | null;
  planStatus: BillingStatus['planStatus'];
  paid: boolean;
}> {
  return apiRequest('/billing/google/confirm', {
    method: 'POST',
    body: input,
    auth: true,
  });
}

export async function getBillingStatus(): Promise<BillingStatus> {
  return apiRequest<BillingStatus>('/billing/status', {
    method: 'GET',
    auth: true,
  });
}
