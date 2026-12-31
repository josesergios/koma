import { useEffect, useMemo, useState } from 'react';
import { DiscoverView } from './components/discover/DiscoverView';
import { AppShell, type ActiveTab } from './components/layout/AppShell';
import { SettingsModal } from './components/layout/SettingsModal';
import { EditEntryModal } from './components/library/EditEntryModal';
import { LibraryView } from './components/library/LibraryView';
import { NewsView } from './components/news/NewsView';
import { RadarView } from './components/radar/RadarView';
import { MediaDetailModal } from './components/ui/MediaDetailModal';
import { getBehindEpisodeCount } from './domain/entryRules';
import { buildRadarReleases } from './domain/schedule';
import { useAuth } from './hooks/useAuth';
import { useLibrary } from './hooks/useLibrary';
import { useMediaMetadata } from './hooks/useMediaMetadata';
import { usePushNotifications } from './hooks/usePushNotifications';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useTheme } from './hooks/useTheme';
import { useToast } from './hooks/useToast';
import { fetchMediaByIds } from './services/anilist';
import { watchServiceWorkerUpdate } from './services/push';
import {
  makeEntryId,
  type EnrichedLibraryEntry,
  type EntryStatus,
  type LibraryEntry,
} from './types/library';
import {
  resolveMediaTitle,
  type MediaMetadata,
  type MediaRelationItem,
  type MediaReleaseStatus,
} from './types/media';

const VALID_TABS: ActiveTab[] = ['library', 'radar', 'discover', 'news'];

