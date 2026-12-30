import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import {
  SESSION_COOKIE_NAME,
  SOCIAL_PROVIDERS,
  STATE_COOKIE_NAME,
  type SocialProfile,
  type SocialProvider,
  consumeOAuthState,
  createOAuthState,
  deleteAllSessions,
  deleteProviderConnection,
  getRedirectUri,
  getSession,
  isAllowedRequestOrigin,
  isSocialProvider,
  renderOAuthCallbackHtml,
  sanitizeHttpsUrl,
  saveProviderConnection,
} from './server/oauthHelpers.ts';

const TIKTOK_ALLOWED_PRIVACY = new Set([
  'PUBLIC_TO_EVERYONE',
  'MUTUAL_FOLLOW_FRIENDS',
  'FOLLOWER_OF_CREATOR',
  'SELF_ONLY',
]);

interface ProviderCredentials {
  clientId: string;
  clientSecret: string;
  secretNames: [string, string];
}

function getProviderCredentials(provider: SocialProvider): ProviderCredentials {
  switch (provider) {
    case 'tiktok':
      return {
        clientId: process.env['TIKTOK_CLIENT_KEY'] || '',
        clientSecret: process.env['TIKTOK_CLIENT_SECRET'] || '',
        secretNames: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
      };
    case 'instagram':
      return {
        clientId: process.env['INSTAGRAM_CLIENT_ID'] || '',
        clientSecret: process.env['INSTAGRAM_CLIENT_SECRET'] || '',
        secretNames: ['INSTAGRAM_CLIENT_ID', 'INSTAGRAM_CLIENT_SECRET'],
      };
    case 'pinterest':
      return {
        clientId: process.env['PINTEREST_CLIENT_ID'] || '',
        clientSecret: process.env['PINTEREST_CLIENT_SECRET'] || '',
        secretNames: ['PINTEREST_CLIENT_ID', 'PINTEREST_CLIENT_SECRET'],
      };
    case 'x':
      return {
        clientId: process.env['X_CLIENT_ID'] || '',
        clientSecret: process.env['X_CLIENT_SECRET'] || '',
        secretNames: ['X_CLIENT_ID', 'X_CLIENT_SECRET'],
      };
  }
}

function buildAuthorizeUrl(
  provider: SocialProvider,
  clientId: string,
  state: string,
  codeChallenge: string
): string {
  const redirectUri = getRedirectUri(provider);
  switch (provider) {
    case 'tiktok': {
      const p = new URLSearchParams({
        client_key: clientId,
        response_type: 'code',
        scope: 'user.info.basic,video.publish,video.upload',
        redirect_uri: redirectUri,
        state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
      });
      return `https://www.tiktok.com/v2/auth/authorize/?${p.toString()}`;
    }
    case 'instagram': {
      const p = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'instagram_business_basic,instagram_business_content_publish',
        state,
      });
      return `https://www.instagram.com/oauth/authorize?${p.toString()}`;
    }
    case 'pinterest': {
      const p = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'user_accounts:read,boards:read,pins:write',
        state,
      });
      return `https://www.pinterest.com/oauth/?${p.toString()}`;
    }
    case 'x': {
      const p = new URLSearchParams({
        response_type: 'code',
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: 'tweet.read tweet.write users.read media.write offline.access',
        state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
      });
      return `https://twitter.com/i/oauth2/authorize?${p.toString()}`;
    }
  }
}

