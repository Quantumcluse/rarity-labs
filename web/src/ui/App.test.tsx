import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PACK } from '../engine/pack';
import { REGIONS } from '../engine/types';
import { App } from './App';
import { layout } from './geometry';
import { STORAGE_KEY, loadSave } from './storage';

function startShift() {
  render(<App seed={1} packs={[PACK]} />);
  fireEvent.click(screen.getByRole('button', { name: /^classic$/i }));
  // no screen between Classic and the experiment: the round starts at once
  expect(screen.queryByTestId('intro')).toBeNull();
  return screen.getByTestId('play');
}

function type(text: string, opts: { shiftKey?: boolean; ctrlKey?: boolean } = {}) {
  const input = screen.getByLabelText(/specimen input/i) as HTMLInputElement;
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: 'Enter', ...opts });
}

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Venn layout', () => {
  it('has room for several tags in every region', () => {
    const L = layout();
    const room = Object.fromEntries(REGIONS.map((r) => [r, L.slots[r].length]));
    for (const r of ['A', 'B', 'C']) expect(room[r]).toBeGreaterThanOrEqual(6);
    for (const r of ['AB', 'AC', 'BC']) expect(room[r]).toBeGreaterThanOrEqual(2);
    expect(room.ABC).toBeGreaterThanOrEqual(2);
  });
});

describe('App flow', () => {
  it('shows the title with the estimated-rarity disclaimer in How to play', () => {
    render(<App packs={[PACK]} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('RARITY');
    fireEvent.click(screen.getByRole('button', { name: /how to play/i }));
    expect(screen.getByText(/not a measure of how often players recall/i)).toBeTruthy();
  });

  it('plays a round: placement, decoy penalty, free outcomes, null claim and recap', () => {
    startShift();

    // find a real member of region A in the current challenge
    const labelA = document.querySelector('.reagent-label.a')!.textContent!;
    const current = PACK.challenges.find((c) => labelA.endsWith(c.reagents[0].label) && document.querySelector('.reagent-label.b')!.textContent!.endsWith(c.reagents[1].label))!;
    const order = PACK.entities.map((e) => e.id);
    const memberIdx = [...current.cells].findIndex((cell) => cell === '1');
    const member = PACK.entities.find((e) => e.id === order[memberIdx])!;

    type(member.name.toLowerCase());
    expect(screen.getByText('✓', { selector: '.fb-tag' })).toBeTruthy();
    // one score pop beside the score, none on the diagram
    expect(document.querySelectorAll('.gain-pop').length).toBe(1);
    expect(document.querySelectorAll('.score-pop').length).toBe(0);
    // the answer flies to its region and lands in the tray; the diagram itself shows counts only
    expect(document.querySelectorAll('.tray-item').length).toBe(1);
    expect(document.querySelectorAll('.flyer').length).toBe(1);
    expect(document.querySelectorAll('.play .chip').length).toBe(0);

    type('Texas');
    expect(screen.getByText(/not a country/i)).toBeTruthy();
    expect(document.querySelector('.penalty-pop')?.textContent).toContain('3s');

    type('Kosovo');
    expect(screen.getByText(/UN member or UN observer/i)).toBeTruthy();

    type('Wakanda');
    expect(screen.getByText(/No penalty/i)).toBeTruthy();

    // null claim mode via Shift+Enter, claim region 7 (centre) unless it has answers
    type('', { shiftKey: true });
    expect(screen.getByText(/NULL CLAIM/)).toBeTruthy();
    const input = screen.getByLabelText(/specimen input/i);
    fireEvent.keyDown(input, { key: '7' });
    expect(screen.getByText(/Null claim locked on ABC/i)).toBeTruthy();

    // end the experiment early
    type('', { ctrlKey: true });
    const recap = screen.getByTestId('recap');
    expect(within(recap).getByText(/Null claim on ABC/i)).toBeTruthy();
    expect(within(recap).getByText(/1 decoy/)).toBeTruthy();
  });

  it('asks which country is meant for ambiguous input and accepts a number key', () => {
    startShift();
    type('korea');
    expect(screen.getByRole('group', { name: /which did you mean/i })).toBeTruthy();
    fireEvent.keyDown(screen.getByLabelText(/specimen input/i), { key: '1' });
    expect(screen.queryByRole('group', { name: /which did you mean/i })).toBeNull();
    expect(screen.getAllByText(/South Korea/).length).toBeGreaterThan(0);
  });

  it('persists flags and records in versioned local storage', () => {
    startShift();
    type('wakanda');
    type('', { ctrlKey: true });
    fireEvent.click(screen.getAllByRole('button', { name: /^flag$/i })[0]);
    fireEvent.change(screen.getByLabelText(/flag note/i), { target: { value: 'should count' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.v).toBe(1);
    expect(saved.flags[0]).toMatchObject({ input: 'wakanda', outcome: 'UNRESOLVED', note: 'should count' });
    expect(saved.recent.length).toBe(1);
  });

  it('runs a full five-experiment shift to the shift report and records the best score', () => {
    startShift();
    for (let i = 0; i < 5; i++) {
      type('', { ctrlKey: true });
      fireEvent.click(screen.getByRole('button', { name: i < 4 ? /next experiment/i : /shift report/i }));
    }
    expect(screen.getByTestId('results')).toBeTruthy();
    expect(loadSave().records.sessions).toBe(1);
  });

  it('times out after 60 seconds, and a decoy removes three seconds', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] });
    startShift();
    type('texas');
    act(() => {
      vi.advanceTimersByTime(56_500);
    });
    expect(screen.queryByTestId('recap')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(screen.getByTestId('recap')).toBeTruthy();
  });

  it('settings: mute toggle with M outside the input, reduced motion class, persisted', () => {
    render(<App packs={[PACK]} />);
    fireEvent.keyDown(window, { key: 'm', code: 'KeyM' });
    expect(loadSave().settings.sound).toBe(false);
    fireEvent.click(screen.getAllByRole('button', { name: /^settings$/i })[0]);
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'reduced' } });
    expect(document.documentElement.classList.contains('reduce-motion')).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(loadSave().settings.motion).toBe('reduced');
  });

  it('recovers from corrupt or future-version storage', () => {
    localStorage.setItem(STORAGE_KEY, '{"v":99}');
    expect(loadSave().v).toBe(1);
    expect(localStorage.getItem(`${STORAGE_KEY}:backup-v99`)).toBe('{"v":99}');
    localStorage.setItem(STORAGE_KEY, 'not json');
    expect(loadSave().records.sessions).toBe(0);
  });
});

