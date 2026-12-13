import { isEmbedded, notifyEmbedBalance, onEmbedTheme } from '../login';

type TEmbedWindow = Window & { __dtraderEmbed?: { parentOrigin?: string; dark?: boolean } };
const SITE = 'https://www.profits.co.ke';

const post = (data: object, origin = SITE, source: unknown = window.parent) =>
    window.dispatchEvent(new MessageEvent('message', { data, origin, source: source as Window }));

describe('DTrader shown inside the bot', () => {
    afterEach(() => delete (window as TEmbedWindow).__dtraderEmbed);

    it('does nothing when not embedded', () => {
        const apply = jest.fn();
        expect(isEmbedded()).toBe(false);
        onEmbedTheme(apply)();
        post({ type: 'dtrader:theme', dark: true });
        expect(apply).not.toHaveBeenCalled();
    });

    it("follows the site's theme: the one sent with the session, then changes", () => {
        (window as TEmbedWindow).__dtraderEmbed = { parentOrigin: SITE, dark: true };
        const apply = jest.fn();
        const stop = onEmbedTheme(apply);
        expect(apply).toHaveBeenLastCalledWith(true);
        post({ type: 'dtrader:theme', dark: false });
        expect(apply).toHaveBeenLastCalledWith(false);
        // Not from the site, or not a theme: ignored.
        post({ type: 'dtrader:theme', dark: true }, 'https://evil.example.com');
        post({ type: 'dtrader:theme', dark: 'yes' });
        expect(apply).toHaveBeenCalledTimes(2);
        stop();
        post({ type: 'dtrader:theme', dark: true });
        expect(apply).toHaveBeenCalledTimes(2);
    });

    it('sends balance updates only to the site', () => {
        const spy = jest.spyOn(window.parent, 'postMessage');
        notifyEmbedBalance('DOT1', 10);
        expect(spy).not.toHaveBeenCalled();
        spy.mockRestore();
    });
});
