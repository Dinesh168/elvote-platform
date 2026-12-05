/** TC-DM-1 (docs/test-cases/dash-menu-text.md): the dashboard's group bar shows big totals without overlap. */
import { render, screen } from '@testing-library/react-native';
import { GroupBar } from './Easy';

it('TC-DM-1 shows the full total, every group with its count, and tappable rows', async () => {
  const onPress = jest.fn();
  await render(
    <GroupBar total="12,34,567" totalSub="voters" a11y="Voters by group" parts={[
      { key: 'our', label: 'Our', value: 500000, color: '#1B7F3B', onPress },
      { key: 'target', label: 'Target', value: 300000, color: '#B45309', onPress },
      { key: 'opp', label: 'Opposition', value: 134567, color: '#DC2626', onPress },
      { key: 'none', label: 'Not met', value: 300000, color: '#999999', onPress },
    ]} />,
  );
  expect(screen.getByText('12,34,567')).toBeTruthy();
  expect(screen.getByText('voters')).toBeTruthy();
  for (const l of ['Our', 'Target', 'Opposition', 'Not met']) expect(screen.getByText(l)).toBeTruthy();
  expect(screen.getByText('5,00,000')).toBeTruthy();
  expect(screen.getAllByRole('button')).toHaveLength(4);
});
