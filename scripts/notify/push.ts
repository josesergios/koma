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

const TRUSTED_PUSH_HOSTS = new Set([
  'fcm.googleapis.com',
  'android.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
]);

/**
 * Validates that a Web Push subscription endpoint belongs to a standard,
 * trusted browser push service over HTTPS to prevent SSRF.
 */
export function isTrustedPushEndpoint(endpoint: string): boolean {
  try {
    const parsed = new URL(endpoint);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (TRUSTED_PUSH_HOSTS.has(host)) return true;
    return /^[a-z0-9-]+\.notify\.windows\.com$/.test(host);
  } catch {
    return false;
  }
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
    if (!isTrustedPushEndpoint(sub.endpoint)) {
      console.warn(`[push] Ignorando endpoint não confiável em ${sub.id}`);
      continue;
    }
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
