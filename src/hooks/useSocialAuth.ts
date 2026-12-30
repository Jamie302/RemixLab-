import { useCallback, useEffect, useRef, useState } from 'react';
import { isTrustedOAuthOrigin } from '../lib/oauthOrigin';

export type SocialProvider = 'instagram' | 'tiktok' | 'pinterest' | 'x';

export type TikTokPrivacyLevel =
  | 'SELF_ONLY'
  | 'MUTUAL_FOLLOW_FRIENDS'
  | 'FOLLOWER_OF_CREATOR'
  | 'PUBLIC_TO_EVERYONE';

export interface SocialProfile {
  id: string;
  displayName: string;
  username?: string;
  avatarUrl?: string;
}

export interface TikTokCreatorInfo {
  creatorAvatarUrl?: string;
  creatorUsername?: string;
  creatorNickname: string;
  privacyLevelOptions: TikTokPrivacyLevel[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxVideoPostDurationSec: number;
}

export interface TikTokPostStatus {
  status: string;
  failReason: string | null;
  postIds: (string | number)[];
}

export interface ProviderStatus {
  configured: boolean;
  connected: boolean;
  profile: SocialProfile | null;
}

export interface ProviderMeta {
  id: SocialProvider;
  label: string;
  shortNote: string;
  secretHint: string;
  accent: string;
}

export const SOCIAL_PROVIDER_LIST: ProviderMeta[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    shortNote: 'Reels & Business Login',
    secretHint: 'INSTAGRAM_CLIENT_ID & INSTAGRAM_CLIENT_SECRET',
    accent: '#E1306C',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    shortNote: 'Direct Video Upload (PKCE)',
    secretHint: 'TIKTOK_CLIENT_KEY & TIKTOK_CLIENT_SECRET',
    accent: '#25F4EE',
  },
  {
    id: 'pinterest',
    label: 'Pinterest',
    shortNote: 'Video Pin Media Upload',
    secretHint: 'PINTEREST_CLIENT_ID & PINTEREST_CLIENT_SECRET',
    accent: '#E60023',
  },
  {
    id: 'x',
    label: 'X',
    shortNote: 'Video Post via OAuth 2.0 (PKCE)',
    secretHint: 'X_CLIENT_ID & X_CLIENT_SECRET',
    accent: '#E7E9EA',
  },
];

const INITIAL_PROVIDERS: Record<SocialProvider, ProviderStatus> = {
  instagram: { configured: false, connected: false, profile: null },
  tiktok: { configured: false, connected: false, profile: null },
  pinterest: { configured: false, connected: false, profile: null },
  x: { configured: false, connected: false, profile: null },
};

export interface SocialAuthState {
  loading: boolean;
  providers: Record<SocialProvider, ProviderStatus>;
  connectingProvider: SocialProvider | null;
  errors: Partial<Record<SocialProvider, string>>;
  refreshStatus: () => Promise<void>;
  connect: (provider: SocialProvider) => Promise<void>;
  disconnect: (provider: SocialProvider) => Promise<void>;
  postVideo: (params: {
    provider: SocialProvider;
    blob: Blob;
    caption: string;
    privacyLevel?: TikTokPrivacyLevel | '';
    publicVideoUrl?: string;
    allowComment?: boolean;
    allowDuet?: boolean;
    allowStitch?: boolean;
    brandOrganic?: boolean;
    brandContent?: boolean;
  }) => Promise<{ ok: boolean; postId: string | null; message: string }>;
  fetchTikTokCreatorInfo: () => Promise<TikTokCreatorInfo>;
  fetchTikTokPostStatus: (publishId: string) => Promise<TikTokPostStatus>;
}

