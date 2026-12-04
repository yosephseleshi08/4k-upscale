import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Download,
  ImagePlus,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type {
  DecryptedDiaryEntry,
  DecryptedDiaryPayload,
  DiaryEntryRecord,
  DiaryImageRef,
  DiaryKeyMetadata,
} from '../types/vault';
import {
  createDiaryEncryptionSetup,
  decryptJsonWithDek,
  encryptJsonWithDek,
  recoverDiaryWithKey,
  unlockDiaryWithPassphrase,
} from '../services/diaryCrypto';
import {
  deleteEncryptedDiaryImage,
  formatDiaryDateLabel,
  getTodayLocalDate,
  loadDecryptedDiaryImageUrl,
  uploadEncryptedDiaryImage,
} from '../services/vaultApi';

interface DiarySectionProps {
  diaryEntries: DiaryEntryRecord[];
  diaryKeyMeta: DiaryKeyMetadata | null;
  dek: CryptoKey | null;
  onUnlockSuccess: (dek: CryptoKey, updatedMeta?: DiaryKeyMetadata) => void;
  onLockDiary: () => void;
  onSaveEntries: (next: DiaryEntryRecord[]) => Promise<void>;
  onSaveKeyMeta: (meta: DiaryKeyMetadata) => Promise<void>;
  focusedDate?: string | null;
  requestUnlockTrigger?: number;
}

type DiaryViewMode =
  | { type: 'dates' }
  | { type: 'date-detail'; date: string }
  | { type: 'editor'; entryId?: string; defaultDate: string };

const DATE_CARD_PALETTE = [
  'bg-sky-50/90 dark:bg-sky-950/30 border-sky-200/80 dark:border-sky-800/50 hover:border-sky-300 dark:hover:border-sky-700',
  'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-800/50 hover:border-emerald-300 dark:hover:border-emerald-700',
  'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-800/50 hover:border-amber-300 dark:hover:border-amber-700',
  'bg-indigo-50/90 dark:bg-indigo-950/30 border-indigo-200/80 dark:border-indigo-800/50 hover:border-indigo-300 dark:hover:border-indigo-700',
  'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-800/50 hover:border-rose-300 dark:hover:border-rose-700',
  'bg-teal-50/90 dark:bg-teal-950/30 border-teal-200/80 dark:border-teal-800/50 hover:border-teal-300 dark:hover:border-teal-700',
];

function stableDateColorIndex(date: string, fallbackIndex: number): number {
  if (Number.isInteger(fallbackIndex) && fallbackIndex >= 0) {
    return fallbackIndex % DATE_CARD_PALETTE.length;
  }
  let hash = 0;
  for (let i = 0; i < date.length; i++) {
    hash = (hash * 31 + date.charCodeAt(i)) >>> 0;
  }
  return hash % DATE_CARD_PALETTE.length;
}

