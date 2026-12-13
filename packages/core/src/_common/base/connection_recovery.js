const { getUrlBase } = require('@deriv/shared');

/*
 * After "Connection lost", reloads the page once the internet is back, so the page never stays stuck on that
 * screen. Reloads are spaced out (30 s, then 1, 2 and 4 minutes) in case this site answers but Deriv's servers
 * don't; the spacing starts over once the page has stayed connected for a minute.
 */
const ConnectionRecovery = (() => {
    const POLL_MS = 5000;
    const FIRST_GAP_MS = 30 * 1000;
    const MAX_GAP_MS = 4 * 60 * 1000;
    const STEADY_MS = 60 * 1000;
    const STORAGE_KEY = 'dtrader_connection_reloads';

    let poll_timer = null;
    let steady_timer = null;

    const readReloads = () => {
        try {
            const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
            if (saved && typeof saved.at === 'number' && typeof saved.count === 'number') return saved;
        } catch (e) {
            // unreadable: treat as none
        }
        return { at: 0, count: 0 };
    };

    // Takes a reload unless the last one was too recent.
    const claimReload = (now = Date.now()) => {
        const { at, count } = readReloads();
        const gap = Math.min(FIRST_GAP_MS * 2 ** Math.max(count - 1, 0), MAX_GAP_MS);
        if (count > 0 && now - at < gap) return false;
        try {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ at: now, count: count + 1 }));
        } catch (e) {
            // storage unavailable: reload anyway
        }
        return true;
    };

    // Any answer from this site means the internet is back (the service worker doesn't cache this file).
    const isSiteReachable = async () => {
        try {
            await fetch(`${getUrlBase('/robots.txt')}?connection_check=${Date.now()}`, { cache: 'no-store' });
            return true;
        } catch (e) {
            return false;
        }
    };

    const stopWaiting = () => {
        clearTimeout(poll_timer);
        poll_timer = null;
    };

    // Starts the page over. Returns false when the last reload was too recent.
    const reloadPage = () => {
        if (!claimReload()) return false;
        stopWaiting();
        window.location.reload();
        return true;
    };

    // Checks every few seconds and reloads once this site answers.
    const reloadWhenBackOnline = () => {
        clearTimeout(steady_timer);
        if (poll_timer) return;
        const check = async () => {
            poll_timer = null;
            if (navigator.onLine !== false && (await isSiteReachable()) && reloadPage()) return;
            poll_timer = setTimeout(check, POLL_MS);
        };
        poll_timer = setTimeout(check, POLL_MS);
    };

    // Connected: once that lasts a minute, the next outage may reload straight away again.
    const markConnected = () => {
        clearTimeout(steady_timer);
        steady_timer = setTimeout(() => {
            try {
                sessionStorage.removeItem(STORAGE_KEY);
            } catch (e) {
                // nothing to clear
            }
        }, STEADY_MS);
    };

    return { claimReload, isSiteReachable, markConnected, reloadPage, reloadWhenBackOnline, stopWaiting };
})();

module.exports = ConnectionRecovery;