async function exchangeProviderToken(
  provider: SocialProvider,
  code: string,
  codeVerifier: string
): Promise<{ accessToken: string; refreshToken?: string; profile: SocialProfile }> {
  const creds = getProviderCredentials(provider);
  const redirectUri = getRedirectUri(provider);
  const basicAuth = Buffer.from(`${creds.clientId}:${creds.clientSecret}`, 'utf8').toString('base64');

  if (provider === 'tiktok') {
    const tokenResp = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        client_key: creds.clientId,
        client_secret: creds.clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      }),
    });
    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      open_id?: string;
      error_description?: string;
      error?: string;
    };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'TikTok token exchange failed');
    }

    let profile: SocialProfile = {
      id: tokenData.open_id || 'tiktok_user',
      displayName: 'TikTok Creator',
    };
    try {
      const userResp = await fetch(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,username,avatar_url',
        { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
      );
      if (userResp.ok) {
        const userJson = (await userResp.json()) as {
          data?: { user?: { open_id?: string; display_name?: string; username?: string; avatar_url?: string } };
        };
        const u = userJson.data?.user;
        if (u) {
          profile = {
            id: u.open_id || profile.id,
            displayName: u.display_name || u.username || profile.displayName,
            username: u.username,
            avatarUrl: sanitizeHttpsUrl(u.avatar_url),
          };
        }
      }
    } catch {
      // Keep fallback profile
    }
    return { accessToken: tokenData.access_token, refreshToken: tokenData.refresh_token, profile };
  }

  if (provider === 'instagram') {
    const tokenResp = await fetch('https://api.instagram.com/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code,
      }),
    });
    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      user_id?: string | number;
      error_message?: string;
    };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_message || 'Instagram token exchange failed');
    }

    let profile: SocialProfile = {
      id: String(tokenData.user_id || 'instagram_user'),
      displayName: 'Instagram Creator',
    };
    try {
      const userResp = await fetch(
        `https://graph.instagram.com/v21.0/me?fields=user_id,username,name,profile_picture_url`,
        { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
      );
      if (userResp.ok) {
        const u = (await userResp.json()) as {
          user_id?: string;
          username?: string;
          name?: string;
          profile_picture_url?: string;
        };
        profile = {
          id: u.user_id || profile.id,
          displayName: u.name || u.username || profile.displayName,
          username: u.username,
          avatarUrl: sanitizeHttpsUrl(u.profile_picture_url),
        };
      }
    } catch {
      // Keep fallback profile
    }
    return { accessToken: tokenData.access_token, profile };
  }

  if (provider === 'pinterest') {
    const tokenResp = await fetch('https://api.pinterest.com/v5/oauth/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }),
    });
    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      message?: string;
    };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.message || 'Pinterest token exchange failed');
    }

    let profile: SocialProfile = {
      id: 'pinterest_user',
      displayName: 'Pinterest Creator',
    };
    try {
      const userResp = await fetch('https://api.pinterest.com/v5/user_account', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      if (userResp.ok) {
        const u = (await userResp.json()) as {
          id?: string;
          username?: string;
          business_name?: string;
          profile_image?: string;
        };
        profile = {
          id: u.id || u.username || profile.id,
          displayName: u.business_name || u.username || profile.displayName,
          username: u.username,
          avatarUrl: sanitizeHttpsUrl(u.profile_image),
        };
      }
    } catch {
      // Keep fallback profile
    }
    return { accessToken: tokenData.access_token, refreshToken: tokenData.refresh_token, profile };
  }

  // X (Twitter) OAuth 2.0 + PKCE
  const tokenResp = await fetch('https://api.x.com/2/oauth2/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({
      code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
      client_id: creds.clientId,
    }),
  });
  const tokenData = (await tokenResp.json()) as {
    access_token?: string;
    refresh_token?: string;
    error_description?: string;
    error?: string;
  };
  if (!tokenResp.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || tokenData.error || 'X token exchange failed');
  }

  let profile: SocialProfile = {
    id: 'x_user',
    displayName: 'X Creator',
  };
  try {
    const userResp = await fetch(
      'https://api.x.com/2/users/me?user.fields=profile_image_url,name,username',
      { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
    );
    if (userResp.ok) {
      const json = (await userResp.json()) as {
        data?: { id?: string; name?: string; username?: string; profile_image_url?: string };
      };
      const u = json.data;
      if (u) {
        profile = {
          id: u.id || profile.id,
          displayName: u.name || u.username || profile.displayName,
          username: u.username,
          avatarUrl: sanitizeHttpsUrl(u.profile_image_url),
        };
      }
    }
  } catch {
    // Keep fallback profile
  }
  return { accessToken: tokenData.access_token, refreshToken: tokenData.refresh_token, profile };
}

function isAllowedUploadHost(urlStr: string, allowedSuffixes: string[]): URL {
  const parsed = new URL(urlStr);
  const host = parsed.hostname.toLowerCase();
  const matched = allowedSuffixes.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
  if (parsed.protocol !== 'https:' || !matched) {
    throw new Error('Unexpected upload target returned by provider.');
  }
  return parsed;
}

const app = express();
// Required behind Nginx reverse proxy so Secure cookies are emitted cleanly
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