export const DiarySection: React.FC<DiarySectionProps> = ({
  diaryEntries,
  diaryKeyMeta,
  dek,
  onUnlockSuccess,
  onLockDiary,
  onSaveEntries,
  onSaveKeyMeta,
  focusedDate,
  requestUnlockTrigger,
}) => {
  const [view, setView] = useState<DiaryViewMode>({ type: 'dates' });
  const [pendingAction, setPendingAction] = useState<DiaryViewMode | null>(
    null
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Setup state
  const [setupPass, setSetupPass] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<
    string | null
  >(null);
  const [pendingSetupDek, setPendingSetupDek] = useState<CryptoKey | null>(null);
  const [pendingSetupMeta, setPendingSetupMeta] =
    useState<DiaryKeyMetadata | null>(null);
  const [recoveryConfirmed, setRecoveryConfirmed] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  // Unlock / Recovery state
  const [unlockMode, setUnlockMode] = useState<'passphrase' | 'recovery'>(
    'passphrase'
  );
  const [unlockPass, setUnlockPass] = useState('');
  const [recoveryKeyInput, setRecoveryKeyInput] = useState('');
  const [newPassAfterRecovery, setNewPassAfterRecovery] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Decrypted entries cache for active detail view
  const [decryptedEntries, setDecryptedEntries] = useState<
    DecryptedDiaryEntry[]
  >([]);
  const [decrypting, setDecrypting] = useState(false);
  const [decryptError, setDecryptError] = useState<string | null>(null);
  const [decryptedImgUrls, setDecryptedImgUrls] = useState<
    Record<string, string>
  >({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<
    string | null
  >(null);

  // Editor state
  const [editorDate, setEditorDate] = useState(getTodayLocalDate());
  const [editorTitle, setEditorTitle] = useState('');
  const [editorContent, setEditorContent] = useState('');
  const [editorExistingImages, setEditorExistingImages] = useState<
    DiaryImageRef[]
  >([]);
  const [editorNewFiles, setEditorNewFiles] = useState<
    Array<{ file: File; previewUrl: string }>
  >([]);
  const [savingEntry, setSavingEntry] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  // Group entries strictly by date for the main view (NO text/title previews!)
  const dateGroups = useMemo(() => {
    const map = new Map<
      string,
      { date: string; count: number; colorIndex: number }
    >();
    for (const entry of diaryEntries) {
      const existing = map.get(entry.date);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(entry.date, {
          date: entry.date,
          count: 1,
          colorIndex: stableDateColorIndex(entry.date, entry.colorIndex),
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      b.date.localeCompare(a.date)
    );
  }, [diaryEntries]);

  useEffect(() => {
    if (focusedDate) {
      if (dek) {
        setView({ type: 'date-detail', date: focusedDate });
      } else {
        setPendingAction({ type: 'date-detail', date: focusedDate });
        setAuthModalOpen(true);
      }
    }
  }, [focusedDate, dek]);

  useEffect(() => {
    if (requestUnlockTrigger && requestUnlockTrigger > 0 && !dek) {
      setAuthModalOpen(true);
    }
  }, [requestUnlockTrigger, dek]);

  // Lock active view back to dates if user locks diary from settings/header
  useEffect(() => {
    if (!dek && view.type !== 'dates') {
      setView({ type: 'dates' });
      setDecryptedEntries([]);
    }
  }, [dek, view.type]);

  // Decrypt entries for the selected date when in date-detail mode
  useEffect(() => {
    if (view.type !== 'date-detail' || !dek) {
      setDecryptedEntries([]);
      return;
    }

    let cancelled = false;
    const targetDate = view.date;
    const matching = diaryEntries
      .filter((e) => e.date === targetDate)
      .sort((a, b) => b.updatedAt - a.updatedAt);

    setDecrypting(true);
    setDecryptError(null);

    Promise.all(
      matching.map(async (rec) => {
        const payload = await decryptJsonWithDek<DecryptedDiaryPayload>(
          dek,
          rec.encryptedPayload
        );
        return {
          id: rec.id,
          date: rec.date,
          colorIndex: rec.colorIndex,
          title: payload.title || '',
          content: payload.content || '',
          images: Array.isArray(payload.images) ? payload.images : [],
          createdAt: rec.createdAt,
          updatedAt: rec.updatedAt,
        } satisfies DecryptedDiaryEntry;
      })
    )
      .then((items) => {
        if (!cancelled) {
          setDecryptedEntries(items);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDecryptError(
            'Unable to decrypt entries for this date with the current key.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setDecrypting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [view, dek, diaryEntries]);

  // Load & decrypt images attached to visible entries (or existing images when editing)
  useEffect(() => {
    if (!dek) return;
    const refs: DiaryImageRef[] = [];
    if (view.type === 'date-detail') {
      for (const entry of decryptedEntries) {
        refs.push(...entry.images);
      }
    } else if (view.type === 'editor') {
      refs.push(...editorExistingImages);
    }

    const missing = refs.filter((r) => !decryptedImgUrls[r.id]);
    if (missing.length === 0) return;

    let cancelled = false;
    for (const ref of missing) {
      loadDecryptedDiaryImageUrl(dek, ref)
        .then((objUrl) => {
          if (cancelled) {
            URL.revokeObjectURL(objUrl);
            return;
          }
          setDecryptedImgUrls((prev) => ({ ...prev, [ref.id]: objUrl }));
        })
        .catch(() => {
          // Ignore individual missing media file
        });
    }

    return () => {
      cancelled = true;
    };
  }, [dek, view, decryptedEntries, editorExistingImages, decryptedImgUrls]);

  // Cleanup all decrypted Object URLs on unmount or when diary locks
  useEffect(() => {
    if (!dek) {
      setDecryptedImgUrls((prev) => {
        Object.values(prev).forEach((url) => URL.revokeObjectURL(url));
        return {};
      });
    }
  }, [dek]);

  const openEditorForNew = (defaultDate = getTodayLocalDate()) => {
    const nextView: DiaryViewMode = { type: 'editor', defaultDate };
    if (!dek) {
      setPendingAction(nextView);
      setAuthModalOpen(true);
      return;
    }
    setEditorDate(defaultDate);
    setEditorTitle('');
    setEditorContent('');
    setEditorExistingImages([]);
    setEditorNewFiles([]);
    setEditorError(null);
    setView(nextView);
  };

  const openEditorForExisting = (entry: DecryptedDiaryEntry) => {
    setEditorDate(entry.date);
    setEditorTitle(entry.title);
    setEditorContent(entry.content);
    setEditorExistingImages(entry.images);
    setEditorNewFiles([]);
    setEditorError(null);
    setView({ type: 'editor', entryId: entry.id, defaultDate: entry.date });
  };

  const openDateDetail = (date: string) => {
    const nextView: DiaryViewMode = { type: 'date-detail', date };
    if (!dek) {
      setPendingAction(nextView);
      setAuthModalOpen(true);
      return;
    }
    setView(nextView);
  };

  const executePendingOrClose = () => {
    setAuthModalOpen(false);
    if (pendingAction) {
      if (pendingAction.type === 'editor') {
        setEditorDate(pendingAction.defaultDate);
        setEditorTitle('');
        setEditorContent('');
        setEditorExistingImages([]);
        setEditorNewFiles([]);
        setEditorError(null);
      }
      setView(pendingAction);
      setPendingAction(null);
    }
  };

  const handleSetupEncryption = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (setupPass.length < 6) {
      setAuthError('Choose a diary passphrase of at least 6 characters.');
      return;
    }
    if (setupPass !== setupConfirm) {
      setAuthError('Passphrases do not match.');
      return;
    }

    setAuthBusy(true);
    try {
      const { keyMeta, dek: newDek, recoveryKey } =
        await createDiaryEncryptionSetup(setupPass);
      await onSaveKeyMeta(keyMeta);
      setPendingSetupDek(newDek);
      setPendingSetupMeta(keyMeta);
      setGeneratedRecoveryKey(recoveryKey);
      setSetupPass('');
      setSetupConfirm('');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Failed to initialize encryption.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleConfirmRecoveryBackup = () => {
    if (!pendingSetupDek || !pendingSetupMeta) return;
    onUnlockSuccess(pendingSetupDek, pendingSetupMeta);
    setPendingSetupDek(null);
    setPendingSetupMeta(null);
    setGeneratedRecoveryKey(null);
    setRecoveryConfirmed(false);
    executePendingOrClose();
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!diaryKeyMeta) return;
    setAuthError(null);
    setAuthBusy(true);

    try {
      if (unlockMode === 'passphrase') {
        const unlockedDek = await unlockDiaryWithPassphrase(
          unlockPass,
          diaryKeyMeta
        );
        onUnlockSuccess(unlockedDek);
        setUnlockPass('');
        executePendingOrClose();
      } else {
        if (newPassAfterRecovery.length < 6) {
          throw new Error(
            'New diary passphrase must be at least 6 characters.'
          );
        }
        const { updatedMeta, dek: recoveredDek } = await recoverDiaryWithKey(
          recoveryKeyInput,
          newPassAfterRecovery,
          diaryKeyMeta
        );
        await onSaveKeyMeta(updatedMeta);
        onUnlockSuccess(recoveredDek, updatedMeta);
        setRecoveryKeyInput('');
        setNewPassAfterRecovery('');
        setUnlockMode('passphrase');
        executePendingOrClose();
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Could not unlock diary.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSelectEditorImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const mapped = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setEditorNewFiles((prev) => [...prev, ...mapped]);
    e.target.value = '';
  };

  const handleRemoveNewEditorFile = (idx: number) => {
    setEditorNewFiles((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dek) return;
    setEditorError(null);

    if (!editorDate) {
      setEditorError('Please select a date for this entry.');
      return;
    }
    if (
      !editorContent.trim() &&
      !editorTitle.trim() &&
      editorExistingImages.length === 0 &&
      editorNewFiles.length === 0
    ) {
      setEditorError('Write your entry or attach an image before saving.');
      return;
    }

    setSavingEntry(true);
    try {
      const uploadedRefs: DiaryImageRef[] = [];
      for (const item of editorNewFiles) {
        const ref = await uploadEncryptedDiaryImage(dek, item.file);
        uploadedRefs.push(ref);
      }

      const finalImages = [...editorExistingImages, ...uploadedRefs];
      const payload: DecryptedDiaryPayload = {
        title: editorTitle.trim(),
        content: editorContent,
        images: finalImages,
      };
      const encryptedPayload = await encryptJsonWithDek(dek, payload);
      const now = Date.now();

      const editingId = view.type === 'editor' ? view.entryId : undefined;
      let nextEntries: DiaryEntryRecord[];

      if (editingId) {
        // Delete any images removed while editing
        const original = decryptedEntries.find((d) => d.id === editingId);
        if (original) {
          const keptIds = new Set(finalImages.map((img) => img.id));
          for (const oldImg of original.images) {
            if (!keptIds.has(oldImg.id)) {
              await deleteEncryptedDiaryImage(oldImg.id).catch(() => undefined);
            }
          }
        }

        nextEntries = diaryEntries.map((rec) =>
          rec.id === editingId
            ? {
                ...rec,
                date: editorDate,
                colorIndex: stableDateColorIndex(editorDate, rec.colorIndex),
                encryptedPayload,
                updatedAt: now,
              }
            : rec
        );
      } else {
        const existingDateGroup = dateGroups.find((g) => g.date === editorDate);
        const colorIndex = existingDateGroup
          ? existingDateGroup.colorIndex
          : (dateGroups.length + diaryEntries.length) %
            DATE_CARD_PALETTE.length;

        const newRecord: DiaryEntryRecord = {
          id: `diary_${crypto.randomUUID()}`,
          date: editorDate,
          colorIndex,
          encryptedPayload,
          createdAt: now,
          updatedAt: now,
        };
        nextEntries = [newRecord, ...diaryEntries];
      }

      await onSaveEntries(nextEntries);
      editorNewFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
      setEditorNewFiles([]);
      setView({ type: 'dates' });
    } catch (err) {
      setEditorError(
        err instanceof Error ? err.message : 'Failed to encrypt and save entry.'
      );
    } finally {
      setSavingEntry(false);
    }
  };

  const handleDeleteEntry = async (entry: DecryptedDiaryEntry) => {
    for (const img of entry.images) {
      await deleteEncryptedDiaryImage(img.id).catch(() => undefined);
    }
    const next = diaryEntries.filter((e) => e.id !== entry.id);
    await onSaveEntries(next);
    setConfirmDeleteEntryId(null);

    const remainingForDate = next.some((e) => e.date === entry.date);
    if (!remainingForDate) {
      setView({ type: 'dates' });
    }
  };

  const downloadRecoveryFile = (key: string) => {
    const content = [
      'My Vault — Diary Encryption Recovery Key',
      '========================================',
      '',
      'Keep this Recovery Key offline in a safe place.',
      'Your Diary / Journey entries are encrypted with AES-256-GCM.',
      'If you forget your Diary passphrase, you can use this Recovery Key to reset it.',
      'If you lose BOTH your passphrase and this Recovery Key, your diary entries cannot be recovered.',
      '',
      `Recovery Key: ${key}`,
      '',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-vault-diary-recovery-key.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Main Journey Date Collection */}
      {view.type === 'dates' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                My Journey
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Private, end-to-end encrypted daily memories and reflections.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {diaryKeyMeta && (
                <button
                  type="button"
                  onClick={() => {
                    if (dek) {
                      onLockDiary();
                    } else {
                      setPendingAction(null);
                      setAuthModalOpen(true);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  {dek ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Lock Diary</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Unlock Diary</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => openEditorForNew(getTodayLocalDate())}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Write Your Journey</span>
              </button>
            </div>
          </div>

          {dateGroups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/70 dark:bg-[#131720]/60 p-12 text-center">
              <BookOpen className="w-9 h-9 mx-auto mb-3 text-slate-400 dark:text-slate-500" />
              <h2 className="text-base font-medium text-slate-900 dark:text-slate-100 mb-1">
                Your journey starts here
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-5">
                Only dates appear on this page — your writing stays private inside each date.
              </p>
              <button
                type="button"
                onClick={() => openEditorForNew(getTodayLocalDate())}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Write Your Journey</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
              {dateGroups.map((group) => {
                const label = formatDiaryDateLabel(group.date);
                const palette =
                  DATE_CARD_PALETTE[
                    group.colorIndex % DATE_CARD_PALETTE.length
                  ];
                return (
                  <button
                    key={group.date}
                    type="button"
                    onClick={() => openDateDetail(group.date)}
                    className={`text-left rounded-xl border p-4 transition-all shadow-2xs hover:shadow-sm ${palette}`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {label.weekday}
                      </span>
                      <Calendar className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                    </div>
                    <p className="text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {label.monthDay}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {label.year}
                      {group.count > 1 ? ` · ${group.count} entries` : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Selected Date Detail View */}
      {view.type === 'date-detail' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setView({ type: 'dates' })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131720] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>My Journey</span>
              </button>
              <div>
                <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                  {formatDiaryDateLabel(view.date).full}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openEditorForNew(view.date)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Entry for Date</span>
            </button>
          </div>

          {decryptError && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-sm text-rose-700 dark:text-rose-300">
              {decryptError}
            </div>
          )}

          {decrypting ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Decrypting entries...
            </div>
          ) : decryptedEntries.length === 0 ? (
            <div className="p-10 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-center text-sm text-slate-500 dark:text-slate-400">
              No entries found for this date.
            </div>
          ) : (
            <div className="space-y-4">
              {decryptedEntries.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      {entry.title ? (
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                          {entry.title}
                        </h2>
                      ) : (
                        <p className="text-xs font-medium text-slate-400 dark:text-slate-500">
                          Entry ·{' '}
                          {new Date(entry.updatedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditorForExisting(entry)}
                        aria-label="Edit diary entry"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteEntryId(entry.id)}
                        aria-label="Delete diary entry"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {confirmDeleteEntryId === entry.id && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60">
                      <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                        Permanently delete this diary entry?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry)}
                          className="px-3 py-1 rounded-md text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEntryId(null)}
                          className="px-3 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {entry.content && (
                    <div className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                      {entry.content}
                    </div>
                  )}

                  {entry.images.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                      {entry.images.map((img) => {
                        const url = decryptedImgUrls[img.id];
                        return (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() => url && setLightboxUrl(url)}
                            className="aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex items-center justify-center"
                          >
                            {url ? (
                              <img
                                src={url}
                                alt={img.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-xs text-slate-400">
                                Decrypting...
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Diary Entry Editor */}
      {view.type === 'editor' && (
        <form
          onSubmit={handleSaveEntry}
          className="rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  editorNewFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
                  setEditorNewFiles([]);
                  setView({ type: 'dates' });
                }}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                aria-label="Back to My Journey"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {view.entryId ? 'Edit Journey Entry' : 'Write Your Journey'}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="diary-entry-date"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Date
              </label>
              <input
                id="diary-entry-date"
                type="date"
                value={editorDate}
                onChange={(e) => setEditorDate(e.target.value)}
                required
                className="px-3 py-1.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
              />
            </div>
          </div>

          <div>
            <input
              type="text"
              value={editorTitle}
              onChange={(e) => setEditorTitle(e.target.value)}
              placeholder="Title (optional)"
              className="w-full px-3.5 py-2.5 rounded-lg text-base font-medium bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
            />
          </div>

          <div>
            <textarea
              value={editorContent}
              onChange={(e) => setEditorContent(e.target.value)}
              rows={11}
              placeholder="Write freely about your day, thoughts, memories, or lessons..."
              className="w-full px-3.5 py-3 rounded-lg text-sm leading-relaxed bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600 resize-y"
            />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0B0D12] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors">
                <ImagePlus className="w-4 h-4" />
                <span>Attach Encrypted Images</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleSelectEditorImages}
                  className="hidden"
                />
              </label>
              <span className="text-xs text-slate-400 dark:text-slate-500">
                Images are encrypted with AES-256-GCM before leaving your browser
              </span>
            </div>

            {(editorExistingImages.length > 0 || editorNewFiles.length > 0) && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {editorExistingImages.map((img) => {
                  const url = decryptedImgUrls[img.id];
                  return (
                    <div
                      key={img.id}
                      className="relative aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
                    >
                      {url ? (
                        <img
                          src={url}
                          alt={img.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                          Encrypted
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setEditorExistingImages((prev) =>
                            prev.filter((p) => p.id !== img.id)
                          )
                        }
                        aria-label="Remove image"
                        className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-950/75 text-white hover:bg-rose-600 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}

                {editorNewFiles.map((item, idx) => (
                  <div
                    key={`${item.file.name}-${idx}`}
                    className="relative aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
                  >
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveNewEditorFile(idx)}
                      aria-label="Remove selected image"
                      className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-950/75 text-white hover:bg-rose-600 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {editorError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              {editorError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                editorNewFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
                setEditorNewFiles([]);
                setView({ type: 'dates' });
              }}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEntry}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60 transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>{savingEntry ? 'Encrypting & Saving...' : 'Save Entry'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Diary Setup / Unlock / Recovery Modal */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
          onClick={() => {
            if (!generatedRecoveryKey) {
              setAuthModalOpen(false);
              setPendingAction(null);
            }
          }}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {generatedRecoveryKey ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-5 h-5" />
                  <h2 className="text-base font-semibold">
                    Save Your Diary Recovery Key
                  </h2>
                </div>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Your diary uses true client-side AES-256-GCM encryption. If you
                  ever forget your diary passphrase, this Recovery Key is the{' '}
                  <strong className="text-slate-900 dark:text-slate-200">
                    only way
                  </strong>{' '}
                  to regain access. If both are lost, entries cannot be
                  decrypted.
                </p>

                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 font-mono text-xs break-all text-slate-900 dark:text-slate-100 select-all">
                  {generatedRecoveryKey}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(generatedRecoveryKey);
                      setCopiedRecovery(true);
                      setTimeout(() => setCopiedRecovery(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedRecovery ? 'Copied' : 'Copy Key'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadRecoveryFile(generatedRecoveryKey)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .txt</span>
                  </button>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={recoveryConfirmed}
                    onChange={(e) => setRecoveryConfirmed(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 dark:border-slate-700"
                  />
                  <span>
                    I have saved my Recovery Key somewhere safe.
                  </span>
                </label>

                <button
                  type="button"
                  disabled={!recoveryConfirmed}
                  onClick={handleConfirmRecoveryBackup}
                  className="w-full py-2.5 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-40 transition-colors"
                >
                  Continue to My Journey
                </button>
              </div>
            ) : !diaryKeyMeta ? (
              <form onSubmit={handleSetupEncryption} className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Set Up Diary Encryption
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalOpen(false);
                      setPendingAction(null);
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Create a dedicated passphrase to encrypt your Diary / Journey
                  entries and diary photos locally in your browser.
                </p>

                <div className="space-y-3">
                  <input
                    type="password"
                    value={setupPass}
                    onChange={(e) => setSetupPass(e.target.value)}
                    autoFocus
                    placeholder="Create diary passphrase (6+ characters)"
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
                  />
                  <input
                    type="password"
                    value={setupConfirm}
                    onChange={(e) => setSetupConfirm(e.target.value)}
                    placeholder="Confirm diary passphrase"
                    className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
                  />
                </div>

                {authError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-2.5 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60 transition-colors"
                >
                  {authBusy ? 'Generating Keys...' : 'Enable Diary Encryption'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleUnlockSubmit} className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {unlockMode === 'passphrase'
                        ? 'Unlock Encrypted Diary'
                        : 'Recover Diary Access'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalOpen(false);
                      setPendingAction(null);
                      setAuthError(null);
                    }}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {unlockMode === 'passphrase' ? (
                  <>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Enter your diary encryption passphrase to view or write
                      encrypted entries.
                    </p>
                    <input
                      type="password"
                      value={unlockPass}
                      onChange={(e) => setUnlockPass(e.target.value)}
                      autoFocus
                      placeholder="Diary passphrase"
                      className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
                    />
                  </>
                ) : (
                  <>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Paste your backup Recovery Key (MVK-...) and set a new
                      diary passphrase.
                    </p>
                    <input
                      type="text"
                      value={recoveryKeyInput}
                      onChange={(e) => setRecoveryKeyInput(e.target.value)}
                      autoFocus
                      placeholder="MVK-XXXXXXXX-..."
                      className="w-full px-3.5 py-2.5 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
                    />
                    <input
                      type="password"
                      value={newPassAfterRecovery}
                      onChange={(e) => setNewPassAfterRecovery(e.target.value)}
                      placeholder="New diary passphrase (6+ characters)"
                      className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-slate-50 dark:bg-[#0B0D12] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
                    />
                  </>
                )}

                {authError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full py-2.5 rounded-lg text-sm font-medium bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-60 transition-colors"
                >
                  {authBusy
                    ? 'Unlocking...'
                    : unlockMode === 'passphrase'
                      ? 'Unlock Diary'
                      : 'Recover & Reset Passphrase'}
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setUnlockMode((m) =>
                        m === 'passphrase' ? 'recovery' : 'passphrase'
                      );
                      setAuthError(null);
                    }}
                    className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 underline underline-offset-2"
                  >
                    {unlockMode === 'passphrase'
                      ? 'Forgot passphrase? Use Recovery Key'
                      : 'Back to passphrase unlock'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close image preview"
            className="fixed top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Diary attachment"
            className="max-w-full max-h-[88vh] rounded-lg shadow-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
