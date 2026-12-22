import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';
import { STORAGE_KEY } from './sessionStorage';
import { THEME_STORAGE_KEY } from './theme';
import { IS_BANNED, IS_PICKED } from './constants';

function mockMatchMedia(matchesDark) {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: query === '(prefers-color-scheme: dark)' ? matchesDark : false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

beforeEach(() => {
  window.sessionStorage.clear();
  mockMatchMedia(false);
});

test('reach indicator renders with initial value', () => {
  const { container } = render(<App />);
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator).toBeInTheDocument();
  expect(indicator).toHaveTextContent('Reach: 0 / 21+');
  expect(indicator).toHaveTextContent('Below target');
});

test('reach indicator is red when reach is below required', () => {
  const { container } = render(<App />);
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator).toHaveStyle({ color: '#b66969' });
  expect(indicator).toHaveTextContent('Below target');
});

test('reach indicator turns green when reach meets required', () => {
  const { container } = render(<App />);
  // Pick enough factions to meet the 4-player threshold of 21
  // marquise(10) + duchy(8) + hundreds(9) = 27 >= 21
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="duchy"]'));
  fireEvent.click(container.querySelector('[data-cy="hundreds"]'));
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator).toHaveStyle({ color: '#4da251' });
  expect(indicator).toHaveTextContent('OK');
});

test('pick mode: clicking a faction adds its reach to the total', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator).toHaveTextContent('Reach: 10 / 21+');
  expect(indicator).toHaveTextContent('Below target');
});

test('ban mode: clicking a faction bans it without adding reach', () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /^ban$/i }));
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator).toHaveTextContent('Reach: 0 / 21+');
  expect(indicator).toHaveTextContent('Below target');
});

test('ban mode: can ban a faction grayed out as unavailable', () => {
  const { container } = render(<App />);
  // Fill all 4 player slots so remaining factions are IS_NOT_AVAILABLE
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="duchy"]'));
  fireEvent.click(container.querySelector('[data-cy="hundreds"]'));
  fireEvent.click(container.querySelector('[data-cy="eyrie"]'));

  const alliance = container.querySelector('[data-cy="alliance"]');
  expect(alliance).toBeDisabled();
  const disabledWidth = parseFloat(window.getComputedStyle(alliance).width);
  expect(alliance).toHaveStyle({ opacity: '50%' });

  fireEvent.click(screen.getByRole('button', { name: /^ban$/i }));
  expect(alliance).not.toBeDisabled();
  // Ban mode restores full size/opacity so unavailable fabs look clickable
  expect(alliance).toHaveStyle({ opacity: '100%' });
  expect(parseFloat(window.getComputedStyle(alliance).width)).toBeGreaterThan(disabledWidth);

  fireEvent.click(alliance);
  expect(alliance).not.toBeDisabled();
  expect(alliance.querySelector('[data-testid="NotInterestedOutlinedIcon"]')).toBeInTheDocument();
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 34 / 21+');
});

test('defaults to 4 players and offers standard player counts only', () => {
  const { container } = render(<App />);
  expect(screen.getByRole('button', { name: /^4 players$/i })).toHaveAttribute('aria-pressed', 'true');
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 21+');
  expect(screen.queryByLabelText('Bots')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^1 player$/i })).not.toBeInTheDocument();
  for (const count of [2, 3, 4, 5, 6]) {
    expect(screen.getByRole('button', { name: new RegExp(`^${count} players$`, 'i') })).toBeInTheDocument();
  }
});

test('reset button clears picked factions and returns reach to 0', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 10 / 21+');
  fireEvent.click(screen.getByRole('button', { name: /reset/i }));
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator).toHaveTextContent('Reach: 0 / 21+');
  expect(indicator).toHaveTextContent('Below target');
});

test('faction buttons expose accessible names', () => {
  render(<App />);
  expect(screen.getByRole('button', { name: 'Marquise' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Eyrie' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Duchy' })).toBeInTheDocument();
});

test('reach indicator has aria-live for status changes', () => {
  const { container } = render(<App />);
  const indicator = container.querySelector('[data-cy="reach-indicator"]');
  expect(indicator).toHaveAttribute('aria-live', 'polite');
});

test('footer shows player counts only (no disclaimer line)', () => {
  const { container, queryByLabelText, queryByText } = render(<App />);
  expect(container.querySelector('[data-cy="disclaimer"]')).not.toBeInTheDocument();
  expect(queryByText(/Unofficial fan tool/)).not.toBeInTheDocument();
  expect(queryByLabelText('Players')).toBeInTheDocument();
  expect(queryByLabelText('Bots')).not.toBeInTheDocument();
});

