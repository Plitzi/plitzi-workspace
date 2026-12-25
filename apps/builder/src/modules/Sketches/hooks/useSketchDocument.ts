import { useCallback, useEffect, useRef, useState } from 'react';

import { applySketchOperations } from '@plitzi/sdk-authoring';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import useReconnected from './useReconnected';
import useSketchFetch from './useSketchFetch';
import useSketchSpace from './useSketchSpace';
import { readSketchAnswer, writeSketchAnswer } from '../helpers/api';
import { pagesLinted } from '../helpers/problems';
import { operationsBack } from '../helpers/undo';

import type { SketchPageChange } from '../helpers/agentReplay';
import type { Sketch, SketchAuthor, SketchIssue, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

/** How many steps back undo reaches. */
const HISTORY_DEPTH = 100;

type State = { sketch: Sketch; pages: Record<string, SketchPage> };

/** A step of undo: what takes it back, and what does it again. */
type Step = { back: SketchOperation[]; again: SketchOperation[]; mergeKey?: string };

export type SketchDocument = {
  status: 'loading' | 'ready' | 'missing' | 'failed';
  sketch?: Sketch;
  pages: Record<string, SketchPage>;
  /** What reads wrong on each page — the server's reading, and this builder's after its own writes. */
  problems: Record<string, SketchIssue[]>;
  /** The pictures the sketch keeps, by id — a new one is added as it is kept. */
  pictures: ReadonlySet<string>;
  /**
   * A change, seen at once and written through the server, one step of undo — or merged into the last one of the same
   * `mergeKey` (the keystrokes of one field). Refused here as the server would, it is answered and not sent.
   */
  change: (operations: SketchOperation[], options?: { mergeKey?: string }) => SketchIssue[];
  /** Ends a run of merged changes: a field left. */
  seal: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** A picture just kept, known before the sketch is read again. */
  kept: (pictureId: string) => void;
  /** Why the last write was refused, until the next one. */
  refusal?: string;
  /** Pages the sketch lists that do not read, kept in a shape this version cannot read. */
  unreadable: string[];
  /** Deletes them, so the sketch can be written again. */
  deleteUnreadable: () => Promise<void>;
  /** What the last write did, in words — where things landed — for a reader to hear. */
  said: string;
};

/**
 * An open sketch: read from the platform, kept as the other editors and agents change it (`SPACE_SKETCH_UPDATED`),
 * and changed here — at once, through `sdk-authoring` as the server applies it, then written in order. The server's
 * answer is what stays; a refusal reads the sketch again, so what is shown is never what was not kept.
 */
/**
 * What an agent wrote, as it arrived: the pages it changed, as they were and are — and the agent, by the collaborator
 * the builders show (`by` of `SPACE_SKETCH_UPDATED`), so the write is played as it arrives.
 */
export type SketchRemoteChange = { by: string; changes: SketchPageChange[] };

const useSketchDocument = (
  sketchId: string,
  me: SketchAuthor,
  onRemote?: (change: SketchRemoteChange) => void
): SketchDocument => {
  const fetcher = useSketchFetch();
  const space = useSketchSpace();
  const { subscriptionManager } = useBuilderNetwork();
  const [status, setStatus] = useState<SketchDocument['status']>('loading');
  const [state, setState] = useState<State>();
  const [problems, setProblems] = useState<Record<string, SketchIssue[]>>({});
  const [pictures, setPictures] = useState<Set<string>>(new Set());
  // What a page is linted against, read as another's write arrives: the space and the pictures as they are then.
  const lintWith = useRef({ space, pictures });
  lintWith.current = { space, pictures };
  const [refusal, setRefusal] = useState<string>();
  const [said, setSaid] = useState('');
  const [unreadable, setUnreadable] = useState<string[]>([]);
  const [past, setPast] = useState<Step[]>([]);
  const [future, setFuture] = useState<Step[]>([]);
  const current = useRef<State | undefined>(undefined);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const missed = useRef(false);
  const remote = useRef(onRemote);
  remote.current = onRemote;

  const load = useCallback(async () => {
    const answer = await readSketchAnswer(fetcher, sketchId);
    if (!answer.ok) {
      // What is on show may not be what is kept: the next write that is, reads it again.
      missed.current = true;
      setStatus(answer.problems.some(problem => problem.code === 'sketch-page-unknown') ? 'missing' : 'failed');

      return;
    }

    const read = {
      sketch: answer.value.sketch,
      pages: Object.fromEntries(answer.value.pages.map(page => [page.id, page]))
    };
    current.current = read;
    setState(read);
    setProblems(answer.value.problems);
    setUnreadable(answer.value.unreadable);
    setPictures(
      new Set(
        answer.value.pages.flatMap(page =>
          Object.values(page.nodes).flatMap(node => (node.type === 'object' && node.picture ? [node.picture.id] : []))
        )
      )
    );
    setStatus('ready');
  }, [fetcher, sketchId]);

  useEffect(() => {
    void load();
  }, [load]);

  useReconnected(status === 'failed', load);

  // What others wrote: taken as it comes, unless this builder is writing — then the sketch is read again after.
  useEffect(() => {
    const offUpdated = subscriptionManager.subscribe('SPACE_SKETCH_UPDATED', ({ sketch, pages, deletedPages, by }) => {
      if (sketch.id !== sketchId) {
        return;
      }

      if (pending.current > 0) {
        missed.current = true;

        return;
      }

      const before = current.current;
      if (!before) {
        return;
      }

      if (by) {
        remote.current?.({
          by: by.instanceId,
          changes: pages.map(page => ({
            before: Object.hasOwn(before.pages, page.id) ? before.pages[page.id] : undefined,
            after: page
          }))
        });
      }

      // The pages it wrote replace what this builder holds of them; those another editor deleted go — unless made
      // again under the same id, which is then among the written.
      const gone = new Set(deletedPages);
      const written = new Map(pages.map(page => [page.id, page]));
      const kept = Object.entries(before.pages).filter(([id]) => !gone.has(id) && !written.has(id));
      const next = { sketch, pages: Object.fromEntries([...kept, ...written]) };

      current.current = next;
      setState(next);
      setProblems(previous =>
        pagesLinted(
          previous,
          next,
          [...written.keys()],
          deletedPages,
          lintWith.current.space,
          lintWith.current.pictures
        )
      );
    });
    const offRemoved = subscriptionManager.subscribe('SPACE_SKETCH_REMOVED', ({ sketchId: removed }) => {
      if (removed === sketchId) {
        setStatus('missing');
      }
    });

    return () => {
      offUpdated();
      offRemoved();
    };
  }, [sketchId, subscriptionManager]);

  /** Applies operations here and sends them: what the server answers replaces what was guessed. */
  const send = useCallback(
    (
      operations: SketchOperation[]
    ): { ok: true; before: State; after: State } | { ok: false; problems: SketchIssue[] } => {
      const before = current.current;
      if (!before) {
        return { ok: false, problems: [] };
      }

      const result = applySketchOperations(before, operations, {
        space,
        pictures,
        author: me,
        writer: 'person',
        now: Date.now(),
        newId: prefix => `${prefix}-${crypto.randomUUID().slice(0, 8)}`
      });
      if (!result.ok) {
        setRefusal(result.problems.map(problem => problem.message).join('; '));

        return { ok: false, problems: result.problems };
      }

      const after = result.state;
      current.current = after;
      setState(after);
      setRefusal(undefined);
      setSaid(result.answers.join('. '));
      setProblems(previous => pagesLinted(previous, after, result.written, result.deleted, space, pictures));
      pending.current += 1;
      queue.current = queue.current.then(async () => {
        const answer = await writeSketchAnswer(fetcher, sketchId, operations);
        pending.current -= 1;
        if (!answer.ok) {
          setRefusal(answer.reason);
          await load();

          return;
        }

        if (pending.current === 0) {
          if (missed.current) {
            missed.current = false;
            await load();

            return;
          }

          const kept = current.current ?? after;
          const next = { sketch: answer.value.sketch, pages: { ...kept.pages } };
          for (const page of answer.value.pages) {
            next.pages[page.id] = page;
          }

          current.current = next;
          setState(next);
        }
      });

      return { ok: true, before, after };
    },
    [fetcher, load, me, pictures, sketchId, space]
  );

  const change = useCallback(
    (operations: SketchOperation[], options: { mergeKey?: string } = {}): SketchIssue[] => {
      const sent = send(operations);
      if (!sent.ok) {
        return sent.problems;
      }

      const back = operationsBack(sent.after, sent.before);
      setFuture([]);
      setPast(previous => {
        const last = previous.at(-1);
        if (options.mergeKey !== undefined && last?.mergeKey === options.mergeKey) {
          // The run's first `back` still takes it all back; `again` grows by what was written since.
          return [...previous.slice(0, -1), { ...last, again: [...last.again, ...operations] }];
        }

        return [...previous, { back, again: operations, mergeKey: options.mergeKey }].slice(-HISTORY_DEPTH);
      });

      return [];
    },
    [send]
  );

  const seal = useCallback(() => {
    setPast(previous => {
      const last = previous.at(-1);

      return last?.mergeKey === undefined
        ? previous
        : [...previous.slice(0, -1), { back: last.back, again: last.again }];
    });
  }, []);

  const undo = useCallback(() => {
    const step = past.at(-1);
    if (!step) {
      return;
    }

    const sent = send(step.back);
    setPast(previous => previous.slice(0, -1));
    if (sent.ok) {
      setFuture(previous => [{ back: operationsBack(sent.after, sent.before), again: step.again }, ...previous]);
    }
  }, [past, send]);

  const redo = useCallback(() => {
    const step = future.at(0);
    if (!step) {
      return;
    }

    const sent = send(step.again);
    setFuture(previous => previous.slice(1));
    if (sent.ok) {
      setPast(previous => [...previous, { back: operationsBack(sent.after, sent.before), again: step.again }]);
    }
  }, [future, send]);

  // Written past the editor's own reading — which cannot hold a page that does not read — then the sketch read again.
  const deleteUnreadable = useCallback(async () => {
    const answer = await writeSketchAnswer(
      fetcher,
      sketchId,
      unreadable.map(pageId => ({ op: 'deletePage' as const, pageId }))
    );
    setRefusal(answer.ok ? undefined : answer.reason);
    await load();
  }, [fetcher, load, sketchId, unreadable]);

  const kept = useCallback((pictureId: string) => {
    setPictures(previous => new Set([...previous, pictureId]));
  }, []);

  return {
    status,
    sketch: state?.sketch,
    pages: state?.pages ?? {},
    problems,
    pictures,
    change,
    seal,
    undo,
    redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    kept,
    refusal,
    said,
    unreadable,
    deleteUnreadable
  };
};

export default useSketchDocument;
