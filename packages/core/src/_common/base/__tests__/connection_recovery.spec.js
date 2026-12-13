jest.mock('@deriv/shared', () => ({ getUrlBase: path => path }));

const ConnectionRecovery = require('../connection_recovery');

const flushPromises = () => new Promise(resolve => jest.requireActual('timers').setImmediate(resolve));

describe('ConnectionRecovery', () => {
    const reload = jest.fn();
    const original_location = window.location;

    beforeAll(() => {
        Object.defineProperty(window, 'location', { configurable: true, value: { ...original_location, reload } });
    });

    afterAll(() => {
        Object.defineProperty(window, 'location', { configurable: true, value: original_location });
    });

    beforeEach(() => {
        jest.useFakeTimers();
        sessionStorage.clear();
        reload.mockClear();
        global.fetch = jest.fn();
        ConnectionRecovery.stopWaiting();
    });

    afterEach(() => jest.useRealTimers());

    it('spaces reloads out more each time', () => {
        const t0 = 1_000_000;
        expect(ConnectionRecovery.claimReload(t0)).toBe(true);
        expect(ConnectionRecovery.claimReload(t0 + 29_000)).toBe(false);
        expect(ConnectionRecovery.claimReload(t0 + 30_000)).toBe(true);
        expect(ConnectionRecovery.claimReload(t0 + 30_000 + 59_000)).toBe(false);
        expect(ConnectionRecovery.claimReload(t0 + 30_000 + 60_000)).toBe(true);
    });

    it('reloads once this site answers again, and not before', async () => {
        global.fetch.mockRejectedValue(new TypeError('Failed to fetch'));
        ConnectionRecovery.reloadWhenBackOnline();

        jest.advanceTimersByTime(5000);
        await flushPromises();
        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(global.fetch.mock.calls[0][0]).toMatch(/^\/robots\.txt\?connection_check=\d+$/);
        expect(global.fetch.mock.calls[0][1]).toEqual({ cache: 'no-store' });
        expect(reload).not.toHaveBeenCalled();

        global.fetch.mockResolvedValue({ ok: true });
        jest.advanceTimersByTime(5000);
        await flushPromises();
        expect(reload).toHaveBeenCalledTimes(1);

        jest.advanceTimersByTime(60000);
        await flushPromises();
        expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it('lets the next outage reload straight away once the page stayed connected', () => {
        expect(ConnectionRecovery.reloadPage()).toBe(true);
        expect(ConnectionRecovery.reloadPage()).toBe(false);
        ConnectionRecovery.markConnected();
        jest.advanceTimersByTime(60000);
        expect(ConnectionRecovery.reloadPage()).toBe(true);
    });
});
