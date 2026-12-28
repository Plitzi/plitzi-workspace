/*
 * A tap before React listens is kept, and made again once the page has hydrated: until the SDK's `render` call nothing
 * on the page answers one, and the page has painted by then — a visitor sees a button and taps it. React replays what
 * lands between its listening and its hydrating; what lands before, it never hears. Only a tap the browser did nothing
 * with by itself is made again: a link followed, a field focused, a box ticked already happened, and once more would
 * undo or repeat it. A form sent is held instead — sent by the browser itself, it posted what was typed, a password
 * included, to the page's own address — and sent again, through the page, once it has hydrated. And what was typed or
 * ticked is put back: hydrating, React sets every field it controls to its state, which starts empty, and the visitor's
 * text was gone.
 *
 * Taps are kept until React listens; what is typed and sent, until it has all been put back: React hearing a send while
 * it hydrates runs it over the state it has, and answered "This field is required" over a filled field. In between, a
 * press of a form's own button is held as well: hydrated and not put back yet, the fields are empty, and the browser
 * refused the send itself, with no event to hold.
 *
 * Inlined before the page's markup (`template.ejs`), so a field is listened to from the moment it is there: in the
 * module script, which runs once the whole document has been read, what was typed while the rest arrived was lost. That
 * script calls `__plitziListening()` before its `render`.
 */
const __plitziTyped = new Map();
const __plitziKeepTyped = event => {
  const field = event.target;
  if (
    event.isTrusted &&
    (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)
  ) {
    const type = field instanceof HTMLInputElement ? field.type : '';
    __plitziTyped.set(
      field,
      type === 'file'
        ? { files: [...field.files] }
        : type === 'checkbox' || type === 'radio'
          ? { checked: field.checked }
          : { value: field.value }
    );
  }
};
document.addEventListener('input', __plitziKeepTyped, true);
document.addEventListener('change', __plitziKeepTyped, true);
const __plitziTaps = [];
const __plitziSends = [];
const __plitziHoldSend = event => {
  if (event.isTrusted && event.target instanceof HTMLFormElement) {
    event.preventDefault();
    event.stopImmediatePropagation();
    __plitziSends.push({ form: event.target, submitter: event.submitter });
  }
};
document.addEventListener('submit', __plitziHoldSend, true);
const __plitziKeepTap = event => {
  if (event.isTrusted && event.target instanceof Element) {
    __plitziTaps.push(event.target);
  }
};
document.addEventListener('click', __plitziKeepTap, true);
const __plitziPresses = [];
const __plitziHoldPress = event => {
  const button = event.isTrusted && event.target instanceof Element ? event.target.closest('button, input') : null;
  if (button && button.type === 'submit' && button.form) {
    event.preventDefault();
    event.stopImmediatePropagation();
    __plitziPresses.push(button);
  }
};
const __plitziActedAlone = target => {
  const native = target.closest('a[href], input, select, textarea, label, summary, [contenteditable], button');

  return (
    native !== null && !(native instanceof HTMLButtonElement && (native.type === 'button' || native.form === null))
  );
};
const __plitziListening = () => {
  document.removeEventListener('click', __plitziKeepTap, true);
  document.addEventListener('click', __plitziHoldPress, true);
  const letGo = () => {
    document.removeEventListener('click', __plitziHoldPress, true);
    document.removeEventListener('submit', __plitziHoldSend, true);
    document.removeEventListener('input', __plitziKeepTyped, true);
    document.removeEventListener('change', __plitziKeepTyped, true);
  };
  const root = document.getElementById('plitzi');
  if (!root) {
    letGo();

    return;
  }

  const tapAgain = () => {
    letGo();
    // Told to React even when the field still shows it: React hydrating takes what the field shows as the value it
    // knows, while its state is empty, and an event on a value it knows is no change. So the field is set to
    // something else through React's own tracker first, then to the visitor's through the element's setter, which
    // the tracker does not see — and the event is then the change it is.
    for (const [field, kept] of __plitziTyped) {
      if (!field.isConnected) {
        continue;
      }

      if ('checked' in kept) {
        field.checked = !kept.checked;
        field.click();
      } else if ('files' in kept) {
        // The files themselves, in a list made anew: hydrating empties the field, and the list it had with it.
        const picked = new DataTransfer();
        for (const file of kept.files) {
          picked.items.add(file);
        }

        field.files = picked.files;
        field.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        field.value = kept.value === '' ? ' ' : '';
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set?.call(field, kept.value);
        field.dispatchEvent(new Event(field instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
      }
    }

    __plitziTyped.clear();
    for (const target of __plitziTaps.splice(0)) {
      if (target.isConnected && !__plitziActedAlone(target)) {
        target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
      }
    }

    // Pressed twice while the page got ready, a form is sent once.
    const sent = new Set();
    for (const { form, submitter } of __plitziSends.splice(0)) {
      if (form.isConnected && !sent.has(form)) {
        sent.add(form);
        form.requestSubmit(submitter?.isConnected && submitter.form === form ? submitter : undefined);
      }
    }

    for (const button of __plitziPresses.splice(0)) {
      if (button.isConnected && !sent.has(button.form)) {
        sent.add(button.form);
        button.click();
      }
    }
  };
  // A frame after the page says it hydrated: the effects of that commit, which wire the flows, have run by then.
  const later = () => requestAnimationFrame(() => setTimeout(tapAgain));
  const hydrated = () => root.querySelector('[data-hydrated]') !== null;
  if (hydrated()) {
    later();

    return;
  }

  const watch = new MutationObserver(() => {
    if (hydrated()) {
      watch.disconnect();
      later();
    }
  });
  watch.observe(root, { attributes: true, attributeFilter: ['data-hydrated'], subtree: true });
};
