/** The review overlay's own styles, in its shadow root: neither the page's reach it nor these the page. */
export const REVIEW_STYLE = `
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
.target { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--muted); }
.target select { flex: 1; min-width: 0; font: inherit; color: var(--fg); background: var(--bg); border: 1px solid var(--line);
  border-radius: 8px; padding: 5px 6px; }
.msgs { display: flex; flex-direction: column; gap: 6px; }
.msg { display: flex; flex-direction: column; gap: 4px; background: var(--bubble); border-radius: 8px; padding: 6px 8px; }
.msg-head { display: flex; align-items: center; gap: 6px; }
.mark { flex: none; width: 18px; height: 18px; border-radius: 9px; display: inline-flex; align-items: center;
  justify-content: center; font-size: 10px; font-weight: 700; background: var(--line); color: var(--fg); }
.mark.guest { background: var(--brand); color: #fff; }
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
