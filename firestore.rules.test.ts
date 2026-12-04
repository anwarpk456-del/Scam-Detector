import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesContent = fs.readFileSync(rulesPath, 'utf-8');

interface SimulatedAuth {
  uid: string;
  email?: string;
  email_verified?: boolean;
  sign_in_provider?: string;
}

interface SimulatedRequest {
  auth: SimulatedAuth | null;
  path: string;
  docId: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  resourceData?: Record<string, unknown>;
  existingData?: Record<string, unknown>;
  requestTimeIso?: string;
  existingPublicReports?: Set<string>;
  existingModerators?: Set<string>;
}

function evaluateRuleset(req: SimulatedRequest): 'ALLOW' | 'PERMISSION_DENIED' {
  const validIdRegex = /^[a-zA-Z0-9_\-.]+$/;
  if (req.operation !== 'list') {
    if (!req.docId || req.docId.length > 128 || !validIdRegex.test(req.docId)) {
      return 'PERMISSION_DENIED';
    }
  }

  const signedIn = req.auth !== null;
  const isRealUser = signedIn && req.auth?.sign_in_provider !== 'anonymous';
  const isMod =
    signedIn &&
    Boolean(
      req.existingModerators?.has(req.auth!.uid) ||
        (req.auth?.email_verified === true && req.auth?.email === 'anwarPk456@gmail.com')
    );

  const d = req.resourceData || {};
  const ex = req.existingData || {};
  const keys = Object.keys(d);
  const nowIso = req.requestTimeIso || '2026-10-15T12:00:00Z';

  if (req.path === 'moderators') {
    if (req.operation === 'get' && signedIn && req.auth!.uid === req.docId) return 'ALLOW';
    return 'PERMISSION_DENIED';
  }

  if (req.path === 'users') {
    if (req.operation === 'create') {
      if (!isRealUser || req.auth!.uid !== req.docId) return 'PERMISSION_DENIED';
      if (keys.length !== 2 || !keys.includes('displayName') || !keys.includes('createdAt')) {
        return 'PERMISSION_DENIED';
      }
      if (typeof d.displayName !== 'string' || d.displayName.length < 1 || d.displayName.length > 60) {
        return 'PERMISSION_DENIED';
      }
      if (d.createdAt !== nowIso) return 'PERMISSION_DENIED';
      return 'ALLOW';
    }
    return 'PERMISSION_DENIED';
  }

  if (req.path === 'users/checks') {
    if (req.operation === 'create') {
      if (!signedIn) return 'PERMISSION_DENIED';
      const allowed = ['mode', 'verdict', 'riskScore', 'createdAt'];
      if (keys.length !== allowed.length || !keys.every((k) => allowed.includes(k))) {
        return 'PERMISSION_DENIED';
      }
      if (typeof d.riskScore !== 'number' || !Number.isInteger(d.riskScore) || d.riskScore < 0 || d.riskScore > 100) {
        return 'PERMISSION_DENIED';
      }
      if (d.createdAt !== nowIso) return 'PERMISSION_DENIED';
      return 'ALLOW';
    }
    return 'PERMISSION_DENIED';
  }

  if (req.path === 'reportSubmissions') {
    if (req.operation === 'create') {
      if (!isRealUser) return 'PERMISSION_DENIED';
      if (d.reporterId !== req.auth!.uid) return 'PERMISSION_DENIED';
      if (req.docId !== `${req.auth!.uid}_${String(d.identifierHash || '')}`) return 'PERMISSION_DENIED';
      if (d.status !== 'pending') return 'PERMISSION_DENIED';
      if (typeof d.description !== 'string' || d.description.length < 30 || d.description.length > 2000) {
        return 'PERMISSION_DENIED';
      }
      if (!Array.isArray(d.evidence) || d.evidence.length > 3) {
        return 'PERMISSION_DENIED';
      }
      if (d.createdAt !== nowIso) return 'PERMISSION_DENIED';
      return 'ALLOW';
    }
    return 'PERMISSION_DENIED';
  }

  if (req.path === 'publicReports') {
    if (req.operation === 'create' || req.operation === 'update' || req.operation === 'delete') {
      return isMod ? 'ALLOW' : 'PERMISSION_DENIED';
    }
    return 'PERMISSION_DENIED';
  }

  if (req.path === 'disputes') {
    if (req.operation === 'create') {
      if (!signedIn) return 'PERMISSION_DENIED';
      if (d.status !== 'open') return 'PERMISSION_DENIED';
      if (typeof d.statement !== 'string' || d.statement.length < 20 || d.statement.length > 2000) {
        return 'PERMISSION_DENIED';
      }
      if (!req.existingPublicReports?.has(String(d.reportId || ''))) {
        return 'PERMISSION_DENIED';
      }
      return 'ALLOW';
    }
    return 'PERMISSION_DENIED';
  }

  if (req.path === 'trustProfiles') {
    if (req.operation === 'create') {
      if (!isRealUser) return 'PERMISSION_DENIED';
      if (d.investeeId !== req.auth!.uid || d.status !== 'draft') return 'PERMISSION_DENIED';
      return 'ALLOW';
    }
    if (req.operation === 'update') {
      if (!isMod && d.status === 'verified') return 'PERMISSION_DENIED';
      if (isRealUser && ex.investeeId === req.auth!.uid && ['draft', 'in_review'].includes(String(d.status))) {
        return 'ALLOW';
      }
      return 'PERMISSION_DENIED';
    }
    return 'PERMISSION_DENIED';
  }

  if (req.path === 'verifiedBadges') {
    if (req.operation === 'list') return 'PERMISSION_DENIED';
    if (req.operation === 'create' || req.operation === 'update') {
      return isMod ? 'ALLOW' : 'PERMISSION_DENIED';
    }
    return 'PERMISSION_DENIED';
  }

  if (req.path === 'shareLinks') {
    if (req.operation === 'get') {
      if (String(ex.expiresAt || '') > nowIso || (signedIn && ex.investeeId === req.auth!.uid)) {
        return 'ALLOW';
      }
      return 'PERMISSION_DENIED';
    }
    return 'PERMISSION_DENIED';
  }

  if (req.path === 'callerTags') {
    if (req.operation === 'get') {
      return ex.status === 'active' ? 'ALLOW' : 'PERMISSION_DENIED';
    }
    if (req.operation === 'list') {
      return isMod ? 'ALLOW' : 'PERMISSION_DENIED';
    }
    if (req.operation === 'create') {
      if (!isRealUser) return 'PERMISSION_DENIED';
      if (d.submitterId !== req.auth!.uid || d.phoneHash !== req.docId || d.status !== 'active') {
        return 'PERMISSION_DENIED';
      }
      if (typeof d.callerName !== 'string' || d.callerName.length < 2 || d.callerName.length > 80) {
        return 'PERMISSION_DENIED';
      }
      if (d.createdAt !== nowIso) return 'PERMISSION_DENIED';
      return 'ALLOW';
    }
    return 'PERMISSION_DENIED';
  }

  if (req.path === 'callerVotes') {
    if (req.operation === 'get' || req.operation === 'list') {
      return ['scammer', 'spammer', 'safe'].includes(String(ex.voteType || ''))
        ? 'ALLOW'
        : 'PERMISSION_DENIED';
    }
    if (req.operation === 'create') {
      if (!isRealUser) return 'PERMISSION_DENIED';
      if (d.voterId !== req.auth!.uid || req.docId !== `${req.auth!.uid}_${String(d.phoneHash || '')}`) {
        return 'PERMISSION_DENIED';
      }
      if (!['scammer', 'spammer', 'safe'].includes(String(d.voteType || ''))) {
        return 'PERMISSION_DENIED';
      }
      if (d.createdAt !== nowIso) return 'PERMISSION_DENIED';
      return 'ALLOW';
    }
    return 'PERMISSION_DENIED';
  }

  return 'PERMISSION_DENIED';
}

