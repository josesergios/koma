import { useMemo, useState } from 'react';
import { DiscoverView } from './components/discover/DiscoverView';
import { AppShell, type ActiveTab } from './components/layout/AppShell';
import { LibraryView } from './components/library/LibraryView';
import { RadarView } from './components/radar/RadarView';
import { buildRadarReleases } from './domain/schedule';
import { useAuth } from './hooks/useAuth';
import { useLibrary } from './hooks/useLibrary';
import { useMediaMetadata } from './hooks/useMediaMetadata';
import { usePushNotifications } from './hooks/usePushNotifications';
import { useTheme } from './hooks/useTheme';
import { useToast } from './hooks/useToast';
import type { EnrichedLibraryEntry, EntryStatus, LibraryEntry } from './types/library';
import type { MediaMetadata } from './types/media';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('library');
  const { user, loading: authLoading, configured, signInWithGoogle, logout } = useAuth();
  const { themeId, setThemeId, dynamicColors, toggleDynamicColors } = useTheme();
  const { toasts, pushToast, dismiss } = useToast();

  const {
    entries,
    loading: libraryLoading,
    saveEntry,
    removeEntry,
    incrementEntry,
    toggleFavorite,
    addFromMedia,
  } = useLibrary(user?.uid ?? null);

  const entryIds = useMemo(() => entries.map((e) => e.anilistId), [entries]);
  const { mediaMap, loading: metadataLoading, refresh: refreshMetadata } = useMediaMetadata(entryIds);

  const enrichedEntries = useMemo<EnrichedLibraryEntry[]>(
    () => entries.map((entry) => ({ entry, media: mediaMap.get(entry.anilistId) ?? null })),
    [entries, mediaMap]
  );

  const libraryEntryIdSet = useMemo(() => new Set(entries.map((e) => e.id)), [entries]);
  const radarCount = useMemo(() => buildRadarReleases(enrichedEntries).length, [enrichedEntries]);

  const push = usePushNotifications(user?.uid ?? null);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      pushToast('Login realizado! Seus dados estão sincronizados.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Falha ao entrar com Google.', 'error');
    }
  };

  const handleSignOut = async () => {
    await logout();
    pushToast('Sessão encerrada.', 'info');
  };

  const handleIncrement = async (entry: LibraryEntry, media: MediaMetadata | null) => {
    try {
      const result = await incrementEntry(entry, media);
      if (result.autoCompleted) {
        pushToast(`${media?.title ?? 'Obra'} marcado como Concluído!`, 'success');
      } else {
        const unit = entry.type === 'ANIME' ? 'Ep.' : 'Cap.';
        pushToast(`${media?.title ?? 'Progresso'}: ${unit} ${result.progress}`, 'success');
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao atualizar progresso.', 'error');
    }
  };

  const handleToggleFavorite = async (entry: LibraryEntry) => {
    try {
      await toggleFavorite(entry);
      pushToast(
        entry.isFavorite ? 'Removido dos favoritos.' : 'Adicionado aos favoritos!',
        'info'
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao atualizar favorito.', 'error');
    }
  };

  const handleUpdateEntry = async (
    entry: LibraryEntry,
    updates: {
      status: EntryStatus;
      progress: number;
      isFavorite: boolean;
      customUrl: string | null;
    }
  ) => {
    try {
      await saveEntry({
        anilistId: entry.anilistId,
        type: entry.type,
        ...updates,
      });
      pushToast('Alterações salvas!', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao salvar alterações.', 'error');
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    try {
      await removeEntry(entryId);
      pushToast('Obra removida da estante.', 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao remover obra.', 'error');
    }
  };

  const handleQuickAdd = async (media: MediaMetadata) => {
    try {
      await addFromMedia(media, 'WATCHING');
      pushToast(`${media.title} adicionado à estante!`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao adicionar obra.', 'error');
    }
  };

  const handleTogglePush = async () => {
    const res = await push.togglePush();
    pushToast(res.message, res.ok ? 'success' : 'error');
  };

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      user={user}
      authLoading={authLoading}
      firebaseConfigured={configured}
      onSignIn={() => void handleSignIn()}
      onSignOut={() => void handleSignOut()}
      themeId={themeId}
      onSelectTheme={setThemeId}
      dynamicColors={dynamicColors}
      onToggleDynamicColors={toggleDynamicColors}
      radarBadgeCount={radarCount}
      toasts={toasts}
      onDismissToast={dismiss}
    >
      {activeTab === 'library' && (
        <LibraryView
          entries={entries}
          mediaMap={mediaMap}
          loading={libraryLoading}
          metadataLoading={metadataLoading}
          dynamicColors={dynamicColors}
          onRefreshMetadata={() => void refreshMetadata()}
          onIncrement={handleIncrement}
          onToggleFavorite={handleToggleFavorite}
          onUpdateEntry={handleUpdateEntry}
          onDeleteEntry={handleDeleteEntry}
          onGoDiscover={() => setActiveTab('discover')}
        />
      )}

      {activeTab === 'radar' && (
        <RadarView
          items={enrichedEntries}
          pushSupported={push.supported}
          pushEnabled={push.enabled}
          pushBusy={push.busy}
          isSignedIn={Boolean(user)}
          onTogglePush={() => void handleTogglePush()}
        />
      )}

      {activeTab === 'discover' && (
        <DiscoverView libraryEntryIds={libraryEntryIdSet} onQuickAdd={handleQuickAdd} />
      )}
    </AppShell>
  );
}