test('vagabond2 stays unavailable until vagabond1 is picked', () => {
  const { container } = render(<App />);
  const vagabond2 = container.querySelector('[data-cy="vagabond2"]');
  expect(vagabond2).toBeDisabled();

  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="vagabond1"]'));
  expect(container.querySelector('[data-cy="vagabond1"]')).not.toBeDisabled();
  expect(container.querySelector('[data-cy="vagabond2"]')).not.toBeDisabled();

  fireEvent.click(container.querySelector('[data-cy="vagabond2"]'));
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 17 / 21+');
});

test('picking a vagabond makes knaves unavailable', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="vagabond1"]'));

  const knaves = container.querySelector('[data-cy="knaves"]');
  expect(knaves).toBeDisabled();
});

test('picking knaves makes both vagabonds unavailable', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="knaves"]'));

  expect(container.querySelector('[data-cy="vagabond1"]')).toBeDisabled();
  expect(container.querySelector('[data-cy="vagabond2"]')).toBeDisabled();
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 4 / 21+');
});

test('Homeland factions contribute their catalog reach', () => {
  const { container } = render(<App />);
  // lilypad(7) + twilight(4) + knaves(4) = 15
  fireEvent.click(container.querySelector('[data-cy="lilypad"]'));
  fireEvent.click(container.querySelector('[data-cy="twilight"]'));
  fireEvent.click(container.querySelector('[data-cy="knaves"]'));
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 15 / 21+');
});

test('sessionStorage restores picks, bans, mode, and player count', () => {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
    selectedValue: 'player3',
    isBanMode: true,
    factionStatuses: {
      marquise: IS_PICKED,
      alliance: IS_BANNED,
    },
    playerAssignments: {
      marquise: 2,
    },
  }));

  const { container } = render(<App />);
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 10 / 18+');
  expect(screen.getByRole('button', { name: /^ban$/i })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: /^3 players$/i })).toHaveAttribute('aria-pressed', 'true');
  expect(container.querySelector('[data-cy="player-badge-marquise"]')).toHaveTextContent('2');
  expect(container.querySelector('[data-cy="alliance"]')
    .querySelector('[data-testid="NotInterestedOutlinedIcon"]')).toBeInTheDocument();
});

test('reset clears persisted faction picks and bans', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="duchy"]'));
  fireEvent.click(screen.getByRole('button', { name: /^ban$/i }));
  fireEvent.click(container.querySelector('[data-cy="alliance"]'));

  const before = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY));
  expect(before.factionStatuses.marquise).toBe(IS_PICKED);
  expect(before.factionStatuses.alliance).toBe(IS_BANNED);
  expect(before.playerAssignments.marquise).toBe(1);
  expect(before.playerAssignments.duchy).toBe(2);
  expect(before.lockedFactions.marquise).toBe(true);
  expect(before.lockedFactions.duchy).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: /reset/i }));
  expect(container.querySelector('[data-cy="reach-indicator"]')).toHaveTextContent('Reach: 0 / 21+');

  const after = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY));
  expect(after.factionStatuses).toEqual({});
  expect(after.playerAssignments).toEqual({});
  expect(after.lockedFactions).toEqual({});
  expect(after.isBanMode).toBe(true);
});

test('picked factions get player bubbles starting from player 1', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="duchy"]'));

  expect(container.querySelector('[data-cy="player-badge-marquise"]')).toHaveTextContent('1');
  expect(container.querySelector('[data-cy="player-badge-duchy"]')).toHaveTextContent('2');
  expect(container.querySelector('[data-cy="player-badge-marquise"]')).toHaveAttribute('data-locked', 'true');
  expect(container.querySelector('[data-cy="player-badge-duchy"]')).toHaveAttribute('data-locked', 'true');
});

test('clicking a player bubble cycles and swaps player numbers', () => {
  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="duchy"]'));

  fireEvent.click(container.querySelector('[data-cy="player-badge-marquise"]'));
  expect(container.querySelector('[data-cy="player-badge-marquise"]')).toHaveTextContent('2');
  expect(container.querySelector('[data-cy="player-badge-duchy"]')).toHaveTextContent('1');
});

test('random complete fills up to max players while respecting bans', () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /^ban$/i }));
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(screen.getByRole('button', { name: /^pick$/i }));

  fireEvent.click(screen.getByRole('button', { name: /random complete picks/i }));

  expect(container.querySelector('[data-cy="marquise"]')
    .querySelector('[data-testid="NotInterestedOutlinedIcon"]')).toBeInTheDocument();
  expect(container.querySelectorAll('[data-testid="CheckCircleOutlineIcon"]').length).toBe(4);
});

