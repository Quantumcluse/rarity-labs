import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PACK } from '../engine/pack';
import { REGIONS } from '../engine/types';
import { App } from './App';
import { layout } from './geometry';
import { STORAGE_KEY, loadSave } from './storage';

function startShift() {
  render(<App seed={1} packs={[PACK]} />);
  fireEvent.click(screen.getByRole('button', { name: /^classic/i }));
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
    // the answer flies from the input and lands as a tag in its region (a tally on small boards); no tray
    expect(document.querySelectorAll('.flyer').length).toBe(1);
    expect(document.querySelectorAll('.play .venn .chip').length).toBe(1);
    expect(document.querySelectorAll('.play .badge.tally').length).toBe(1);
    expect(document.querySelector('.tray')).toBeNull();
    expect(screen.queryByText(/land here/i)).toBeNull();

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

describe('M21: PLAY is Sort Rush', () => {
  it('PLAY goes straight into a set: three conditions, a tap to start, then a specimen card with a fuse', () => {
    vi.useFakeTimers();
    try {
      render(<App seed={5} />);
      fireEvent.click(screen.getByRole('button', { name: /^play/i }));
      const rush = screen.getByTestId('sortrush');
      expect(rush.querySelectorAll('.sr-intro-clue').length).toBe(3);
      // the set waits for the player to read the conditions
      act(() => {
        vi.advanceTimersByTime(10000);
      });
      expect(rush.querySelector('.sr-card .sr-card-name')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /start sorting/i }));
      expect(rush.querySelector('.sr-card .sr-card-name')?.textContent).toBeTruthy();
      expect(rush.querySelector('.sr-fuse')).toBeTruthy();
      // conditions are arched along their circles; no 1-7 region numbers on the board
      const arcs = [...rush.querySelectorAll('.sr-arc textPath')].map((t) => t.textContent);
      expect(rush.querySelector('.sr-intro')).toBeNull(); // the reading panel is gone once sorting starts
      expect(arcs).toHaveLength(3);
      arcs.forEach((t, i) => expect(t).toMatch(new RegExp(`^${'ABC'[i]} · .+`)));
      expect(rush.querySelector('.sr-key')).toBeNull();
      expect(rush.querySelector('.sr-clues')).toBeNull();
      // there is no NONE button: every choice is one of the seven regions
      expect(screen.queryByRole('button', { name: /none of the circles/i })).toBeNull();
      // a tap on a region resolves the card and the reason or points line appears
      act(() => {
        fireEvent.keyDown(window, { key: '1' });
      });
      expect(rush.querySelector('.sr-reason-line')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('M22: reading phase, partial credit, points popups and the run summary', () => {
  const KEY: Record<string, string> = { A: '1', B: '2', C: '3', AB: '4', AC: '5', BC: '6', ABC: '7', OUT: '0' };
  type Live = { phase: string; run: { score: number }; set: { index: number; deck: { answer: string }[] } };
  const live = () => (window as unknown as { __rush: Live }).__rush;
  const press = (key: string) =>
    act(() => {
      fireEvent.keyDown(window, { key });
    });
  const wait = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });

  it('plays a set to its recap, then shows correct, partial and wrong counts at game over', () => {
    vi.useFakeTimers();
    try {
      render(<App seed={11} />);
      fireEvent.click(screen.getByRole('button', { name: /^play/i }));
      const rush = screen.getByTestId('sortrush');
      // reading phase: conditions and a Start Sorting button, no card yet
      expect(screen.getByRole('dialog', { name: /read the conditions/i })).toBeTruthy();
      expect(rush.querySelector('.sr-intro-q')?.textContent).toMatch(/where does each card belong/i);
      expect(rush.querySelector('.sr-card-name')).toBeNull();
      press('Enter');
      expect(live().phase).toBe('play');

      // set 1: every card right; the popup shows the points just added
      let total = 0;
      for (let i = 0; i < 10; i++) {
        const before = live().run.score;
        press(KEY[live().set.deck[live().set.index].answer]);
        const gained = live().run.score - before;
        expect(gained).toBeGreaterThan(0);
        expect(rush.querySelector('.sr-gain.full strong')?.textContent).toBe(`+${gained.toLocaleString('en-GB')} points`);
        total += gained;
        wait(i === 9 ? 1800 : 350);
      }
      expect(live().run.score).toBeGreaterThan(total - 1); // + perfect-set bonus
      const recap = screen.getByTestId('set-recap').textContent ?? '';
      expect(recap).toMatch(/10 correct/);
      expect(recap).toMatch(/0 partial/);
      expect(recap).toMatch(/0 wrong/);
      expect(rush.querySelector('.sr-card-name')).toBeNull(); // waits for the player again
      fireEvent.click(screen.getByRole('button', { name: /start sorting/i }));

      // then: right answers until an overlap card, one partial answer on it, then three wrong answers end the run
      let partial = 0;
      let wrong = 0;
      let correct = 10;
      while (live().phase !== 'over') {
        const truth = live().set.deck[live().set.index].answer;
        if (!partial && truth.length >= 2 && truth !== 'OUT') {
          const before = live().run.score;
          press(KEY[truth[0]]);
          partial += 1;
          expect(live().run.score).toBeGreaterThan(before);
          expect(rush.querySelector('.sr-gain.part strong')?.textContent).toMatch(/^\+\d+ points$/);
        } else if (!partial) {
          press(KEY[truth]); // right until an overlap card comes up for the partial answer
          correct += 1;
        } else {
          // a region sharing no circle with the truth; for A+B+C there is none, so let the fuse burn
          const miss = ['A', 'B', 'C', 'AB', 'AC', 'BC'].find((r) => ![...r].some((c) => truth.includes(c)));
          if (miss) press(KEY[miss]);
          else wait(11000);
          wrong += 1;
          expect(rush.querySelector('.sr-gain.miss strong')?.textContent).toBe('+0 points');
        }
        wait(1500);
        if (live().phase === 'intro') press('Enter');
      }
      const tiles = within(screen.getByTestId('run-summary'));
      expect(tiles.getByText('correct').previousSibling?.textContent).toBe(String(correct));
      expect(tiles.getByText('partial').previousSibling?.textContent).toBe(String(partial));
      expect(tiles.getByText('wrong').previousSibling?.textContent).toBe(String(wrong));
      expect(wrong).toBe(3);
      expect(partial).toBe(1); // the partial path is always exercised
      expect(screen.getByLabelText('Lab Collection')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('V2 home, archive and stats', () => {
  it('Classic starts a mixed typed shift immediately, with no category screen', () => {
    render(<App seed={3} />);
    fireEvent.click(screen.getByRole('button', { name: /^classic/i }));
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

describe('M18: goals, hints and callouts in the Venn round', () => {
  it('shows the star goal bar and region lights, and a hint names a real unfound answer', () => {
    render(<App seed={1} packs={[PACK]} />);
    fireEvent.click(screen.getByRole('button', { name: /^classic/i }));
    const play = screen.getByTestId('play');
    expect(play.querySelectorAll('.sm-star').length).toBe(3);
    expect(play.querySelectorAll('.pip').length).toBeGreaterThanOrEqual(5);
    fireEvent.click(screen.getByRole('button', { name: /hint 3/i }));
    expect(screen.getByRole('status').textContent).toMatch(/Starts with “.”, \d+ letters, fits [ABC]/);
    expect(screen.getByRole('button', { name: /hint 2/i })).toBeTruthy();
  });

  it('lights a region pip when an answer lands there', () => {
    render(<App seed={1} packs={[PACK]} />);
    fireEvent.click(screen.getByRole('button', { name: /^classic/i }));
    const before = document.querySelectorAll('.pip.on').length;
    for (const w of ['india', 'china', 'brazil', 'nigeria', 'france', 'japan', 'kenya', 'chad', 'nepal', 'peru']) {
      const input = screen.getByLabelText(/specimen input/i) as HTMLInputElement;
      fireEvent.change(input, { target: { value: w } });
      fireEvent.keyDown(input, { key: 'Enter' });
    }
    expect(document.querySelectorAll('.pip.on').length).toBeGreaterThan(before);
  });
});

describe('M20: conditions attached to their circles', () => {
  it('renders a nameplate per condition inside the diagram, matching the clue row, with no answer tray', () => {
    render(<App seed={1} packs={[PACK]} />);
    fireEvent.click(screen.getByRole('button', { name: /^classic/i }));
    const play = screen.getByTestId('play');
    const row = [...play.querySelectorAll('.clue-bar .clue')].map((n) => n.textContent);
    const plates = [...play.querySelectorAll('.venn-overlay .clue-tab')];
    expect(plates.map((n) => n.className)).toEqual(['clue-tab a', 'clue-tab b', 'clue-tab c']);
    expect(plates.map((n) => n.textContent)).toEqual(row);
    // score and goals share the HUD centre; the answer bar has a labelled primary button
    expect(play.querySelector('.hud-center .hud-score')).toBeTruthy();
    expect(play.querySelector('.hud-center .goal-bar')).toBeTruthy();
    expect(screen.getByRole('button', { name: /submit answer/i }).textContent).toContain('Enter');
    expect(play.querySelector('.tray')).toBeNull();
  });
});
