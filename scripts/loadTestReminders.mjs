import assert from 'node:assert/strict';
import { fetchWithRetry, processDueReminders } from './sendDailyReminders.mjs';

function createMockDb(userCount, docsPerUser = 2) {
  const users = new Map();
  const ids = new Map();
  const reminders = [];
  const notifications = [];
  let batchCommits = 0;

  for (let u = 1; u <= userCount; u += 1) {
    const uid = `user-${String(u).padStart(4, '0')}`;
    users.set(uid, { email: `${uid}@example.com` });

    for (let d = 1; d <= docsPerUser; d += 1) {
      const idDocId = `doc-${d}`;
      const label = d === 1 ? 'Passport' : 'Driver’s Licence';
      ids.set(`${uid}/${idDocId}`, {
        renewalStatus: d === 2 && u % 5 === 0 ? 'submitted' : 'none',
      });
      reminders.push({
        id: `${uid}-${idDocId}-twoWeeksBefore`,
        ref: {
          path: `users/${uid}/reminders/${idDocId}-twoWeeksBefore`,
          updated: false,
        },
        data: () => ({
          id: `${idDocId}-twoWeeksBefore`,
          ownerId: uid,
          idDocumentId: idDocId,
          idLabel: label,
          daysBefore: 14,
          expiryDate: '2027-01-15',
          recipientEmail: `${uid}@example.com`,
          channel: 'both',
          sent: false,
        }),
      });
    }
  }

  return {
    users,
    ids,
    reminders,
    notifications,
    getBatchCommits: () => batchCommits,
    collectionGroup() {
      let limitCount = Infinity;
      let startIndex = 0;
      const chain = {
        where() {
          return chain;
        },
        orderBy() {
          return chain;
        },
        startAfter(doc) {
          const idx = reminders.indexOf(doc);
          startIndex = idx >= 0 ? idx + 1 : reminders.length;
          return chain;
        },
        limit(n) {
          limitCount = n;
          return chain;
        },
        async get() {
          const slice = reminders.slice(startIndex, startIndex + limitCount);
          return {
            empty: slice.length === 0,
            size: slice.length,
            docs: slice,
          };
        },
      };
      return chain;
    },
    collection(name) {
      if (name === 'users') {
        return {
          doc(uid) {
            return {
              async get() {
                return { data: () => users.get(uid) };
              },
              collection(sub) {
                return {
                  doc(docId) {
                    if (sub === 'ids') {
                      return {
                        async get() {
                          return { data: () => ids.get(`${uid}/${docId}`) };
                        },
                      };
                    }
                    return { path: `users/${uid}/${sub}/${docId}` };
                  },
                };
              },
            };
          },
        };
      }
      throw new Error(`Unexpected collection: ${name}`);
    },
    batch() {
      const ops = [];
      return {
        update(ref, data) {
          ops.push({ type: 'update', ref, data });
        },
        set(ref, data) {
          ops.push({ type: 'set', ref, data });
        },
        async commit() {
          batchCommits += 1;
          for (const op of ops) {
            if (op.type === 'update') op.ref.updated = true;
            if (op.type === 'set') notifications.push({ path: op.ref.path, ...op.data });
          }
        },
      };
    },
  };
}

async function testRetryLogic() {
  let attempts = 0;
  const res = await fetchWithRetry(
    'https://api.resend.com/emails',
    { method: 'POST' },
    {
      maxRetries: 3,
      baseDelayMs: 10,
      fetchImpl: async () => {
        attempts += 1;
        if (attempts < 3) {
          return { ok: false, status: 429, headers: new Map() };
        }
        return { ok: true, status: 200, headers: new Map() };
      },
    }
  );
  assert.equal(res.ok, true);
  assert.equal(attempts, 3, 'Expected retry to succeed on 3rd attempt after 429s');
  console.log('PASS retry-backoff: recovered cleanly from two 429 rate limits (3 attempts)');
}

async function runTier(userCount) {
  const db = createMockDb(userCount, 2);
  const expectedReminders = userCount * 2;
  const summary = await processDueReminders({
    db,
    todayIso: '2027-01-01',
    dryRun: false,
    batchSize: 100,
    concurrency: 5,
    hasEmailKey: true,
    serverTimestamp: () => 'SERVER_TS',
    sendEmailFn: async () => {
      await new Promise((r) => setTimeout(r, 4));
    },
    sendPushFn: async () => {
      await new Promise((r) => setTimeout(r, 2));
      return true;
    },
  });

  assert.equal(summary.totalFound, expectedReminders);
  assert.equal(summary.processed, expectedReminders);
  assert.equal(summary.emailsSent, expectedReminders);
  assert.equal(summary.pushesSent, expectedReminders);
  assert.equal(summary.failed, 0);
  assert.equal(db.notifications.length, expectedReminders);
  assert.equal(db.getBatchCommits(), expectedReminders);

  // Verify user lookups were cached (each user read once instead of twice)
  assert.ok(summary.cacheHits >= userCount, `Expected >= ${userCount} cache hits, got ${summary.cacheHits}`);

  console.log(
    `PASS ${userCount} users (${expectedReminders} reminders): batches=${summary.batches}, cacheHits=${summary.cacheHits}, reads=${summary.firestoreReads}, failed=${summary.failed}, time=${summary.durationMs}ms`
  );
}

await testRetryLogic();
for (const tier of [10, 100, 300]) {
  await runTier(tier);
}
console.log('ALL SCALE CHECKS PASSED');
