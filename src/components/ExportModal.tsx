import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Link2, LogOut, Send, Share2, X, Zap } from 'lucide-react';
import { EXPORT_PRESETS, SHARE_HASHTAGS } from '../data/sampleMedia';
import {
  SOCIAL_PROVIDER_LIST,
  SocialAuthState,
  SocialProvider,
  TikTokCreatorInfo,
  TikTokPrivacyLevel,
} from '../hooks/useSocialAuth';
import {
  AspectRatioMode,
  ExportOptions,
  ExportProgress,
  ExportQuality,
  TimelineClip,
} from '../types/editor';
import { ActiveClipSegment, RenderContextData } from '../utils/canvasRenderer';
import { ExportResult, exportTimelineVideo } from '../utils/exporter';
import { formatBytes } from '../utils/formatters';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  defaultAspect: AspectRatioMode;
  clips: TimelineClip[];
  mainSegments: ActiveClipSegment[];
  overlayClips: TimelineClip[];
  renderData: RenderContextData;
  totalDuration: number;
  socialAuth: SocialAuthState;
}

const PRIVACY_LABELS: Record<TikTokPrivacyLevel, string> = {
  PUBLIC_TO_EVERYONE: 'Public to everyone',
  MUTUAL_FOLLOW_FRIENDS: 'Mutual follow friends',
  FOLLOWER_OF_CREATOR: 'Followers of creator',
  SELF_ONLY: 'Only me (Private draft)',
};

