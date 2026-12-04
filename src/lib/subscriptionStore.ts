import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  PLAN_CATALOG,
  PRO_FEATURE_CAPS,
  evaluateSubscriptionGate,
  getCurrentMonthKey,
  getEffectivePlanTier,
  validateCheckoutSubmission,
  type BillingCycle,
  type GateEvaluationResult,
  type GuardedFeatureKey,
  type PaymentCheckoutInput,
  type PaymentMethod,
  type PlanTier,
} from '../utils/subscriptionEngine.ts';

export const OWNER_ADMIN_EMAIL = 'anwarPk456@gmail.com';

export function isOwnerAdminEmail(email?: string | null): boolean {
  return String(email || '').trim().toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase();
}

export interface SubscriptionOrderRecord {
  orderId: string;
  uid: string;
  userEmail: string;
  planTier: 'pro' | 'premium';
  billingCycle: BillingCycle;
  paymentMethod: PaymentMethod;
  senderNumber: string;
  trxId: string;
  amountBdt: number;
  durationDays: number;
  status: 'active';
  createdAtIso: string;
  expiresAtIso: string;
}

interface StoredSubscriptionRecord {
  uid: string;
  planTier: PlanTier;
  billingCycle: BillingCycle;
  expiresAtIso: string | null;
  usageMonthKey: string;
  usedCount: number;
  featureUsage?: Partial<Record<GuardedFeatureKey, number>>;
  updatedAtIso: string;
}

interface PersistedSubscriptionDb {
  version: 1;
  clientPaywallEnforced?: boolean;
  subscriptions: StoredSubscriptionRecord[];
  orders: SubscriptionOrderRecord[];
}

export interface SubscriptionStatusResponse {
  uid: string;
  planTier: PlanTier;
  planNameBn: string;
  billingCycle: BillingCycle;
  expiresAtIso: string | null;
  usageMonthKey: string;
  usedCount: number;
  monthlyLimit: number | null;
  remaining: number | null;
  featureUsage: Partial<Record<GuardedFeatureKey, number>>;
  proFeatureCaps: Partial<Record<GuardedFeatureKey, number>>;
  isOwnerAdmin: boolean;
  clientPaywallEnforced: boolean;
  preDeployFullAccess: boolean;
  orders: SubscriptionOrderRecord[];
}

export class SubscriptionServiceError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, messageBn: string) {
    super(messageBn);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class PersistentSubscriptionStore {
  private readonly filePath: string;
  private readonly byUid = new Map<string, StoredSubscriptionRecord>();
  private readonly orders: SubscriptionOrderRecord[] = [];
  private readonly usedTrxIds = new Set<string>();
  private clientPaywallEnforced: boolean;

  constructor(options?: { dbFilePath?: string; defaultPaywallEnforced?: boolean }) {
    const defaultDir = path.resolve(process.cwd(), '.scamcheck-data');
    this.filePath = options?.dbFilePath || path.join(defaultDir, 'subscriptions.json');
    this.clientPaywallEnforced =
      typeof options?.defaultPaywallEnforced === 'boolean'
        ? options.defaultPaywallEnforced
        : process.env.ENFORCE_CLIENT_PAYWALL === 'true';
    this.loadFromDisk();
    // Env override takes precedence on deployment if explicitly set to 'true'
    if (
      typeof options?.defaultPaywallEnforced !== 'boolean' &&
      process.env.ENFORCE_CLIENT_PAYWALL === 'true'
    ) {
      this.clientPaywallEnforced = true;
    }
  }

  public isClientPaywallEnforced(): boolean {
    return this.clientPaywallEnforced;
  }

  public setClientPaywallEnforced(enforced: boolean): boolean {
    this.clientPaywallEnforced = Boolean(enforced);
    this.persistToDisk();
    return this.clientPaywallEnforced;
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedSubscriptionDb>;
      if (typeof parsed.clientPaywallEnforced === 'boolean') {
        this.clientPaywallEnforced = parsed.clientPaywallEnforced;
      }
      if (Array.isArray(parsed.subscriptions)) {
        for (const sub of parsed.subscriptions) {
          if (sub && typeof sub.uid === 'string') {
            this.byUid.set(sub.uid, {
              ...sub,
              featureUsage: sub.featureUsage || {},
            });
          }
        }
      }
      if (Array.isArray(parsed.orders)) {
        for (const ord of parsed.orders) {
          if (ord && typeof ord.orderId === 'string') {
            this.orders.push(ord);
            if (ord.trxId) {
              this.usedTrxIds.add(`${ord.paymentMethod}:${ord.trxId.toUpperCase()}`);
            }
          }
        }
      }
    } catch (err) {
      console.warn('Could not load subscription store, starting fresh:', err);
    }
  }