// 1. Report OAuth configuration + connected accounts for all 4 providers (never leaks tokens or secrets)
app.get('/api/auth/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);

  const providers = SOCIAL_PROVIDERS.reduce(
    (acc, provider) => {
      const creds = getProviderCredentials(provider);
      const connection = session?.providers[provider];
      acc[provider] = {
        configured: Boolean(creds.clientId && creds.clientSecret),
        connected: Boolean(connection),
        profile: connection ? connection.profile : null,
      };
      return acc;
    },
    {} as Record<SocialProvider, { configured: boolean; connected: boolean; profile: SocialProfile | null }>
  );

  res.json({ providers });
});

// 2. Mint OAuth 2.0 (+ PKCE where supported) authorization URL for the chosen provider
app.get('/api/auth/url/:provider', (req, res) => {
  const provider = req.params['provider'];
  if (!isSocialProvider(provider)) {
    res.status(404).json({ error: 'Unsupported social provider.' });
    return;
  }

  const creds = getProviderCredentials(provider);
  if (!creds.clientId || !creds.clientSecret) {
    res.status(503).json({
      error: `${creds.secretNames[0]} and ${creds.secretNames[1]} are not configured yet in Settings > Secrets.`,
      configured: false,
    });
    return;
  }

  const { state, nonce, codeChallenge } = createOAuthState(provider);
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const url = buildAuthorizeUrl(provider, creds.clientId, state, codeChallenge);
  res.json({ url });
});

// 3. OAuth callback handler for each provider (with and without trailing slash)
app.get(['/auth/callback/:provider', '/auth/callback/:provider/'], async (req, res) => {
  const provider = req.params['provider'];
  if (!isSocialProvider(provider)) {
    res.status(404).type('html').send('Unsupported OAuth provider.');
    return;
  }

  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  const pending = consumeOAuthState(provider, state, stateNonce);
  if (error || !code || !pending) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(provider, false, error || 'Invalid or expired OAuth state.'));
    return;
  }

  try {
    const { accessToken, refreshToken, profile } = await exchangeProviderToken(
      provider,
      code,
      pending.codeVerifier
    );

    const existingSid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const sessionId =
      existingSid && /^[a-f0-9]{64}$/.test(existingSid)
        ? existingSid
        : crypto.randomBytes(32).toString('hex');

    saveProviderConnection(sessionId, provider, {
      accessToken,
      refreshToken,
      profile,
    });

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(provider, true));
  } catch (err) {
    console.error(`OAuth callback error (${provider}):`, err);
    // Never return 502/503/504 from callback — Nginx replaces them with warmup.html
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(provider, false, 'Token exchange failed'));
  }
});

