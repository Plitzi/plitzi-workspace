/** The package's version, written in by the build's `define`. Declared here rather than as a global, so the files that
 *  read it still compile where another package's typecheck reads them from source. */
declare const VERSION: string;

/**
 * Which build of the MCP answers: said in the handshake (`serverInfo`) and in the primer, so an agent — and whoever
 * reads its run — knows the server it worked against. Read when asked, never on import: a consumer that runs this
 * package from source has no `define`, and only a call that needs the version should meet that.
 */
export const mcpVersion = (): string => VERSION;
