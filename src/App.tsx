import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClipPanel } from './components/ClipPanel';
import { EffectsPanel } from './components/EffectsPanel';
import { ExportModal } from './components/ExportModal';
import { Footer } from './components/Footer';
import {
  PinGateModal,
  ResetDataModal,
  SettingsParentalModal,
  StoreListingModal,
  StudioSettings,
} from './components/FooterModals';
import { LegalPage } from './components/LegalPages';
import { MergePanel } from './components/MergePanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PreviewCanvas } from './components/PreviewCanvas';
import { SettingsPage } from './components/SettingsPage';
import { AppInstallModal } from './components/SwitchToAppButton';
import { TimelinePanel } from './components/TimelinePanel';
import { TopBar } from './components/TopBar';
import { WikiPage } from './components/WikiPage';
import { BUILTIN_LUTS, SAMPLE_MEDIA, createInitialClips } from './data/sampleMedia';
import { useSocialAuth } from './hooks/useSocialAuth';
import {
  AspectRatioMode,
  EffectsSubTab,
  LutPreset,
  MediaAsset,
  MoodId,
  ParsedLut3D,
  TimelineClip,
  TransitionType,
  WatermarkConfig,
  WorkspaceTab,
  createDefaultChroma,
  createDefaultColor,
  createDefaultText,
  createDefaultTransform,
  createDefaultWatermark,
} from './types/editor';
import { beatAudio } from './utils/audioEngine';
import {
  RenderContextData,
  buildMainSegments,
  getTotalTimelineDuration,
} from './utils/canvasRenderer';
import { uid } from './utils/formatters';
import { parseCubeLut } from './utils/lutParser';

const STORAGE_MOOD_KEY = 'cutflow_mood_v1';
const STORAGE_LUTS_KEY = 'cutflow_custom_luts_v1';
const STORAGE_SETTINGS_KEY = 'remixlab_settings_v1';
const STORAGE_WATERMARK_KEY = 'remixlab_watermark_v1';

const DEFAULT_SETTINGS: StudioSettings = {
  ecoMode: false,
  showSafeZones: false,
  looping: true,
  parentalEnabled: false,
  parentalPin: '',
  lockExports: false,
  lockUploads: false,
  lockReset: false,
};

function detectLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency;
  if (typeof mem === 'number' && mem > 0 && mem <= 4) return true;
  if (typeof cores === 'number' && cores > 0 && cores <= 2) return true;
  return false;
}

function tabFromPathname(pathname: string): WorkspaceTab | null {
  const p = pathname.replace(/\/+$/, '');
  if (p === '/privacy') return 'privacy';
  if (p === '/terms') return 'terms';
  if (p === '/wiki') return 'wiki';
  if (p === '/settings') return 'settings';
  return null;
}

function pathnameForTab(tab: WorkspaceTab): string {
  if (tab === 'privacy') return '/privacy';
  if (tab === 'terms') return '/terms';
  if (tab === 'wiki') return '/wiki';
  if (tab === 'settings') return '/settings';
  return '/';
}

