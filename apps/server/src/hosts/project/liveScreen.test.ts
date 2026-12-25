import { EventEmitter } from 'node:events';

import { describe, expect, it } from 'vitest';

import { openLiveScreen } from './liveScreen';

import type { TerminalStream } from './liveScreen';

/** A terminal as far as the block needs one: it wraps, scrolls, goes up and erases. `text` is all it holds, top to bottom. */
const terminal = (columns = 60, rows = 20) => {
  const lines = [''];
  let row = 0;
  let col = 0;
  const put = (char: string): void => {
    if (char === '\n') {
      row += 1;
      col = 0;
    } else if (char === '\r') {
      col = 0;
    } else {
      if (col === columns) {
        row += 1;
        col = 0;
      }

      lines[row] = `${(lines[row] ?? '').slice(0, col)}${char}${(lines[row] ?? '').slice(col + 1)}`;
      col += 1;
    }

    while (lines.length <= row) {
      lines.push('');
    }
  };
  const write = (chunk: string | Uint8Array): boolean => {
    const text = typeof chunk === 'string' ? chunk : new TextDecoder().decode(chunk);
    // eslint-disable-next-line no-control-regex -- a terminal's own codes are what it reads
    for (const match of text.matchAll(/\x1b\[\??(\d*)([A-Za-z])|[\s\S]/g)) {
      const [whole] = match;
      const count = match.at(1);
      const code = match.at(2);
      if (code === 'A') {
        row = Math.max(0, row - Number(count || 1));
      } else if (code === 'J') {
        lines[row] = (lines[row] ?? '').slice(0, col);
        lines.length = row + 1;
      } else if (code === undefined) {
        put(whole);
      }
    }

    return true;
  };
  // Two streams on one screen, as a terminal's are: each is wrapped on its own.
  const streamOf = (): TerminalStream => {
    const events = new EventEmitter();
    const stream = { isTTY: true, columns, rows, write };

    return Object.assign(stream, {
      on: (name: string, heard: () => void) => (events.on(name, heard), stream),
      off: (name: string, heard: () => void) => (events.off(name, heard), stream)
    });
  };

  return {
    stream: streamOf(),
    stderr: streamOf(),
    text: () => lines.join('\n').trimEnd(),
    lines: () => lines.filter(line => line !== '').length
  };
};

const open = (screen: ReturnType<typeof terminal>) => {
  const live = openLiveScreen({ stdout: screen.stream, stderr: screen.stderr, term: 'xterm' });
  if (!live) {
    throw new Error('a terminal has a live screen');
  }

  return live;
};

describe('openLiveScreen', () => {
  it('is only for a terminal: a file, a pipe or a dumb one keeps a line for each message', () => {
    const { stream } = terminal();
    expect(openLiveScreen({ stdout: { ...stream, isTTY: false }, stderr: stream, term: 'xterm' })).toBeUndefined();
    expect(openLiveScreen({ stdout: stream, stderr: stream, term: 'dumb' })).toBeUndefined();
  });

  it('says a save in place of the one before, however long either was', () => {
    const screen = terminal();
    const live = open(screen);
    screen.stream.write('Ready\n');
    live.show('space', ['save 1', 'a warning '.repeat(20), 'ok']);
    live.show('space', ['save 2', 'ok']);
    expect(screen.text()).toBe('Ready\nsave 2\nok');
    for (let save = 3; save < 40; save += 1) {
      live.show('space', [`save ${String(save)}`, 'a warning '.repeat(save % 7), 'ok']);
    }

    expect(screen.text().split('\n').slice(0, 2)).toEqual(['Ready', 'save 39']);
  });

  it('keeps what anybody else says, above the block', () => {
    const screen = terminal();
    const live = open(screen);
    live.show('space', ['save 1']);
    screen.stream.write('GET /\n');
    screen.stderr.write(new TextEncoder().encode('bytes\n'));
    screen.stream.write('half');
    screen.stream.write(' a line\n');
    expect(screen.text()).toBe('GET /\nbytes\nhalf a line\nsave 1');
    screen.stream.write('no end');
    live.show('space', ['save 2']);
    expect(screen.text()).toBe('GET /\nbytes\nhalf a line\nno end\nsave 2');
  });

  it('keeps a part where it was, and drops one with nothing to say', () => {
    const screen = terminal();
    const live = open(screen);
    live.show('space', ['space']);
    live.show('plugins', ['plugin']);
    live.show('space', ['space again']);
    expect(screen.text()).toBe('space again\nplugin');
    live.show('plugins', []);
    expect(screen.text()).toBe('space again');
  });

  it('never outgrows the terminal, says how much is left out, and keeps the last line', () => {
    const screen = terminal(60, 10);
    const live = open(screen);
    const many = Array.from({ length: 30 }, (_, at) => `warning ${String(at)}`);
    live.show('space', [...many, 'ok · 30 warnings']);
    live.show('space', [...many, 'ok · 30 warnings']);
    expect(screen.lines()).toBe(7);
    expect(screen.text()).toContain('… 25 more lines: npm run author, plitzi doctor\nok · 30 warnings');
  });

  it('breaks a word longer than a row, and strips the colours that would be counted as columns', () => {
    const screen = terminal(30, 20);
    const live = open(screen);
    live.show('space', ['x'.repeat(70), '\x1b[31mred\x1b[0m']);
    live.show('space', ['done']);
    expect(screen.text()).toBe('done');
  });

  it('leaves the block and gives the streams back when it closes', () => {
    const screen = terminal();
    const live = open(screen);
    live.show('space', ['save 1']);
    live.close();
    screen.stream.write('bye\n');
    expect(screen.text()).toBe('save 1\nbye');
  });
});
