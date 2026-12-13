import { TRADE_TYPES } from '@deriv/shared';
import { mockStore } from '@deriv/stores';
import { render, screen } from '@testing-library/react';

import ModulesProvider from 'Stores/Providers/modules-providers';

import TraderProviders from '../../../../trader-providers';
import DigitCircles, { digitPercentages, lastDigitOf } from '../digit-circles';

// 1000 ticks: digit 3 most frequent (130), digit 8 least (70), the rest 100.
const digit_stats = [100, 100, 100, 130, 100, 100, 100, 100, 70, 100];

const renderCircles = (trade: Record<string, unknown>) => {
    const store = mockStore({ modules: { trade: { digit_stats: [], tick_data: null, ...trade } } });
    return render(
        <TraderProviders store={store}>
            <ModulesProvider store={store}>
                <DigitCircles />
            </ModulesProvider>
        </TraderProviders>
    );
};

describe('DigitCircles', () => {
    it('shows each digit with its share of the ticks, marking the most and least frequent', () => {
        renderCircles({ digit_stats, contract_type: TRADE_TYPES.EVEN_ODD });
        expect(screen.getByText('Last 1000 ticks')).toBeInTheDocument();
        expect(screen.getByTestId('dt_digit_circle_3')).toHaveClass('digit-circles__item--max');
        expect(screen.getByTestId('dt_digit_circle_8')).toHaveClass('digit-circles__item--min');
        expect(screen.getByTestId('dt_digit_circle_3')).toHaveTextContent('13.0%');
        expect(screen.getByTestId('dt_digit_circle_8')).toHaveTextContent('7.0%');
        expect(screen.getByTestId('dt_digit_circle_0')).toHaveTextContent('10.0%');
    });

    it('points at the latest last digit and outlines the predicted digit', () => {
        renderCircles({
            digit_stats,
            contract_type: TRADE_TYPES.OVER_UNDER,
            last_digit: 7,
            tick_data: { quote: 405.6, pip_size: 2 },
        });
        // 405.6 shown with 2 decimals is 405.60: last digit 0.
        expect(screen.getByTestId('dt_digit_circle_0')).toHaveClass('digit-circles__item--current');
        expect(screen.getByTestId('dt_digit_circle_7')).toHaveClass('digit-circles__item--selected');
    });

    it('waits for ticks without marking any digit', () => {
        renderCircles({ contract_type: TRADE_TYPES.EVEN_ODD });
        expect(screen.getByText('Collecting ticks…')).toBeInTheDocument();
        expect(screen.getByTestId('dt_digit_circle_3')).not.toHaveClass('digit-circles__item--max');
    });

    it('reads the last digit with the pip size and the percentages from the counts', () => {
        expect(lastDigitOf(1234.5, 3)).toBe(0);
        expect(lastDigitOf(1234.567, 3)).toBe(7);
        expect(lastDigitOf(null, 2)).toBeNull();
        expect(digitPercentages([])).toEqual([]);
        expect(digitPercentages(digit_stats)[3]).toBeCloseTo(13);
    });
});