  private persistToDisk(): void {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const payload: PersistedSubscriptionDb = {
      version: 1,
      clientPaywallEnforced: this.clientPaywallEnforced,
      subscriptions: Array.from(this.byUid.values()),
      orders: this.orders.slice(0, 1000),
    };
    const tmpPath = `${this.filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), {
      encoding: 'utf-8',
      mode: 0o600,
    });
    fs.renameSync(tmpPath, this.filePath);
  }

  private getOrCreateRecord(uid: string, nowMs: number = Date.now()): StoredSubscriptionRecord {
    const monthKey = getCurrentMonthKey(nowMs);
    let rec = this.byUid.get(uid);
    if (!rec) {
      rec = {
        uid,
        planTier: 'free',
        billingCycle: 'monthly',
        expiresAtIso: null,
        usageMonthKey: monthKey,
        usedCount: 0,
        featureUsage: {},
        updatedAtIso: new Date(nowMs).toISOString(),
      };
      this.byUid.set(uid, rec);
    } else if (rec.usageMonthKey !== monthKey) {
      rec.usageMonthKey = monthKey;
      rec.usedCount = 0;
      rec.featureUsage = {};
      rec.updatedAtIso = new Date(nowMs).toISOString();
      this.persistToDisk();
    } else if (!rec.featureUsage) {
      rec.featureUsage = {};
    }
    return rec;
  }

  public getStatus(
    uid: string,
    nowMs: number = Date.now(),
    userEmail?: string | null
  ): SubscriptionStatusResponse {
    const rec = this.getOrCreateRecord(uid, nowMs);
    const isOwner = isOwnerAdminEmail(userEmail);
    const preDeployFullAccess = !this.clientPaywallEnforced;

    if (isOwner || preDeployFullAccess) {
      return {
        uid,
        planTier: 'premium',
        planNameBn: isOwner
          ? 'প্রিমিয়াম অল-ইন-ওয়ান (Owner)'
          : 'প্রিমিয়াম অল-ইন-ওয়ান (ফুল আনলকড)',
        billingCycle: rec.billingCycle,
        expiresAtIso: null,
        usageMonthKey: rec.usageMonthKey,
        usedCount: rec.usedCount,
        monthlyLimit: null,
        remaining: null,
        featureUsage: { ...(rec.featureUsage || {}) },
        proFeatureCaps: { ...PRO_FEATURE_CAPS },
        isOwnerAdmin: isOwner,
        clientPaywallEnforced: this.clientPaywallEnforced,
        preDeployFullAccess,
        orders: this.orders.filter((o) => o.uid === uid).slice(0, 20),
      };
    }

    const effectivePlan = getEffectivePlanTier(rec.planTier, rec.expiresAtIso, nowMs);
    const def = PLAN_CATALOG[effectivePlan];
    const monthlyLimit = def.monthlyLimit;
    const remaining =
      monthlyLimit === null ? null : Math.max(0, monthlyLimit - rec.usedCount);

    return {
      uid,
      planTier: effectivePlan,
      planNameBn: def.nameBn,
      billingCycle: rec.billingCycle,
      expiresAtIso: effectivePlan === 'free' ? null : rec.expiresAtIso,
      usageMonthKey: rec.usageMonthKey,
      usedCount: rec.usedCount,
      monthlyLimit,
      remaining,
      featureUsage: { ...(rec.featureUsage || {}) },
      proFeatureCaps: { ...PRO_FEATURE_CAPS },
      isOwnerAdmin: false,
      clientPaywallEnforced: this.clientPaywallEnforced,
      preDeployFullAccess: false,
      orders: this.orders.filter((o) => o.uid === uid).slice(0, 20),
    };
  }

  public consumeFeature(
    uid: string,
    featureKey: GuardedFeatureKey,
    nowMs: number = Date.now(),
    userEmail?: string | null
  ): {
    allowed: boolean;
    gate: GateEvaluationResult;
    status: SubscriptionStatusResponse;
  } {
    const rec = this.getOrCreateRecord(uid, nowMs);
    const isOwner = isOwnerAdminEmail(userEmail);
    const preDeployFullAccess = !this.clientPaywallEnforced;

    if (isOwner || preDeployFullAccess) {
      return {
        allowed: true,
        gate: {
          allowed: true,
          effectivePlan: 'premium',
          reasonCode: 'ok',
          titleBn: isOwner
            ? 'অ্যাডমিন প্রিমিয়াম আনলিমিটেড সক্রিয়'
            : 'প্রিমিয়াম অল-ইন-ওয়ান ফুল আনলকড',
          messageBn: 'সব প্রিমিয়াম ও প্রো টুল কোনো বাধা ছাড়াই সম্পূর্ণ সক্রিয় আছে।',
          recommendedPlan: 'premium',
          monthlyLimit: null,
          usedCount: rec.usedCount,
          remaining: null,
          featureLimit: null,
          featureUsed: rec.featureUsage?.[featureKey] ?? 0,
          featureRemaining: null,
        },
        status: this.getStatus(uid, nowMs, userEmail),
      };
    }

    const gate = evaluateSubscriptionGate({
      planTier: rec.planTier,
      expiresAtIso: rec.expiresAtIso,
      usedThisMonth: rec.usedCount,
      featureKey,
      featureUsageCounts: rec.featureUsage || {},
      nowMs,
    });

    if (!gate.allowed) {
      return {
        allowed: false,
        gate,
        status: this.getStatus(uid, nowMs, userEmail),
      };
    }

    // Navigating bKash recovery/complaint tabs once on Pro/Premium shouldn't burn quota repeatedly
    const shouldIncrementQuota = featureKey !== 'bkash_action_steps';
    if (shouldIncrementQuota) {
      rec.usedCount += 1;
      rec.featureUsage = rec.featureUsage || {};
      rec.featureUsage[featureKey] = (rec.featureUsage[featureKey] ?? 0) + 1;
      rec.updatedAtIso = new Date(nowMs).toISOString();
      this.persistToDisk();
    }

    const updatedFeatureUsed = rec.featureUsage?.[featureKey] ?? 0;
    const featureCap = PRO_FEATURE_CAPS[featureKey];

    return {
      allowed: true,
      gate: {
        ...gate,
        usedCount: rec.usedCount,
        remaining:
          gate.monthlyLimit === null ? null : Math.max(0, gate.monthlyLimit - rec.usedCount),
        featureUsed: updatedFeatureUsed,
        featureRemaining:
          gate.effectivePlan === 'premium' || typeof featureCap !== 'number'
            ? null
            : Math.max(0, featureCap - updatedFeatureUsed),
      },
      status: this.getStatus(uid, nowMs, userEmail),
    };
  }

  public checkoutAndActivate(
    uid: string,
    userEmail: string,
    input: PaymentCheckoutInput,
    nowMs: number = Date.now()
  ): {
    order: SubscriptionOrderRecord;
    status: SubscriptionStatusResponse;
  } {
    const validation = validateCheckoutSubmission(input);
    if (!validation.valid || !validation.normalized) {
      throw new SubscriptionServiceError(
        400,
        'invalid_payment',
        validation.errorBn || 'পেমেন্ট তথ্য সঠিক নয়।'
      );
    }

    const clean = validation.normalized;
    const trxKey = `${clean.paymentMethod}:${clean.trxId}`;
    if (this.usedTrxIds.has(trxKey)) {
      throw new SubscriptionServiceError(
        409,
        'duplicate_trx_id',
        'এই Transaction ID (TrxID) ইতিপূর্বে ব্যবহৃত হয়েছে। অনুগ্রহ করে নতুন পেমেন্টের সঠিক TrxID দিন।'
      );
    }

    const nowIso = new Date(nowMs).toISOString();
    const expiresAtIso = new Date(nowMs + clean.durationDays * 86_400_000).toISOString();
    const order: SubscriptionOrderRecord = {
      orderId: `ORD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      uid,
      userEmail: userEmail || '',
      planTier: clean.planTier,
      billingCycle: clean.billingCycle,
      paymentMethod: clean.paymentMethod,
      senderNumber: clean.senderNumber,
      trxId: clean.trxId,
      amountBdt: clean.amountBdt,
      durationDays: clean.durationDays,
      status: 'active',
      createdAtIso: nowIso,
      expiresAtIso,
    };

    const rec = this.getOrCreateRecord(uid, nowMs);
    rec.planTier = clean.planTier;
    rec.billingCycle = clean.billingCycle;
    rec.expiresAtIso = expiresAtIso;
    rec.usedCount = 0; // Fresh quota upon upgrading/renewing
    rec.featureUsage = {};
    rec.usageMonthKey = getCurrentMonthKey(nowMs);
    rec.updatedAtIso = nowIso;

    this.orders.unshift(order);
    this.usedTrxIds.add(trxKey);
    this.persistToDisk();

    return {
      order,
      status: this.getStatus(uid, nowMs, userEmail),
    };
  }
}
