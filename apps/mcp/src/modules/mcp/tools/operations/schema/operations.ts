import { deleteBindingOp } from './bindings/deleteBinding';
import { patchBindingOp } from './bindings/patchBinding';
import { upsertBindingOp } from './bindings/upsertBinding';
import { deleteComponentOp, upsertComponentOp } from './components';
import { addSpecOp } from './elements/addSpec';
import { deleteElementOp } from './elements/deleteElement';
import { moveElementOp } from './elements/moveElement';
import { patchElementOp } from './elements/patchElement';
import { repeatElementOp } from './elements/repeatElement';
import { upsertElementOp } from './elements/upsertElement';
import { deleteFlagOp } from './flags/deleteFlag';
import { upsertFlagOp } from './flags/upsertFlag';
import { deleteFolderOp } from './folders/deleteFolder';
import { upsertFolderOp } from './folders/upsertFolder';
import { deleteInteractionOp } from './interactions/deleteInteraction';
import { patchInteractionNodeOp } from './interactions/patchInteractionNode';
import { upsertInteractionFlowOp } from './interactions/upsertInteractionFlow';
import { deleteLayoutOp } from './pages/deleteLayout';
import { deletePageOp } from './pages/deletePage';
import { upsertLayoutOp } from './pages/upsertLayout';
import { upsertPageOp } from './pages/upsertPage';
import { deleteKeyframesOp } from './settings/deleteKeyframes';
import { patchSettingsOp } from './settings/patchSettings';
import { upsertKeyframesOp } from './settings/upsertKeyframes';
import { deleteVariableOp } from './variables/deleteVariable';
import { upsertVariableOp } from './variables/upsertVariable';

// The element-schema write vocabulary, keyed by op type — feeds the discriminated union in tools/operations.ts.
export const elementOps = {
  upsertElement: upsertElementOp,
  repeatElement: repeatElementOp,
  patchElement: patchElementOp,
  deleteElement: deleteElementOp,
  moveElement: moveElementOp,
  addSpec: addSpecOp,
  upsertPage: upsertPageOp,
  deletePage: deletePageOp,
  upsertLayout: upsertLayoutOp,
  deleteLayout: deleteLayoutOp,
  upsertFolder: upsertFolderOp,
  deleteFolder: deleteFolderOp,
  upsertVariable: upsertVariableOp,
  deleteVariable: deleteVariableOp,
  upsertFlag: upsertFlagOp,
  deleteFlag: deleteFlagOp,
  upsertBinding: upsertBindingOp,
  patchBinding: patchBindingOp,
  deleteBinding: deleteBindingOp,
  upsertInteractionFlow: upsertInteractionFlowOp,
  patchInteractionNode: patchInteractionNodeOp,
  deleteInteraction: deleteInteractionOp,
  patchSettings: patchSettingsOp,
  upsertKeyframes: upsertKeyframesOp,
  deleteKeyframes: deleteKeyframesOp,
  upsertComponent: upsertComponentOp,
  deleteComponent: deleteComponentOp
};
