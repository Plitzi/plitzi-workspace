import { REVIEW_PARAM } from '@plitzi/sdk-shared/comments';

import { reviewApi } from './api';
import {
  agoOf,
  contextOf,
  elementAt,
  ELEMENT_MARKER,
  GUEST_KEY,
  pageRootIn,
  signedBy,
  threadAddress,
  threadAskedIn,
  threadNumbers,
  threadsByPlace
} from './helpers';

import type { ReviewApi } from './api';
import type { CommentThread, ReviewGuest, ReviewPage } from '@plitzi/sdk-shared/comments';

export { mountCompare } from './compare';

/**
 * The review overlay: what a page opened with a review link (`?plitzi-review=<token>`) draws over the site — the
 * threads shared with the client, a pin on each element they are about, and a way to comment on an element by pointing
 * at it. Plain DOM in a shadow root of its own, so neither the page's styles reach it nor its own the page; every word
 * written by a person set as text, never as markup.
 */

const STYLE = `
:host { all: initial; }
.root { --bg: #ffffff; --fg: #18181b; --muted: #6b6b76; --line: #e4e4e7; --brand: #6e52f7; --soft: #f1edff; --bubble: #f4f4f6;
  font: 13px/1.45 -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; color: var(--fg); }
@media (prefers-color-scheme: dark) {
  .root { --bg: #1a1728; --fg: #ededf2; --muted: #a1a1ad; --line: #34304a; --soft: #2a2442; --bubble: #231f35; }
}
.bar { position: fixed; right: 16px; bottom: 16px; z-index: 2147483646; display: flex; gap: 8px; }
button { font: inherit; cursor: pointer; border-radius: 9px; border: 1px solid var(--line); background: var(--bg);
  color: var(--fg); padding: 8px 12px; }
button.primary { background: var(--brand); border-color: var(--brand); color: #fff; font-weight: 600; }
button:disabled { opacity: .5; cursor: default; }
.panel { position: fixed; right: 16px; bottom: 64px; z-index: 2147483646; width: min(360px, calc(100vw - 32px));
  max-height: min(70vh, 560px); overflow: auto; background: var(--bg); border: 1px solid var(--line); border-radius: 12px;
  box-shadow: 0 12px 32px rgba(0,0,0,.18); padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.panel[hidden] { display: none; }
h2 { font-size: 14px; margin: 0; }
.muted { color: var(--muted); font-size: 12px; margin: 0; }
.error { color: #dc2626; font-size: 12px; margin: 0; }
button.link { border: 0; background: none; padding: 0; color: var(--muted); font-size: 12px; text-align: left; text-decoration: underline; }
.group { display: flex; flex-direction: column; gap: 8px; }
.group h3 { margin: 4px 0 0; font-size: 11px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase;
  color: var(--muted); }
.thread { border: 1px solid var(--line); border-radius: 10px; padding: 10px; display: flex; flex-direction: column;
  gap: 8px; }
.thread.active { border-color: var(--brand); box-shadow: 0 0 0 1px var(--brand); }
.thread-head { display: flex; align-items: center; gap: 8px; width: 100%; border: 0; padding: 0; background: none;
  text-align: left; color: var(--fg); }
.thread-head:hover .about { text-decoration: underline; }
.num { flex: none; min-width: 20px; height: 20px; border-radius: 10px 10px 10px 2px; background: var(--brand); color: #fff;
  font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; padding: 0 5px;
  box-sizing: border-box; }
.about { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.about b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.about span { color: var(--muted); font-size: 11px; }
.state { flex: none; font-size: 11px; border-radius: 6px; padding: 1px 6px; background: var(--soft); color: var(--brand); }
.state.done { background: rgba(16,185,129,.15); color: #059669; }
.msgs { display: flex; flex-direction: column; gap: 6px; }
.msg { display: flex; flex-direction: column; gap: 2px; background: var(--bubble); border-radius: 8px; padding: 6px 8px;
  border-left: 3px solid transparent; }
.msg.guest { border-left-color: var(--brand); }
.msg-head { display: flex; align-items: baseline; gap: 6px; }
.who { font-weight: 600; font-size: 12px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.when { margin-left: auto; flex: none; color: var(--muted); font-size: 11px; }
.says { white-space: pre-wrap; word-break: break-word; margin: 0; }
.preview { color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin: 0; }
.chevron { flex: none; color: var(--muted); font-size: 10px; transition: transform .15s; }
.thread.active .chevron { transform: rotate(90deg); }
textarea, input { font: inherit; color: var(--fg); background: var(--bg); border: 1px solid var(--line); border-radius: 8px;
  padding: 6px 8px; width: 100%; box-sizing: border-box; }
.row { display: flex; gap: 6px; justify-content: flex-end; }
form { display: flex; flex-direction: column; gap: 8px; margin: 0; }
.error:empty { display: none; }
.head { display: flex; align-items: center; gap: 8px; }
.head h2 { flex: 1; min-width: 0; }
button.close { border: 0; background: none; padding: 2px 6px; color: var(--muted); font-size: 16px; line-height: 1; }
.outline { position: fixed; z-index: 2147483645; pointer-events: none; border: 2px solid var(--brand); border-radius: 4px;
  background: rgba(110,82,247,.08); }
.pin { position: fixed; z-index: 2147483645; min-width: 22px; height: 22px; border-radius: 11px 11px 11px 2px; padding: 0 6px;
  background: var(--brand); color: #fff; border: 0; font-size: 11px; font-weight: 700; box-sizing: border-box; }
`;

