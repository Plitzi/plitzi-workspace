import { stripVTControlCharacters } from 'node:util';

import { textWidth, wrap } from '@plitzi/sdk-shared/project';

/** The most of the terminal the block takes: the rest is what the server and the project's code say as they run. */
const SHARE_MOST = 0.7;

/**
 * What a development server says of the project as it is now, kept at the foot of the terminal and drawn again in its
 * place — a save's warnings take the place of the save before's, where an agent at work would push the same list down
 * the terminal every few seconds. Everything else said on the way, by whoever, goes above it and stays.
 */
export type LiveScreen = {
  /** What `part` says now, in place of what it said before; no lines, and it says nothing. Parts keep their order. */
  show: (part: string, lines: readonly string[]) => void;
  /** Leaves the block as it was last drawn, and the terminal as it was found. */
  close: () => void;
};

/** A stream a terminal reads: what of `process.stdout` this needs. */
export type TerminalStream = Pick<NodeJS.WriteStream, 'write' | 'isTTY' | 'columns' | 'rows'> & {
  on: (event: 'resize', heard: () => void) => unknown;
  off: (event: 'resize', heard: () => void) => unknown;
};

/** A line in rows of `room` columns at most: between words, and through one longer than a row (a URL, a path). */
const rowsOf = (line: string, room: number): string[] =>
  (line === '' ? [''] : wrap(line, room)).flatMap(row => {
    const rows = [''];
    for (const char of row) {
      if (textWidth(`${rows[rows.length - 1]}${char}`) > room) {
        rows.push('');
      }

      rows[rows.length - 1] += char;
    }

    return rows;
  });

const endsLine = (chunk: string | Uint8Array): boolean =>
  typeof chunk === 'string' ? chunk.endsWith('\n') : chunk.at(-1) === 10;

/**
 * The live screen of a server started in a terminal; undefined where nobody watches one — a file, a pipe, a container's
 * log, CI — and every message is a line of its own, as a log is read.
 */
export const openLiveScreen = ({
  stdout = process.stdout,
  stderr = process.stderr,
  term = process.env.TERM
}: { stdout?: TerminalStream; stderr?: TerminalStream; term?: string } = {}): LiveScreen | undefined => {
  if (!stdout.isTTY || term === 'dumb') {
    return undefined;
  }

  const parts = new Map<string, readonly string[]>();
  const print = stdout.write.bind(stdout);
  /** The rows of the block as they were drawn: what is erased before anything else is said. */
  let drawn: string[] = [];
  /** Something was said with no line end yet (a progress dot): the block waits for it, or it would split the line. */
  let midLine = false;

  const layout = (): string[] => {
    // One column short: a row that fills the terminal wraps by itself in some, and the erasing would miss a row.
    const room = Math.max(20, stdout.columns - 1);
    const rows = [...parts.values()].flat().flatMap(line => rowsOf(stripVTControlCharacters(line), room));
    const most = Math.max(4, Math.floor(stdout.rows * SHARE_MOST));
    if (rows.length <= most) {
      return rows;
    }

    // The last is kept: it is what the script sums up with.
    return [
      ...rows.slice(0, most - 2),
      `… ${String(rows.length - most + 1)} more lines: npm run author, plitzi doctor`,
      rows[rows.length - 1]
    ];
  };

  /** Back to the block's first row, and everything from there gone. Rows are counted at the width the terminal has now: made narrower, it wrapped them. */
  const erased = (): string => {
    const rows = drawn.reduce((sum, row) => sum + Math.max(1, Math.ceil(textWidth(row) / stdout.columns)), 0);
    drawn = [];

    return rows === 0 ? '' : `\x1b[${String(rows)}A\r\x1b[J`;
  };

  const block = (): string => {
    drawn = layout();

    return drawn.map(row => `${row}\n`).join('');
  };

  // Between the marks of a synchronized update, which a terminal that knows them draws in one go: no flicker.
  const redraw = (): void => {
    print(`\x1b[?2026h${erased()}${midLine ? '\n' : ''}${block()}\x1b[?2026l`);
    midLine = false;
  };

  /** What anybody else writes goes above the block. */
  const above = (stream: TerminalStream): (() => void) => {
    const write = stream.write.bind(stream);
    const original = stream.write;
    stream.write = (
      chunk: string | Uint8Array,
      encoding?: BufferEncoding | ((error?: Error | null) => void),
      done?: (error?: Error | null) => void
    ): boolean => {
      const gone = erased();
      if (gone !== '') {
        print(gone);
      }

      const kept = typeof encoding === 'function' ? write(chunk, encoding) : write(chunk, encoding, done);
      midLine = chunk.length === 0 ? midLine : !endsLine(chunk);
      if (!midLine) {
        print(block());
      }

      return kept;
    };

    return () => {
      stream.write = original;
    };
  };

  const restore = [stdout, stderr].filter(stream => stream.isTTY).map(above);
  stdout.on('resize', redraw);

  return {
    show: (part, lines) => {
      parts.set(part, lines);
      redraw();
    },
    close: () => {
      stdout.off('resize', redraw);
      restore.forEach(undo => undo());
    }
  };
};
