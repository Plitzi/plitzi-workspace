import { deleteDefinitionOp } from './definitions/deleteDefinition';
import { patchDefinitionOp } from './definitions/patchDefinition';
import { upsertDefinitionOp } from './definitions/upsertDefinition';
import { upsertDefinitionsOp } from './definitions/upsertDefinitions';
import { deleteFontOp } from './fonts/deleteFont';
import { upsertFontOp } from './fonts/upsertFont';
import { deleteGlobalStyleOp } from './globalStyles/deleteGlobalStyle';
import { patchGlobalStyleOp } from './globalStyles/patchGlobalStyle';
import { upsertGlobalStyleOp } from './globalStyles/upsertGlobalStyle';
import { deleteIdStyleOp } from './idStyles/deleteIdStyle';
import { patchIdStyleOp } from './idStyles/patchIdStyle';
import { upsertIdStyleOp } from './idStyles/upsertIdStyle';
import { deleteKeyframesOp } from './keyframes/deleteKeyframes';
import { upsertKeyframesOp } from './keyframes/upsertKeyframes';
import { deleteStyleVariableOp } from './variables/deleteStyleVariable';
import { upsertStyleVariableOp } from './variables/upsertStyleVariable';

// The style-schema write vocabulary, keyed by op type — feeds the discriminated union in tools/operations.ts.
export const styleOps = {
  upsertDefinition: upsertDefinitionOp,
  upsertDefinitions: upsertDefinitionsOp,
  patchDefinition: patchDefinitionOp,
  deleteDefinition: deleteDefinitionOp,
  upsertGlobalStyle: upsertGlobalStyleOp,
  patchGlobalStyle: patchGlobalStyleOp,
  deleteGlobalStyle: deleteGlobalStyleOp,
  upsertIdStyle: upsertIdStyleOp,
  patchIdStyle: patchIdStyleOp,
  deleteIdStyle: deleteIdStyleOp,
  upsertStyleVariable: upsertStyleVariableOp,
  deleteStyleVariable: deleteStyleVariableOp,
  upsertFont: upsertFontOp,
  deleteFont: deleteFontOp,
  upsertKeyframes: upsertKeyframesOp,
  deleteKeyframes: deleteKeyframesOp
};