export function useSocialAuth(): SocialAuthState {
  const [loading, setLoading] = useState(true);
  const [providers, setProviders] = useState<Record<SocialProvider, ProviderStatus>>(INITIAL_PROVIDERS);
  const [connectingProvider, setConnectingProvider] = useState<SocialProvider | null>(null);
  const [errors, setErrors] = useState<Partial<Record<SocialProvider, string>>>({});

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const clearPoll = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/auth/status', { credentials: 'include' });
      if (!resp.ok) {
        setProviders(INITIAL_PROVIDERS);
        return;
      }
      const data = (await resp.json()) as {
        providers?: Partial<Record<SocialProvider, ProviderStatus>>;
      };
      if (data.providers) {
        setProviders({
          instagram: data.providers.instagram ?? INITIAL_PROVIDERS.instagram,
          tiktok: data.providers.tiktok ?? INITIAL_PROVIDERS.tiktok,
          pinterest: data.providers.pinterest ?? INITIAL_PROVIDERS.pinterest,
          x: data.providers.x ?? INITIAL_PROVIDERS.x,
        });
      }
    } catch {
      // Server unavailable in static preview
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
    return () => clearPoll();
  }, [refreshStatus, clearPoll]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (popupRef.current && event.source !== popupRef.current) return;

      const data = event.data as {
        type?: string;
        provider?: SocialProvider;
        error?: string;
      } | null;
      if (!data || typeof data.type !== 'string') return;

      const p = data.provider;
      if (data.type === 'OAUTH_AUTH_SUCCESS') {
        clearPoll();
        popupRef.current = null;
        setConnectingProvider(null);
        if (p) {
          setErrors((prev) => ({ ...prev, [p]: undefined }));
        }
        refreshStatus();
      } else if (data.type === 'OAUTH_AUTH_ERROR') {
        clearPoll();
        popupRef.current = null;
        setConnectingProvider(null);
        if (p) {
          setErrors((prev) => ({
            ...prev,
            [p]: data.error || 'Could not complete account linking. Please try again.',
          }));
        }
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [clearPoll, refreshStatus]);

  const connect = useCallback(
    async (provider: SocialProvider) => {
      setErrors((prev) => ({ ...prev, [provider]: undefined }));
      setConnectingProvider(provider);
      try {
        const resp = await fetch(`/api/auth/url/${provider}`, {
          credentials: 'include',
        });
        const data = (await resp.json()) as {
          url?: string;
          error?: string;
          configured?: boolean;
        };
        if (!resp.ok || !data.url) {
          if (data.configured === false) {
            setProviders((prev) => ({
              ...prev,
              [provider]: { ...prev[provider], configured: false },
            }));
          }
          setConnectingProvider(null);
          setErrors((prev) => ({
            ...prev,
            [provider]: data.error || 'OAuth credentials are not configured yet on the server.',
          }));
          return;
        }

        const popup = window.open(
          data.url,
          'oauth_popup',
          'width=600,height=700,menubar=no,toolbar=no,status=no'
        );
        if (!popup) {
          setConnectingProvider(null);
          setErrors((prev) => ({
            ...prev,
            [provider]: 'Pop-up blocked by browser. Allow pop-ups for this site and try again.',
          }));
          return;
        }

        popupRef.current = popup;
        clearPoll();
        pollTimerRef.current = window.setInterval(() => {
          if (!popupRef.current || popupRef.current.closed) {
            clearPoll();
            popupRef.current = null;
            setConnectingProvider(null);
            refreshStatus();
          }
        }, 500);
      } catch {
        setConnectingProvider(null);
        setErrors((prev) => ({
          ...prev,
          [provider]: 'Unable to reach the OAuth server. Please try again.',
        }));
      }
    },
    [clearPoll, refreshStatus]
  );

  const disconnect = useCallback(async (provider: SocialProvider) => {
    setErrors((prev) => ({ ...prev, [provider]: undefined }));
    try {
      const resp = await fetch(`/api/auth/logout/${provider}`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!resp.ok) throw new Error('Failed to unlink account.');
      setProviders((prev) => ({
        ...prev,
        [provider]: { ...prev[provider], connected: false, profile: null },
      }));
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        [provider]: err instanceof Error ? err.message : 'Unable to unlink account.',
      }));
    }
  }, []);

  const postVideo = useCallback(
    async (params: {
      provider: SocialProvider;
      blob: Blob;
      caption: string;
      privacyLevel?: TikTokPrivacyLevel | '';
      publicVideoUrl?: string;
      allowComment?: boolean;
      allowDuet?: boolean;
      allowStitch?: boolean;
      brandOrganic?: boolean;
      brandContent?: boolean;
    }) => {
      const {
        provider,
        blob,
        caption,
        privacyLevel,
        publicVideoUrl,
        allowComment,
        allowDuet,
        allowStitch,
        brandOrganic,
        brandContent,
      } = params;
      const mimeType = blob.type.includes('mp4') ? 'video/mp4' : 'video/webm';
      const headers: Record<string, string> = {
        'Content-Type': mimeType,
        'x-remix-caption': encodeURIComponent(caption),
      };
      if (privacyLevel) headers['x-remix-privacy'] = privacyLevel;
      if (publicVideoUrl?.trim()) headers['x-remix-public-url'] = publicVideoUrl.trim();
      if (provider === 'tiktok') {
        headers['x-remix-allow-comment'] = String(Boolean(allowComment));
        headers['x-remix-allow-duet'] = String(Boolean(allowDuet));
        headers['x-remix-allow-stitch'] = String(Boolean(allowStitch));
        headers['x-remix-brand-organic'] = String(Boolean(brandOrganic));
        headers['x-remix-brand-content'] = String(Boolean(brandContent));
      }

      const resp = await fetch(`/api/social/post/${provider}`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: blob,
      });

      const data = (await resp.json()) as {
        ok?: boolean;
        postId?: string | null;
        message?: string;
        error?: string;
      };
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || `Unable to post remix to ${provider}.`);
      }
      return {
        ok: true,
        postId: data.postId || null,
        message: data.message || 'Remix shared successfully.',
      };
    },
    []
  );

  const fetchTikTokCreatorInfo = useCallback(async (): Promise<TikTokCreatorInfo> => {
    const resp = await fetch('/api/social/tiktok/creator-info', {
      credentials: 'include',
    });
    const data = (await resp.json()) as TikTokCreatorInfo & { error?: string };
    if (!resp.ok) {
      throw new Error(data.error || 'Could not load TikTok creator settings.');
    }
    return data;
  }, []);

  const fetchTikTokPostStatus = useCallback(async (publishId: string): Promise<TikTokPostStatus> => {
    const resp = await fetch('/api/social/tiktok/status', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publishId }),
    });
    const data = (await resp.json()) as TikTokPostStatus & { error?: string };
    if (!resp.ok) {
      throw new Error(data.error || 'Could not check TikTok publish status.');
    }
    return data;
  }, []);

  return {
    loading,
    providers,
    connectingProvider,
    errors,
    refreshStatus,
    connect,
    disconnect,
    postVideo,
    fetchTikTokCreatorInfo,
    fetchTikTokPostStatus,
  };
}
