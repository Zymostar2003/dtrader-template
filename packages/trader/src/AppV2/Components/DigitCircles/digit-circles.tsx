import clsx from 'clsx';

import { TRADE_TYPES } from '@deriv/shared';
import { observer } from '@deriv/stores';
import { Localize } from '@deriv-com/translations';

import { useTraderStore } from 'Stores/useTraderStores';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const RADIUS = 20;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
// A digit at 20% of the ticks fills its ring; the fair share (10%) fills half.
const FULL_RING_PCT = 20;

/** The last digit of a quote shown with pip_size decimals, or null without a tick. */
export const lastDigitOf = (quote?: number | null, pip_size?: number | string | null) => {
    if (typeof quote !== 'number' || !Number.isFinite(quote)) return null;
    const pip = Number(pip_size);
    const text = Number.isInteger(pip) && pip >= 0 ? quote.toFixed(pip) : String(quote);
    const digit = Number(text.slice(-1));
    return Number.isInteger(digit) ? digit : null;
};

/** Each digit's share of the counted ticks, in percent; empty until there are counts. */
export const digitPercentages = (digit_stats: number[] = []) => {
    const total = digit_stats.reduce((sum, n) => sum + (Number(n) || 0), 0);
    if (!total) return [];
    return DIGITS.map(digit => ((Number(digit_stats[digit]) || 0) * 100) / total);
};

// Replaces the line chart for digit trade types (Matches/Differs, Over/Under, Even/Odd): how often each last
// digit came up over the recent ticks, the most and least frequent marked, and a pointer on the latest digit.
const DigitCircles = observer(() => {
    const { contract_type, digit_stats, last_digit, tick_data } = useTraderStore();
    const percentages = digitPercentages(digit_stats);
    const has_stats = percentages.length === DIGITS.length;
    const max = has_stats ? Math.max(...percentages) : null;
    const min = has_stats ? Math.min(...percentages) : null;
    const is_flat = max === min;
    const current = lastDigitOf(tick_data?.quote, tick_data?.pip_size);
    const has_prediction = contract_type === TRADE_TYPES.MATCH_DIFF || contract_type === TRADE_TYPES.OVER_UNDER;
    const total = (digit_stats ?? []).reduce((sum, n) => sum + (Number(n) || 0), 0);

    return (
        <div className='digit-circles' data-testid='dt_digit_circles'>
            <div className='digit-circles__header'>
                <span className='digit-circles__title'>
                    <Localize i18n_default_text='Last digit stats' />
                </span>
                <span className='digit-circles__subtitle'>
                    {total ? (
                        <Localize i18n_default_text='Last {{total}} ticks' values={{ total }} />
                    ) : (
                        <Localize i18n_default_text='Collecting ticks…' />
                    )}
                </span>
            </div>
            <div className='digit-circles__grid'>
                {DIGITS.map(digit => {
                    const pct = has_stats ? percentages[digit] : null;
                    const is_max = !is_flat && pct === max;
                    const is_min = !is_flat && pct === min;
                    const is_current = digit === current;
                    const arc = pct === null ? 0 : Math.min(pct / FULL_RING_PCT, 1) * CIRCUMFERENCE;
                    return (
                        <div
                            key={digit}
                            className={clsx('digit-circles__item', {
                                'digit-circles__item--max': is_max,
                                'digit-circles__item--min': is_min,
                                'digit-circles__item--current': is_current,
                                'digit-circles__item--selected': has_prediction && digit === last_digit,
                            })}
                            data-testid={`dt_digit_circle_${digit}`}
                        >
                            <span className='digit-circles__pointer' aria-hidden />
                            <svg className='digit-circles__ring' viewBox='0 0 48 48' aria-hidden>
                                <circle className='digit-circles__track' cx='24' cy='24' r={RADIUS} />
                                <circle
                                    className='digit-circles__arc'
                                    cx='24'
                                    cy='24'
                                    r={RADIUS}
                                    strokeDasharray={`${arc} ${CIRCUMFERENCE}`}
                                    transform='rotate(-90 24 24)'
                                />
                            </svg>
                            <span className='digit-circles__digit'>{digit}</span>
                            <span className='digit-circles__pct'>{pct === null ? '–' : `${pct.toFixed(1)}%`}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
});

export default DigitCircles;
