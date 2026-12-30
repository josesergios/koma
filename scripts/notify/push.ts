import webpush from 'web-push';
import { isExpiredSubscriptionError, type NotificationDispatch } from './checker.ts';

export interface StoredPushSubscription {
  id: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  enabled: boolean;
}

export function configureWebPush(): void {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:noreply@koma.local';

  if (!publicKey || !privateKey) {
    throw new Error('VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY são obrigatórias.');
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
}

export async function sendPushToSubscriptions(
  subscriptions: StoredPushSubscription[],
  dispatch: NotificationDispatch
): Promise<{ sentCount: number; expiredIds: string[] }> {
  let sentCount = 0;
  const expiredIds: string[] = [];

  const payload = JSON.stringify({
    title: dispatch.title,
    body: dispatch.body,
    url: dispatch.url,
    tag: dispatch.logId,
  });

  for (const sub of subscriptions) {
    if (!sub.enabled) continue;
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: sub.keys,
        },
        payload
      );
      sentCount += 1;
    } catch (err) {
      if (isExpiredSubscriptionError(err)) {
        expiredIds.push(sub.id);
      } else {
        console.error(`[push] Falha ao enviar para ${sub.id}:`, err);
      }
    }
  }

  return { sentCount, expiredIds };
}
