// Reconnects after a dropped connection keep trying while there is no internet, and show the "Connection lost"
// screen after a few misses instead of giving up silently.
jest.mock('../socket_base', () => ({
    init: jest.fn(),
    openNewConnection: jest.fn(),
    close: jest.fn(),
    send: jest.fn(),
    hasReadyState: jest.fn(() => true),
    reopenConnection: jest.fn(),
}));

const BinarySocket = require('../socket_base');
const NetworkMonitorBase = require('../network_monitor_base');

const flushPromises = () => new Promise(resolve => jest.requireActual('timers').setImmediate(resolve));

describe('NetworkMonitorBase reconnects', () => {
    const onConnectionError = jest.fn();

    beforeAll(() => {
        jest.useFakeTimers();
        NetworkMonitorBase.init({ onConnectionError }, jest.fn(), {});
    });

    afterAll(() => jest.useRealTimers());

    beforeEach(() => {
        jest.clearAllMocks();
        BinarySocket.hasReadyState.mockReturnValue(true);
    });

    const advance = async ms => {
        jest.advanceTimersByTime(ms);
        await flushPromises();
    };

    it('reopens a dropped connection and keeps trying, more slowly, while offline', async () => {
        BinarySocket.reopenConnection.mockResolvedValue(false);
        NetworkMonitorBase.wsEvent('close');

        await advance(5000);
        expect(BinarySocket.reopenConnection).toHaveBeenCalledTimes(1);
        await advance(5000);
        expect(BinarySocket.reopenConnection).toHaveBeenCalledTimes(2);
        expect(onConnectionError).not.toHaveBeenCalled();
        await advance(10000);
        expect(BinarySocket.reopenConnection).toHaveBeenCalledTimes(3);
        expect(onConnectionError).toHaveBeenCalledTimes(1);
        await advance(15000);
        expect(BinarySocket.reopenConnection).toHaveBeenCalledTimes(4);
        expect(onConnectionError).toHaveBeenCalledTimes(1);

        // Back online: the connection opens and the misses start over.
        BinarySocket.reopenConnection.mockResolvedValue(true);
        await advance(15000);
        NetworkMonitorBase.wsEvent('open');
        expect(BinarySocket.reopenConnection).toHaveBeenCalledTimes(5);
        await advance(60000);
        expect(BinarySocket.reopenConnection).toHaveBeenCalledTimes(5);
    });

    it('reconnects as soon as the page is shown again', async () => {
        BinarySocket.reopenConnection.mockResolvedValue(true);
        document.dispatchEvent(new Event('visibilitychange'));
        await advance(300);
        expect(BinarySocket.reopenConnection).toHaveBeenCalledTimes(1);
    });

    it('leaves an open connection alone', async () => {
        BinarySocket.hasReadyState.mockReturnValue(false);
        window.dispatchEvent(new Event('focus'));
        await advance(300);
        NetworkMonitorBase.wsEvent('close');
        await advance(5000);
        expect(BinarySocket.reopenConnection).not.toHaveBeenCalled();
        expect(BinarySocket.send).toHaveBeenCalledWith({ time: 1 });
    });
});
