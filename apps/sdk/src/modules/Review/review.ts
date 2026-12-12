import { reviewApi } from './api';
import { contextOf, elementAt, ELEMENT_MARKER, GUEST_KEY, pageRootIn, signedBy, threadsByPlace } from './helpers';

import type { ReviewApi } from './api';
import type { CommentThread, ReviewGuest } from '@plitzi/sdk-shared/comments';

export { mountCompare } from './compare';

/**
 * The review overlay: what a page opened with a review link (`?plitzi-review=<token>`) draws over the site — the
 * threads shared with the client, a pin on each element they are about, and a way to comment on an element by pointing
 * at it. Plain DOM in a shadow root of its own, so neither the page's styles reach it nor its own the page; every word
 * written by a person set as text, never as markup.
 */

const STYLE = `
:host { all: initial; }
.root { --bg: #ffffff; --fg: #18181b; --muted: #6b6b76; --line: #e4e4e7; --brand: #6e52f7; --soft: #f1edff;
  font: 13px/1.45 -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; color: var(--fg); }
@media (prefers-color-scheme: dark) {
  .root { --bg: #1a1728; --fg: #ededf2; --muted: #a1a1ad; --line: #34304a; --soft: #2a2442; }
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
.thread { border-top: 1px solid var(--line); padding-top: 8px; display: flex; flex-direction: column; gap: 6px; }
.thread.active { background: var(--soft); border-radius: 8px; padding: 8px; }
.who { font-weight: 600; }
.says { white-space: pre-wrap; word-break: break-word; margin: 0; }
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

type View = { guest?: ReviewGuest; threads: CommentThread[]; space: string };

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
  const view: View = { threads: [], space: '' };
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

        const pin = node('button', { type: 'button', class: 'pin', 'aria-label': `Open the comment on this element` });
        pin.textContent = String(thread.messages.length);
        pin.style.left = `${String(Math.max(4, box.right - 12))}px`;
        pin.style.top = `${String(Math.max(4, box.top - 12))}px`;
        pin.addEventListener('click', () => {
          activeThread = thread.id;
          show(true);
          draw();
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
        draw();
      });
    });

    return wrap;
  };

  const threadCard = (thread: CommentThread) => {
    const card = node('article', { class: activeThread === thread.id ? 'thread active' : 'thread' });
    for (const message of thread.messages) {
      const line = node('div');
      line.append(node('span', { class: 'who' }, signedBy(message)), node('p', { class: 'says' }, message.body));
      card.append(line);
    }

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

    card.addEventListener('mouseenter', () => outlineOn(elementOnPage(thread.elementId) ?? undefined));
    card.addEventListener('mouseleave', () => outlineOn(undefined));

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

  /** A comment given up before it is written: nothing picked, nothing outlined. */
  function cancelComment() {
    picked = undefined;
    outlineOn(undefined);
    draw();
  }

  /** The panel closed: a comment being written is given up with it, and picking stops. */
  function closePanel() {
    if (picking) {
      stopPicking();
    }

    picked = undefined;
    outlineOn(undefined);
    show(false);
  }

  function draw() {
    const { here, elsewhere } = threadsByPlace(view.threads, elementId => elementOnPage(elementId) !== null);
    toggle.textContent = here.length > 0 ? `Comments · ${String(here.length)}` : 'Comments';
    const close = node('button', { type: 'button', class: 'close', 'aria-label': 'Close' }, '×');
    close.addEventListener('click', closePanel);
    const head = node('div', { class: 'head' });
    head.append(node('h2', {}, view.space ? `Review of ${view.space}` : 'Review'), close);
    const parts: Node[] = [head];
    if (notice) {
      parts.push(node('p', { class: 'error', role: 'alert' }, notice));
    }

    if (!view.guest) {
      parts.push(nameForm());
    } else if (picked) {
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

            picked = undefined;
            outlineOn(undefined);
            activeThread = answer.value.id;
            view.threads = [answer.value, ...view.threads];
            draw();

            return undefined;
          },
          cancelComment
        )
      );
      outlineOn(target);
    } else {
      parts.push(
        node(
          'p',
          { class: 'muted' },
          picking
            ? 'Click what you want to talk about on the page — Esc to stop.'
            : `Press “${ADD_LABEL}”, then click what you want to talk about, or comment on the whole page.`
        )
      );
      const page = pageRootIn(document);
      if (picking && page) {
        const whole = node('button', { type: 'button', class: 'link' }, 'Comment on the whole page instead');
        whole.addEventListener('click', () => {
          picked = page;
          stopPicking();
        });
        parts.push(whole);
      }
    }

    parts.push(...here.map(threadCard));
    if (view.guest) {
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
    if (elsewhere.length > 0) {
      parts.push(node('p', { class: 'muted' }, `${String(elsewhere.length)} more on other pages of the site.`));
    }

    panel.replaceChildren(...parts);
    placePins();
  }

  const stopPicking = () => {
    picking = false;
    comment.textContent = ADD_LABEL;
    document.documentElement.style.removeProperty('cursor');
    draw();
  };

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
    if (event.key === 'Escape' && picking) {
      stopPicking();
      outlineOn(undefined);
    }
  });

  toggle.addEventListener('click', () => show(panel.hidden !== false));
  comment.addEventListener('click', () => {
    if (picking) {
      stopPicking();
      outlineOn(undefined);

      return;
    }

    picking = true;
    picked = undefined;
    comment.textContent = 'Cancel';
    document.documentElement.style.setProperty('cursor', 'crosshair');
    if (!view.guest) {
      show(true);
    }

    draw();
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
    });
  };
  window.addEventListener('scroll', follow, { passive: true, capture: true });
  window.addEventListener('resize', follow);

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
    if (answer.value.guest) {
      view.guest = answer.value.guest;
    }

    draw();
  });
};