// 4. Unlink a single social provider (Origin CSRF check required)
app.post('/api/auth/logout/:provider', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const provider = req.params['provider'];
  if (!isSocialProvider(provider)) {
    res.status(404).json({ error: 'Unsupported social provider.' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const sessionCleared = deleteProviderConnection(sid, provider);
  if (sessionCleared) {
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  }
  res.json({ ok: true });
});

// 5. Unlink all social accounts
app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteAllSessions(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// 5b. Query TikTok creator publishing info (required by TikTok Direct Post UX guidelines)
app.get('/api/social/tiktok/creator-info', async (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  const connection = session?.providers['tiktok'];
  if (!connection) {
    res.status(401).json({ error: 'Please connect your TikTok account first.' });
    return;
  }

  try {
    const infoResp = await fetch('https://open.tiktokapis.com/v2/post/publish/creator_info/query/', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${connection.accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
    });
    const infoJson = (await infoResp.json()) as {
      data?: {
        creator_avatar_url?: string;
        creator_username?: string;
        creator_nickname?: string;
        privacy_level_options?: string[];
        comment_disabled?: boolean;
        duet_disabled?: boolean;
        stitch_disabled?: boolean;
        max_video_post_duration_sec?: number;
      };
      error?: { code?: string; message?: string };
    };

    if (!infoResp.ok || !infoJson.data) {
      throw new Error(infoJson.error?.message || 'Unable to fetch TikTok creator info.');
    }

    const d = infoJson.data;
    const allowedOptions = Array.isArray(d.privacy_level_options)
      ? d.privacy_level_options.filter((opt) => TIKTOK_ALLOWED_PRIVACY.has(opt))
      : ['SELF_ONLY'];

    res.json({
      creatorAvatarUrl: sanitizeHttpsUrl(d.creator_avatar_url),
      creatorUsername: d.creator_username || connection.profile.username,
      creatorNickname: d.creator_nickname || connection.profile.displayName,
      privacyLevelOptions: allowedOptions.length > 0 ? allowedOptions : ['SELF_ONLY'],
      commentDisabled: Boolean(d.comment_disabled),
      duetDisabled: Boolean(d.duet_disabled),
      stitchDisabled: Boolean(d.stitch_disabled),
      maxVideoPostDurationSec:
        typeof d.max_video_post_duration_sec === 'number' && d.max_video_post_duration_sec > 0
          ? d.max_video_post_duration_sec
          : 600,
    });
  } catch (err) {
    console.error('TikTok creator_info error:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to fetch TikTok creator settings.',
    });
  }
});

// 5c. Poll TikTok publish status (Origin CSRF check required)
app.post('/api/social/tiktok/status', async (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const session = getSession(sid);
  const connection = session?.providers['tiktok'];
  if (!connection) {
    res.status(401).json({ error: 'Please connect your TikTok account first.' });
    return;
  }

  const publishId = typeof req.body?.publishId === 'string' ? req.body.publishId.trim() : '';
  if (!publishId || publishId.length > 128) {
    res.status(400).json({ error: 'Missing or invalid publish ID.' });
    return;
  }

  try {
    const statusResp = await fetch('https://open.tiktokapis.com/v2/post/publish/status/fetch/', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${connection.accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({ publish_id: publishId }),
    });
    const statusJson = (await statusResp.json()) as {
      data?: {
        status?: string;
        fail_reason?: string;
        publicaly_available_post_id?: (string | number)[];
      };
      error?: { message?: string };
    };
    if (!statusResp.ok || !statusJson.data) {
      throw new Error(statusJson.error?.message || 'Could not fetch TikTok publish status.');
    }

    res.json({
      status: statusJson.data.status || 'PROCESSING_UPLOAD',
      failReason: statusJson.data.fail_reason || null,
      postIds: statusJson.data.publicaly_available_post_id || [],
    });
  } catch (err) {
    console.error('TikTok status fetch error:', err);
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to check publish status.',
    });
  }
});

