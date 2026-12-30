import { useCallback, useEffect, useState } from 'react';
import {
  disablePushForUser,
  enablePushForUser,
  getCurrentPushSubscription,
  isPushSupported,
} from '../services/push';

export function usePushNotifications(userId: string | null) {
  const supported = isPushSupported();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>(
    supported ? Notification.permission : 'denied'
  );

  useEffect(() => {
    if (!supported) return;
    let active = true;
    void getCurrentPushSubscription()
      .then((sub) => {
        if (active) {
          setEnabled(Boolean(sub));
          setPermission(Notification.permission);
        }
      })
      .catch(() => {
        if (active) setEnabled(false);
      });
    return () => {
      active = false;
    };
  }, [supported, userId]);

  const togglePush = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (!supported) {
      return { ok: false, message: 'Seu navegador não suporta notificações Web Push.' };
    }
    if (!userId) {
      return { ok: false, message: 'Faça login com Google para ativar alertas de lançamento.' };
    }

    setBusy(true);
    try {
      if (enabled) {
        await disablePushForUser(userId);
        setEnabled(false);
        return { ok: true, message: 'Notificações push desativadas neste dispositivo.' };
      }

      const granted = await enablePushForUser(userId);
      setPermission(Notification.permission);
      if (!granted) {
        return { ok: false, message: 'Permissão de notificação negada no navegador.' };
      }
      setEnabled(true);
      return { ok: true, message: 'Notificações ativadas! Você será avisado nos lançamentos.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Falha ao configurar notificações.',
      };
    } finally {
      setBusy(false);
    }
  }, [enabled, supported, userId]);

  return {
    supported,
    enabled,
    busy,
    permission,
    togglePush,
  };
}
