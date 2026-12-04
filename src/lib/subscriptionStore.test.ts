import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  OWNER_ADMIN_EMAIL,
  PersistentSubscriptionStore,
  SubscriptionServiceError,
} from './subscriptionStore';

test('Pre-Deployment Full-Access Mode unlocks all Premium features by default until paywall is enforced', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scamcheck-predeploy-test-'));
  const dbPath = path.join(tmpDir, 'subscriptions.json');
  try {
    const store = new PersistentSubscriptionStore({
      dbFilePath: dbPath,
      defaultPaywallEnforced: false,
    });
    const uid = 'usr_predeploy_01';

    const status = store.getStatus(uid, Date.now(), 'tester@gmail.com');
    assert.equal(status.planTier, 'premium');
    assert.equal(status.monthlyLimit, null);
    assert.equal(status.preDeployFullAccess, true);
    assert.equal(status.clientPaywallEnforced, false);

    // All tools (bKash, Caller ID, Gmail, Unusual Message X-Ray) must be allowed seamlessly
    assert.equal(store.consumeFeature(uid, 'bkash_lookup', Date.now(), 'tester@gmail.com').allowed, true);
    assert.equal(store.consumeFeature(uid, 'bkash_action_steps', Date.now(), 'tester@gmail.com').allowed, true);
    assert.equal(store.consumeFeature(uid, 'unusual_message_xray', Date.now(), 'tester@gmail.com').allowed, true);
    for (let i = 0; i < 5; i++) {
      assert.equal(store.consumeFeature(uid, 'caller_id_lookup', Date.now(), 'tester@gmail.com').allowed, true);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Live Client Paywall Mode keeps Owner permanently unlocked while enforcing Free/Pro/Premium for clients', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'scamcheck-sub-test-'));
  const dbPath = path.join(tmpDir, 'subscriptions.json');
  try {
    const store = new PersistentSubscriptionStore({
      dbFilePath: dbPath,
      defaultPaywallEnforced: true,
    });
    const clientUid = 'usr_sub_test_01';
    const ownerUid = 'usr_owner_admin';

    // Owner (anwarPk456@gmail.com) is ALWAYS permanently unlocked on Premium Unlimited even when paywall is live
    const ownerStatus = store.getStatus(ownerUid, Date.now(), OWNER_ADMIN_EMAIL);
    assert.equal(ownerStatus.planTier, 'premium');
    assert.equal(ownerStatus.monthlyLimit, null);
    assert.equal(ownerStatus.isOwnerAdmin, true);
    assert.equal(
      store.consumeFeature(ownerUid, 'bkash_lookup', Date.now(), OWNER_ADMIN_EMAIL).allowed,
      true
    );
    assert.equal(
      store.consumeFeature(ownerUid, 'unusual_message_xray', Date.now(), OWNER_ADMIN_EMAIL).allowed,
      true
    );

    // Regular Free client starts with 0/0 (visit-only)
    const initial = store.getStatus(clientUid, Date.now(), 'client@gmail.com');
    assert.equal(initial.planTier, 'free');
    assert.equal(initial.monthlyLimit, 0);
    assert.equal(initial.remaining, 0);

    // 1st bKash lookup on Free client -> blocked immediately!
    const freeBkash = store.consumeFeature(clientUid, 'bkash_lookup', Date.now(), 'client@gmail.com');
    assert.equal(freeBkash.allowed, false);
    assert.equal(freeBkash.gate.reasonCode, 'free_visit_only');

    // Upgrade to Pro via bKash (149 BDT)
    const proUpgrade = store.checkoutAndActivate(clientUid, 'client@gmail.com', {
      planTier: 'pro',
      billingCycle: 'monthly',
      paymentMethod: 'bkash',
      senderNumber: '01711223344',
      trxId: 'BKA7788PRO',
    });
    assert.equal(proUpgrade.order.amountBdt, 149);
    assert.equal(proUpgrade.status.planTier, 'pro');
    assert.equal(proUpgrade.status.monthlyLimit, 15);

    // Duplicate TrxID replay must be rejected with 409
    assert.throws(
      () =>
        store.checkoutAndActivate(clientUid, 'client@gmail.com', {
          planTier: 'pro',
          billingCycle: 'monthly',
          paymentMethod: 'bkash',
          senderNumber: '01711223344',
          trxId: 'bka7788pro',
        }),
      (err: unknown) =>
        err instanceof SubscriptionServiceError &&
        err.statusCode === 409 &&
        err.code === 'duplicate_trx_id'
    );

    // Pro user can run 3 Caller ID lookups, 4th MUST intercept!
    assert.equal(store.consumeFeature(clientUid, 'caller_id_lookup', Date.now(), 'client@gmail.com').allowed, true);
    assert.equal(store.consumeFeature(clientUid, 'caller_id_lookup', Date.now(), 'client@gmail.com').allowed, true);
    assert.equal(store.consumeFeature(clientUid, 'caller_id_lookup', Date.now(), 'client@gmail.com').allowed, true);
    const caller4th = store.consumeFeature(clientUid, 'caller_id_lookup', Date.now(), 'client@gmail.com');
    assert.equal(caller4th.allowed, false);
    assert.equal(caller4th.gate.reasonCode, 'pro_feature_cap_exceeded');
    assert.equal(caller4th.gate.recommendedPlan, 'premium');

    // Pro user can still run 3 Gmail checks, 4th MUST intercept!
    assert.equal(store.consumeFeature(clientUid, 'gmail_forensics', Date.now(), 'client@gmail.com').allowed, true);
    assert.equal(store.consumeFeature(clientUid, 'gmail_forensics', Date.now(), 'client@gmail.com').allowed, true);
    assert.equal(store.consumeFeature(clientUid, 'gmail_forensics', Date.now(), 'client@gmail.com').allowed, true);
    const gmail4th = store.consumeFeature(clientUid, 'gmail_forensics', Date.now(), 'client@gmail.com');
    assert.equal(gmail4th.allowed, false);
    assert.equal(gmail4th.gate.reasonCode, 'pro_feature_cap_exceeded');

    // Persists across server restart
    const reloaded = new PersistentSubscriptionStore({
      dbFilePath: dbPath,
      defaultPaywallEnforced: true,
    });
    assert.equal(reloaded.getStatus(clientUid, Date.now(), 'client@gmail.com').planTier, 'pro');
    assert.equal(reloaded.getStatus(clientUid, Date.now(), 'client@gmail.com').featureUsage.caller_id_lookup, 3);

    // Upgrade to Premium All-in-One (499 BDT/mo) via Nagad -> Unlimited!
    const premUpgrade = reloaded.checkoutAndActivate(clientUid, 'client@gmail.com', {
      planTier: 'premium',
      billingCycle: 'monthly',
      paymentMethod: 'nagad',
      senderNumber: '01811223344',
      trxId: 'NGD499MAX1',
    });
    assert.equal(premUpgrade.order.amountBdt, 499);
    assert.equal(premUpgrade.status.planTier, 'premium');
    assert.equal(premUpgrade.status.monthlyLimit, null);

    // Caller ID & Message X-Ray now unlimited
    for (let i = 0; i < 6; i++) {
      assert.equal(reloaded.consumeFeature(clientUid, 'caller_id_lookup', Date.now(), 'client@gmail.com').allowed, true);
    }
    assert.equal(reloaded.consumeFeature(clientUid, 'unusual_message_xray', Date.now(), 'client@gmail.com').allowed, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