/** PWA shortcuts open the app with `?tab=radar` etc. */
function readInitialTab(): ActiveTab {
  try {
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab && (VALID_TABS as string[]).includes(tab)) return tab as ActiveTab;
  } catch {
    /* ignore */
  }
  return 'library';
}

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(readInitialTab);
  const [libraryResetKey, setLibraryResetKey] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inspectedMedia, setInspectedMedia] = useState<MediaMetadata | null>(null);
  const [quickEditEntry, setQuickEditEntry] = useState<LibraryEntry | null>(null);

  const handleTabChange = (nextTab: ActiveTab) => {
    if (nextTab === 'library' && activeTab === 'library') {
      setLibraryResetKey((k) => k + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setActiveTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const { user, loading: authLoading, configured, signInWithGoogle, logout } = useAuth();
  const {
    themeId,
    setThemeId,
    dynamicColors,
    toggleDynamicColors,
    blurAdultCovers,
    showRecommendations,
    toggleShowRecommendations,
    toggleBlurAdultCovers,
    libraryLayout,
    setLibraryLayout,
    titleLanguage,
    setTitleLanguage,
    sortBy,
    setSortBy,
  } = useTheme(user?.uid ?? null);
  const { toasts, pushToast, dismiss } = useToast();

  // Notify user cleanly when a new PWA version is ready or when connection drops
  useEffect(() => {
    const stopWatchingSw = watchServiceWorkerUpdate((applyUpdate) => {
      pushToast('Nova versão do Koma disponível.', 'info', {
        label: 'Atualizar',
        onClick: applyUpdate,
      });
    });

    const handleOffline = () => {
      pushToast('Você está offline. Exibindo dados em cache.', 'info');
    };
    const handleOnline = () => {
      pushToast('Conexão restaurada!', 'success');
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      stopWatchingSw();
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [pushToast]);

  const {
    entries,
    pendingLocalCount,
    loading: libraryLoading,
    saveEntry,
    removeEntry,
    incrementEntry,
    toggleFavorite,
    addFromMedia,
    importEntries,
    migrateLocalToCloud,
    discardLocalEntries,
  } = useLibrary(user?.uid ?? null);

  const entryIds = useMemo(() => entries.map((e) => e.anilistId), [entries]);
  const {
    mediaMap,
    loading: metadataLoading,
    error: metadataError,
    refresh: refreshMetadata,
  } = useMediaMetadata(entryIds);

  const enrichedEntries = useMemo<EnrichedLibraryEntry[]>(
    () => entries.map((entry) => ({ entry, media: mediaMap.get(entry.anilistId) ?? null })),
    [entries, mediaMap]
  );

  const entryById = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const libraryEntryIdSet = useMemo(() => new Set(entries.map((e) => e.id)), [entries]);
  const radarCount = useMemo(() => buildRadarReleases(enrichedEntries).length, [enrichedEntries]);
  const newEpisodesCount = useMemo(
    () =>
      enrichedEntries.filter(({ entry, media }) => getBehindEpisodeCount(entry, media) > 0).length,
    [enrichedEntries]
  );

  useEffect(() => {
    if (!metadataError) return;
    pushToast('Não foi possível carregar dados do AniList.', 'error', {
      label: 'Tentar de novo',
      onClick: () => void refreshMetadata(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metadataError]);

  const push = usePushNotifications(user?.uid ?? null);
  const pwaInstall = usePwaInstall();

  const handleInstallPwa = async () => {
    const accepted = await pwaInstall.promptInstall();
    if (accepted) {
      pushToast('Koma instalado na tela inicial!', 'success');
    }
  };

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
    const previousProgress = entry.progress;
    const previousStatus = entry.status;
    try {
      const result = await incrementEntry(entry, media, 1);
      const title = resolveMediaTitle(media, titleLanguage, 'Progresso');
      const unit = entry.type === 'ANIME' ? 'Ep.' : 'Cap.';
      const msg = result.autoCompleted
        ? `${title} marcado como Concluído!`
        : `${title}: ${unit} ${result.progress}`;

      pushToast(msg, 'success', {
        label: 'Desfazer',
        onClick: () => {
          void saveEntry({
            anilistId: entry.anilistId,
            type: entry.type,
            status: previousStatus,
            progress: previousProgress,
            isFavorite: entry.isFavorite,
            customUrl: entry.customUrl,
            rating: entry.rating ?? null,
            notes: entry.notes ?? null,
            blurCover: Boolean(entry.blurCover),
          });
        },
      });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao atualizar progresso.', 'error');
    }
  };

  const handleDecrement = async (entry: LibraryEntry, media: MediaMetadata | null) => {
    try {
      const result = await incrementEntry(entry, media, -1);
      const unit = entry.type === 'ANIME' ? 'Ep.' : 'Cap.';
      pushToast(
        `${resolveMediaTitle(media, titleLanguage, 'Progresso')}: ${unit} ${result.progress}`,
        'info'
      );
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
      rating: number | null;
      notes: string | null;
      blurCover: boolean;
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
    const snapshot = entryById.get(entryId);
    const title = snapshot
      ? resolveMediaTitle(mediaMap.get(snapshot.anilistId), titleLanguage, 'Obra')
      : 'Obra';
    try {
      await removeEntry(entryId);
      if (snapshot) {
        pushToast(`${title} removido da estante.`, 'info', {
          label: 'Desfazer',
          onClick: () => {
            void saveEntry({
              anilistId: snapshot.anilistId,
              type: snapshot.type,
              status: snapshot.status,
              progress: snapshot.progress,
              isFavorite: snapshot.isFavorite,
              customUrl: snapshot.customUrl,
              rating: snapshot.rating ?? null,
              notes: snapshot.notes ?? null,
              blurCover: Boolean(snapshot.blurCover),
            });
          },
        });
      } else {
        pushToast('Obra removida da estante.', 'info');
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao remover obra.', 'error');
    }
  };

  const handleDeleteMany = async (entryIds: string[]) => {
    if (entryIds.length === 0) return;
    const snapshots = entryIds
      .map((id) => entryById.get(id))
      .filter((e): e is LibraryEntry => Boolean(e));

    try {
      await Promise.all(entryIds.map((id) => removeEntry(id)));
      const count = snapshots.length || entryIds.length;
      pushToast(
        count === 1 ? '1 obra removida da estante.' : `${count} obras removidas da estante.`,
        'info',
        snapshots.length > 0
          ? {
              label: 'Desfazer',
              onClick: () => {
                void importEntries(
                  snapshots.map((s) => ({
                    anilistId: s.anilistId,
                    type: s.type,
                    status: s.status,
                    progress: s.progress,
                    isFavorite: s.isFavorite,
                    customUrl: s.customUrl,
                    rating: s.rating ?? null,
                    notes: s.notes ?? null,
                    blurCover: Boolean(s.blurCover),
                  }))
                );
              },
            }
          : undefined
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao remover obras.', 'error');
    }
  };

  const handleCompleteMany = async (entryIds: string[]) => {
    if (entryIds.length === 0) return;
    const snapshots = entryIds
      .map((id) => entryById.get(id))
      .filter((e): e is LibraryEntry => Boolean(e));
    if (snapshots.length === 0) return;

    try {
      await importEntries(
        snapshots.map((s) => {
          const media = mediaMap.get(s.anilistId);
          const total = media
            ? s.type === 'ANIME'
              ? media.episodes
              : media.chapters
            : null;
          return {
            anilistId: s.anilistId,
            type: s.type,
            status: 'COMPLETED',
            progress: total && total > s.progress ? total : s.progress,
            isFavorite: s.isFavorite,
            customUrl: s.customUrl,
            rating: s.rating ?? null,
            notes: s.notes ?? null,
            blurCover: Boolean(s.blurCover),
          };
        })
      );

      const count = snapshots.length;
      pushToast(
        count === 1
          ? '1 obra marcada como concluída!'
          : `${count} obras marcadas como concluídas!`,
        'success',
        {
          label: 'Desfazer',
          onClick: () => {
            void importEntries(
              snapshots.map((s) => ({
                anilistId: s.anilistId,
                type: s.type,
                status: s.status,
                progress: s.progress,
                isFavorite: s.isFavorite,
                customUrl: s.customUrl,
                rating: s.rating ?? null,
                notes: s.notes ?? null,
                blurCover: Boolean(s.blurCover),
              }))
            );
          },
        }
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao concluir obras.', 'error');
    }
  };

  const handleQuickAdd = async (
    media: Pick<MediaMetadata, 'id' | 'type' | 'title'> & { status?: MediaReleaseStatus }
  ) => {
    try {
      await addFromMedia(media, 'PLANNING');
      pushToast(`${media.title} adicionado em Na fila!`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao adicionar obra.', 'error');
    }
  };

  const handleSelectRelation = async (rel: MediaRelationItem) => {
    const existing = mediaMap.get(rel.id);
    if (existing) {
      setInspectedMedia(existing);
      return;
    }
    try {
      const fetched = await fetchMediaByIds([rel.id]);
      const full = fetched.get(rel.id);
      if (full) setInspectedMedia(full);
    } catch {
      pushToast('Não foi possível abrir os detalhes da obra relacionada.', 'error');
    }
  };

  const handleMigrateLocal = async () => {
    try {
      await migrateLocalToCloud();
      pushToast('Obras locais importadas para sua conta Google!', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao migrar obras locais.', 'error');
    }
  };

  const handleTogglePush = async () => {
    const res = await push.togglePush();
    pushToast(res.message, res.ok ? 'success' : 'error');
  };

  const handleCopyTitle = (title: string) => {
    pushToast(`"${title}" copiado!`, 'success');
  };

  const inspectedEntry = inspectedMedia
    ? (entryById.get(makeEntryId(inspectedMedia.type, inspectedMedia.id)) ?? null)
    : null;

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={handleTabChange}
      user={user}
      authLoading={authLoading}
      firebaseConfigured={configured}
      onSignIn={() => void handleSignIn()}
      onSignOut={() => void handleSignOut()}
      onOpenSettings={() => setSettingsOpen(true)}
      canInstallPwa={pwaInstall.canPromptInstall}
      onInstallPwa={() => void handleInstallPwa()}
      radarBadgeCount={radarCount}
      libraryBadgeCount={newEpisodesCount}
      toasts={toasts}
      onDismissToast={dismiss}
    >
      {activeTab === 'library' && (
        <LibraryView
          entries={entries}
          mediaMap={mediaMap}
          loading={libraryLoading}
          dynamicColors={dynamicColors}
          blurAdultCovers={blurAdultCovers}
          layout={libraryLayout}
          titleLanguage={titleLanguage}
          sortBy={sortBy}
          onSelectSortBy={setSortBy}
          pendingLocalCount={pendingLocalCount}
          resetSignal={libraryResetKey}
          onMigrateLocal={handleMigrateLocal}
          onDiscardLocal={discardLocalEntries}
          onIncrement={handleIncrement}
          onDecrement={handleDecrement}
          onToggleFavorite={handleToggleFavorite}
          onUpdateEntry={handleUpdateEntry}
          onDeleteEntry={handleDeleteEntry}
          onDeleteMany={handleDeleteMany}
          onCompleteMany={handleCompleteMany}
          onGoDiscover={() => setActiveTab('discover')}
          onInspectMedia={(media) => setInspectedMedia(media)}
          onCopyTitle={handleCopyTitle}
        />
      )}

      {activeTab === 'radar' && (
        <RadarView
          items={enrichedEntries}
          pushSupported={push.supported}
          pushEnabled={push.enabled}
          pushBusy={push.busy}
          pushPermission={push.permission}
          isSignedIn={Boolean(user)}
          onTogglePush={() => void handleTogglePush()}
          onInspectEntryId={(entryId) => {
            const entry = entryById.get(entryId);
            const media = entry ? mediaMap.get(entry.anilistId) : null;
            if (media) setInspectedMedia(media);
          }}
          onIncrementEntryId={(entryId) => {
            const entry = entryById.get(entryId);
            if (!entry) return;
            const media = mediaMap.get(entry.anilistId) ?? null;
            const nextAiring = media?.nextAiringEpisode?.episode;
            // Next unreleased episode is `nextAiring`; the last aired is nextAiring - 1.
            if (nextAiring && entry.progress + 1 >= nextAiring) {
              const ok = window.confirm(
                `O episódio ${entry.progress + 1} ainda não foi ao ar. Marcar como assistido mesmo assim?`
              );
              if (!ok) return;
            }
            void handleIncrement(entry, media);
          }}
        />
      )}

      {activeTab === 'discover' && (
        <DiscoverView
          libraryEntryIds={libraryEntryIdSet}
          titleLanguage={titleLanguage}
          blurAdultCovers={blurAdultCovers}
          onQuickAdd={handleQuickAdd}
          onQuickRemove={handleDeleteEntry}
          onInspectMedia={(media) => setInspectedMedia(media)}
        />
      )}

      {activeTab === 'news' && <NewsView onNotify={pushToast} />}

      {settingsOpen && (
        <SettingsModal
          onClose={() => setSettingsOpen(false)}
          themeId={themeId}
          onSelectTheme={setThemeId}
          dynamicColors={dynamicColors}
          onToggleDynamicColors={toggleDynamicColors}
          blurAdultCovers={blurAdultCovers}
          onToggleBlurAdultCovers={toggleBlurAdultCovers}
          showRecommendations={showRecommendations}
          onToggleShowRecommendations={toggleShowRecommendations}
          libraryLayout={libraryLayout}
          onSelectLayout={setLibraryLayout}
          titleLanguage={titleLanguage}
          onSelectTitleLanguage={setTitleLanguage}
          entries={entries}
          enrichedEntries={enrichedEntries}
          metadataLoading={metadataLoading}
          onRefreshMetadata={() => void refreshMetadata()}
          onImportEntries={importEntries}
          onNotify={pushToast}
          pwaInstalled={pwaInstall.installed}
          canInstallPwa={pwaInstall.canPromptInstall}
          onInstallPwa={() => void handleInstallPwa()}
        />
      )}

      {inspectedMedia && (
        <MediaDetailModal
          media={inspectedMedia}
          entry={inspectedEntry}
          libraryEntryIds={libraryEntryIdSet}
          titleLanguage={titleLanguage}
          blurAdultCovers={blurAdultCovers}
          onClose={() => setInspectedMedia(null)}
          onCopyTitle={handleCopyTitle}
          onQuickAdd={handleQuickAdd}
          onQuickRemove={handleDeleteEntry}
          onOpenEdit={(entry) => setQuickEditEntry(entry)}
          showRecommendations={showRecommendations}
          onSelectRelation={(rel) => void handleSelectRelation(rel)}
        />
      )}

      {quickEditEntry && (
        <EditEntryModal
          entry={quickEditEntry}
          media={mediaMap.get(quickEditEntry.anilistId) ?? null}
          titleLanguage={titleLanguage}
          onClose={() => setQuickEditEntry(null)}
          onCopyTitle={handleCopyTitle}
          onSave={(updates) => handleUpdateEntry(quickEditEntry, updates)}
          onDelete={() => handleDeleteEntry(quickEditEntry.id)}
        />
      )}
    </AppShell>
  );
}
