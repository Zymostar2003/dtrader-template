// Reconnecting an account's socket: one-time addresses (OTP URLs) work only once, so each reconnect needs a fresh one.
jest.mock('@deriv/deriv-api/dist/DerivAPIBasic', () =>
    jest.fn().mockImplementation(() => {
        const stream = () => ({ subscribe: jest.fn() });
        return { onOpen: stream, onMessage: stream, onClose: stream, send: jest.fn(), blockRequest: jest.fn() };
    })
);
jest.mock('../socket_cache', () => ({}));
jest.mock('../api_middleware', () => jest.fn());

describe('BinarySocketBase.reopenConnection', () => {
    let BinarySocket;
    let sockets;

    beforeEach(() => {
        jest.resetModules();
        sockets = [];
        global.WebSocket = jest.fn().mockImplementation(url => {
            const socket = { url, readyState: 0, addEventListener: jest.fn(), close: jest.fn() };
            sockets.push(socket);
            return socket;
        });
        BinarySocket = require('../socket_base');
        BinarySocket.init({ options: { wsEvent: jest.fn() }, client: {} });
    });

    const openAccountSocket = () => {
        BinarySocket.setWSUrl('wss://example.test/ws/real?otp=first');
        BinarySocket.openNewConnection();
        expect(sockets).toHaveLength(1);
        sockets[0].readyState = 3; // the connection dropped
    };

    it('reconnects an account socket on a fresh one-time address', async () => {
        openAccountSocket();
        const refresher = jest.fn().mockResolvedValue('wss://example.test/ws/real?otp=second');
        BinarySocket.setWSUrlRefresher(refresher);

        await expect(BinarySocket.reopenConnection()).resolves.toBe(true);

        expect(refresher).toHaveBeenCalledTimes(1);
        expect(sockets).toHaveLength(2);
        expect(sockets[1].url).toBe('wss://example.test/ws/real?otp=second');
        expect(BinarySocket.getWSUrl()).toBe('wss://example.test/ws/real?otp=second');
    });

    it('opens nothing and reports it while the fresh address cannot be fetched', async () => {
        openAccountSocket();
        BinarySocket.setWSUrlRefresher(jest.fn().mockRejectedValue(new TypeError('Failed to fetch')));

        await expect(BinarySocket.reopenConnection()).resolves.toBe(false);
        expect(sockets).toHaveLength(1);
    });

    it('leaves the connection to an account switch or logout that happened meanwhile', async () => {
        openAccountSocket();
        BinarySocket.setWSUrlRefresher(async () => {
            BinarySocket.setWSUrl('wss://example.test/ws/demo?otp=switched');
            return 'wss://example.test/ws/real?otp=second';
        });

        await expect(BinarySocket.reopenConnection()).resolves.toBe(true);
        expect(sockets).toHaveLength(1);
        expect(BinarySocket.getWSUrl()).toBe('wss://example.test/ws/demo?otp=switched');
    });

    it('makes one attempt at a time', async () => {
        openAccountSocket();
        const refresher = jest.fn().mockResolvedValue('wss://example.test/ws/real?otp=second');
        BinarySocket.setWSUrlRefresher(refresher);

        await Promise.all([BinarySocket.reopenConnection(), BinarySocket.reopenConnection()]);
        expect(refresher).toHaveBeenCalledTimes(1);
        expect(sockets).toHaveLength(2);
    });

    it('reopens the public socket on its own address', async () => {
        BinarySocket.openNewConnection();
        sockets[0].readyState = 3;
        const refresher = jest.fn();
        BinarySocket.setWSUrlRefresher(refresher);

        await expect(BinarySocket.reopenConnection()).resolves.toBe(true);
        expect(refresher).not.toHaveBeenCalled();
        expect(sockets[1].url).toBe(sockets[0].url);
    });
});