/** The overlay's one action, as every line of it names it: pick what to talk about, or the whole page. */
const ADD_LABEL = 'Add a comment';

type View = {
  guest?: ReviewGuest;
  threads: CommentThread[];
  space: string;
  pages: ReviewPage[];
  elements: Record<string, string>;
};

/** A node of the overlay, its text set as text: nothing a person wrote is ever read as markup. */
const node = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  text?: string
): HTMLElementTagNameMap[K] => {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }

  if (text !== undefined) {
    element.textContent = text;
  }

  return element;
};

const readGuestToken = (): string | undefined => {
  try {
    return window.localStorage.getItem(GUEST_KEY) ?? undefined;
  } catch {
    return undefined;
  }
};

const dropGuestToken = (): void => {
  try {
    window.localStorage.removeItem(GUEST_KEY);
  } catch {
    // Nothing kept, nothing to drop.
  }
};

const keepGuestToken = (guestToken: string): void => {
  try {
    window.localStorage.setItem(GUEST_KEY, guestToken);
  } catch {
    // A browser that keeps nothing asks for the name again on the next visit: the comments are kept either way.
  }
};

const elementOnPage = (elementId: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[${ELEMENT_MARKER}="${CSS.escape(elementId)}"]`);

/** Draws the overlay on this page for a review link's token: once, whatever asks again. */
export const mountReview = (token: string): void => {
  if (document.getElementById('plitzi-review')) {
    return;
  }

  const host = node('div', { id: 'plitzi-review' });
  const shadow = host.attachShadow({ mode: 'open' });
  const root = node('div', { class: 'root' });
  shadow.append(node('style', {}, STYLE), root);
  document.body.append(host);

  let guestToken = readGuestToken();
  const api: ReviewApi = reviewApi(token, () => guestToken);
  const view: View = { threads: [], space: '', pages: [], elements: {} };
  // The panel shows one of two things: the threads, or a new comment being written (`composing`) — picking what it is
  // about, then saying it. Switching between them gives up the other; closing gives up both.
  let composing = false;
  let picking = false;
  let picked: HTMLElement | undefined;
  let activeThread: string | undefined;
  let notice = '';

  const panel = node('section', { class: 'panel', 'aria-label': 'Comments on this page', hidden: '' });
  const outline = node('div', { class: 'outline', hidden: '' });
  const pins = node('div');
  const toggle = node('button', { type: 'button', 'aria-expanded': 'false' }, 'Comments');
  const comment = node('button', { type: 'button', class: 'primary' }, ADD_LABEL);
  const bar = node('div', { class: 'bar' });
  bar.append(toggle, comment);
  root.append(outline, pins, panel, bar);

  const show = (open: boolean) => {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };

  const placePins = () => {
    pins.replaceChildren(
      ...view.threads.flatMap(thread => {
        const target = elementOnPage(thread.elementId);
        const box = target?.getBoundingClientRect();
        if (!box || box.width === 0) {
          return [];
        }

        const number = String(threadNumbers(view.threads).get(thread.id) ?? '');
        const pin = node('button', { type: 'button', class: 'pin', 'aria-label': `Open comment ${number}` });
        pin.textContent = number;
        pin.style.left = `${String(Math.max(4, box.right - 12))}px`;
        pin.style.top = `${String(Math.max(4, box.top - 12))}px`;
        pin.addEventListener('click', () => {
          activeThread = thread.id;
          show(true);
          draw();
          shadow.querySelector(`[data-thread="${CSS.escape(thread.id)}"]`)?.scrollIntoView({ block: 'nearest' });
        });

        return [pin];
      })
    );
  };

  const form = (
    label: string,
    action: string,
    send: (text: string) => Promise<string | undefined>,
    onCancel?: () => void
  ) => {
    const wrap = node('form');
    const area = node('textarea', { rows: '3', 'aria-label': label, placeholder: label });
    const error = node('p', { class: 'error', role: 'alert' });
    const row = node('div', { class: 'row' });
    const submit = node('button', { type: 'submit', class: 'primary' }, action);
    if (onCancel) {
      const cancel = node('button', { type: 'button' }, 'Cancel');
      cancel.addEventListener('click', onCancel);
      row.append(cancel);
    }

    row.append(submit);
    wrap.append(area, error, row);
    wrap.addEventListener('submit', event => {
      event.preventDefault();
      const text = area.value.trim();
      if (!text) {
        return;
      }

      submit.disabled = true;
      void send(text).then(refused => {
        submit.disabled = false;
        error.textContent = refused ?? '';
        if (!refused) {
          area.value = '';
        }
      });
    });

    return wrap;
  };

  const nameForm = () => {
    const wrap = node('form');
    const input = node('input', { 'aria-label': 'Your name', placeholder: 'Your name', autocomplete: 'name' });
    const error = node('p', { class: 'error', role: 'alert' });
    const row = node('div', { class: 'row' });
    row.append(node('button', { type: 'submit', class: 'primary' }, 'Continue'));
    wrap.append(node('p', { class: 'muted' }, 'Your comments are signed with your name.'), input, error, row);
    wrap.addEventListener('submit', event => {
      event.preventDefault();
      void api.name(input.value).then(answer => {
        if (!answer.ok) {
          error.textContent = answer.error;

          return;
        }

        guestToken = answer.value.guestToken;
        keepGuestToken(guestToken);
        view.guest = answer.value.guest;
        // Named to write a comment: what it is about is picked next.
        if (composing) {
          startPicking();
        }

        draw();
      });
    });

    return wrap;
  };

  /** The thread brought forward: its element scrolled to and outlined — or, on another page, that page opened on it. */
  const goTo = (thread: CommentThread) => {
    activeThread = thread.id;
    const target = elementOnPage(thread.elementId);
    if (target) {
      // Outlined while its thread is open: the outline follows it as the page scrolls (`follow`).
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      draw();

      return;
    }

    const page = view.pages.find(each => each.id === thread.pageId);
    if (page?.path) {
      window.location.assign(threadAddress(page.path, REVIEW_PARAM, token, thread.id));

      return;
    }

    notice = `Open “${page?.name ?? 'its page'}” from the site to see what this comment is about.`;
    draw();
  };

  const threadCard = (thread: CommentThread, onThisPage: boolean) => {
    const open = activeThread === thread.id;
    const card = node('article', { class: open ? 'thread active' : 'thread', 'data-thread': thread.id });
    const page = view.pages.find(each => each.id === thread.pageId);
    const about = node('span', { class: 'about' });
    about.append(
      node(
        'b',
        {},
        view.elements[thread.elementId] ?? (thread.elementId === thread.pageId ? 'The whole page' : 'An element')
      ),
      node(
        'span',
        {},
        `${onThisPage ? 'On this page' : `On ${page?.name ?? 'another page'} · go there`} · ${String(thread.messages.length)} ${thread.messages.length === 1 ? 'message' : 'messages'}`
      )
    );
    const head = node('button', { type: 'button', class: 'thread-head', 'aria-expanded': String(open) });
    head.append(
      node('span', { class: 'num' }, String(threadNumbers(view.threads).get(thread.id) ?? '')),
      about,
      node(
        'span',
        { class: thread.status === 'resolved' ? 'state done' : 'state' },
        thread.status === 'resolved' ? 'Resolved' : 'Open'
      ),
      node('span', { class: 'chevron', 'aria-hidden': 'true' }, '▶')
    );
    // Pressed open, it folds; folded, it opens and goes to its element — on another page, there.
    head.addEventListener('click', () => {
      if (open) {
        activeThread = undefined;
        draw();

        return;
      }

      goTo(thread);
    });
    card.append(head);
    const last = thread.messages.at(-1);
    if (!open && last) {
      card.append(node('p', { class: 'preview' }, `${signedBy(last)}: ${last.body}`));
    }

    if (open) {
      const now = Date.now();
      const messages = node('div', { class: 'msgs' });
      for (const message of thread.messages) {
        const line = node('div', { class: message.guest ? 'msg guest' : 'msg' });
        const top = node('div', { class: 'msg-head' });
        top.append(
          node('span', { class: 'who' }, signedBy(message)),
          node('span', { class: 'when' }, agoOf(message.at, now))
        );
        line.append(top, node('p', { class: 'says' }, message.body));
        messages.append(line);
      }

      card.append(messages);
      if (thread.status === 'resolved') {
        card.append(node('p', { class: 'muted' }, 'Resolved by the team.'));
      } else if (view.guest) {
        card.append(
          form('Reply', 'Reply', async text => {
            const answer = await api.reply(thread.id, text);
            if (!answer.ok) {
              return answer.error;
            }

            view.threads = [answer.value, ...view.threads.filter(each => each.id !== answer.value.id)];
            draw();

            return undefined;
          })
        );
      }
    }

    card.addEventListener('mouseenter', () => outlineOn(elementOnPage(thread.elementId) ?? undefined));
    card.addEventListener('mouseleave', restOutline);

    return card;
  };

  const outlineOn = (target: HTMLElement | undefined) => {
    const box = target?.getBoundingClientRect();
    outline.hidden = !box;
    if (box) {
      Object.assign(outline.style, {
        left: `${String(box.left)}px`,
        top: `${String(box.top)}px`,
        width: `${String(box.width)}px`,
        height: `${String(box.height)}px`
      });
    }
  };

  /**
   * What the page keeps outlined when nothing is pointed at: the element picked to comment on, or the open thread's
   * while the panel shows it — none while picking, whose outline follows the pointer.
   */
  function restOutline() {
    if (picking) {
      return;
    }

    if (composing) {
      outlineOn(picked);

      return;
    }

    const open = !panel.hidden && activeThread ? view.threads.find(each => each.id === activeThread) : undefined;
    outlineOn(open ? (elementOnPage(open.elementId) ?? undefined) : undefined);
  }

  /** Picking what a new comment is about: the pointer outlines what is under it, a click picks it. */
  function startPicking() {
    picking = true;
    picked = undefined;
    document.documentElement.style.setProperty('cursor', 'crosshair');
  }

  function stopPicking() {
    picking = false;
    document.documentElement.style.removeProperty('cursor');
  }

  /** A new comment given up — or written: nothing picked, the pointer the page's again. */
  function endComposing() {
    composing = false;
    picked = undefined;
    stopPicking();
  }

  /** A new comment begun: the panel on it — the name asked first, then what it is about. */
  function startComposing() {
    composing = true;
    if (view.guest) {
      startPicking();
    }

    show(true);
    draw();
  }

  /** The panel closed, whatever it showed: a comment being written is given up with it. */
  function closePanel() {
    endComposing();
    show(false);
    draw();
  }

  function draw() {
    // Each group in the numbers' order, as the pins on the page count them.
    const numbers = threadNumbers(view.threads);
    const byNumber = [...view.threads].sort((a, b) => (numbers.get(a.id) ?? 0) - (numbers.get(b.id) ?? 0));
    const { here, elsewhere } = threadsByPlace(byNumber, elementId => elementOnPage(elementId) !== null);
    toggle.textContent = view.threads.length > 0 ? `Comments · ${String(view.threads.length)}` : 'Comments';
    comment.textContent = composing ? 'Cancel' : ADD_LABEL;
    const close = node('button', { type: 'button', class: 'close', 'aria-label': 'Close' }, '×');
    close.addEventListener('click', closePanel);
    const head = node('div', { class: 'head' });
    head.append(node('h2', {}, composing ? 'New comment' : view.space ? `Review of ${view.space}` : 'Review'), close);
    const parts: Node[] = [head];
    if (notice) {
      parts.push(node('p', { class: 'error', role: 'alert' }, notice));
    }

    if (composing && !view.guest) {
      parts.push(nameForm());
    } else if (composing && picked) {
      const elementId = picked.getAttribute(ELEMENT_MARKER) ?? '';
      const target = picked;
      const wholePage = target === pageRootIn(document);
      parts.push(
        node(
          'p',
          { class: 'muted' },
          wholePage ? 'Say what should change on this page.' : 'Say what should change on the element you picked.'
        ),
        form(
          'Your comment',
          'Comment',
          async text => {
            const answer = await api.open(elementId, contextOf(window.innerWidth, document.documentElement), text);
            if (!answer.ok) {
              return answer.error;
            }

            endComposing();
            activeThread = answer.value.id;
            view.threads = [answer.value, ...view.threads];
            draw();
            // What the new thread is on — its element's name, its page — is the server's to say: read again.
            void api.state().then(state => {
              if (state.ok) {
                view.pages = state.value.pages;
                view.elements = state.value.elements;
                draw();
              }
            });

            return undefined;
          },
          closePanel
        )
      );
      outlineOn(target);
    } else if (composing) {
      parts.push(node('p', { class: 'muted' }, 'Click what you want to talk about on the page — Esc to stop.'));
      const page = pageRootIn(document);
      if (page) {
        const whole = node('button', { type: 'button', class: 'link' }, 'Comment on the whole page instead');
        whole.addEventListener('click', () => {
          picked = page;
          stopPicking();
          draw();
        });
        parts.push(whole);
      }
    } else if (view.threads.length === 0) {
      parts.push(
        node(
          'p',
          { class: 'muted' },
          `No comments yet. Press “${ADD_LABEL}”, then click what you want to talk about, or comment on the whole page.`
        )
      );
    }

    if (!composing && here.length > 0) {
      const group = node('section', { class: 'group' });
      group.append(node('h3', {}, 'On this page'), ...here.map(thread => threadCard(thread, true)));
      parts.push(group);
    }

    for (const page of composing ? [] : view.pages) {
      const there = elsewhere.filter(thread => thread.pageId === page.id);
      if (there.length > 0) {
        const group = node('section', { class: 'group' });
        group.append(node('h3', {}, `On ${page.name}`), ...there.map(thread => threadCard(thread, false)));
        parts.push(group);
      }
    }

    if (!composing && view.guest) {
      const forget = node('button', { type: 'button', class: 'link' }, `Signed as ${view.guest.name} · forget my name`);
      forget.addEventListener('click', () => {
        void api.forget().then(answer => {
          if (!answer.ok) {
            notice = answer.error;
            draw();

            return;
          }

          dropGuestToken();
          guestToken = undefined;
          view.guest = undefined;
          notice = '';
          // What they wrote stays, signed "Guest": read again so it says so.
          void api.state().then(state => {
            if (state.ok) {
              view.threads = state.value.threads;
            }

            draw();
          });
        });
      });
      parts.push(forget);
    }

    panel.replaceChildren(...parts);
    placePins();
    restOutline();
  }

  // Pointing at the page while picking: what is under the pointer outlined, a click picks it — the page's own
  // handlers never see that click, so picking a link does not follow it.
  document.addEventListener(
    'mousemove',
    event => {
      if (picking) {
        outlineOn(elementAt(event.target));
      }
    },
    true
  );
  document.addEventListener(
    'click',
    event => {
      if (!picking || event.composedPath().includes(host)) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      const target = elementAt(event.target);
      if (target) {
        picked = target;
        stopPicking();
        show(true);
        draw();
      }
    },
    true
  );
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && composing) {
      closePanel();
    }
  });

  // "Comments" shows the threads — giving up a comment being written — or hides them; "Add a comment" begins one, and
  // while one is written it is its Cancel.
  toggle.addEventListener('click', () => {
    if (composing) {
      endComposing();
      show(true);
    } else {
      show(panel.hidden !== false);
    }

    draw();
  });
  comment.addEventListener('click', () => {
    if (composing) {
      closePanel();

      return;
    }

    startComposing();
  });

  let framed = false;
  const follow = () => {
    if (framed) {
      return;
    }

    framed = true;
    requestAnimationFrame(() => {
      framed = false;
      placePins();
      restOutline();
    });
  };
  window.addEventListener('scroll', follow, { passive: true, capture: true });
  window.addEventListener('resize', follow);

  /**
   * The thread a page was opened for (`#plitzi-thread=<id>`, from another page's card): the panel open on it, and its
   * element scrolled to once the page has drawn it — the hash taken off the address after.
   */
  const bringForward = (threadId: string | undefined) => {
    const thread = threadId ? view.threads.find(each => each.id === threadId) : undefined;
    if (!thread) {
      return;
    }

    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
    activeThread = thread.id;
    show(true);
    draw();
    const until = Date.now() + 5000;
    const look = () => {
      if (elementOnPage(thread.elementId)) {
        goTo(thread);
      } else if (Date.now() < until) {
        window.setTimeout(look, 150);
      }
    };
    look();
  };

  void api.state().then(answer => {
    if (!answer.ok) {
      notice = answer.error;
      comment.disabled = true;
      show(true);
      draw();

      return;
    }

    view.space = answer.value.space;
    view.threads = answer.value.threads;
    view.pages = answer.value.pages;
    view.elements = answer.value.elements;
    if (answer.value.guest) {
      view.guest = answer.value.guest;
    }

    draw();
    bringForward(threadAskedIn(window.location.hash));
  });
};