export default function App() {
  const [mood, setMood] = useState<MoodId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_MOOD_KEY) as MoodId | null;
      if (saved && ['midnight', 'cinema', 'studio', 'velvet'].includes(saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'midnight';
  });

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() => {
    if (typeof window !== 'undefined') {
      const matched = tabFromPathname(window.location.pathname);
      if (matched) return matched;
    }
    return 'effects';
  });
  const [effectsSubTab, setEffectsSubTab] = useState<EffectsSubTab>('lut');
  const [aspect, setAspect] = useState<AspectRatioMode>('9:16');
  const [settings, setSettings] = useState<StudioSettings>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (raw) {
        return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<StudioSettings>) };
      }
    } catch {
      // ignore storage errors
    }
    return { ...DEFAULT_SETTINGS, ecoMode: detectLowEndDevice() };
  });
  const [ecoMode, setEcoMode] = useState<boolean>(settings.ecoMode);
  const [compareMode, setCompareMode] = useState(false);
  const [compareSplit, setCompareSplit] = useState(0.5);
  const [showSafeZones, setShowSafeZones] = useState(settings.showSafeZones);
  const [eyedropperActive, setEyedropperActive] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [storeListingOpen, setStoreListingOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [pinGate, setPinGate] = useState<{ label: string; onPass: () => void } | null>(null);

  const [assets, setAssets] = useState<MediaAsset[]>(SAMPLE_MEDIA);
  const [clips, setClips] = useState<TimelineClip[]>(() => createInitialClips());
  const [selectedClipId, setSelectedClipId] = useState<string | null>('clip-init-1');

  const [customLuts, setCustomLuts] = useState<LutPreset[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LUTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LutPreset[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore invalid storage
    }
    return [];
  });

  const [watermark, setWatermark] = useState<WatermarkConfig>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_WATERMARK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WatermarkConfig>;
        return { ...createDefaultWatermark(), ...parsed };
      }
    } catch {
      // ignore invalid storage
    }
    return createDefaultWatermark();
  });

  const socialAuth = useSocialAuth();

  // Undo / Redo history
  const [historyPast, setHistoryPast] = useState<TimelineClip[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<TimelineClip[][]>([]);

  // Playback state
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [muted, setMuted] = useState(true);
  const [looping, setLooping] = useState(settings.looping);
  const [zoom, setZoom] = useState(1.1);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [renderTick, setRenderTick] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  // Media caches for zero-allocation 60fps canvas rendering
  const imagesCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const videosCacheRef = useRef<Map<string, HTMLVideoElement>>(new Map());
  const parsedLutsCacheRef = useRef<Map<string, ParsedLut3D>>(new Map());
  const [watermarkImage, setWatermarkImage] = useState<HTMLImageElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2400);
  }, []);

  const navigateTo = useCallback((tab: WorkspaceTab) => {
    if (tab === 'wiki' || tab === 'settings' || tab === 'privacy' || tab === 'terms') {
      setPlaying(false);
    }
    setActiveTab(tab);
    if (typeof window === 'undefined') return;
    const targetPath = pathnameForTab(tab);
    if (window.location.pathname !== targetPath) {
      try {
        window.history.pushState({}, '', targetPath);
      } catch {
        // Ignore history restrictions in sandboxed frames or WebViews
      }
    }
  }, []);

  // Sync browser Back/Forward navigation for /privacy, /terms, /wiki, and /settings
  useEffect(() => {
    const onPopState = () => {
      const matched = tabFromPathname(window.location.pathname);
      if (matched) {
        setPlaying(false);
        setActiveTab(matched);
      } else {
        setActiveTab((prev) =>
          prev === 'privacy' || prev === 'terms' || prev === 'wiki' || prev === 'settings'
            ? 'effects'
            : prev
        );
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Apply active mood attribute to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-mood', mood);
    document.documentElement.classList.add('dark');
    try {
      localStorage.setItem(STORAGE_MOOD_KEY, mood);
    } catch {
      // ignore
    }
  }, [mood]);

  // Persist studio settings & parental controls
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  // Persist custom watermark settings (omit transient blob: URLs)
  useEffect(() => {
    try {
      const toStore: WatermarkConfig =
        watermark.imageSrc && watermark.imageSrc.startsWith('blob:')
          ? { ...watermark, imageSrc: null, imageName: undefined }
          : watermark;
      localStorage.setItem(STORAGE_WATERMARK_KEY, JSON.stringify(toStore));
    } catch {
      // ignore storage quota errors
    }
  }, [watermark]);

  // Preload custom watermark image for zero-lag canvas rendering and export
  useEffect(() => {
    if (!watermark.imageSrc) {
      setWatermarkImage(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) {
        setWatermarkImage(img);
      }
    };
    img.onerror = () => {
      if (!cancelled) setWatermarkImage(null);
    };
    img.src = watermark.imageSrc;
    return () => {
      cancelled = true;
    };
  }, [watermark.imageSrc]);

  const handleUpdateWatermark = useCallback((patch: Partial<WatermarkConfig>) => {
    setWatermark((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUploadWatermarkImage = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        showNotice('Please select a PNG, JPG, WebP, or SVG image');
        return;
      }
      if (file.size <= 1_000_000) {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setWatermark((prev) => ({
              ...prev,
              enabled: true,
              kind: 'image',
              imageSrc: reader.result as string,
              imageName: file.name.slice(0, 28),
            }));
            showNotice('Watermark logo applied');
          }
        };
        reader.readAsDataURL(file);
      } else {
        const url = URL.createObjectURL(file);
        setWatermark((prev) => ({
          ...prev,
          enabled: true,
          kind: 'image',
          imageSrc: url,
          imageName: file.name.slice(0, 28),
        }));
        showNotice('Watermark logo applied');
      }
    },
    [showNotice]
  );

  const handleUpdateSettings = useCallback((patch: Partial<StudioSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    if (patch.ecoMode !== undefined) setEcoMode(patch.ecoMode);
    if (patch.showSafeZones !== undefined) setShowSafeZones(patch.showSafeZones);
    if (patch.looping !== undefined) setLooping(patch.looping);
  }, []);

  const requestOpenExport = useCallback(() => {
    setPlaying(false);
    if (settings.parentalEnabled && settings.lockExports && settings.parentalPin) {
      setPinGate({
        label: 'export or share video',
        onPass: () => setExportOpen(true),
      });
      return;
    }
    setExportOpen(true);
  }, [settings.parentalEnabled, settings.lockExports, settings.parentalPin]);

  const handleResetStudioData = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_MOOD_KEY);
      localStorage.removeItem(STORAGE_LUTS_KEY);
      localStorage.removeItem(STORAGE_SETTINGS_KEY);
      localStorage.removeItem(STORAGE_WATERMARK_KEY);
    } catch {
      // ignore
    }
    parsedLutsCacheRef.current.clear();
    videosCacheRef.current.forEach((v) => {
      try {
        v.pause();
        if (v.src.startsWith('blob:')) URL.revokeObjectURL(v.src);
      } catch {
        // ignore
      }
    });
    videosCacheRef.current.clear();
    const freshClips = createInitialClips();
    const freshSettings = { ...DEFAULT_SETTINGS, ecoMode: detectLowEndDevice() };
    setWatermarkImage(null);
    setMood('midnight');
    setSettings(freshSettings);
    setWatermark(createDefaultWatermark());
    setEcoMode(freshSettings.ecoMode);
    setShowSafeZones(false);
    setLooping(true);
    setCustomLuts([]);
    setAssets(SAMPLE_MEDIA);
    setClips(freshClips);
    setSelectedClipId(freshClips[0]?.id || null);
    setHistoryPast([]);
    setHistoryFuture([]);
    setCurrentTime(0);
    setPlaying(false);
    setCompareMode(false);
    setEyedropperActive(false);
    setAspect('9:16');
    showNotice('Studio data reset to defaults');
  }, [showNotice]);

  // Persist custom .cube LUTs & parse them into cache
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LUTS_KEY, JSON.stringify(customLuts));
    } catch {
      // storage quota guard
    }
    for (const lut of customLuts) {
      if (lut.cubeRaw && !parsedLutsCacheRef.current.has(lut.id)) {
        try {
          parsedLutsCacheRef.current.set(lut.id, parseCubeLut(lut.cubeRaw, lut.name));
        } catch {
          // ignore malformed saved lut
        }
      }
    }
  }, [customLuts]);

  // Preload image/video assets into cache
  useEffect(() => {
    for (const asset of assets) {
      if (asset.kind === 'video') {
        if (!videosCacheRef.current.has(asset.id)) {
          const v = document.createElement('video');
          v.src = asset.src;
          v.muted = muted;
          v.playsInline = true;
          v.crossOrigin = 'anonymous';
          v.preload = 'auto';
          v.onloadeddata = () => setRenderTick((t) => t + 1);
          v.onseeked = () => setRenderTick((t) => t + 1);
          videosCacheRef.current.set(asset.id, v);
        }
      } else {
        if (!imagesCacheRef.current.has(asset.id)) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = asset.src;
          img.onload = () => setRenderTick((t) => t + 1);
          imagesCacheRef.current.set(asset.id, img);
        }
      }
    }
  }, [assets, muted]);

  useEffect(() => {
    beatAudio.setMuted(muted);
    videosCacheRef.current.forEach((v) => {
      v.muted = muted;
    });
  }, [muted]);

  const allLuts = useMemo(() => [...customLuts, ...BUILTIN_LUTS], [customLuts]);
  const assetsMap = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
  const lutsMap = useMemo(() => new Map(allLuts.map((l) => [l.id, l])), [allLuts]);
  const mainSegments = useMemo(() => buildMainSegments(clips), [clips]);
  const overlayClips = useMemo(() => clips.filter((c) => c.track === 'overlay'), [clips]);
  const totalDuration = useMemo(() => getTotalTimelineDuration(clips), [clips]);

  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) || null,
    [clips, selectedClipId]
  );
  const selectedAsset = selectedClip ? assetsMap.get(selectedClip.assetId) || null : null;

  const renderData = useMemo<RenderContextData>(
    () => ({
      assetsMap,
      imagesCache: imagesCacheRef.current,
      videosCache: videosCacheRef.current,
      lutsMap,
      parsedLutsCache: parsedLutsCacheRef.current,
      watermark,
      watermarkImage,
    }),
    [assetsMap, lutsMap, watermark, watermarkImage]
  );

  // Sync uploaded <video> elements to timeline time when scrubbing or playing
  useEffect(() => {
    const seg =
      mainSegments.find((s) => currentTime >= s.start && currentTime < s.end) ||
      mainSegments[mainSegments.length - 1];

    videosCacheRef.current.forEach((v, assetId) => {
      const isMainActive = seg && seg.clip.assetId === assetId;
      const activeOv = overlayClips.find((ov) => {
        const st = ov.overlayStart || 0;
        const dur = Math.max(0.2, (ov.trimEnd - ov.trimStart) / Math.max(0.25, ov.speed));
        return ov.assetId === assetId && currentTime >= st && currentTime < st + dur;
      });

      if (isMainActive && seg) {
        const target = seg.clip.trimStart + (currentTime - seg.start) * seg.clip.speed;
        v.playbackRate = seg.clip.speed;
        v.volume = seg.clip.muted ? 0 : seg.clip.volume / 100;
        if (Math.abs(v.currentTime - target) > (playing ? 0.25 : 0.04)) {
          try {
            v.currentTime = Math.min(Math.max(0, target), Math.max(0, (v.duration || 60) - 0.05));
          } catch {
            // ignore seek before ready
          }
        }
        if (playing && v.paused) v.play().catch(() => {});
        if (!playing && !v.paused) v.pause();
      } else if (activeOv) {
        const target = activeOv.trimStart + (currentTime - (activeOv.overlayStart || 0)) * activeOv.speed;
        if (Math.abs(v.currentTime - target) > (playing ? 0.25 : 0.04)) {
          try {
            v.currentTime = target;
          } catch {
            // ignore
          }
        }
        if (playing && v.paused) v.play().catch(() => {});
        if (!playing && !v.paused) v.pause();
      } else if (!v.paused) {
        v.pause();
      }
    });
  }, [currentTime, mainSegments, overlayClips, playing]);

  // Smooth requestAnimationFrame playback loop
  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let last = performance.now();
    beatAudio.reset();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      setCurrentTime((prev) => {
        const next = prev + dt;
        const dur = Math.max(0.2, totalDuration);

        // Trigger lightweight Web Audio beat synced to active sample clip
        const seg = mainSegments.find((s) => next >= s.start && next < s.end);
        if (seg) {
          const a = assetsMap.get(seg.clip.assetId);
          if (a && a.kind !== 'video' && !muted) {
            beatAudio.triggerAtTime(next, a.bpm, seg.clip.muted ? 0 : seg.clip.volume / 100);
          }
        }

        if (next >= dur) {
          if (looping) {
            beatAudio.reset();
            return 0;
          }
          setPlaying(false);
          return dur;
        }
        return next;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, totalDuration, looping, mainSegments, assetsMap, muted]);

  // Helper to commit a clip state change with undo history
  const commitClips = useCallback(
    (updater: (prev: TimelineClip[]) => TimelineClip[]) => {
      setClips((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setHistoryPast((p) => [...p.slice(-24), prev]);
        setHistoryFuture([]);
        return next;
      });
    },
    []
  );

  const handleUpdateClip = useCallback(
    (clipId: string, updater: (clip: TimelineClip) => TimelineClip) => {
      setClips((prev) => prev.map((c) => (c.id === clipId ? updater(c) : c)));
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((f) => [clips, ...f.slice(0, 24)]);
      setClips(previous);
      showNotice('Undid last change');
      return past.slice(0, -1);
    });
  }, [clips, showNotice]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setHistoryPast((p) => [...p.slice(-24), clips]);
      setClips(next);
      showNotice('Redid change');
      return future.slice(1);
    });
  }, [clips, showNotice]);

  const handleTrimClip = useCallback((clipId: string, trimStart: number, trimEnd: number) => {
    setClips((prev) =>
      prev.map((c) =>
        c.id === clipId
          ? {
              ...c,
              trimStart: Math.max(0, Math.min(trimEnd - 0.25, trimStart)),
              trimEnd: Math.max(trimStart + 0.25, trimEnd),
            }
          : c
      )
    );
  }, []);

  const handleSplitAtPlayhead = useCallback(() => {
    const seg = mainSegments.find((s) => currentTime > s.start + 0.2 && currentTime < s.end - 0.2);
    if (!seg) {
      showNotice('Move playhead inside a clip to split');
      return;
    }
    const splitSource = seg.clip.trimStart + (currentTime - seg.start) * seg.clip.speed;
    const secondHalf: TimelineClip = {
      ...seg.clip,
      id: uid('clip'),
      name: `${seg.clip.name} (Cut)`,
      trimStart: Number(splitSource.toFixed(2)),
      transitionIn: { type: 'cut', duration: 0 },
    };

    commitClips((prev) => {
      const idx = prev.findIndex((c) => c.id === seg.clip.id);
      if (idx === -1) return prev;
      const updatedFirst = { ...prev[idx], trimEnd: Number(splitSource.toFixed(2)) };
      const next = [...prev];
      next.splice(idx, 1, updatedFirst, secondHalf);
      return next;
    });
    setSelectedClipId(secondHalf.id);
    showNotice('Split clip at playhead');
  }, [mainSegments, currentTime, commitClips, showNotice]);

  const handleDuplicateSelected = useCallback(() => {
    if (!selectedClipId) return;
    const target = clips.find((c) => c.id === selectedClipId);
    if (!target) return;
    const copy: TimelineClip = {
      ...target,
      id: uid('clip'),
      name: `${target.name} Copy`,
      overlayStart: target.track === 'overlay' ? (target.overlayStart || 0) + 1.0 : undefined,
    };
    commitClips((prev) => {
      const idx = prev.findIndex((c) => c.id === selectedClipId);
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    setSelectedClipId(copy.id);
    showNotice('Duplicated clip');
  }, [selectedClipId, clips, commitClips, showNotice]);

  const handleSaveSubClip = useCallback(
    (clipId: string, trimStart: number, trimEnd: number) => {
      const target = clips.find((c) => c.id === clipId);
      if (!target) return;
      const sub: TimelineClip = {
        ...target,
        id: uid('clip'),
        name: `${target.name} Clip`,
        trimStart,
        trimEnd,
        transitionIn: { type: 'zoom-punch', duration: 0.3 },
      };
      commitClips((prev) => [...prev, sub]);
      setSelectedClipId(sub.id);
      showNotice('Added trimmed sub-clip to timeline');
    },
    [clips, commitClips, showNotice]
  );

  const handleDeleteClip = useCallback(
    (clipId: string) => {
      commitClips((prev) => {
        const next = prev.filter((c) => c.id !== clipId);
        if (selectedClipId === clipId) {
          setSelectedClipId(next[0]?.id || null);
        }
        return next;
      });
      showNotice('Removed clip');
    },
    [commitClips, selectedClipId, showNotice]
  );

  const handleAddClip = useCallback(
    (assetId: string, track: 'main' | 'overlay') => {
      const asset = assetsMap.get(assetId);
      if (!asset) return;
      const isGreen = Boolean(asset.hasGreenScreen);
      const newClip: TimelineClip = {
        id: uid('clip'),
        assetId: asset.id,
        track,
        name: asset.name,
        trimStart: 0,
        trimEnd: Number(Math.min(asset.duration, track === 'overlay' ? 3.2 : asset.duration).toFixed(2)),
        speed: 1,
        volume: 80,
        muted: false,
        color: createDefaultColor(),
        lut: { id: 'none', intensity: 70 },
        chroma: createDefaultChroma(isGreen),
        transform: createDefaultTransform(),
        text: createDefaultText(asset.captionHint),
        transitionIn: {
          type: track === 'main' ? 'zoom-punch' : 'cut',
          duration: track === 'main' ? 0.32 : 0,
        },
        overlayStart: track === 'overlay' ? Number(Math.max(0, Math.min(totalDuration - 0.5, currentTime)).toFixed(2)) : undefined,
      };
      commitClips((prev) => [...prev, newClip]);
      setSelectedClipId(newClip.id);
      if (isGreen) {
        setActiveTab('effects');
        setEffectsSubTab('chroma');
        showNotice('Added chroma clip with green screen keyed');
      } else {
        showNotice(track === 'overlay' ? 'Added to overlay track' : 'Added to main timeline');
      }
    },
    [assetsMap, totalDuration, currentTime, commitClips, showNotice]
  );

  const handleQuickAddOverlay = useCallback(() => {
    const chromaAsset = assets.find((a) => a.hasGreenScreen) || assets[0];
    if (chromaAsset) handleAddClip(chromaAsset.id, 'overlay');
  }, [assets, handleAddClip]);

  const handleLoadChromaDemo = useCallback(() => {
    const existing = clips.find((c) => c.assetId === 'studio-chroma' && c.track === 'overlay');
    if (existing) {
      setSelectedClipId(existing.id);
      handleUpdateClip(existing.id, (c) => ({ ...c, chroma: { ...c.chroma, enabled: true } }));
      setCurrentTime(existing.overlayStart || 0);
      showNotice('Green screen demo active');
      return;
    }
    const chromaAsset = assetsMap.get('studio-chroma');
    if (!chromaAsset) return;
    const ov: TimelineClip = {
      id: uid('chroma'),
      assetId: chromaAsset.id,
      track: 'overlay',
      name: chromaAsset.name,
      trimStart: 0,
      trimEnd: 3.4,
      speed: 1,
      volume: 85,
      muted: false,
      color: createDefaultColor(),
      lut: { id: 'none', intensity: 65 },
      chroma: createDefaultChroma(true),
      transform: { ...createDefaultTransform(), scale: 0.92, offsetY: 6 },
      text: createDefaultText(),
      transitionIn: { type: 'cut', duration: 0 },
      overlayStart: 0,
    };
    commitClips((prev) => [...prev, ov]);
    setSelectedClipId(ov.id);
    setCurrentTime(0.4);
    setActiveTab('effects');
    setEffectsSubTab('chroma');
    showNotice('Green screen creator layered over scene');
  }, [clips, assetsMap, commitClips, handleUpdateClip, showNotice]);

  const handleMoveOverlay = useCallback((clipId: string, newStart: number) => {
    setClips((prev) => prev.map((c) => (c.id === clipId ? { ...c, overlayStart: newStart } : c)));
  }, []);

  const handleReorderMainClip = useCallback(
    (clipId: string, direction: 'up' | 'down') => {
      commitClips((prev) => {
        const mains = prev.filter((c) => c.track === 'main');
        const overlays = prev.filter((c) => c.track === 'overlay');
        const idx = mains.findIndex((c) => c.id === clipId);
        if (idx === -1) return prev;
        const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= mains.length) return prev;
        const copy = [...mains];
        const [moved] = copy.splice(idx, 1);
        copy.splice(targetIdx, 0, moved);
        return [...copy, ...overlays];
      });
    },
    [commitClips]
  );

  const handleApplyTransitionAll = useCallback(
    (type: TransitionType, duration: number) => {
      commitClips((prev) => {
        let firstMainSeen = false;
        return prev.map((c) => {
          if (c.track !== 'main') return c;
          if (!firstMainSeen) {
            firstMainSeen = true;
            return { ...c, transitionIn: { type: 'cut', duration: 0 } };
          }
          return { ...c, transitionIn: { type, duration } };
        });
      });
      showNotice(`Applied ${type} transition to all seams`);
    },
    [commitClips, showNotice]
  );

  const handleAutoRemixMontage = useCallback(() => {
    const order = [
      { id: 'street-dance', dur: 2.2, lut: 'moody-tokyo', trans: 'cut' as TransitionType, cap: 'Turn up the bass' },
      { id: 'espresso-pour', dur: 1.9, lut: 'warm-kodak', trans: 'beat-flash' as TransitionType, cap: '' },
      { id: 'rooftop-sunset', dur: 2.1, lut: 'teal-orange', trans: 'whip-pan' as TransitionType, cap: 'Golden hour cut' },
      { id: 'coastal-drive', dur: 2.6, lut: 'arctic-slate', trans: 'glitch-slice' as TransitionType, cap: 'Night run' },
    ];
    const rebuilt: TimelineClip[] = order.map((item, i) => {
      const a = assetsMap.get(item.id) || assets[0];
      return {
        id: uid('remix'),
        assetId: a.id,
        track: 'main',
        name: a.name,
        trimStart: 0,
        trimEnd: Math.min(a.duration, item.dur),
        speed: i === 1 ? 1.15 : 1,
        volume: 85,
        muted: false,
        color: { ...createDefaultColor(), contrast: 8, saturation: 10 },
        lut: { id: item.lut, intensity: 72 },
        chroma: createDefaultChroma(false),
        transform: createDefaultTransform(),
        text: { ...createDefaultText(item.cap), enabled: Boolean(item.cap) },
        transitionIn: { type: item.trans, duration: item.trans === 'cut' ? 0 : 0.32 },
      };
    });
    commitClips(() => rebuilt);
    setSelectedClipId(rebuilt[0].id);
    setCurrentTime(0);
    setPlaying(true);
    showNotice('Built 4-clip beat-synced remix');
  }, [assetsMap, assets, commitClips, showNotice]);

  const handleUploadFiles = useCallback(
    (files: FileList) => {
      const fileList = Array.from(files);
      const process = () => {
        fileList.forEach((file) => {
          const isVideo = file.type.startsWith('video/');
          const isImage = file.type.startsWith('image/');
          if (!isVideo && !isImage) return;

        const objectUrl = URL.createObjectURL(file);
        const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Imported Clip';
        const assetId = uid('upload');

        if (isVideo) {
          const v = document.createElement('video');
          v.src = objectUrl;
          v.preload = 'metadata';
          v.muted = true;
          v.onloadedmetadata = () => {
            const dur = Math.max(0.5, Number.isFinite(v.duration) ? v.duration : 5);
            const newAsset: MediaAsset = {
              id: assetId,
              name: cleanName,
              kind: 'video',
              src: objectUrl,
              duration: Number(dur.toFixed(2)),
              width: v.videoWidth || 1080,
              height: v.videoHeight || 1920,
              category: 'Imported',
              bpm: 120,
              motionStyle: 'none',
              waveform: Array.from({ length: 48 }, (_, i) => 0.25 + Math.abs(Math.sin(i * 0.7)) * 0.65),
            };
            videosCacheRef.current.set(assetId, v);
            setAssets((prev) => [newAsset, ...prev]);

            const clip: TimelineClip = {
              id: uid('clip'),
              assetId,
              track: 'main',
              name: cleanName,
              trimStart: 0,
              trimEnd: Number(Math.min(dur, 12).toFixed(2)),
              speed: 1,
              volume: 90,
              muted: false,
              color: createDefaultColor(),
              lut: { id: 'none', intensity: 70 },
              chroma: createDefaultChroma(false),
              transform: createDefaultTransform(),
              text: createDefaultText(''),
              transitionIn: { type: 'dissolve', duration: 0.35 },
            };
            commitClips((prev) => [...prev, clip]);
            setSelectedClipId(clip.id);
            showNotice(`Imported ${cleanName}`);
          };
        } else {
          const newAsset: MediaAsset = {
            id: assetId,
            name: cleanName,
            kind: 'image',
            src: objectUrl,
            poster: objectUrl,
            duration: 4.0,
            width: 1080,
            height: 1920,
            category: 'Photo',
            bpm: 118,
            motionStyle: 'push',
            waveform: Array.from({ length: 48 }, (_, i) => 0.2 + Math.abs(Math.cos(i * 0.6)) * 0.55),
          };
          setAssets((prev) => [newAsset, ...prev]);
          showNotice(`Added photo ${cleanName} to library`);
        }
      });
      };

      if (settings.parentalEnabled && settings.lockUploads && settings.parentalPin) {
        setPinGate({
          label: 'import local media files',
          onPass: process,
        });
        return;
      }
      process();
    },
    [commitClips, showNotice, settings.parentalEnabled, settings.lockUploads, settings.parentalPin]
  );

  const handleUploadCubeLut = useCallback(
    async (file: File) => {
      const text = await file.text();
      const parsed = parseCubeLut(text, file.name.replace(/\.cube$/i, ''));
      const lutId = uid('lut');
      parsedLutsCacheRef.current.set(lutId, parsed);
      const preset: LutPreset = {
        id: lutId,
        name: parsed.title || file.name.replace(/\.cube$/i, ''),
        category: 'Custom',
        isCustom: true,
        swatchFrom: '#22c55e',
        swatchTo: '#38bdf8',
        cubeRaw: text.length < 350_000 ? text : undefined, // persist reasonable size in localStorage
        cubeSize: parsed.size,
      };
      setCustomLuts((prev) => [preset, ...prev]);
      if (selectedClipId) {
        handleUpdateClip(selectedClipId, (c) => ({ ...c, lut: { id: lutId, intensity: 80 } }));
      }
      showNotice(`Loaded .cube LUT (${parsed.size}³)`);
    },
    [selectedClipId, handleUpdateClip, showNotice]
  );

  const handleDeleteCustomLut = useCallback(
    (lutId: string) => {
      parsedLutsCacheRef.current.delete(lutId);
      setCustomLuts((prev) => prev.filter((l) => l.id !== lutId));
      setClips((prev) =>
        prev.map((c) => (c.lut.id === lutId ? { ...c, lut: { ...c.lut, id: 'none' } } : c))
      );
      showNotice('Removed custom LUT');
    },
    [showNotice]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        exportOpen ||
        activeTab === 'wiki' ||
        activeTab === 'settings' ||
        activeTab === 'privacy' ||
        activeTab === 'terms'
      )
        return;

      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedClipId) {
        e.preventDefault();
        handleDeleteClip(selectedClipId);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setCurrentTime((t) => Math.max(0, t - 0.1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setCurrentTime((t) => Math.min(totalDuration, t + 0.1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exportOpen, activeTab, handleSplitAtPlayhead, handleUndo, handleRedo, handleDeleteClip, selectedClipId, totalDuration]);

  const handleOpenMergeForClip = useCallback((clipId: string) => {
    setSelectedClipId(clipId);
    setActiveTab('merge');
  }, []);

  const inspectorPanel = (() => {
    if (activeTab === 'clip') {
      return (
        <ClipPanel
          assets={assets}
          selectedClip={selectedClip}
          selectedAsset={selectedAsset}
          onUploadFiles={handleUploadFiles}
          onAddClip={handleAddClip}
          onTrimClip={handleTrimClip}
          onSaveSubClip={handleSaveSubClip}
        />
      );
    }
    if (activeTab === 'merge') {
      return (
        <MergePanel
          clips={clips}
          assetsMap={assetsMap}
          selectedClipId={selectedClipId}
          onSelectClip={setSelectedClipId}
          onUpdateClip={handleUpdateClip}
          onApplyTransitionAll={handleApplyTransitionAll}
          onReorderMainClip={handleReorderMainClip}
          onDeleteClip={handleDeleteClip}
          onAutoRemixMontage={handleAutoRemixMontage}
        />
      );
    }
    return (
      <EffectsPanel
        subTab={effectsSubTab}
        onChangeSubTab={setEffectsSubTab}
        selectedClip={selectedClip}
        assets={assets}
        allLuts={allLuts}
        eyedropperActive={eyedropperActive}
        onToggleEyedropper={() => setEyedropperActive((v) => !v)}
        onUpdateClip={handleUpdateClip}
        onUploadCubeLut={handleUploadCubeLut}
        onDeleteCustomLut={handleDeleteCustomLut}
        onLoadChromaDemo={handleLoadChromaDemo}
        watermark={watermark}
        onUpdateWatermark={handleUpdateWatermark}
        onUploadWatermarkImage={handleUploadWatermarkImage}
      />
    );
  })();

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden mood-transition"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <TopBar
        activeTab={activeTab}
        onSelectTab={navigateTo}
        onOpenExport={requestOpenExport}
      />

      {activeTab === 'privacy' || activeTab === 'terms' ? (
        <LegalPage
          kind={activeTab}
          onBack={() => navigateTo('effects')}
          onSwitch={(next) => navigateTo(next)}
        />
      ) : activeTab === 'wiki' ? (
        <WikiPage
          onNavigateStudio={(tab, subTab) => {
            navigateTo(tab);
            if (subTab) setEffectsSubTab(subTab);
          }}
          onTriggerChromaDemo={handleLoadChromaDemo}
          onOpenExport={requestOpenExport}
        />
      ) : activeTab === 'settings' ? (
        <SettingsPage
          mood={mood}
          onChangeMood={setMood}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          socialAuth={socialAuth}
          onOpenReset={() => setResetOpen(true)}
          onOpenWiki={() => navigateTo('wiki')}
        />
      ) : (
        <>
          {/* Main Studio Workspace: Preview Canvas + Right Inspector */}
          <main className="flex min-h-0 flex-1 flex-col lg:flex-row overflow-hidden">
        <PreviewCanvas
          mood={mood}
          onChangeMood={setMood}
          aspect={aspect}
          onChangeAspect={setAspect}
          ecoMode={ecoMode}
          onToggleEcoMode={() => {
            setEcoMode((v) => !v);
            showNotice(!ecoMode ? 'Eco Proxy enabled for low-end speed' : 'Full preview resolution enabled');
          }}
          compareMode={compareMode}
          onToggleCompareMode={() => setCompareMode((v) => !v)}
          compareSplit={compareSplit}
          onChangeCompareSplit={setCompareSplit}
          showSafeZones={showSafeZones}
          onToggleSafeZones={() => setShowSafeZones((v) => !v)}
          eyedropperActive={eyedropperActive}
          onPickChromaColor={(hex) => {
            if (selectedClipId) {
              handleUpdateClip(selectedClipId, (c) => ({
                ...c,
                chroma: { ...c.chroma, enabled: true, color: hex },
              }));
              showNotice(`Sampled key color ${hex}`);
            }
            setEyedropperActive(false);
          }}
          onCancelEyedropper={() => setEyedropperActive(false)}
          playing={playing}
          onTogglePlay={() => setPlaying((p) => !p)}
          currentTime={currentTime}
          totalDuration={totalDuration}
          onSeek={setCurrentTime}
          onSplitAtPlayhead={handleSplitAtPlayhead}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          looping={looping}
          onToggleLoop={() => setLooping((l) => !l)}
          mainSegments={mainSegments}
          overlayClips={overlayClips}
          renderData={renderData}
          renderTick={renderTick}
        />

        {/* Right Contextual Inspector */}
        <aside
          className="flex h-[260px] lg:h-auto lg:w-[344px] shrink-0 flex-col border-t lg:border-t-0 lg:border-l mood-transition overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {inspectorPanel}
        </aside>
      </main>

      {/* Bottom Precision Multi-Track Timeline */}
      <TimelinePanel
        clips={clips}
        mainSegments={mainSegments}
        overlayClips={overlayClips}
        assetsMap={assetsMap}
        selectedClipId={selectedClipId}
        currentTime={currentTime}
        totalDuration={totalDuration}
        zoom={zoom}
        snapEnabled={snapEnabled}
        canUndo={historyPast.length > 0}
        canRedo={historyFuture.length > 0}
        onSelectClip={setSelectedClipId}
        onSeek={setCurrentTime}
        onZoomChange={setZoom}
        onToggleSnap={() => setSnapEnabled((s) => !s)}
        onSplitAtPlayhead={handleSplitAtPlayhead}
        onDuplicateSelected={handleDuplicateSelected}
        onDeleteSelected={() => selectedClipId && handleDeleteClip(selectedClipId)}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onTrimClip={handleTrimClip}
        onMoveOverlay={handleMoveOverlay}
        onOpenMergeForClip={handleOpenMergeForClip}
            onQuickAddOverlay={handleQuickAddOverlay}
          />
        </>
      )}

      {/* Persistent Studio Footer */}
      <Footer
        parentalEnabled={settings.parentalEnabled}
        onOpenWiki={() => navigateTo('wiki')}
        onOpenInstall={() => setInstallOpen(true)}
        onOpenStoreListing={() => setStoreListingOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenReset={() => setResetOpen(true)}
        onOpenPrivacy={() => navigateTo('privacy')}
        onOpenTerms={() => navigateTo('terms')}
      />

      {/* Export & Share Modal */}
      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        defaultAspect={aspect}
        clips={clips}
        mainSegments={mainSegments}
        overlayClips={overlayClips}
        renderData={renderData}
        totalDuration={totalDuration}
        socialAuth={socialAuth}
      />

      {/* Install / Android APK Modal */}
      <AppInstallModal open={installOpen} onClose={() => setInstallOpen(false)} />

      {/* Google Play Store Listing Modal */}
      <StoreListingModal open={storeListingOpen} onClose={() => setStoreListingOpen(false)} />

      {/* Settings & Parental Controls Modal */}
      <SettingsParentalModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        mood={mood}
        onChangeMood={setMood}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        socialAuth={socialAuth}
      />

      {/* Reset Studio Data Confirmation Modal */}
      <ResetDataModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        requirePin={Boolean(settings.parentalEnabled && settings.lockReset && settings.parentalPin)}
        expectedPin={settings.parentalPin}
        onConfirmReset={handleResetStudioData}
      />

      {/* Parental PIN Gate Modal */}
      <PinGateModal
        open={Boolean(pinGate)}
        actionLabel={pinGate?.label || 'continue'}
        expectedPin={settings.parentalPin}
        onCancel={() => setPinGate(null)}
        onSuccess={() => {
          const fn = pinGate?.onPass;
          setPinGate(null);
          if (fn) fn();
        }}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Minimal Transient Action Toast */}
      {notice && (
        <div
          role="status"
          className="pointer-events-none fixed bottom-12 left-1/2 z-40 -translate-x-1/2 rounded-lg border px-3.5 py-2 text-xs font-medium shadow-xl animate-panel-enter"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          {notice}
        </div>
      )}
    </div>
  );
}
