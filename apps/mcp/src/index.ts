/** Everything this package offers: the MCP server, the tool engine that backs it, and the stages that mount all of
 *  it inside somebody else's page server.
 *
 *  A dedicated MCP deployment wants `@plitzi/sdk-mcp/server` instead — this barrel also pulls the draft-preview
 *  endpoint, which reaches into the SSR renderer. */

export { createServer } from './createServer';
export { buildMCPPipeline, mcpExtensions } from './pipeline';
export { createMcpOnlyStage, createMcpStage } from './stages/mcp';
export { createOAuthGuardStage, createOAuthStage } from '@plitzi/sdk-server/oauth';
export { previewStage } from './stages/preview';
export { createWidgetProxyStage } from './stages/proxy';
export { createPreview } from './preview/createPreview';

// The MCP server + its tool functions (also runnable in-process, by a host that calls them itself).
export {
  createMcpServer,
  handleMcp,
  serveMcp,
  readMcpBody,
  createHttpPreviewClient,
  createHttpScreenshotClient,
  createJourneyPlayer,
  createLocalScreenshotClient,
  resolveLocalBrowser,
  outlineOfSnapshot,
  outlineOfTree,
  unnamedControls
} from './modules/mcp';
export { apply, search, read, applyShape, searchShape, readShape, operation, tools } from './modules/mcp/tools';
export { ANSWER_BUDGETS, HOST_ANSWERS } from './modules/mcp/answerBudgets';

export type {
  McpServerContext,
  McpRequestOptions,
  PreviewClient,
  PreviewRequestBody,
  PreviewResult,
  HttpPreviewClientConfig,
  JourneyPlayer,
  JourneyPlayerConfig,
  JourneyPlaying,
  JourneysAsked,
  JourneysPlayed,
  ScreenshotClient,
  ScreenshotImage,
  ScreenshotResult,
  AccessibilityNode,
  AccessibilityOutline,
  CaptureView,
  UnnamedControl,
  Viewport,
  HttpScreenshotClientConfig
} from './modules/mcp';
export type {
  ApplyInput,
  SearchInput,
  SearchResponse,
  SearchHit,
  ReadInput,
  ReadResponse,
  ReadHit,
  WriteResponse,
  WriteElement,
  Persisters,
  Operation,
  ToolDef,
  ToolContext
} from './modules/mcp/tools';
export type { Space } from './modules/mcp/helpers';
export type { Env } from './modules/mcp/types';
export type { McpOptions, McpProxyOptions } from './options';
