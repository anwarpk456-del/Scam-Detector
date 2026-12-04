import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAN_CATALOG,
  PRO_FEATURE_CAPS,
  evaluateSubscriptionGate,
  getPlanPriceBdt,
  validateCheckoutSubmission,
} from './subscriptionEngine';

test('Free plan is strict visit-only: blocks bKash lookup, bKash action steps, Truecaller, and Message X-Ray immediately', () => {
  assert.equal(PLAN_CATALOG.free.monthlyLimit, 0);

  const bkashLookup = evaluateSubscriptionGate({
    planTier: 'free',
    expiresAtIso: null,
    usedThisMonth: 0,
    featureKey: 'bkash_lookup',
  });
  assert.equal(bkashLookup.allowed, false);
  assert.equal(bkashLookup.reasonCode, 'free_visit_only');
  assert.equal(bkashLookup.recommendedPlan, 'pro');

  const bkashSteps = evaluateSubscriptionGate({
    planTier: 'free',
    expiresAtIso: null,
    usedThisMonth: 0,
    featureKey: 'bkash_action_steps',
  });
  assert.equal(bkashSteps.allowed, false);
  assert.equal(bkashSteps.reasonCode, 'free_visit_only');

  const callerId = evaluateSubscriptionGate({
    planTier: 'free',
    expiresAtIso: null,
    usedThisMonth: 0,
    featureKey: 'caller_id_lookup',
  });
  assert.equal(callerId.allowed, false);
  assert.equal(callerId.reasonCode, 'free_visit_only');
  assert.equal(callerId.recommendedPlan, 'premium');

  const xray = evaluateSubscriptionGate({
    planTier: 'free',
    expiresAtIso: null,
    usedThisMonth: 0,
    featureKey: 'unusual_message_xray',
  });
  assert.equal(xray.allowed, false);
  assert.equal(xray.reasonCode, 'free_visit_only');
});

test('Pro plan allows limited Truecaller (max 3) and limited Gmail (max 3), then blocks 4th recommending Premium (499 BDT)', () => {
  const futureIso = new Date(Date.now() + 20 * 86_400_000).toISOString();
  assert.equal(PRO_FEATURE_CAPS.caller_id_lookup, 3);
  assert.equal(PRO_FEATURE_CAPS.gmail_forensics, 3);

  const caller3rd = evaluateSubscriptionGate({
    planTier: 'pro',
    expiresAtIso: futureIso,
    usedThisMonth: 2,
    featureKey: 'caller_id_lookup',
    featureUsageCounts: { caller_id_lookup: 2 },
  });
  assert.equal(caller3rd.allowed, true);

  const caller4th = evaluateSubscriptionGate({
    planTier: 'pro',
    expiresAtIso: futureIso,
    usedThisMonth: 3,
    featureKey: 'caller_id_lookup',
    featureUsageCounts: { caller_id_lookup: 3 },
  });
  assert.equal(caller4th.allowed, false);
  assert.equal(caller4th.reasonCode, 'pro_feature_cap_exceeded');
  assert.equal(caller4th.recommendedPlan, 'premium');

  const gmail4th = evaluateSubscriptionGate({
    planTier: 'pro',
    expiresAtIso: futureIso,
    usedThisMonth: 5,
    featureKey: 'gmail_forensics',
    featureUsageCounts: { gmail_forensics: 3 },
  });
  assert.equal(gmail4th.allowed, false);
  assert.equal(gmail4th.reasonCode, 'pro_feature_cap_exceeded');
  assert.equal(gmail4th.recommendedPlan, 'premium');
});

test('Pro plan expires cleanly and blocks overall quota at 15/15', () => {
  const futureIso = new Date(Date.now() + 20 * 86_400_000).toISOString();
  const capped = evaluateSubscriptionGate({
    planTier: 'pro',
    expiresAtIso: futureIso,
    usedThisMonth: 15,
    featureKey: 'bkash_lookup',
  });
  assert.equal(capped.allowed, false);
  assert.equal(capped.reasonCode, 'pro_quota_exceeded');
  assert.equal(capped.recommendedPlan, 'premium');

  const expiredIso = new Date(Date.now() - 86_400_000).toISOString();
  const expired = evaluateSubscriptionGate({
    planTier: 'pro',
    expiresAtIso: expiredIso,
    usedThisMonth: 1,
    featureKey: 'bkash_lookup',
  });
  assert.equal(expired.allowed, false);
  assert.equal(expired.reasonCode, 'plan_expired');
});

test('Premium All-in-One plan is 499 BDT/month and grants Unlimited hyper-level access', () => {
  assert.equal(getPlanPriceBdt('premium', 'monthly'), 499);
  const futureIso = new Date(Date.now() + 25 * 86_400_000).toISOString();

  const res = evaluateSubscriptionGate({
    planTier: 'premium',
    expiresAtIso: futureIso,
    usedThisMonth: 999,
    featureKey: 'caller_id_lookup',
    featureUsageCounts: { caller_id_lookup: 250, gmail_forensics: 120 },
  });
  assert.equal(res.allowed, true);
  assert.equal(res.monthlyLimit, null);
  assert.equal(res.remaining, null);
});

test('validateCheckoutSubmission computes authoritative 499 BDT price for Premium monthly', () => {
  const res = validateCheckoutSubmission({
    planTier: 'premium',
    billingCycle: 'monthly',
    paymentMethod: 'bkash',
    senderNumber: '+880 1711-223344',
    trxId: 'bka99x499m',
  });
  assert.equal(res.valid, true);
  assert.equal(res.normalized?.amountBdt, 499);
  assert.equal(res.normalized?.senderNumber, '01711223344');
  assert.equal(res.normalized?.trxId, 'BKA99X499M');
});