test('random complete rerolls only unlocked picks', () => {
  const randomSpy = vi.spyOn(Math, 'random')
    .mockReturnValueOnce(0)
    .mockReturnValueOnce(0)
    .mockReturnValueOnce(0)
    .mockReturnValueOnce(0.999)
    .mockReturnValueOnce(0.999)
    .mockReturnValueOnce(0.999);

  const { container } = render(<App />);
  fireEvent.click(container.querySelector('[data-cy="marquise"]'));

  fireEvent.click(screen.getByRole('button', { name: /random complete picks/i }));
  const firstRandomPicked = Array.from(container.querySelectorAll('[data-testid="CheckCircleOutlineIcon"]'))
    .map((icon) => icon.closest('[data-cy]')?.getAttribute('data-cy'))
    .filter((name) => name && name !== 'marquise');

  fireEvent.click(screen.getByRole('button', { name: /random complete picks/i }));
  const secondRandomPicked = Array.from(container.querySelectorAll('[data-testid="CheckCircleOutlineIcon"]'))
    .map((icon) => icon.closest('[data-cy]')?.getAttribute('data-cy'))
    .filter((name) => name && name !== 'marquise');

  expect(container.querySelector('[data-cy="marquise"]')
    .querySelector('[data-testid="CheckCircleOutlineIcon"]')).toBeInTheDocument();
  expect(container.querySelector('[data-cy="player-badge-marquise"]')).toHaveAttribute('data-locked', 'true');
  expect(firstRandomPicked.length).toBe(3);
  expect(secondRandomPicked.length).toBe(3);
  expect(secondRandomPicked.join('|')).not.toBe(firstRandomPicked.join('|'));

  randomSpy.mockRestore();
});

test('random complete stops when no reach-valid picks remain', () => {
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /^6 players$/i }));
  fireEvent.click(screen.getByRole('button', { name: /^ban$/i }));

  fireEvent.click(container.querySelector('[data-cy="marquise"]'));
  fireEvent.click(container.querySelector('[data-cy="hundreds"]'));
  fireEvent.click(container.querySelector('[data-cy="duchy"]'));
  fireEvent.click(container.querySelector('[data-cy="keepers"]'));
  fireEvent.click(container.querySelector('[data-cy="lilypad"]'));
  fireEvent.click(container.querySelector('[data-cy="eyrie"]'));

  fireEvent.click(screen.getByRole('button', { name: /^pick$/i }));
  fireEvent.click(screen.getByRole('button', { name: /random complete picks/i }));

  expect(container.querySelectorAll('[data-testid="CheckCircleOutlineIcon"]').length).toBe(0);
});

test('default theme preference is system; OS dark opens dark', () => {
  mockMatchMedia(true);
  const { container } = render(<App />);
  expect(container.querySelector('[data-theme="dark"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: system/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: system/i }))
    .toHaveAttribute('data-theme-preference', 'system');
  expect(window.sessionStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
});

test('default theme preference is system; OS light opens light', () => {
  mockMatchMedia(false);
  const { container } = render(<App />);
  expect(container.querySelector('[data-theme="light"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: system/i })).toBeInTheDocument();
});

test('theme toggle cycles system → light → dark → system and persists', () => {
  mockMatchMedia(false);
  const { container } = render(<App />);
  expect(container.querySelector('[data-theme="light"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: system/i }))
    .toHaveAttribute('data-theme-preference', 'system');

  fireEvent.click(screen.getByRole('button', { name: /theme: system/i }));
  expect(container.querySelector('[data-theme="light"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: light/i }))
    .toHaveAttribute('data-theme-preference', 'light');
  expect(window.sessionStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

  fireEvent.click(screen.getByRole('button', { name: /theme: light/i }));
  expect(container.querySelector('[data-theme="dark"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: dark/i }))
    .toHaveAttribute('data-theme-preference', 'dark');
  expect(window.sessionStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

  fireEvent.click(screen.getByRole('button', { name: /theme: dark/i }));
  expect(container.querySelector('[data-theme="light"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: system/i }))
    .toHaveAttribute('data-theme-preference', 'system');
  expect(window.sessionStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
});

test('stored theme preference survives remount within the session', () => {
  mockMatchMedia(false);
  window.sessionStorage.setItem(THEME_STORAGE_KEY, 'dark');
  const { container, unmount } = render(<App />);
  expect(container.querySelector('[data-theme="dark"]')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /theme: dark/i })).toBeInTheDocument();

  unmount();
  const again = render(<App />);
  expect(again.container.querySelector('[data-theme="dark"]')).toBeInTheDocument();
  expect(window.sessionStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
});
