import { removePushSubscriptionDoc, savePushSubscriptionDoc } from './firestoreLazy';

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function hashEndpoint(endpoint: string): Promise<string> {
  const data = new TextEncoder().encode(endpoint);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32);
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  const swUrl = `${import.meta.env.BASE_URL}sw.js`;
  return navigator.serviceWorker.register(swUrl, { scope: import.meta.env.BASE_URL });
}

export function watchServiceWorkerUpdate(onUpdateReady: (applyUpdate: () => void) => void): () => void {
  if (!('serviceWorker' in navigator)) return () => undefined;

  let refreshing = false;
  const handleControllerChange = () => {
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  };
  navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

  const notifyForWorker = (worker: ServiceWorker) => {
    onUpdateReady(() => {
      worker.postMessage({ type: 'SKIP_WAITING' });
    });
  };

  void navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL).then((reg) => {
    if (!reg) return;
    if (reg.waiting && navigator.serviceWorker.controller) {
      notifyForWorker(reg.waiting);
    }

    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          notifyForWorker(installing);
        }
      });
    });
  });

  return () => {
    navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
  };
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

export async function enablePushForUser(userId: string): Promise<boolean> {
  if (!isPushSupported()) {
    throw new Error('Este navegador não suporta notificações Web Push.');
  }

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    throw new Error('Chave pública VAPID (VITE_VAPID_PUBLIC_KEY) não configurada.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return false;
  }

  const registration = (await registerServiceWorker()) ?? (await navigator.serviceWorker.ready);
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    });
  }

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('Assinatura Push incompleta retornada pelo navegador.');
  }

  const subId = await hashEndpoint(json.endpoint);
  await savePushSubscriptionDoc(userId, subId, {
    endpoint: json.endpoint,
    keys: {
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
    enabled: true,
  });

  return true;
}

export async function disablePushForUser(userId: string): Promise<void> {
  const subscription = await getCurrentPushSubscription();
  if (!subscription) return;

  const subId = await hashEndpoint(subscription.endpoint);
  await subscription.unsubscribe();
  await removePushSubscriptionDoc(userId, subId);
}