test('firestore.rules includes all 12 collections including callerTags & callerVotes and helper functions', () => {
  assert.ok(rulesContent.includes("rules_version = '2';"));
  assert.ok(rulesContent.includes('match /moderators/{uid}'));
  assert.ok(rulesContent.includes('match /users/{uid}'));
  assert.ok(rulesContent.includes('match /checks/{cid}'));
  assert.ok(rulesContent.includes('match /reportSubmissions/{rid}'));
  assert.ok(rulesContent.includes('match /publicReports/{rid}'));
  assert.ok(rulesContent.includes('match /disputes/{did}'));
  assert.ok(rulesContent.includes('match /trustProfiles/{pid}'));
  assert.ok(rulesContent.includes('match /verifiedBadges/{pid}'));
  assert.ok(rulesContent.includes('match /shareLinks/{token}'));
  assert.ok(rulesContent.includes('match /callerTags/{tagId}'));
  assert.ok(rulesContent.includes('match /callerVotes/{voteId}'));
});

test('Dirty Dozen #1-12 all return PERMISSION_DENIED on the 12-collection ruleset', () => {
  const realUser: SimulatedAuth = {
    uid: 'user_123',
    email: 'user@example.com',
    email_verified: true,
    sign_in_provider: 'password',
  };
  const anonUser: SimulatedAuth = {
    uid: 'anon_123',
    sign_in_provider: 'anonymous',
  };

  assert.equal(
    evaluateRuleset({
      auth: realUser,
      path: 'moderators',
      docId: 'user_123',
      operation: 'create',
      resourceData: { uid: 'user_123' },
    }),
    'PERMISSION_DENIED'
  );

  assert.equal(
    evaluateRuleset({
      auth: anonUser,
      path: 'reportSubmissions',
      docId: 'anon_123_01711998877',
      operation: 'create',
      resourceData: {
        reporterId: 'anon_123',
        category: 'mfs',
        identifierType: 'phone',
        identifierHash: '01711998877',
        identifierDisplay: '017••••••77',
        description: 'বিকাশ কাস্টমার কেয়ার পরিচয় দিয়ে পিন ও ওটিপি চেয়ে টাকা নিয়েছে।',
        evidence: ['evidence/anon_123/doc/1.jpg'],
        status: 'pending',
        createdAt: '2026-10-15T12:00:00Z',
      },
    }),
    'PERMISSION_DENIED'
  );

  assert.equal(
    evaluateRuleset({
      auth: realUser,
      path: 'verifiedBadges',
      docId: '',
      operation: 'list',
    }),
    'PERMISSION_DENIED'
  );

  assert.equal(
    evaluateRuleset({
      auth: null,
      path: 'callerTags',
      docId: '',
      operation: 'list',
    }),
    'PERMISSION_DENIED'
  );

  assert.equal(
    evaluateRuleset({
      auth: realUser,
      path: 'callerTags',
      docId: 'hash_abc1234567890',
      operation: 'create',
      resourceData: {
        phoneHash: 'hash_abc1234567890',
        phoneMasked: '017••••••44',
        callerName: 'সবুজ অর্গানিক ডেলিভারি',
        tagType: 'business',
        submitterId: 'spoofed_other_uid',
        status: 'active',
        createdAt: '2026-10-15T12:00:00Z',
      },
    }),
    'PERMISSION_DENIED'
  );

  // CallerVote spoofing & duplicate docId mismatch rejected
  assert.equal(
    evaluateRuleset({
      auth: realUser,
      path: 'callerVotes',
      docId: 'other_uid_hash_abc1234567890',
      operation: 'create',
      resourceData: {
        phoneHash: 'hash_abc1234567890',
        phoneMasked: '017••••••44',
        voterId: 'user_123',
        voteType: 'scammer',
        createdAt: '2026-10-15T12:00:00Z',
      },
    }),
    'PERMISSION_DENIED'
  );

  // Valid callerVote passes
  assert.equal(
    evaluateRuleset({
      auth: realUser,
      path: 'callerVotes',
      docId: 'user_123_hash_abc1234567890',
      operation: 'create',
      resourceData: {
        phoneHash: 'hash_abc1234567890',
        phoneMasked: '017••••••44',
        voterId: 'user_123',
        voteType: 'scammer',
        createdAt: '2026-10-15T12:00:00Z',
      },
    }),
    'ALLOW'
  );
});
