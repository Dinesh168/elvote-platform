import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MultiSelect } from './MultiSelect';

const M = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const OPTS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `Booth ${i + 1}` }));
const spy = jest.fn();

function Host({ n }: { n: number }) {
  const [v, setV] = useState<string[]>([]);
  return (
    <SafeAreaProvider initialMetrics={M}>
      <MultiSelect label="Booths" placeholder="Pick" options={OPTS.slice(0, n)} values={v} onChange={(x) => { spy(x); setV(x); }}
        doneLabel={(k) => `Done ${k}`} allLabel="Select all" moreLabel={(k) => `+${k}`} />
    </SafeAreaProvider>
  );
}

/** spec trend-multi T1 (TC-TM2-6): ticking adds, never replaces — with and without the search box. */
describe('MultiSelect', () => {
  it.each([5, 12])('ticks several of %i options', async (n) => {
    spy.mockClear();
    await render(<Host n={n} />);
    await fireEvent.press(screen.getByRole('button', { name: /Booths/ }));
    await fireEvent.press(screen.getByLabelText('Booth 1'));
    await fireEvent.press(screen.getByLabelText('Booth 4'));
    await fireEvent.press(screen.getByLabelText('Booth 5'));
    expect(spy).toHaveBeenLastCalledWith(['1', '4', '5']);
  });
});
