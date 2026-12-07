/**
 * The scripts of a raw HTML block, apart from its markup. The markup is drawn as written, on the server and in the
 * browser alike; the scripts are never in it. In the page's HTML a script ran as the browser read it, and ran again
 * when the block, hydrating, inserted it to make it run — a third party's tag counted every visit twice. Now they run
 * once, inserted by the block when it mounts, in the order written.
 */

/** A `<script>` as written: its attributes, and its code when it has no `src`. */
export type BlockScript = { attributes: [name: string, value: string][]; code: string };

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const ATTRIBUTE = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

/** The markup with its scripts taken out, and the scripts in the order they were written. */
export const splitScripts = (content: string): { markup: string; scripts: BlockScript[] } => {
  const scripts: BlockScript[] = [];
  const markup = content.replace(SCRIPT, (_, attributes: string, code: string) => {
    scripts.push({
      // A value written in double quotes, single quotes or none; an attribute with no value (`async`) is empty.
      attributes: [...attributes.matchAll(ATTRIBUTE)].map((match): [string, string] => [
        match[1],
        match.at(2) ?? match.at(3) ?? match.at(4) ?? ''
      ]),
      code
    });

    return '';
  });

  return { markup, scripts };
};

const isAsync = ({ attributes }: BlockScript): boolean =>
  attributes.some(([name]) => name.toLowerCase() === 'async' || name.toLowerCase() === 'defer');

/** One script, inserted into `container` so the browser runs it; settles once it has run (or failed to load). */
const insertScript = (container: HTMLElement, { attributes, code }: BlockScript): Promise<void> =>
  new Promise(resolve => {
    const document = container.ownerDocument;
    const script = document.createElement('script');
    let external = false;
    for (const [name, value] of attributes) {
      external ||= name.toLowerCase() === 'src';
      script.setAttribute(name, value);
    }

    if (external) {
      // A script that does not load is the third party's; the ones after it still run.
      script.addEventListener('load', () => resolve());
      script.addEventListener('error', () => resolve());
    } else {
      script.textContent = code;
    }

    container.append(script);
    if (!external) {
      resolve();
    }
  });

/** Every script, `async`/`defer` ones at once and the rest one after another, as the browser would have run them. */
export const runScripts = async (container: HTMLElement, scripts: BlockScript[]): Promise<void> => {
  for (const script of scripts.filter(isAsync)) {
    void insertScript(container, script);
  }

  for (const script of scripts.filter(each => !isAsync(each))) {
    await insertScript(container, script);
  }
};