export function ExportModal({
  open,
  onClose,
  defaultAspect,
  clips,
  mainSegments,
  overlayClips,
  renderData,
  totalDuration,
  socialAuth,
}: ExportModalProps) {
  const [options, setOptions] = useState<ExportOptions>({
    presetId: 'tiktok',
    quality: '1080p',
    fps: 60,
    aspect: defaultAspect,
    hardwareAccel: true,
    ecoRender: false,
    includeAudio: true,
  });

  const [progress, setProgress] = useState<ExportProgress>({
    phase: 'idle',
    percent: 0,
    renderedFrames: 0,
    totalFrames: 0,
    elapsedMs: 0,
    codecLabel: '',
  });
  const [result, setResult] = useState<ExportResult | null>(null);
  const [copiedTags, setCopiedTags] = useState(false);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<SocialProvider>('tiktok');
  const [postCaption, setPostCaption] = useState(`New remix cut ${SHARE_HASHTAGS}`);

  // TikTok Direct Post compliance state (starts unselected / unchecked per TikTok UX Guidelines)
  const [creatorInfo, setCreatorInfo] = useState<TikTokCreatorInfo | null>(null);
  const [creatorInfoLoading, setCreatorInfoLoading] = useState(false);
  const [creatorInfoError, setCreatorInfoError] = useState<string | null>(null);
  const [privacyLevel, setPrivacyLevel] = useState<TikTokPrivacyLevel | ''>('');
  const [allowComment, setAllowComment] = useState(false);
  const [allowDuet, setAllowDuet] = useState(false);
  const [allowStitch, setAllowStitch] = useState(false);
  const [discloseCommercial, setDiscloseCommercial] = useState(false);
  const [brandOrganic, setBrandOrganic] = useState(false);
  const [brandContent, setBrandContent] = useState(false);

  const [instagramPublicUrl, setInstagramPublicUrl] = useState('');
  const [postStatus, setPostStatus] = useState<'idle' | 'posting' | 'posted' | 'error'>('idle');
  const [postMessage, setPostMessage] = useState<string | null>(null);
  const [publishStateLabel, setPublishStateLabel] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const statusPollRef = useRef<number | null>(null);

  const clearStatusPoll = () => {
    if (statusPollRef.current !== null) {
      window.clearInterval(statusPollRef.current);
      statusPollRef.current = null;
    }
  };

  useEffect(() => {
    if (open) {
      setOptions((prev) => ({ ...prev, aspect: defaultAspect }));
    } else {
      clearStatusPoll();
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
    }
  }, [open, defaultAspect]);

  // Fetch TikTok creator_info whenever TikTok is selected and connected on the Done view
  useEffect(() => {
    if (
      !open ||
      progress.phase !== 'done' ||
      selectedProvider !== 'tiktok' ||
      !socialAuth.providers.tiktok.connected
    ) {
      return;
    }
    let cancelled = false;
    setCreatorInfoLoading(true);
    setCreatorInfoError(null);
    socialAuth
      .fetchTikTokCreatorInfo()
      .then((info) => {
        if (cancelled) return;
        setCreatorInfo(info);
        if (info.commentDisabled) setAllowComment(false);
        if (info.duetDisabled) setAllowDuet(false);
        if (info.stitchDisabled) setAllowStitch(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setCreatorInfo(null);
        setCreatorInfoError(
          err instanceof Error ? err.message : 'Unable to load TikTok creator preferences.'
        );
      })
      .finally(() => {
        if (!cancelled) setCreatorInfoLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, progress.phase, selectedProvider, socialAuth.providers.tiktok.connected]);

  useEffect(() => {
    return () => clearStatusPoll();
  }, []);

  if (!open) return null;

  const activeMeta = SOCIAL_PROVIDER_LIST.find((p) => p.id === selectedProvider)!;
  const activeStatus = socialAuth.providers[selectedProvider];
  const activeError = socialAuth.errors[selectedProvider];
  const callbackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/auth/callback/${selectedProvider}`
      : `/auth/callback/${selectedProvider}`;
  const safeAvatar =
    (selectedProvider === 'tiktok' && creatorInfo?.creatorAvatarUrl) ||
    (activeStatus.profile?.avatarUrl && activeStatus.profile.avatarUrl.startsWith('https://')
      ? activeStatus.profile.avatarUrl
      : null);

  const privacyOptions: TikTokPrivacyLevel[] =
    creatorInfo?.privacyLevelOptions && creatorInfo.privacyLevelOptions.length > 0
      ? creatorInfo.privacyLevelOptions
      : ['SELF_ONLY', 'MUTUAL_FOLLOW_FRIENDS', 'FOLLOWER_OF_CREATOR', 'PUBLIC_TO_EVERYONE'];

  const exceedsTikTokDuration =
    selectedProvider === 'tiktok' &&
    creatorInfo !== null &&
    totalDuration > creatorInfo.maxVideoPostDurationSec;

  const disclosureInvalid =
    selectedProvider === 'tiktok' && discloseCommercial && !brandOrganic && !brandContent;

  const brandedPrivateConflict =
    selectedProvider === 'tiktok' && discloseCommercial && brandContent && privacyLevel === 'SELF_ONLY';

  const tiktokPostBlocked =
    selectedProvider === 'tiktok' &&
    (!privacyLevel || exceedsTikTokDuration || disclosureInvalid || brandedPrivateConflict);

  const startExport = async () => {
    if (result?.url) URL.revokeObjectURL(result.url);
    clearStatusPoll();
    setResult(null);
    setPostStatus('idle');
    setPostMessage(null);
    setPublishStateLabel(null);
    setPrivacyLevel('');
    setAllowComment(false);
    setAllowDuet(false);
    setAllowStitch(false);
    setDiscloseCommercial(false);
    setBrandOrganic(false);
    setBrandContent(false);

    const controller = new AbortController();
    abortRef.current = controller;

    setProgress({
      phase: 'rendering',
      percent: 0,
      renderedFrames: 0,
      totalFrames: Math.round(totalDuration * options.fps),
      elapsedMs: 0,
      codecLabel: '',
    });

    try {
      const res = await exportTimelineVideo({
        options,
        clips,
        mainSegments,
        overlayClips,
        data: renderData,
        signal: controller.signal,
        onProgress: setProgress,
      });
      setResult(res);
      setProgress((prev) => ({
        ...prev,
        phase: 'done',
        percent: 100,
        elapsedMs: res.elapsedMs,
        codecLabel: res.codecLabel,
      }));
    } catch (err) {
      if (controller.signal.aborted) {
        setProgress({
          phase: 'idle',
          percent: 0,
          renderedFrames: 0,
          totalFrames: 0,
          elapsedMs: 0,
          codecLabel: '',
        });
      } else {
        setProgress((prev) => ({
          ...prev,
          phase: 'error',
          error: err instanceof Error ? err.message : 'Export failed.',
        }));
      }
    } finally {
      abortRef.current = null;
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const a = document.createElement('a');
    a.href = result.url;
    a.download = `RemixLab_Remix_${options.quality}.${result.extension}`;
    a.click();
  };

  const handleShare = async () => {
    if (!result) return;
    const file = new File([result.blob], `RemixLab_Remix_${options.quality}.${result.extension}`, {
      type: result.mimeType,
    });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: 'RemixLab Remix',
          text: SHARE_HASHTAGS,
          files: [file],
        });
        return;
      } catch {
        // User cancelled share sheet
      }
    }
    handleCopyTags();
  };

  const handleCopyTags = () => {
    navigator.clipboard?.writeText(SHARE_HASHTAGS).catch(() => {});
    setCopiedTags(true);
    setTimeout(() => setCopiedTags(false), 1800);
  };

  const handleCopyCallback = () => {
    navigator.clipboard?.writeText(callbackUrl).catch(() => {});
    setCopiedCallback(true);
    setTimeout(() => setCopiedCallback(false), 1800);
  };

  const startTikTokStatusPolling = (publishId: string) => {
    clearStatusPoll();
    let attempts = 0;
    const poll = async () => {
      attempts += 1;
      try {
        const status = await socialAuth.fetchTikTokPostStatus(publishId);
        if (status.status === 'PUBLISH_COMPLETE') {
          setPublishStateLabel('Published to TikTok');
          clearStatusPoll();
        } else if (status.status === 'SEND_TO_USER_INBOX') {
          setPublishStateLabel('Delivered to your TikTok inbox drafts');
          clearStatusPoll();
        } else if (status.status === 'FAILED') {
          setPublishStateLabel(status.failReason ? `Failed: ${status.failReason}` : 'Upload failed');
          setPostStatus('error');
          clearStatusPoll();
        } else {
          setPublishStateLabel('Processing on TikTok...');
        }
      } catch {
        // Keep polling briefly
      }
      if (attempts >= 12) clearStatusPoll();
    };
    setPublishStateLabel('Checking TikTok processing status...');
    poll();
    statusPollRef.current = window.setInterval(poll, 4000);
  };

  const handlePost = async () => {
    if (!result || !activeStatus.connected || tiktokPostBlocked) return;
    setPostStatus('posting');
    setPostMessage(null);
    setPublishStateLabel(null);
    clearStatusPoll();
    try {
      const res = await socialAuth.postVideo({
        provider: selectedProvider,
        blob: result.blob,
        caption: postCaption.trim() || SHARE_HASHTAGS,
        privacyLevel: selectedProvider === 'tiktok' ? privacyLevel : undefined,
        publicVideoUrl: selectedProvider === 'instagram' ? instagramPublicUrl : undefined,
        allowComment: selectedProvider === 'tiktok' ? allowComment : undefined,
        allowDuet: selectedProvider === 'tiktok' ? allowDuet : undefined,
        allowStitch: selectedProvider === 'tiktok' ? allowStitch : undefined,
        brandOrganic: selectedProvider === 'tiktok' && discloseCommercial ? brandOrganic : false,
        brandContent: selectedProvider === 'tiktok' && discloseCommercial ? brandContent : false,
      });
      setPostStatus('posted');
      setPostMessage(res.message);
      if (selectedProvider === 'tiktok' && res.postId) {
        startTikTokStatusPolling(res.postId);
      }
    } catch (err) {
      setPostStatus('error');
      setPostMessage(err instanceof Error ? err.message : `Unable to post to ${activeMeta.label}.`);
    }
  };

  const isRendering = progress.phase === 'rendering' || progress.phase === 'finalizing';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-backdrop-enter"
      onClick={() => {
        if (!isRendering) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-title"
        className="flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-xl border p-6 shadow-2xl animate-modal-enter"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="export-title" className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
              Export &amp; Share
            </h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              {totalDuration.toFixed(1)}s timeline · Hardware-accelerated browser encoder
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isRendering) abortRef.current?.abort();
              onClose();
            }}
            aria-label="Close export dialog"
            className="rounded-md p-1.5 cursor-pointer hover:bg-[var(--bg-hover)]"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Done State: Preview Exported Video & Multi-Platform OAuth 2.0 Post */}
        {progress.phase === 'done' && result ? (
          <div className="flex flex-col gap-4 animate-panel-enter">
            <div className="relative overflow-hidden rounded-lg border bg-black" style={{ borderColor: 'var(--border-subtle)' }}>
              <video
                src={result.url}
                controls
                autoPlay
                loop
                playsInline
                className="mx-auto max-h-52 w-auto object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num" style={{ color: 'var(--text-secondary)' }}>
              <span>
                {result.width}×{result.height} · {options.fps} FPS · {result.codecLabel}
              </span>
              <span>
                {formatBytes(result.blob.size)} · {(result.elapsedMs / 1000).toFixed(1)}s render
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold cursor-pointer hover:brightness-110 mood-transition"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download .{result.extension}</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-semibold cursor-pointer hover:bg-[var(--bg-hover)] mood-transition"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Share2 className="h-4 w-4" aria-hidden="true" />
                <span>Share Video</span>
              </button>
            </div>

            {/* Multi-Platform OAuth 2.0 Post Panel */}
            <div
              className="flex flex-col gap-3 rounded-lg border p-3.5"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Post Remix Clip (OAuth 2.0)
                </span>
                {activeStatus.connected && (
                  <button
                    type="button"
                    onClick={() => socialAuth.disconnect(selectedProvider)}
                    className="inline-flex items-center gap-1 text-[11px] cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <LogOut className="h-3 w-3" aria-hidden="true" />
                    <span>Unlink</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {SOCIAL_PROVIDER_LIST.map((p) => {
                  const selected = selectedProvider === p.id;
                  const linked = socialAuth.providers[p.id].connected;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedProvider(p.id);
                        setPostStatus('idle');
                        setPostMessage(null);
                        setPublishStateLabel(null);
                        clearStatusPoll();
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-md border py-1.5 text-[11px] font-medium whitespace-nowrap cursor-pointer mood-transition"
                      style={{
                        backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                        color: selected ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: linked ? '#10b981' : p.accent,
                          opacity: linked ? 1 : 0.45,
                        }}
                      />
                      <span>{p.label}</span>
                    </button>
                  );
                })}
              </div>

              {activeStatus.connected ? (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      {safeAvatar && (
                        <img
                          src={safeAvatar}
                          alt={activeStatus.profile?.displayName || activeMeta.label}
                          className="h-5 w-5 rounded-full object-cover shrink-0"
                        />
                      )}
                      <span className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                        <strong style={{ color: 'var(--text-primary)' }}>
                          {selectedProvider === 'tiktok' && creatorInfo?.creatorNickname
                            ? creatorInfo.creatorNickname
                            : activeStatus.profile?.username
                              ? `@${activeStatus.profile.username}`
                              : activeStatus.profile?.displayName || activeMeta.label}
                        </strong>
                      </span>
                    </div>
                    {selectedProvider === 'tiktok' && creatorInfo && (
                      <span className="shrink-0 text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                        Max {creatorInfo.maxVideoPostDurationSec}s
                      </span>
                    )}
                  </div>

                  {selectedProvider === 'tiktok' && creatorInfoLoading && (
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Loading TikTok creator publishing options...
                    </p>
                  )}
                  {selectedProvider === 'tiktok' && creatorInfoError && (
                    <p className="text-[11px] text-amber-400">{creatorInfoError}</p>
                  )}

                  <input
                    type="text"
                    maxLength={selectedProvider === 'tiktok' ? 150 : 220}
                    value={postCaption}
                    onChange={(e) => setPostCaption(e.target.value)}
                    placeholder="Title / caption & hashtags..."
                    aria-label={`${activeMeta.label} caption`}
                    className="w-full rounded-md border px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />

                  {selectedProvider === 'instagram' && (
                    <input
                      type="url"
                      value={instagramPublicUrl}
                      onChange={(e) => setInstagramPublicUrl(e.target.value)}
                      placeholder="Public HTTPS video URL (required by Instagram Reels API)"
                      aria-label="Instagram public HTTPS video URL"
                      className="w-full rounded-md border px-2.5 py-1.5 text-xs outline-none focus:border-[var(--accent)]"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  )}

                  {/* TikTok Required Direct Post Controls */}
                  {selectedProvider === 'tiktok' && (
                    <div className="flex flex-col gap-2.5 rounded-md border p-2.5" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}>
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                          Who can watch this video <span className="text-rose-400">*</span>
                        </span>
                        <select
                          value={privacyLevel}
                          onChange={(e) => setPrivacyLevel(e.target.value as TikTokPrivacyLevel | '')}
                          aria-label="TikTok privacy setting"
                          className="w-full rounded-md border px-2.5 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <option value="">Select privacy level...</option>
                          {privacyOptions.map((opt) => (
                            <option
                              key={opt}
                              value={opt}
                              disabled={discloseCommercial && brandContent && opt === 'SELF_ONLY'}
                            >
                              {PRIVACY_LABELS[opt]}
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="flex flex-col gap-1.5">
                        <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                          Allow users to
                        </span>
                        <div className="flex flex-wrap gap-3 text-[11px]">
                          <label className={`inline-flex items-center gap-1.5 ${creatorInfo?.commentDisabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`} style={{ color: 'var(--text-primary)' }}>
                            <input
                              type="checkbox"
                              checked={allowComment}
                              disabled={Boolean(creatorInfo?.commentDisabled)}
                              onChange={(e) => setAllowComment(e.target.checked)}
                              className="accent-[var(--accent)]"
                            />
                            <span>Comment</span>
                          </label>
                          <label className={`inline-flex items-center gap-1.5 ${creatorInfo?.duetDisabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`} style={{ color: 'var(--text-primary)' }}>
                            <input
                              type="checkbox"
                              checked={allowDuet}
                              disabled={Boolean(creatorInfo?.duetDisabled)}
                              onChange={(e) => setAllowDuet(e.target.checked)}
                              className="accent-[var(--accent)]"
                            />
                            <span>Duet</span>
                          </label>
                          <label className={`inline-flex items-center gap-1.5 ${creatorInfo?.stitchDisabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`} style={{ color: 'var(--text-primary)' }}>
                            <input
                              type="checkbox"
                              checked={allowStitch}
                              disabled={Boolean(creatorInfo?.stitchDisabled)}
                              onChange={(e) => setAllowStitch(e.target.checked)}
                              className="accent-[var(--accent)]"
                            />
                            <span>Stitch</span>
                          </label>
                        </div>
                      </div>

                      {/* Commercial Content Disclosure */}
                      <div className="flex flex-col gap-1.5 border-t pt-2" style={{ borderColor: 'var(--border-subtle)' }}>
                        <label className="flex items-center justify-between gap-2 text-[11px] cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                          <span className="font-medium">Disclose video content</span>
                          <input
                            type="checkbox"
                            checked={discloseCommercial}
                            onChange={(e) => {
                              setDiscloseCommercial(e.target.checked);
                              if (!e.target.checked) {
                                setBrandOrganic(false);
                                setBrandContent(false);
                              }
                            }}
                            className="accent-[var(--accent)]"
                          />
                        </label>
                        {discloseCommercial && (
                          <div className="flex flex-col gap-1.5 pl-1 text-[11px]">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                              <input
                                type="checkbox"
                                checked={brandOrganic}
                                onChange={(e) => setBrandOrganic(e.target.checked)}
                                className="accent-[var(--accent)]"
                              />
                              <span>Your brand (promoting yourself or your business)</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                              <input
                                type="checkbox"
                                checked={brandContent}
                                onChange={(e) => {
                                  setBrandContent(e.target.checked);
                                  if (e.target.checked && privacyLevel === 'SELF_ONLY') {
                                    setPrivacyLevel('');
                                  }
                                }}
                                className="accent-[var(--accent)]"
                              />
                              <span>Branded content (paid partnership)</span>
                            </label>
                            {disclosureInvalid && (
                              <p className="text-[10px] text-amber-400">
                                Select &ldquo;Your brand&rdquo; or &ldquo;Branded content&rdquo; to continue.
                              </p>
                            )}
                            {brandContent && (
                              <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                                Your video will be labeled as &ldquo;Paid partnership&rdquo;. Private (&ldquo;Only me&rdquo;) visibility is not allowed.
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {exceedsTikTokDuration && (
                        <p className="text-[11px] text-rose-400">
                          This clip ({totalDuration.toFixed(1)}s) exceeds your TikTok limit ({creatorInfo?.maxVideoPostDurationSec}s).
                        </p>
                      )}

                      {/* Required TikTok Express Consent Text */}
                      <p className="text-[10px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        By posting, you agree to TikTok&apos;s{' '}
                        {discloseCommercial && brandContent && (
                          <>
                            <a
                              href="https://www.tiktok.com/legal/page/global/bc-policy/en"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 underline"
                              style={{ color: 'var(--accent)' }}
                            >
                              Branded Content Policy <ExternalLink className="h-2.5 w-2.5" />
                            </a>{' '}
                            and{' '}
                          </>
                        )}
                        <a
                          href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 underline"
                          style={{ color: 'var(--accent)' }}
                        >
                          Music Usage Confirmation <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                        . Unaudited apps are limited to private drafts until TikTok completes review.
                      </p>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={postStatus === 'posting' || postStatus === 'posted' || tiktokPostBlocked}
                      onClick={handlePost}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-45 mood-transition"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-fg)',
                      }}
                    >
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {postStatus === 'posting'
                          ? 'Uploading...'
                          : postStatus === 'posted'
                            ? 'Submitted'
                            : `Post to ${activeMeta.label}`}
                      </span>
                    </button>
                  </div>

                  {postMessage && (
                    <p
                      className={`text-[11px] ${
                        postStatus === 'error' ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {postMessage}
                    </p>
                  )}
                  {publishStateLabel && (
                    <p className="text-[11px] font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                      Status: {publishStateLabel}
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={socialAuth.connectingProvider === selectedProvider}
                    onClick={() => socialAuth.connect(selectedProvider)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-md border py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 mood-transition hover:bg-[var(--bg-hover)]"
                    style={{
                      borderColor: 'var(--accent)',
                      color: 'var(--accent)',
                      backgroundColor: 'var(--accent-soft)',
                    }}
                  >
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {socialAuth.connectingProvider === selectedProvider
                        ? 'Waiting for sign-in...'
                        : `Connect ${activeMeta.label} (OAuth 2.0)`}
                    </span>
                  </button>

                  {!activeStatus.configured && !socialAuth.loading && (
                    <div className="flex flex-col gap-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      <span>
                        Add <span className="font-mono-num">{activeMeta.secretHint}</span> in Secrets, then register:
                      </span>
                      <div
                        className="flex items-center justify-between gap-2 rounded border px-2 py-1"
                        style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
                      >
                        <code className="truncate font-mono-num text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                          {callbackUrl}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyCallback}
                          className="shrink-0 text-[10px] font-medium cursor-pointer"
                          style={{ color: 'var(--accent)' }}
                        >
                          {copiedCallback ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  )}

                  {activeError && <p className="text-[11px] text-rose-400">{activeError}</p>}
                </div>
              )}
            </div>

            <div
              className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <span className="truncate text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {SHARE_HASHTAGS}
              </span>
              <button
                type="button"
                onClick={handleCopyTags}
                className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                {copiedTags ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copiedTags ? 'Copied' : 'Copy tags'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                clearStatusPoll();
                setPostStatus('idle');
                setPostMessage(null);
                setPublishStateLabel(null);
                setProgress({ ...progress, phase: 'idle', percent: 0 });
              }}
              className="text-xs underline cursor-pointer self-center"
              style={{ color: 'var(--text-muted)' }}
            >
              Export another format
            </button>
          </div>
        ) : (
          /* Settings / Progress View */
          <div className="flex flex-col gap-4">
            {/* Platform Presets */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {EXPORT_PRESETS.map((preset) => {
                const active = options.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isRendering}
                    onClick={() =>
                      setOptions((prev) => ({
                        ...prev,
                        presetId: preset.id,
                        aspect: preset.aspect,
                        quality: preset.quality,
                        fps: preset.fps,
                      }))
                    }
                    className="flex flex-col items-start rounded-lg border px-3 py-2 text-left cursor-pointer disabled:opacity-50 mood-transition"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                  >
                    <span
                      className="text-xs font-semibold whitespace-nowrap"
                      style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                    >
                      {preset.label}
                    </span>
                    <span className="mt-0.5 text-[10px] font-mono-num" style={{ color: 'var(--text-muted)' }}>
                      {preset.note}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quality & FPS */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Resolution
                </span>
                <div className="flex rounded-lg p-0.5" style={{ backgroundColor: 'var(--bg-canvas)' }}>
                  {(['720p', '1080p', '4k'] as ExportQuality[]).map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={isRendering}
                      onClick={() => setOptions((prev) => ({ ...prev, quality: q }))}
                      className="flex-1 rounded-md py-1.5 text-xs font-mono-num font-medium uppercase cursor-pointer"
                      style={{
                        backgroundColor: options.quality === q ? 'var(--bg-elevated)' : 'transparent',
                        color: options.quality === q ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Frame Rate
                </span>
                <div className="flex rounded-lg p-0.5" style={{ backgroundColor: 'var(--bg-canvas)' }}>
                  {([24, 30, 60] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      disabled={isRendering}
                      onClick={() => setOptions((prev) => ({ ...prev, fps: f }))}
                      className="flex-1 rounded-md py-1.5 text-xs font-mono-num font-medium cursor-pointer"
                      style={{
                        backgroundColor: options.fps === f ? 'var(--bg-elevated)' : 'transparent',
                        color: options.fps === f ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Optimization Toggles */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              <label className="inline-flex items-center gap-2 cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={options.ecoRender}
                  disabled={isRendering}
                  onChange={(e) => setOptions((prev) => ({ ...prev, ecoRender: e.target.checked }))}
                  className="accent-[var(--accent)]"
                />
                <span>Low-memory safe render</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={options.includeAudio}
                  disabled={isRendering}
                  onChange={(e) => setOptions((prev) => ({ ...prev, includeAudio: e.target.checked }))}
                  className="accent-[var(--accent)]"
                />
                <span>Include audio track</span>
              </label>
            </div>

            {progress.phase === 'error' && progress.error && (
              <p className="text-xs text-rose-400">{progress.error}</p>
            )}

            {/* Live Render Progress */}
            {isRendering ? (
              <div className="flex flex-col gap-2">
                <div className="h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-canvas)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${progress.percent}%`,
                      backgroundColor: 'var(--accent)',
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                  <span>
                    {progress.phase === 'finalizing' ? 'Finalizing file...' : `Rendering ${progress.percent}%`}
                  </span>
                  <span>
                    {progress.renderedFrames}/{progress.totalFrames} frames · {(progress.elapsedMs / 1000).toFixed(1)}s
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="mt-1 rounded-lg border py-2 text-xs font-medium cursor-pointer"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}
                >
                  Cancel Export
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={startExport}
                disabled={clips.length === 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-40 mood-transition hover:brightness-110 active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-fg)',
                }}
              >
                <Zap className="h-4 w-4" aria-hidden="true" />
                <span>Start Fast Export</span>
              </button>
            )}

            {/* Quick 4-Platform Link Status Strip */}
            <div className="flex flex-col gap-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                Linked Accounts for Post &amp; Share
              </span>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {SOCIAL_PROVIDER_LIST.map((p) => {
                  const status = socialAuth.providers[p.id];
                  const linking = socialAuth.connectingProvider === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={linking}
                      onClick={() =>
                        status.connected ? socialAuth.disconnect(p.id) : socialAuth.connect(p.id)
                      }
                      className="flex items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-50 hover:bg-[var(--bg-hover)] mood-transition"
                      style={{
                        borderColor: status.connected ? 'var(--accent)' : 'var(--border-subtle)',
                        backgroundColor: status.connected ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                        color: status.connected ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: status.connected ? '#10b981' : p.accent }}
                      />
                      <span className="truncate">{linking ? '...' : p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
