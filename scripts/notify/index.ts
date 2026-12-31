import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { fetchRecentlyAiredEpisodes } from './anilist.ts';
import {
  DEFAULT_WINDOW_SEC,
  selectNotificationsToSend,
  type WatchedAnimeRecord,
} from './checker.ts';
import {
  configureWebPush,
  sendPushToSubscriptions,
  type StoredPushSubscription,
} from './push.ts';

function initFirebaseAdmin() {
  if (getApps().length > 0) return;

  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!rawServiceAccount) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT secret não configurado.');
  }

  const serviceAccount = JSON.parse(rawServiceAccount);
  initializeApp({
    credential: cert(serviceAccount),
  });
}

async function main() {
  initFirebaseAdmin();
  configureWebPush();

  const db = getFirestore();
  const nowSec = Math.floor(Date.now() / 1000);
  const windowStartSec = nowSec - DEFAULT_WINDOW_SEC;

  // 1. Fetch all active WATCHING and PLANNING ANIME entries across users
  const [watchingSnap, planningSnap] = await Promise.all([
    db
      .collectionGroup('entries')
      .where('type', '==', 'ANIME')
      .where('status', '==', 'WATCHING')
      .get(),
    db
      .collectionGroup('entries')
      .where('type', '==', 'ANIME')
      .where('status', '==', 'PLANNING')
      .get(),
  ]);

  const watchedEntries: WatchedAnimeRecord[] = [];
  for (const docSnap of [...watchingSnap.docs, ...planningSnap.docs]) {
    const userId = docSnap.ref.parent.parent?.id;
    if (!userId) continue;
    const data = docSnap.data();
    watchedEntries.push({
      userId,
      anilistId: Number(data.anilistId),
      type: data.type,
      status: data.status,
      customUrl: data.customUrl ?? null,
    });
  }

  if (watchedEntries.length === 0) {
    console.log('[notify] Nenhum anime em acompanhamento encontrado.');
    return;
  }

  // 2. Query AniList in batch for episodes aired in the current window
  const uniqueMediaIds = [...new Set(watchedEntries.map((e) => e.anilistId))];
  const releases = await fetchRecentlyAiredEpisodes(uniqueMediaIds, windowStartSec, nowSec);

  if (releases.length === 0) {
    console.log('[notify] Nenhum episódio lançado nesta janela.');
    return;
  }

  // 3. Load existing notificationLogs to prevent duplicate dispatches
  const candidateDispatches = selectNotificationsToSend({
    entries: watchedEntries,
    releases,
    sentLogIds: new Set(),
    nowSec,
  });

  if (candidateDispatches.length === 0) {
    console.log('[notify] Nenhum disparo elegível.');
    return;
  }

  const logRefs = candidateDispatches.map((d) => db.collection('notificationLogs').doc(d.logId));
  const existingLogs = await db.getAll(...logRefs);
  const sentLogIds = new Set(existingLogs.filter((s) => s.exists).map((s) => s.id));

  const dispatches = selectNotificationsToSend({
    entries: watchedEntries,
    releases,
    sentLogIds,
    nowSec,
  });

  console.log(`[notify] ${dispatches.length} notificação(ões) pronta(s) para envio.`);

  // 4. Send pushes per user and record logs
  const subsCache = new Map<string, StoredPushSubscription[]>();

  for (const dispatch of dispatches) {
    let subs = subsCache.get(dispatch.userId);
    if (!subs) {
      const subsSnap = await db
        .collection('users')
        .doc(dispatch.userId)
        .collection('pushSubscriptions')
        .where('enabled', '==', true)
        .get();

      subs = subsSnap.docs.map((s) => {
        const data = s.data();
        return {
          id: s.id,
          endpoint: String(data.endpoint),
          keys: {
            p256dh: String(data.keys?.p256dh ?? ''),
            auth: String(data.keys?.auth ?? ''),
          },
          enabled: Boolean(data.enabled),
        };
      });
      subsCache.set(dispatch.userId, subs);
    }

    if (subs.length === 0) continue;

    const { sentCount, expiredIds } = await sendPushToSubscriptions(subs, dispatch);

    // Cleanup expired subscriptions (HTTP 404/410)
    for (const expiredId of expiredIds) {
      await db
        .collection('users')
        .doc(dispatch.userId)
        .collection('pushSubscriptions')
        .doc(expiredId)
        .delete();
    }

    if (sentCount > 0) {
      await db.collection('notificationLogs').doc(dispatch.logId).set({
        userId: dispatch.userId,
        anilistId: dispatch.anilistId,
        episode: dispatch.episode,
        sentAt: FieldValue.serverTimestamp(),
      });
    }
  }
}

main().catch((err) => {
  console.error('[notify] Erro fatal:', err);
  process.exitCode = 1;
});