// 6. Server-side video remix posting proxy for Instagram, TikTok, Pinterest, and X
app.post(
  '/api/social/post/:provider',
  express.raw({ type: ['video/mp4', 'video/webm', 'application/octet-stream'], limit: '80mb' }),
  async (req, res) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }

    const provider = req.params['provider'];
    if (!isSocialProvider(provider)) {
      res.status(404).json({ error: 'Unsupported social provider.' });
      return;
    }

    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getSession(sid);
    const connection = session?.providers[provider];
    if (!connection) {
      res.status(401).json({ error: `Please connect your ${provider} account first.` });
      return;
    }

    const videoBuffer = req.body as Buffer;
    if (!Buffer.isBuffer(videoBuffer) || videoBuffer.byteLength < 1024) {
      res.status(400).json({ error: 'Exported video file is missing or too small.' });
      return;
    }

    const rawCaption =
      typeof req.headers['x-remix-caption'] === 'string' ? req.headers['x-remix-caption'] : '';
    let caption = 'Created with RemixLab #RemixLab';
    try {
      caption = decodeURIComponent(rawCaption).slice(0, 220) || caption;
    } catch {
      caption = rawCaption.slice(0, 220) || caption;
    }

    const contentType = req.headers['content-type']?.includes('mp4') ? 'video/mp4' : 'video/webm';

    try {
      if (provider === 'tiktok') {
        const rawPrivacy =
          typeof req.headers['x-remix-privacy'] === 'string'
            ? req.headers['x-remix-privacy'].trim()
            : '';
        if (!TIKTOK_ALLOWED_PRIVACY.has(rawPrivacy)) {
          res.status(400).json({ error: 'Please select a TikTok privacy level before posting.' });
          return;
        }

        const allowComment = req.headers['x-remix-allow-comment'] === 'true';
        const allowDuet = req.headers['x-remix-allow-duet'] === 'true';
        const allowStitch = req.headers['x-remix-allow-stitch'] === 'true';
        const brandOrganic = req.headers['x-remix-brand-organic'] === 'true';
        const brandContent = req.headers['x-remix-brand-content'] === 'true';

        if (brandContent && rawPrivacy === 'SELF_ONLY') {
          res.status(400).json({
            error: 'Branded content cannot be posted with "Only Me" privacy. Choose Public or Friends.',
          });
          return;
        }

        const initResp = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${connection.accessToken}`,
            'Content-Type': 'application/json; charset=UTF-8',
          },
          body: JSON.stringify({
            post_info: {
              title: caption.slice(0, 150),
              privacy_level: rawPrivacy,
              disable_comment: !allowComment,
              disable_duet: !allowDuet,
              disable_stitch: !allowStitch,
              brand_organic_toggle: brandOrganic,
              brand_content_toggle: brandContent,
            },
            source_info: {
              source: 'FILE_UPLOAD',
              video_size: videoBuffer.byteLength,
              chunk_size: videoBuffer.byteLength,
              total_chunk_count: 1,
            },
          }),
        });
        const initData = (await initResp.json()) as {
          data?: { publish_id?: string; upload_url?: string };
          error?: { message?: string };
        };
        const uploadUrl = initData.data?.upload_url;
        if (!initResp.ok || !uploadUrl) {
          throw new Error(initData.error?.message || 'TikTok upload initialization failed.');
        }

        const parsedUpload = isAllowedUploadHost(uploadUrl, [
          'tiktokapis.com',
          'tiktok.com',
          'tiktokv.com',
        ]);
        const putResp = await fetch(parsedUpload.toString(), {
          method: 'PUT',
          headers: {
            'Content-Type': contentType,
            'Content-Length': String(videoBuffer.byteLength),
            'Content-Range': `bytes 0-${videoBuffer.byteLength - 1}/${videoBuffer.byteLength}`,
          },
          body: new Uint8Array(videoBuffer),
        });
        if (!putResp.ok) throw new Error('Video upload to TikTok did not complete.');

        res.json({
          ok: true,
          postId: initData.data?.publish_id || null,
          message:
            'Video uploaded to TikTok. It may take a few minutes to process and appear on your profile.',
        });
        return;
      }

      if (provider === 'pinterest') {
        const regResp = await fetch('https://api.pinterest.com/v5/media', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${connection.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ media_type: 'video' }),
        });
        const regData = (await regResp.json()) as {
          media_id?: string;
          upload_url?: string;
          upload_parameters?: Record<string, string>;
          message?: string;
        };
        if (!regResp.ok || !regData.upload_url || !regData.media_id) {
          throw new Error(regData.message || 'Pinterest video registration failed.');
        }

        const parsedUpload = isAllowedUploadHost(regData.upload_url, [
          'amazonaws.com',
          'pinterest.com',
          'pinimg.com',
        ]);
        const form = new FormData();
        if (regData.upload_parameters) {
          for (const [k, v] of Object.entries(regData.upload_parameters)) {
            form.append(k, String(v));
          }
        }
        form.append(
          'file',
          new Blob([new Uint8Array(videoBuffer)], { type: contentType }),
          `remix.${contentType === 'video/mp4' ? 'mp4' : 'webm'}`
        );

        const uploadResp = await fetch(parsedUpload.toString(), { method: 'POST', body: form });
        if (!uploadResp.ok) {
          throw new Error('Pinterest video file upload did not complete.');
        }

        res.json({
          ok: true,
          postId: regData.media_id,
          message: 'Video uploaded to Pinterest media library. Select a board in Pinterest to finish publishing.',
        });
        return;
      }

      if (provider === 'x') {
        if (contentType !== 'video/mp4') {
          res.status(400).json({
            error:
              'X requires an MP4 (H.264) video file for direct posting. Re-export with an MP4-capable browser or download and share manually.',
          });
          return;
        }

        const initResp = await fetch('https://api.x.com/2/media/upload/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${connection.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            media_type: 'video/mp4',
            total_bytes: videoBuffer.byteLength,
            media_category: 'tweet_video',
          }),
        });
        const initData = (await initResp.json()) as {
          data?: { id?: string };
          detail?: string;
          title?: string;
        };
        const mediaId = initData.data?.id;
        if (!initResp.ok || !mediaId) {
          throw new Error(initData.detail || initData.title || 'X media upload initialization failed.');
        }

        const appendForm = new FormData();
        appendForm.append('segment_index', '0');
        appendForm.append(
          'media',
          new Blob([new Uint8Array(videoBuffer)], { type: 'video/mp4' }),
          'remix.mp4'
        );

        const appendResp = await fetch(`https://api.x.com/2/media/upload/${mediaId}/append`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${connection.accessToken}` },
          body: appendForm,
        });
        if (!appendResp.ok) throw new Error('X video chunk upload failed.');

        const finResp = await fetch(`https://api.x.com/2/media/upload/${mediaId}/finalize`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${connection.accessToken}` },
        });
        if (!finResp.ok) throw new Error('X video finalization failed.');

        const tweetResp = await fetch('https://api.x.com/2/tweets', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${connection.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            text: caption.slice(0, 280),
            media: { media_ids: [mediaId] },
          }),
        });
        const tweetData = (await tweetResp.json()) as {
          data?: { id?: string };
          detail?: string;
        };
        if (!tweetResp.ok) {
          throw new Error(
            tweetData.detail ||
              'Video uploaded to X, but posting the tweet was rejected (media may still be processing).'
          );
        }

        res.json({
          ok: true,
          postId: tweetData.data?.id || mediaId,
          message: 'Remix posted to X.',
        });
        return;
      }

      // Instagram Reels API requires a publicly reachable HTTPS video URL.
      const rawPublicVideoUrl =
        typeof req.headers['x-remix-public-url'] === 'string'
          ? req.headers['x-remix-public-url']
          : '';
      const safePublicVideoUrl = sanitizeHttpsUrl(rawPublicVideoUrl);
      if (!safePublicVideoUrl) {
        res.status(400).json({
          error:
            'Instagram Reels publishing requires a publicly hosted HTTPS video URL. Download the exported clip and share it via the Instagram app or provide a public video URL.',
        });
        return;
      }

      const containerResp = await fetch(
        `https://graph.instagram.com/v21.0/${encodeURIComponent(connection.profile.id)}/media`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${connection.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            media_type: 'REELS',
            video_url: safePublicVideoUrl,
            caption: caption.slice(0, 2200),
          }),
        }
      );
      const containerData = (await containerResp.json()) as {
        id?: string;
        error?: { message?: string };
      };
      if (!containerResp.ok || !containerData.id) {
        throw new Error(containerData.error?.message || 'Instagram Reel container creation failed.');
      }

      const publishResp = await fetch(
        `https://graph.instagram.com/v21.0/${encodeURIComponent(connection.profile.id)}/media_publish`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${connection.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ creation_id: containerData.id }),
        }
      );
      const publishData = (await publishResp.json()) as {
        id?: string;
        error?: { message?: string };
      };
      if (!publishResp.ok) {
        throw new Error(publishData.error?.message || 'Instagram Reel publish failed.');
      }

      res.json({
        ok: true,
        postId: publishData.id || containerData.id,
        message: 'Remix Reel published to Instagram.',
      });
    } catch (err) {
      console.error(`Social publish error (${provider}):`, err);
      res.status(500).json({
        error: err instanceof Error ? err.message : `Unable to post video to ${provider}.`,
      });
    }
  }
);

function resolveStaticPage(filename: string): string {
  const isProd = process.env['NODE_ENV'] === 'production';
  const primary = path.resolve(isProd ? 'dist' : 'public', filename);
  if (fs.existsSync(primary)) return primary;
  return path.resolve(isProd ? 'public' : 'dist', filename);
}

app.get(['/privacy', '/privacy/'], (_req, res) => {
  res.type('html').sendFile(resolveStaticPage('privacy.html'));
});

app.get(['/terms', '/terms/'], (_req, res) => {
  res.type('html').sendFile(resolveStaticPage('terms.html'));
});

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    // HMR is disabled behind the Cloud Run proxy; serve a lightweight client shim
    // so CSS injection works identically without opening a doomed WebSocket.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
let lastInsertedStyle;
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.use('/api', (_req, res) => {
      res.status(404).json({ error: 'API route not found.' });
    });
    app.use('/auth', (_req, res) => {
      res.status(404).type('text/plain').send('Auth route not found.');
    });
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`RemixLab server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
