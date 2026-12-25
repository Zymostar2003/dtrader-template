// [AI]
// eslint-disable-next-line import/no-relative-packages
import config_data from '../../../../../../brand.config.json';
import { getApiV4BaseUrl, getAppId, getAuthBaseUrl, getSignupUrl, isProduction } from '../brand';

describe('isProduction', () => {
    const original_window_location = { ...window.location };
    const setHostname = (hostname: string) =>
        Object.defineProperty(window, 'location', {
            value: { ...original_window_location, hostname },
            configurable: true,
            writable: true,
        });

    afterEach(() => {
        Object.defineProperty(window, 'location', {
            value: { ...original_window_location },
            configurable: true,
            writable: true,
        });
    });

    it('is true on the production hostname', () => {
        setHostname(config_data.brand_hostname.production);
        expect(isProduction()).toBe(true);
    });

    it('is true on the production aliases, which then use the production servers and App ID', () => {
        // The Deltaprime bot shows this platform in a frame from dtrader.profits.co.ke.
        expect(config_data.brand_hostname.production_aliases).toContain('dtrader.profits.co.ke');
        config_data.brand_hostname.production_aliases.forEach(hostname => {
            setHostname(hostname);
            expect(isProduction()).toBe(true);
            expect(getAppId()).toBe(config_data.app_id.production);
            expect(getApiV4BaseUrl()).toBe(config_data.derivws.production);
            expect(getAuthBaseUrl()).toBe(config_data.auth.production);
        });
    });

    it('is false on the staging hostname and on any other hostname', () => {
        [
            config_data.brand_hostname.staging,
            'localhost',
            'profits.co.ke',
            'www.profits.co.ke',
            'dtrader.profits.co.ke.example.com',
        ].forEach(hostname => {
            setHostname(hostname);
            expect(isProduction()).toBe(false);
        });
        expect(getApiV4BaseUrl()).toBe(config_data.derivws.staging);
    });
});

describe('getSignupUrl', () => {
    const original_window_location = { ...window.location };
    const setHostname = (hostname: string) =>
        Object.defineProperty(window, 'location', {
            value: { ...original_window_location, hostname },
            configurable: true,
            writable: true,
        });

    afterEach(() => {
        Object.defineProperty(window, 'location', {
            value: { ...original_window_location },
            configurable: true,
            writable: true,
        });
    });

    it('sends every Sign up and Create free account on the live hosts to the affiliate link', () => {
        [config_data.brand_hostname.production, ...config_data.brand_hostname.production_aliases].forEach(hostname => {
            setHostname(hostname);
            expect(getSignupUrl()).toBe('https://t.deriv.link?t=ZMA2XTB4N2ML');
        });
    });

    it("keeps Deriv's staging sign-up on staging, which uses Deriv's staging servers", () => {
        setHostname(config_data.brand_hostname.staging);
        expect(getSignupUrl()).toBe(config_data.signup_url.staging);
    });
});
// [/AI]