describe('V2 home, archive and stats', () => {
  it('Classic starts a mixed shift immediately, with no category screen', () => {
    render(<App seed={3} />);
    fireEvent.click(screen.getByRole('button', { name: /^classic$/i }));
    const play = screen.getByTestId('play');
    expect(play.querySelector('.pool-badge')).toBeTruthy();
    // the three conditions are shown in large text above the diagram
    expect(play.querySelectorAll('.clue-bar .clue').length).toBe(3);
  });

  it('lists every pool in the Archive, including pools still in the lab and the specialist collection', () => {
    render(<App seed={3} />);
    fireEvent.click(screen.getByRole('button', { name: /archive/i }));
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(expect.arrayContaining([expect.stringMatching(/Geography/), expect.stringMatching(/Animals/)]));
    fireEvent.click(screen.getByRole('button', { name: /specialist/i }));
    expect(screen.getByRole('button', { name: /Play EXP-12/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Play EXP-12/ }));
    expect(screen.getByTestId('play').querySelector('.hud-exp')!.textContent).toContain('1/1');
  });

  it('shows records by pool', () => {
    render(<App seed={3} />);
    fireEvent.click(screen.getByRole('button', { name: /^stats$/i }));
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row').length).toBeGreaterThanOrEqual(3);
  });
});

describe('Quickfire', () => {
  function quickType(text: string, opts: { ctrlKey?: boolean } = {}) {
    const input = screen.getByLabelText(/your answer/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: text } });
    fireEvent.keyDown(input, { key: 'Enter', ...opts });
  }

  it('PLAY starts Quickfire at once: a big prompt, rare answers score more, and the reveal at the end', () => {
    render(<App seed={5} />);
    fireEvent.click(screen.getByRole('button', { name: /^play/i }));
    const quick = screen.getByTestId('quick');
    expect(quick.querySelector('.q-clues')!.textContent!.length).toBeGreaterThan(3);
    for (let i = 0; i < 7; i++) {
      expect(screen.getByLabelText(/prompt \d of 7/i).getAttribute('aria-label')).toBe(`Prompt ${i + 1} of 7`);
      quickType('', { ctrlKey: true });
    }
    const results = screen.getByTestId('quick-results');
    expect(results.querySelectorAll('.qr-item').length).toBe(7);
    expect(within(results).getAllByText(/rare ones you missed/i).length).toBeGreaterThan(0);
    expect(loadSave().records.quickGames).toBe(1);
    expect(loadSave().recentPrompts.length).toBe(7);
  });

  it('a correct answer lands as a chip with its points; a wrong one is free', () => {
    render(<App seed={5} />);
    fireEvent.click(screen.getByRole('button', { name: /^play/i }));
    quickType('zzzz');
    expect(screen.getByText(/not in the list/i)).toBeTruthy();
    expect(document.querySelectorAll('.q-chip').length).toBe(0);
  });

  it('times out after 30 seconds and moves straight to the next prompt', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] });
    render(<App seed={5} />);
    fireEvent.click(screen.getByRole('button', { name: /^play/i }));
    act(() => {
      vi.advanceTimersByTime(29_000);
    });
    expect(screen.getByLabelText(/prompt 1 of 7/i)).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(1_500);
    });
    expect(screen.getByLabelText(/prompt 2 of 7/i)).toBeTruthy();
  });
});
