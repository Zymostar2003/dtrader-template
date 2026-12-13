import ConnectionRecovery from '_common/base/connection_recovery';
import BinarySocketGeneral from '../socket-general';

jest.mock('@deriv/shared', () => ({
    getPropertyValue: jest.fn(),
    getSocketURL: jest.fn(),
    mapErrorMessage: jest.fn(),
}));
jest.mock('_common/base/connection_recovery', () => ({
    reloadWhenBackOnline: jest.fn(),
    reloadPage: jest.fn(),
    stopWaiting: jest.fn(),
    markConnected: jest.fn(),
}));
jest.mock('_common/base/server_time', () => ({ init: jest.fn(), get: jest.fn() }));
jest.mock('_common/base/socket_base', () => ({}));
jest.mock('../oauth', () => ({ clearTokens: jest.fn(), generateOAuthURL: jest.fn() }));
jest.mock('../ws-methods', () => ({}));

describe('BinarySocketGeneral after the connection is lost', () => {
    let common;
    let handlers;

    beforeEach(() => {
        jest.useFakeTimers();
        jest.clearAllMocks();
        common = { setError: jest.fn(), setIsSocketOpened: jest.fn(), setServerTime: jest.fn() };
        handlers = BinarySocketGeneral.init({ client: {}, common });
    });

    afterEach(() => jest.useRealTimers());

    it('says the page reconnects by itself and waits for the internet', () => {
        handlers.onConnectionError();
        expect(common.setError).toHaveBeenCalledWith(true, {
            message: 'Connection lost. This page reconnects by itself once your internet is back.',
        });
        expect(ConnectionRecovery.reloadWhenBackOnline).toHaveBeenCalled();
    });

    it('starts the page over once a connection opens again', () => {
        ConnectionRecovery.reloadPage.mockReturnValue(true);
        handlers.onConnectionError();
        handlers.onOpen(true);
        expect(ConnectionRecovery.reloadPage).toHaveBeenCalled();
        expect(common.setIsSocketOpened).not.toHaveBeenCalled();
    });

    it('takes the error screen away when it has just reloaded', () => {
        ConnectionRecovery.reloadPage.mockReturnValue(false);
        handlers.onConnectionError();
        handlers.onOpen(true);
        expect(common.setError).toHaveBeenLastCalledWith(false, null);
        expect(ConnectionRecovery.stopWaiting).toHaveBeenCalled();
        expect(common.setIsSocketOpened).toHaveBeenCalledWith(true);

        // Later reconnects are ordinary ones.
        ConnectionRecovery.reloadPage.mockClear();
        handlers.onOpen(true);
        expect(ConnectionRecovery.reloadPage).not.toHaveBeenCalled();
    });
});
