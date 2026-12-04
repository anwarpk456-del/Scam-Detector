import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { auth } from './firebase';
import { getActiveSessionToken } from './authClient';
import {
  FEATURE_LABELS_BN,
  evaluateSubscriptionGate,
  type BillingCycle,
  type GateEvaluationResult,
  type GuardedFeatureKey,
  type PaymentMethod,
} from '../utils/subscriptionEngine';
import type {
  SubscriptionOrderRecord,
  SubscriptionStatusResponse,
} from './subscriptionStore';

export interface InterceptDialogState {
  featureKey: GuardedFeatureKey;
  featureLabelBn: string;
  gate: GateEvaluationResult;
}

export interface CheckoutRequestPayload {
  planTier: 'pro' | 'premium';
  billingCycle: BillingCycle;
  paymentMethod: PaymentMethod;
  senderNumber: string;
  trxId: string;
}

interface SubscriptionContextValue {
  subscription: SubscriptionStatusResponse | null;
  loading: boolean;
  interceptState: InterceptDialogState | null;
  preselectedPlan: 'pro' | 'premium';
  setPreselectedPlan: (plan: 'pro' | 'premium') => void;
  dismissIntercept: () => void;
  openPricing: (plan?: 'pro' | 'premium') => void;
  guardAction: (featureKey: GuardedFeatureKey, customLabelBn?: string) => Promise<boolean>;
  submitCheckout: (
    payload: CheckoutRequestPayload
  ) => Promise<{ order: SubscriptionOrderRecord; status: SubscriptionStatusResponse }>;
  toggleClientPaywallMode: (enforced: boolean) => Promise<void>;
  refreshStatus: () => Promise<void>;
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

async function buildAuthHeaders(): Promise<Record<string, string>> {
  const serverToken = getActiveSessionToken();
  if (serverToken) {
    return { Authorization: `Bearer ${serverToken}` };
  }
  const fbUser = auth.currentUser;
  if (fbUser && !fbUser.isAnonymous) {
    try {
      const idToken = await fbUser.getIdToken();
      if (idToken) {
        return { Authorization: `Bearer ${idToken}` };
      }
    } catch {
      // Ignore Firebase token refresh failure
    }
  }
  return {};
}

export const SubscriptionProvider: React.FC<{
  uid: string | null;
  onNavigatePricing: () => void;
  children: React.ReactNode;
}> = ({ uid, onNavigatePricing, children }) => {
  const [subscription, setSubscription] = useState<SubscriptionStatusResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [interceptState, setInterceptState] = useState<InterceptDialogState | null>(null);
  const [preselectedPlan, setPreselectedPlan] = useState<'pro' | 'premium'>('pro');

  const refreshStatus = useCallback(async () => {
    if (!uid) {
      setSubscription(null);
      return;
    }
    setLoading(true);
    try {
      const headers = await buildAuthHeaders();
      if (!headers.Authorization) {
        setLoading(false);
        return;
      }
      const res = await fetch('/api/subscription/status', {
        method: 'GET',
        headers,
      });
      if (res.ok) {
        const data = (await res.json()) as { status?: SubscriptionStatusResponse };
        if (data.status) {
          setSubscription(data.status);
        }
      }
    } catch {
      // Non-fatal network error
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    setInterceptState(null);
    void refreshStatus();
  }, [refreshStatus]);

  const dismissIntercept = useCallback(() => {
    setInterceptState(null);
  }, []);

  const openPricing = useCallback(
    (plan?: 'pro' | 'premium') => {
      if (plan) {
        setPreselectedPlan(plan);
      }
      setInterceptState(null);
      onNavigatePricing();
    },
    [onNavigatePricing]
  );

  const guardAction = useCallback(
    async (featureKey: GuardedFeatureKey, customLabelBn?: string): Promise<boolean> => {
      const featureLabelBn = customLabelBn || FEATURE_LABELS_BN[featureKey] || 'এই টুল';
      try {
        if (subscription?.isOwnerAdmin || subscription?.preDeployFullAccess) {
          return true;
        }
        const headers = await buildAuthHeaders();
        if (!headers.Authorization) {
          // Fallback local check when auth header is momentarily unavailable
          const fallbackGate = evaluateSubscriptionGate({
            planTier: subscription?.planTier || 'premium',
            expiresAtIso: subscription?.expiresAtIso || null,
            usedThisMonth: subscription?.usedCount ?? 0,
            featureKey,
          });
          if (!fallbackGate.allowed) {
            setPreselectedPlan(fallbackGate.recommendedPlan);
            setInterceptState({ featureKey, featureLabelBn, gate: fallbackGate });
            return false;
          }
          return true;
        }

        const res = await fetch('/api/subscription/consume', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...headers,
          },
          body: JSON.stringify({ featureKey }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          allowed?: boolean;
          gate?: GateEvaluationResult;
          status?: SubscriptionStatusResponse;
        };

        if (data.status) {
          setSubscription(data.status);
        }

        if (res.status === 402 || data.allowed === false) {
          const gate =
            data.gate ||
            evaluateSubscriptionGate({
              planTier: data.status?.planTier || subscription?.planTier || 'free',
              expiresAtIso: data.status?.expiresAtIso || subscription?.expiresAtIso || null,
              usedThisMonth: data.status?.usedCount ?? subscription?.usedCount ?? 2,
              featureKey,
            });
          setPreselectedPlan(gate.recommendedPlan);
          setInterceptState({
            featureKey,
            featureLabelBn,
            gate,
          });
          return false;
        }

        if (!res.ok) {
          // Do not silently bypass if server rejected due to auth
          if (res.status === 401) {
            const gate = evaluateSubscriptionGate({
              planTier: 'free',
              expiresAtIso: null,
              usedThisMonth: 2,
              featureKey,
            });
            setPreselectedPlan(gate.recommendedPlan);
            setInterceptState({ featureKey, featureLabelBn, gate });
            return false;
          }
          return true;
        }

        return true;
      } catch {
        // Offline fallback using last known subscription snapshot
        if (subscription) {
          const gate = evaluateSubscriptionGate({
            planTier: subscription.planTier,
            expiresAtIso: subscription.expiresAtIso,
            usedThisMonth: subscription.usedCount,
            featureKey,
          });
          if (!gate.allowed) {
            setPreselectedPlan(gate.recommendedPlan);
            setInterceptState({ featureKey, featureLabelBn, gate });
            return false;
          }
        }
        return true;
      }
    },
    [subscription]
  );

  const submitCheckout = useCallback(
    async (
      payload: CheckoutRequestPayload
    ): Promise<{ order: SubscriptionOrderRecord; status: SubscriptionStatusResponse }> => {
      const headers = await buildAuthHeaders();
      if (!headers.Authorization) {
        throw new Error('পেমেন্ট সম্পন্ন করতে অনুগ্রহ করে আবার লগইন করুন।');
      }

      const res = await fetch('/api/subscription/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        order?: SubscriptionOrderRecord;
        status?: SubscriptionStatusResponse;
        messageBn?: string;
      };

      if (!res.ok || !data.order || !data.status) {
        throw new Error(
          data.messageBn || 'পেমেন্ট কনফার্ম করা যায়নি। আপনার নম্বর ও TrxID যাচাই করে আবার চেষ্টা করুন।'
        );
      }

      setSubscription(data.status);
      setInterceptState(null);
      return { order: data.order, status: data.status };
    },
    []
  );

  const toggleClientPaywallMode = useCallback(async (enforced: boolean): Promise<void> => {
    const headers = await buildAuthHeaders();
    if (!headers.Authorization) return;
    const res = await fetch('/api/subscription/admin-mode', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({ clientPaywallEnforced: enforced }),
    });
    if (res.ok) {
      const data = (await res.json()) as { status?: SubscriptionStatusResponse };
      if (data.status) {
        setSubscription(data.status);
      }
    }
  }, []);

  return (
    <SubscriptionContext.Provider
      value={{
        subscription,
        loading,
        interceptState,
        preselectedPlan,
        setPreselectedPlan,
        dismissIntercept,
        openPricing,
        guardAction,
        submitCheckout,
        toggleClientPaywallMode,
        refreshStatus,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};

export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription must be used inside SubscriptionProvider');
  }
  return ctx;
}
