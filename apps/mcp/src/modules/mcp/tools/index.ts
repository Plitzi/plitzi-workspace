import { activityTool } from './activity';
import { applyTool } from './apply';
import { branchesTool } from './branches';
import { commentsTool, commentTool } from './comments';
import { describeOperationTool } from './describeOperation';
import { decisionsTool, deliveriesTool, reviewsTool } from './handover';
import { addPageTool, bindAttributeTool, placeComponentTool, setAttributesTool, setClassesTool } from './intents';
import { lookTool } from './look';
import { maintenanceTool } from './maintenance';
import { readTool } from './read';
import { publishTool, releasesTool, rollbackTool } from './releases';
import { renderTool } from './render';
import { searchTool } from './search';
import { sketchesTool, sketchTool } from './sketches';
import { spacesTool } from './spaces';
import { testTool } from './test';
import { tryFunctionTool } from './tryFunction';

import type { ToolDef } from './shared/tool';

export { apply, applyShape } from './apply';
export { search, searchShape } from './search';
export { read, readShape } from './read';
export { validateOperations } from './shared/validator';
export { operation } from './operations';

/** The MCP tool registry — the single source the server registers from. Adding a tool is: create its file with a
 *  ToolDef descriptor and append it here. */
export const tools: ToolDef[] = [
  applyTool,
  setAttributesTool,
  setClassesTool,
  bindAttributeTool,
  placeComponentTool,
  addPageTool,
  searchTool,
  describeOperationTool,
  readTool,
  spacesTool,
  renderTool,
  lookTool,
  tryFunctionTool,
  testTool,
  activityTool,
  commentsTool,
  commentTool,
  sketchesTool,
  sketchTool,
  releasesTool,
  publishTool,
  rollbackTool,
  maintenanceTool,
  branchesTool,
  reviewsTool,
  deliveriesTool,
  decisionsTool
];

export type { ToolContext, ToolDef } from './shared/tool';
export type { OpResult } from '../helpers';
export type { DefinitionSlotInput, DefinitionSlotPatch, ElementInput, Operation, OperationType } from './operations';
export type {
  ApplyInput,
  ChangedResource,
  Conflict,
  Persisters,
  WriteElement,
  WriteResponse,
  ValidationResult,
  MutationOutcome,
  SearchHit,
  SearchInput,
  SearchResponse,
  SearchPageHit,
  ReadInput,
  ReadResponse,
  ReadHit
} from '../types';
