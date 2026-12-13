import { getAuthBaseUrl, getOAuthAppId, getOAuthClientId, getOAuthRedirectUri, getSignupUrl } from '../brand';

// ---------------------------------------------------------------------------
// PKCE helpers (duplicated here to avoid circular dependency with core)
// ---------------------------------------------------------------------------

const generateCodeVerifier = (): string => {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return btoa(String.fromCharCode(...array))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
};

const generateCodeChallenge = async (verifier: string): Promise<string> => {
    const encoder = new TextEncoder();
    const data = encoder.encode(verifier);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return btoa(String.fromCharCode(...new Uint8Array(digest)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
};

const PKCE_VERIFIER_KEY = 'oauth_code_verifier';
const PKCE_EXPIRY_KEY = 'oauth_code_verifier_timestamp';

const storePKCEVerifier = (verifier: string): void => {
    sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
    sessionStorage.setItem(PKCE_EXPIRY_KEY, String(Date.now()));
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

type TEmbedWindow = Window & { __dtraderEmbed?: { parentOrigin?: string; dark?: boolean } };

/** The framing site's origin when DTrader is shown inside an allowed site (see core/src/index.html), else ''. */
export const getEmbedParentOrigin = (): string =>
    (typeof window !== 'undefined' && (window as TEmbedWindow).__dtraderEmbed?.parentOrigin) || '';

/** Framed inside an allowed site: passes it the account's new balance, which its own header shows. */
export const notifyEmbedBalance = (account_id: string, balance: number): void => {
    const origin = getEmbedParentOrigin();
    if (!origin || window.parent === window || !account_id || !Number.isFinite(balance)) return;
    window.parent.postMessage({ type: 'dtrader:balance', account_id, balance }, origin);
};

/**
 * Framed inside an allowed site: follows its light/dark theme, the one it had when DTrader opened (sent with the
 * session) and every change after ('dtrader:theme'). Returns a function that stops listening.
 */
export const onEmbedTheme = (apply: (is_dark: boolean) => void): (() => void) => {
    const origin = getEmbedParentOrigin();
    if (!origin) return () => undefined;
    const initial = (window as TEmbedWindow).__dtraderEmbed?.dark;
    if (typeof initial === 'boolean') apply(initial);
    const onMessage = (event: MessageEvent) => {
        if (event.source !== window.parent || event.origin !== origin) return;
        const data = event.data ?? {};
        if (data.type === 'dtrader:theme' && typeof data.dark === 'boolean') apply(data.dark);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
};

/** Shown inside an allowed site (e.g. the bot's DTrader tab): that site's own header shows the account. */
export const isEmbedded = (): boolean => !!getEmbedParentOrigin();

/**
 * Framed inside an allowed site, which owns the login: hands it Log in / Log out and returns true.
 * Otherwise returns false and DTrader does it itself.
 */
export const notifyEmbedParent = (type: 'dtrader:login' | 'dtrader:logout'): boolean => {
    const origin = getEmbedParentOrigin();
    if (!origin || window.parent === window) return false;
    window.parent.postMessage({ type }, origin);
    return true;
};

/**
 * Redirects to the OAuth2 authorize endpoint using PKCE.
 * Uses window.location.replace() so the authorize URL does not appear
 * in browser history (prevents back-button returning to a broken state).
 */
export const redirectToLogin = async (_language?: string): Promise<void> => {
    // Inside the framing site: its own login, never Deriv's page inside the frame.
    if (notifyEmbedParent('dtrader:login')) return;
    const verifier = generateCodeVerifier();
    const challenge = await generateCodeChallenge(verifier);
    storePKCEVerifier(verifier);

    const csrf_token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    sessionStorage.setItem('oauth_csrf_token', csrf_token);

    const params = new URLSearchParams({
        response_type: 'code',
        client_id: getOAuthClientId(),
        redirect_uri: getOAuthRedirectUri(),
        scope: 'trade',
        state: csrf_token,
        code_challenge: challenge,
        code_challenge_method: 'S256',
    });
    const oauth_app_id = getOAuthAppId();
    if (oauth_app_id) params.set('app_id', oauth_app_id);

    const auth_url = `${getAuthBaseUrl()}/oauth2/auth?${params}`;
    window.location.replace(auth_url);
};

export const redirectToSignUp = (_language?: string): void => {
    const signup_url = getSignupUrl();
    if (signup_url) window.open(signup_url, '_blank', 'noopener,noreferrer');
};
