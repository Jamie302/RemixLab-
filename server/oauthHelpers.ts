import crypto from 'node:crypto';

export type SocialProvider = 'tiktok' | 'instagram' | 'pinterest' | 'x';

export const SOCIAL_PROVIDERS: SocialProvider[] = ['instagram', 'tiktok', 'pinterest', 'x'];

export function isSocialProvider(value: string | undefined): value is SocialProvider {
  return Boolean(value && (SOCIAL_PROVIDERS as string[]).includes(value));
}

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 5000;

export interface PendingStateEntry {
  provider: SocialProvider;
  nonceHash: string;
  codeVerifier: string;
  expiresAt: number;
}

export interface SocialProfile {
  id: string;
  displayName: string;
  username?: string;
  avatarUrl?: string;
}

export interface ProviderConnection {
  accessToken: string;
  refreshToken?: string;
  profile: SocialProfile;
  connectedAt: number;
}

export interface SessionEntry {
  providers: Partial<Record<SocialProvider, ProviderConnection>>;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __remixlabOAuthPendingStatesV2?: Map<string, PendingStateEntry>;
  __remixlabOAuthSessionsV2?: Map<string, SessionEntry>;
};

const pendingStates = (globalStore.__remixlabOAuthPendingStatesV2 ??= new Map());
const sessions = (globalStore.__remixlabOAuthSessionsV2 ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  try {
    return new URL(getAppUrl()).origin;
  } catch {
    return '';
  }
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  return Boolean(originHeader && originHeader === getExpectedOrigin());
}

export function getRedirectUri(provider: SocialProvider): string {
  return `${getAppUrl()}/auth/callback/${provider}`;
}

export function sanitizeHttpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function base64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function createOAuthState(provider: SocialProvider): {
  state: string;
  nonce: string;
  codeChallenge: string;
} {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const codeVerifier = base64Url(crypto.randomBytes(32));
  const codeChallenge = base64Url(crypto.createHash('sha256').update(codeVerifier, 'ascii').digest());

  pendingStates.set(state, {
    provider,
    nonceHash: sha256Hex(nonce),
    codeVerifier,
    expiresAt: now + STATE_TTL_MS,
  });

  return { state, nonce, codeChallenge };
}

export function consumeOAuthState(
  expectedProvider: SocialProvider,
  incomingState: string | undefined,
  cookieNonce: string | undefined
): PendingStateEntry | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState); // Single-use CSRF defense
  if (entry.expiresAt <= Date.now()) return null;
  if (entry.provider !== expectedProvider) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const matched =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);

  return matched ? entry : null;
}

export function getSession(sessionId: string | undefined): SessionEntry | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function saveProviderConnection(
  sessionId: string,
  provider: SocialProvider,
  connection: Omit<ProviderConnection, 'connectedAt'>
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }

  const existing = sessions.get(sessionId) ?? { providers: {}, expiresAt: now + SESSION_TTL_MS };
  existing.providers[provider] = {
    ...connection,
    connectedAt: now,
  };
  existing.expiresAt = now + SESSION_TTL_MS;
  sessions.set(sessionId, existing);
}

export function deleteProviderConnection(
  sessionId: string | undefined,
  provider: SocialProvider
): boolean {
  if (!sessionId) return false;
  const entry = getSession(sessionId);
  if (!entry) return false;
  delete entry.providers[provider];
  if (Object.keys(entry.providers).length === 0) {
    sessions.delete(sessionId);
    return true;
  }
  return false;
}

export function deleteAllSessions(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(
  provider: SocialProvider,
  success: boolean,
  errorMessage?: string
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider }
    : {
        type: 'OAUTH_AUTH_ERROR',
        provider,
        error: errorMessage || 'Authentication failed',
      };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Account linked securely. This window will close automatically.'
    : 'Could not complete account linking. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>RemixLab OAuth Callback</title>
    <style>
      body { font-family: system-ui, sans-serif; background: #090a0e; color: #f4f5f7; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; text-align: center; }
      p { font-size: 14px; color: #a1a7b8; }
    </style>
  </head>
  <body>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
