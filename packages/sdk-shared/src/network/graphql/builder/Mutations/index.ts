import SpaceAddActionMutation from './Space/actions/SpaceAddActionMutation';
import SpaceRemoveActionMutation from './Space/actions/SpaceRemoveActionMutation';
import SpaceRunActionMutation from './Space/actions/SpaceRunActionMutation';
import SpaceUpdateActionMutation from './Space/actions/SpaceUpdateActionMutation';
import SpaceAddCdnBucketMutation from './Space/cdns/SpaceAddCdnBucketMutation';
import SpaceAddCdnMutation from './Space/cdns/SpaceAddCdnMutation';
import SpaceRemoveCdnBucketMutation from './Space/cdns/SpaceRemoveCdnBucketMutation';
import SpaceRemoveCdnMutation from './Space/cdns/SpaceRemoveCdnMutation';
import SpaceSetCdnCredentialMutation from './Space/cdns/SpaceSetCdnCredentialMutation';
import SpaceUpdateCdnBucketMutation from './Space/cdns/SpaceUpdateCdnBucketMutation';
import SpaceUpdateCdnMutation from './Space/cdns/SpaceUpdateCdnMutation';
import SpaceAddComponentMutation from './Space/components/SpaceAddComponentMutation';
import SpaceDetachInstanceMutation from './Space/components/SpaceDetachInstanceMutation';
import SpaceRemoveComponentMutation from './Space/components/SpaceRemoveComponentMutation';
import SpaceUpdateComponentMutation from './Space/components/SpaceUpdateComponentMutation';
import SpaceAddConnectorMutation from './Space/connectors/SpaceAddConnectorMutation';
import SpaceRemoveConnectorMutation from './Space/connectors/SpaceRemoveConnectorMutation';
import SpaceSampleConnectorMutation from './Space/connectors/SpaceSampleConnectorMutation';
import SpaceUpdateConnectorMutation from './Space/connectors/SpaceUpdateConnectorMutation';
import SpaceAddCredentialMutation from './Space/credentials/SpaceAddCredentialMutation';
import SpaceRemoveCredentialMutation from './Space/credentials/SpaceRemoveCredentialMutation';
import SpaceUpdateCredentialMutation from './Space/credentials/SpaceUpdateCredentialMutation';
import SpaceSaveDataMutation from './Space/data/SpaceSaveDataMutation';
import SpacePublishFlagsMutation from './Space/flags/SpacePublishFlagsMutation';
import SpaceRemoveFlagMutation from './Space/flags/SpaceRemoveFlagMutation';
import SpaceSetFlagMutation from './Space/flags/SpaceSetFlagMutation';
import SpaceAddPageFolderMutation from './Space/folders/SpaceAddPageFolderMutation';
import SpaceRemovePageFolderMutation from './Space/folders/SpaceRemovePageFolderMutation';
import SpaceUpdatePageFolderMutation from './Space/folders/SpaceUpdatePageFolderMutation';
import SpaceInstallTemplateFunctionsMutation from './Space/functions/SpaceInstallTemplateFunctionsMutation';
import SpaceRemoveFunctionsMutation from './Space/functions/SpaceRemoveFunctionsMutation';
import SpaceSaveFunctionsMutation from './Space/functions/SpaceSaveFunctionsMutation';
import SpaceTryFunctionMutation from './Space/functions/SpaceTryFunctionMutation';
import InboxMarkReadMutation from './Space/InboxMarkReadMutation';
import SpaceSaveInstructionsMutation from './Space/instructions/SpaceSaveInstructionsMutation';
import SpaceControlJobMutation from './Space/jobs/SpaceControlJobMutation';
import {
  SpaceMaintenanceBeginMutation,
  SpaceMaintenanceEndMutation
} from './Space/maintenance/SpaceMaintenanceMutations';
import SpaceAddPageMutation from './Space/pages/SpaceAddPageMutation';
import SpaceHomePageMutation from './Space/pages/SpaceHomePageMutation';
import SpaceRemovePageMutation from './Space/pages/SpaceRemovePageMutation';
import SpaceUpdatePageMutation from './Space/pages/SpaceUpdatePageMutation';
import SpaceAddResourceMutation from './Space/resources/SpaceAddResourceMutation';
import SpaceMoveResourceMutation from './Space/resources/SpaceMoveResourceMutation';
import SpaceRemoveResourceMutation from './Space/resources/SpaceRemoveResourceMutation';
import SpaceRemoveRuntimeMutation from './Space/runtime/SpaceRemoveRuntimeMutation';
import SpaceRemoveRuntimeVariableMutation from './Space/runtime/SpaceRemoveRuntimeVariableMutation';
import SpaceSetRuntimeSizeMutation from './Space/runtime/SpaceSetRuntimeSizeMutation';
import SpaceSetRuntimeVariableMutation from './Space/runtime/SpaceSetRuntimeVariableMutation';
import SpaceStartRuntimeMutation from './Space/runtime/SpaceStartRuntimeMutation';
import SpaceStopRuntimeMutation from './Space/runtime/SpaceStopRuntimeMutation';
import SetNotificationPrefsMutation from './Space/SetNotificationPrefsMutation';
import SpaceMakeShareImageMutation from './Space/shareImage/SpaceMakeShareImageMutation';
import SpaceAddDomainMutation from './Space/SpaceAddDomainMutation';
import SpaceAddElementMutation from './Space/SpaceAddElementMutation';
import SpaceAddPluginMutation from './Space/SpaceAddPluginMutation';
import SpaceAddSnippetMutation from './Space/SpaceAddSnippetMutation';
import SpaceBranchCreateMutation from './Space/SpaceBranchCreateMutation';
import SpaceBranchMergeMutation from './Space/SpaceBranchMergeMutation';
import SpaceBranchRemoveMutation from './Space/SpaceBranchRemoveMutation';
import SpaceBranchUpdateMutation from './Space/SpaceBranchUpdateMutation';
import SpaceCancelDeployMutation from './Space/SpaceCancelDeployMutation';
import SpaceCancelScheduledPublishMutation from './Space/SpaceCancelScheduledPublishMutation';
import SpaceCommentApproveMutation from './Space/SpaceCommentApproveMutation';
import SpaceCommentAssignMutation from './Space/SpaceCommentAssignMutation';
import SpaceCommentCreateMutation from './Space/SpaceCommentCreateMutation';
import SpaceCommentDeleteMessageMutation from './Space/SpaceCommentDeleteMessageMutation';
import SpaceCommentDeleteThreadMutation from './Space/SpaceCommentDeleteThreadMutation';
import SpaceCommentEditMessageMutation from './Space/SpaceCommentEditMessageMutation';
import SpaceCommentFollowSketchPageMutation from './Space/SpaceCommentFollowSketchPageMutation';
import SpaceCommentReplyMutation from './Space/SpaceCommentReplyMutation';
import SpaceCommentRevertMutation from './Space/SpaceCommentRevertMutation';
import SpaceCommentSetMessageInternalMutation from './Space/SpaceCommentSetMessageInternalMutation';
import SpaceCommentSetSettingsMutation from './Space/SpaceCommentSetSettingsMutation';
import SpaceCommentSetStatusMutation from './Space/SpaceCommentSetStatusMutation';
import SpaceCommentSetVisibilityMutation from './Space/SpaceCommentSetVisibilityMutation';
import SpaceDecisionRemoveMutation from './Space/SpaceDecisionRemoveMutation';
import SpaceDecisionWriteMutation from './Space/SpaceDecisionWriteMutation';
import SpaceDeployMutation from './Space/SpaceDeployMutation';
import SpaceFixIssuesMutation from './Space/SpaceFixIssuesMutation';
import SpaceFollowMutation from './Space/SpaceFollowMutation';
import SpaceMarkDeliveredMutation from './Space/SpaceMarkDeliveredMutation';
import SpaceMarkLookedMutation from './Space/SpaceMarkLookedMutation';
import SpaceMoveElementMutation from './Space/SpaceMoveElementMutation';
import SpacePublishMutation from './Space/SpacePublishMutation';
import SpaceRedeployMutation from './Space/SpaceRedeployMutation';
import SpaceRemoveDomainMutation from './Space/SpaceRemoveDomainMutation';
import SpaceRemoveElementMutation from './Space/SpaceRemoveElementMutation';
import SpaceRemovePluginMutation from './Space/SpaceRemovePluginMutation';
import SpaceRenameElementMutation from './Space/SpaceRenameElementMutation';
import SpaceRestoreElementMutation from './Space/SpaceRestoreElementMutation';
import SpaceReviewLinkCreateMutation from './Space/SpaceReviewLinkCreateMutation';
import SpaceReviewLinkRevokeMutation from './Space/SpaceReviewLinkRevokeMutation';
import SpaceReviewRequestMutation from './Space/SpaceReviewRequestMutation';
import SpaceReviewSetPolicyMutation from './Space/SpaceReviewSetPolicyMutation';
import SpaceReviewVerdictMutation from './Space/SpaceReviewVerdictMutation';
import SpaceReviewWithdrawMutation from './Space/SpaceReviewWithdrawMutation';
import SpaceRollbackDraftMutation from './Space/SpaceRollbackDraftMutation';
import SpaceRollbackMutation from './Space/SpaceRollbackMutation';
import SpaceRunE2eTestsMutation from './Space/SpaceRunE2eTestsMutation';
import SpaceSchedulePublishMutation from './Space/SpaceSchedulePublishMutation';
import SpaceSetDesignSystemLockMutation from './Space/SpaceSetDesignSystemLockMutation';
import SpaceSetDomainSecurityMutation from './Space/SpaceSetDomainSecurityMutation';
import SpaceSetSlackMutation from './Space/SpaceSetSlackMutation';
import SpaceSetTargetMutation from './Space/SpaceSetTargetMutation';
import SpaceSetTestsMutation from './Space/SpaceSetTestsMutation';
import SpaceTargetAutomationMutation from './Space/SpaceTargetAutomationMutation';
import SpaceTestsStandingMutation from './Space/SpaceTestsStandingMutation';
import SpaceUpdateElementMutation from './Space/SpaceUpdateElementMutation';
import SpaceUpdateElementsMutation from './Space/SpaceUpdateElementsMutation';
import SpaceUpdatePluginMutation from './Space/SpaceUpdatePluginMutation';
import SpaceUpdateSchemaMutation from './Space/SpaceUpdateSchemaMutation';
import SpaceUpdateSettingsMutation from './Space/SpaceUpdateSettingsMutation';
import SpaceVerifyDomainMutation from './Space/SpaceVerifyDomainMutation';
import SpaceWebhookCreateMutation from './Space/SpaceWebhookCreateMutation';
import SpaceWebhookPingMutation from './Space/SpaceWebhookPingMutation';
import SpaceWebhookRemoveMutation from './Space/SpaceWebhookRemoveMutation';
import SpaceWebhookTurnSecretMutation from './Space/SpaceWebhookTurnSecretMutation';
import SpaceWebhookUpdateMutation from './Space/SpaceWebhookUpdateMutation';
import SpaceCleanStorageMutation from './Space/storage/SpaceCleanStorageMutation';
import SpaceAddTenantDomainMutation from './Space/tenants/SpaceAddTenantDomainMutation';
import SpaceCreateTenantMutation from './Space/tenants/SpaceCreateTenantMutation';
import SpaceDeleteTenantMutation from './Space/tenants/SpaceDeleteTenantMutation';
import SpaceExportDataKeyMutation from './Space/tenants/SpaceExportDataKeyMutation';
import SpaceInviteTenantMemberMutation from './Space/tenants/SpaceInviteTenantMemberMutation';
import SpaceRemoveTenantDomainMutation from './Space/tenants/SpaceRemoveTenantDomainMutation';
import SpaceSetAccountsMutation from './Space/tenants/SpaceSetAccountsMutation';
import SpaceSetTenancyMutation from './Space/tenants/SpaceSetTenancyMutation';
import SpaceUpdateTenantMutation from './Space/tenants/SpaceUpdateTenantMutation';
import SpaceVerifyTenantDomainMutation from './Space/tenants/SpaceVerifyTenantDomainMutation';
import SpaceAddVariableMutation from './Space/variables/SpaceAddVariableMutation';
import SpaceRemoveVariableMutation from './Space/variables/SpaceRemoveVariableMutation';
import SpaceUpdateVariableMutation from './Space/variables/SpaceUpdateVariableMutation';
import SpaceAddVisitorMutation from './Space/visitors/SpaceAddVisitorMutation';
import SpaceRemoveVisitorMutation from './Space/visitors/SpaceRemoveVisitorMutation';
import StyleAddFontMutation from './Style/fonts/StyleAddFontMutation';
import StyleRemoveFontMutation from './Style/fonts/StyleRemoveFontMutation';
import StyleUpdateFontMutation from './Style/fonts/StyleUpdateFontMutation';
import StyleRemoveKeyframesMutation from './Style/keyframes/StyleRemoveKeyframesMutation';
import StyleSetKeyframesMutation from './Style/keyframes/StyleSetKeyframesMutation';
import StyleAddSelectorMutation from './Style/selectors/StyleAddSelectorMutation';
import StyleRemoveSelectorMutation from './Style/selectors/StyleRemoveSelectorMutation';
import StyleRemoveSelectorsMutation from './Style/selectors/StyleRemoveSelectorsMutation';
import StyleUpdateSelectorMutation from './Style/selectors/StyleUpdateSelectorMutation';
import StyleAddSelectorVariableMutation from './Style/selectorVariables/StyleAddSelectorVariableMutation';
import StyleRemoveSelectorVariableMutation from './Style/selectorVariables/StyleRemoveSelectorVariableMutation';
import StyleUpdateSelectorVariableMutation from './Style/selectorVariables/StyleUpdateSelectorVariableMutation';
import StyleUpdateMutation from './Style/StyleUpdateMutation';
import StyleUpdateSettingsMutation from './Style/StyleUpdateSettingsMutation';
import StyleAddVariableMutation from './Style/variables/StyleAddVariableMutation';
import StyleRemoveVariableMutation from './Style/variables/StyleRemoveVariableMutation';
import StyleUpdateVariableMutation from './Style/variables/StyleUpdateVariableMutation';

import type { TSpaceAddActionMutation } from './Space/actions/SpaceAddActionMutation';
import type { TSpaceRemoveActionMutation } from './Space/actions/SpaceRemoveActionMutation';
import type { TSpaceRunActionMutation } from './Space/actions/SpaceRunActionMutation';
import type { TSpaceUpdateActionMutation } from './Space/actions/SpaceUpdateActionMutation';
import type { TSpaceAddCdnBucketMutation } from './Space/cdns/SpaceAddCdnBucketMutation';
import type { TSpaceAddCdnMutation } from './Space/cdns/SpaceAddCdnMutation';
import type { TSpaceRemoveCdnBucketMutation } from './Space/cdns/SpaceRemoveCdnBucketMutation';
import type { TSpaceRemoveCdnMutation } from './Space/cdns/SpaceRemoveCdnMutation';
import type { TSpaceSetCdnCredentialMutation } from './Space/cdns/SpaceSetCdnCredentialMutation';
import type { TSpaceUpdateCdnBucketMutation } from './Space/cdns/SpaceUpdateCdnBucketMutation';
import type { TSpaceUpdateCdnMutation } from './Space/cdns/SpaceUpdateCdnMutation';
import type { TSpaceAddComponentMutation } from './Space/components/SpaceAddComponentMutation';
import type { TSpaceDetachInstanceMutation } from './Space/components/SpaceDetachInstanceMutation';
import type { TSpaceRemoveComponentMutation } from './Space/components/SpaceRemoveComponentMutation';
import type { TSpaceUpdateComponentMutation } from './Space/components/SpaceUpdateComponentMutation';
import type { TSpaceAddConnectorMutation } from './Space/connectors/SpaceAddConnectorMutation';
import type { TSpaceRemoveConnectorMutation } from './Space/connectors/SpaceRemoveConnectorMutation';
import type { TSpaceSampleConnectorMutation } from './Space/connectors/SpaceSampleConnectorMutation';
import type { TSpaceUpdateConnectorMutation } from './Space/connectors/SpaceUpdateConnectorMutation';
import type { TSpaceSaveDataMutation } from './Space/data/SpaceSaveDataMutation';
import type { TSpacePublishFlagsMutation } from './Space/flags/SpacePublishFlagsMutation';
import type { TSpaceAddPageFolderMutation } from './Space/folders/SpaceAddPageFolderMutation';
import type { TSpaceRemovePageFolderMutation } from './Space/folders/SpaceRemovePageFolderMutation';
import type { TSpaceUpdatePageFolderMutation } from './Space/folders/SpaceUpdatePageFolderMutation';
import type { TSpaceInstallTemplateFunctionsMutation } from './Space/functions/SpaceInstallTemplateFunctionsMutation';
import type { TSpaceRemoveFunctionsMutation } from './Space/functions/SpaceRemoveFunctionsMutation';
import type { TSpaceSaveFunctionsMutation } from './Space/functions/SpaceSaveFunctionsMutation';
import type { TSpaceTryFunctionMutation } from './Space/functions/SpaceTryFunctionMutation';
import type { TInboxMarkReadMutation } from './Space/InboxMarkReadMutation';
import type { TSpaceSaveInstructionsMutation } from './Space/instructions/SpaceSaveInstructionsMutation';
import type { TSpaceControlJobMutation } from './Space/jobs/SpaceControlJobMutation';
import type {
  TSpaceMaintenanceBeginMutation,
  TSpaceMaintenanceEndMutation
} from './Space/maintenance/SpaceMaintenanceMutations';
import type { TSpaceAddPageMutation } from './Space/pages/SpaceAddPageMutation';
import type { TSpaceHomePageMutation } from './Space/pages/SpaceHomePageMutation';
import type { TSpaceRemovePageMutation } from './Space/pages/SpaceRemovePageMutation';
import type { TSpaceUpdatePageMutation } from './Space/pages/SpaceUpdatePageMutation';
import type { TSpaceAddResourceMutation } from './Space/resources/SpaceAddResourceMutation';
import type { TSpaceMoveResourceMutation } from './Space/resources/SpaceMoveResourceMutation';
import type { TSpaceRemoveResourceMutation } from './Space/resources/SpaceRemoveResourceMutation';
import type { TSetNotificationPrefsMutation } from './Space/SetNotificationPrefsMutation';
import type { TSpaceMakeShareImageMutation } from './Space/shareImage/SpaceMakeShareImageMutation';
import type { TSpaceAddDomainMutation } from './Space/SpaceAddDomainMutation';
import type { TSpaceAddPluginMutation } from './Space/SpaceAddPluginMutation';
import type { TSpaceBranchCreateMutation } from './Space/SpaceBranchCreateMutation';
import type { TSpaceBranchMergeMutation } from './Space/SpaceBranchMergeMutation';
import type { TSpaceBranchRemoveMutation } from './Space/SpaceBranchRemoveMutation';
import type { TSpaceBranchUpdateMutation } from './Space/SpaceBranchUpdateMutation';
import type { TSpaceCancelDeployMutation } from './Space/SpaceCancelDeployMutation';
import type { TSpaceCancelScheduledPublishMutation } from './Space/SpaceCancelScheduledPublishMutation';
import type { TSpaceCommentApproveMutation } from './Space/SpaceCommentApproveMutation';
import type { TSpaceCommentAssignMutation } from './Space/SpaceCommentAssignMutation';
import type { TSpaceCommentCreateMutation } from './Space/SpaceCommentCreateMutation';
import type { TSpaceCommentDeleteMessageMutation } from './Space/SpaceCommentDeleteMessageMutation';
import type { TSpaceCommentDeleteThreadMutation } from './Space/SpaceCommentDeleteThreadMutation';
import type { TSpaceCommentEditMessageMutation } from './Space/SpaceCommentEditMessageMutation';
import type { TSpaceCommentFollowSketchPageMutation } from './Space/SpaceCommentFollowSketchPageMutation';
import type { TSpaceCommentReplyMutation } from './Space/SpaceCommentReplyMutation';
import type { TSpaceCommentRevertMutation } from './Space/SpaceCommentRevertMutation';
import type { TSpaceCommentSetMessageInternalMutation } from './Space/SpaceCommentSetMessageInternalMutation';
import type { TSpaceCommentSetSettingsMutation } from './Space/SpaceCommentSetSettingsMutation';
import type { TSpaceCommentSetStatusMutation } from './Space/SpaceCommentSetStatusMutation';
import type { TSpaceCommentSetVisibilityMutation } from './Space/SpaceCommentSetVisibilityMutation';
import type { TSpaceDecisionRemoveMutation } from './Space/SpaceDecisionRemoveMutation';
import type { TSpaceDecisionWriteMutation } from './Space/SpaceDecisionWriteMutation';
import type { TSpaceDeployMutation } from './Space/SpaceDeployMutation';
import type { TSpaceFixIssuesMutation } from './Space/SpaceFixIssuesMutation';
import type { TSpaceFollowMutation } from './Space/SpaceFollowMutation';
import type { TSpaceMarkDeliveredMutation } from './Space/SpaceMarkDeliveredMutation';
import type { TSpaceMarkLookedMutation } from './Space/SpaceMarkLookedMutation';
import type { TSpacePublishMutation } from './Space/SpacePublishMutation';
import type { TSpaceRedeployMutation } from './Space/SpaceRedeployMutation';
import type { TSpaceRemoveDomainMutation } from './Space/SpaceRemoveDomainMutation';
import type { TSpaceRenameElementMutation } from './Space/SpaceRenameElementMutation';
import type { TSpaceRestoreElementMutation } from './Space/SpaceRestoreElementMutation';
import type { TSpaceReviewLinkCreateMutation } from './Space/SpaceReviewLinkCreateMutation';
import type { TSpaceReviewLinkRevokeMutation } from './Space/SpaceReviewLinkRevokeMutation';
import type { TSpaceReviewRequestMutation } from './Space/SpaceReviewRequestMutation';
import type { TSpaceReviewSetPolicyMutation } from './Space/SpaceReviewSetPolicyMutation';
import type { TSpaceReviewVerdictMutation } from './Space/SpaceReviewVerdictMutation';
import type { TSpaceReviewWithdrawMutation } from './Space/SpaceReviewWithdrawMutation';
import type { TSpaceRollbackDraftMutation } from './Space/SpaceRollbackDraftMutation';
import type { TSpaceRollbackMutation } from './Space/SpaceRollbackMutation';
import type { TSpaceRunE2eTestsMutation } from './Space/SpaceRunE2eTestsMutation';
import type { TSpaceSchedulePublishMutation } from './Space/SpaceSchedulePublishMutation';
import type { TSpaceSetDesignSystemLockMutation } from './Space/SpaceSetDesignSystemLockMutation';
import type { TSpaceSetDomainSecurityMutation } from './Space/SpaceSetDomainSecurityMutation';
import type { TSpaceSetSlackMutation } from './Space/SpaceSetSlackMutation';
import type { TSpaceSetTargetMutation } from './Space/SpaceSetTargetMutation';
import type { TSpaceSetTestsMutation } from './Space/SpaceSetTestsMutation';
import type { TSpaceTargetAutomationMutation } from './Space/SpaceTargetAutomationMutation';
import type { TSpaceTestsStandingMutation } from './Space/SpaceTestsStandingMutation';
import type { TSpaceUpdatePluginMutation } from './Space/SpaceUpdatePluginMutation';
import type { TSpaceVerifyDomainMutation } from './Space/SpaceVerifyDomainMutation';
import type { TSpaceWebhookCreateMutation } from './Space/SpaceWebhookCreateMutation';
import type { TSpaceWebhookPingMutation } from './Space/SpaceWebhookPingMutation';
import type { TSpaceWebhookRemoveMutation } from './Space/SpaceWebhookRemoveMutation';
import type { TSpaceWebhookTurnSecretMutation } from './Space/SpaceWebhookTurnSecretMutation';
import type { TSpaceWebhookUpdateMutation } from './Space/SpaceWebhookUpdateMutation';
import type { TSpaceCleanStorageMutation } from './Space/storage/SpaceCleanStorageMutation';
import type { TSpaceAddTenantDomainMutation } from './Space/tenants/SpaceAddTenantDomainMutation';
import type { TSpaceCreateTenantMutation } from './Space/tenants/SpaceCreateTenantMutation';
import type { TSpaceDeleteTenantMutation } from './Space/tenants/SpaceDeleteTenantMutation';
import type { TSpaceExportDataKeyMutation } from './Space/tenants/SpaceExportDataKeyMutation';
import type { TSpaceInviteTenantMemberMutation } from './Space/tenants/SpaceInviteTenantMemberMutation';
import type { TSpaceRemoveTenantDomainMutation } from './Space/tenants/SpaceRemoveTenantDomainMutation';
import type { TSpaceSetAccountsMutation } from './Space/tenants/SpaceSetAccountsMutation';
import type { TSpaceSetTenancyMutation } from './Space/tenants/SpaceSetTenancyMutation';
import type { TSpaceUpdateTenantMutation } from './Space/tenants/SpaceUpdateTenantMutation';
import type { TSpaceVerifyTenantDomainMutation } from './Space/tenants/SpaceVerifyTenantDomainMutation';

export type BuilderMutationsMap = {
  SpaceUpdateSchema: unknown;
  SpaceAddPage: TSpaceAddPageMutation;
  SpaceHomePage: TSpaceHomePageMutation;
  SpaceUpdatePage: TSpaceUpdatePageMutation;
  SpaceRemovePage: TSpaceRemovePageMutation;
  SpaceAddPageFolder: TSpaceAddPageFolderMutation;
  SpaceUpdatePageFolder: TSpaceUpdatePageFolderMutation;
  SpaceRemovePageFolder: TSpaceRemovePageFolderMutation;
  SpaceAddVariable: unknown;
  SpaceUpdateVariable: unknown;
  SpaceRemoveVariable: unknown;
  SpaceSetFlag: unknown;
  SpaceRemoveFlag: unknown;
  SpaceAddElement: unknown;
  SpaceUpdateElement: unknown;
  SpaceRenameElement: TSpaceRenameElementMutation;
  SpaceUpdateElements: unknown;
  SpaceRemoveElement: unknown;
  SpaceMoveElement: unknown;
  SpaceAddComponent: TSpaceAddComponentMutation;
  SpaceUpdateComponent: TSpaceUpdateComponentMutation;
  SpaceRemoveComponent: TSpaceRemoveComponentMutation;
  SpaceDetachInstance: TSpaceDetachInstanceMutation;
  SpaceAddSnippet: unknown;
  SpaceAddPlugin: TSpaceAddPluginMutation;
  SpaceUpdatePlugin: TSpaceUpdatePluginMutation;
  SpaceRemovePlugin: unknown;
  SpaceAddResource: TSpaceAddResourceMutation;
  SpaceMoveResource: TSpaceMoveResourceMutation;
  SpaceRemoveResource: TSpaceRemoveResourceMutation;
  SpaceCleanStorage: TSpaceCleanStorageMutation;
  SpaceAddCdn: TSpaceAddCdnMutation;
  SpaceUpdateCdn: TSpaceUpdateCdnMutation;
  SpaceSetCdnCredential: TSpaceSetCdnCredentialMutation;
  SpaceRemoveCdn: TSpaceRemoveCdnMutation;
  SpaceAddCdnBucket: TSpaceAddCdnBucketMutation;
  SpaceUpdateCdnBucket: TSpaceUpdateCdnBucketMutation;
  SpaceRemoveCdnBucket: TSpaceRemoveCdnBucketMutation;
  SpaceAddAction: TSpaceAddActionMutation;
  SpaceUpdateAction: TSpaceUpdateActionMutation;
  SpaceRemoveAction: TSpaceRemoveActionMutation;
  SpaceRunAction: TSpaceRunActionMutation;
  SpaceSaveData: TSpaceSaveDataMutation;
  SpaceSaveFunctions: TSpaceSaveFunctionsMutation;
  SpaceSaveInstructions: TSpaceSaveInstructionsMutation;
  SpaceRemoveFunctions: TSpaceRemoveFunctionsMutation;
  SpaceInstallTemplateFunctions: TSpaceInstallTemplateFunctionsMutation;
  SpaceTryFunction: TSpaceTryFunctionMutation;
  SpaceControlJob: TSpaceControlJobMutation;
  SpaceAddConnector: TSpaceAddConnectorMutation;
  SpaceUpdateConnector: TSpaceUpdateConnectorMutation;
  SpaceRemoveConnector: TSpaceRemoveConnectorMutation;
  SpaceSampleConnector: TSpaceSampleConnectorMutation;
  SpaceAddCredential: unknown;
  SpaceUpdateCredential: unknown;
  SpaceRemoveCredential: unknown;
  SpaceAddVisitor: unknown;
  SpaceRemoveVisitor: unknown;
  SpaceSetTenancy: TSpaceSetTenancyMutation;
  SpaceMakeShareImage: TSpaceMakeShareImageMutation;
  SpaceSetAccounts: TSpaceSetAccountsMutation;
  SpaceExportDataKey: TSpaceExportDataKeyMutation;
  SpaceCreateTenant: TSpaceCreateTenantMutation;
  SpaceUpdateTenant: TSpaceUpdateTenantMutation;
  SpaceDeleteTenant: TSpaceDeleteTenantMutation;
  SpaceAddTenantDomain: TSpaceAddTenantDomainMutation;
  SpaceVerifyTenantDomain: TSpaceVerifyTenantDomainMutation;
  SpaceRemoveTenantDomain: TSpaceRemoveTenantDomainMutation;
  SpaceInviteTenantMember: TSpaceInviteTenantMemberMutation;
  SpaceSetRuntimeVariable: string[];
  SpaceSetRuntimeSize: boolean;
  SpaceStartRuntime: boolean;
  SpaceStopRuntime: boolean;
  SpaceRemoveRuntimeVariable: string[];
  SpaceRemoveRuntime: boolean;
  SpacePublish: TSpacePublishMutation;
  SpacePublishFlags: TSpacePublishFlagsMutation;
  SpaceMaintenanceBegin: TSpaceMaintenanceBeginMutation;
  SpaceMaintenanceEnd: TSpaceMaintenanceEndMutation;
  SpaceFixIssues: TSpaceFixIssuesMutation;
  SpaceRestoreElement: TSpaceRestoreElementMutation;
  SpaceCommentCreate: TSpaceCommentCreateMutation;
  SpaceCommentReply: TSpaceCommentReplyMutation;
  SpaceCommentSetMessageInternal: TSpaceCommentSetMessageInternalMutation;
  SpaceCommentAssign: TSpaceCommentAssignMutation;
  SpaceCommentDeleteThread: TSpaceCommentDeleteThreadMutation;
  SpaceReviewRequest: TSpaceReviewRequestMutation;
  SpaceBranchMerge: TSpaceBranchMergeMutation;
  SpaceBranchUpdate: TSpaceBranchUpdateMutation;
  SpaceBranchRemove: TSpaceBranchRemoveMutation;
  SpaceBranchCreate: TSpaceBranchCreateMutation;
  SpaceMarkDelivered: TSpaceMarkDeliveredMutation;
  SpaceDecisionWrite: TSpaceDecisionWriteMutation;
  SpaceDecisionRemove: TSpaceDecisionRemoveMutation;
  SpaceSetDesignSystemLock: TSpaceSetDesignSystemLockMutation;
  SpaceSetSlack: TSpaceSetSlackMutation;
  SpaceWebhookPing: TSpaceWebhookPingMutation;
  SpaceWebhookRemove: TSpaceWebhookRemoveMutation;
  SpaceWebhookTurnSecret: TSpaceWebhookTurnSecretMutation;
  SpaceWebhookUpdate: TSpaceWebhookUpdateMutation;
  SpaceWebhookCreate: TSpaceWebhookCreateMutation;
  SpaceFollow: TSpaceFollowMutation;
  SetNotificationPrefs: TSetNotificationPrefsMutation;
  InboxMarkRead: TInboxMarkReadMutation;
  SpaceMarkLooked: TSpaceMarkLookedMutation;
  SpaceReviewVerdict: TSpaceReviewVerdictMutation;
  SpaceReviewWithdraw: TSpaceReviewWithdrawMutation;
  SpaceReviewSetPolicy: TSpaceReviewSetPolicyMutation;
  SpaceCommentSetSettings: TSpaceCommentSetSettingsMutation;
  SpaceCommentRevert: TSpaceCommentRevertMutation;
  SpaceRollbackDraft: TSpaceRollbackDraftMutation;
  SpaceCommentSetVisibility: TSpaceCommentSetVisibilityMutation;
  SpaceCommentApprove: TSpaceCommentApproveMutation;
  SpaceReviewLinkCreate: TSpaceReviewLinkCreateMutation;
  SpaceReviewLinkRevoke: TSpaceReviewLinkRevokeMutation;
  SpaceCommentFollowSketchPage: TSpaceCommentFollowSketchPageMutation;
  SpaceCommentSetStatus: TSpaceCommentSetStatusMutation;
  SpaceCommentEditMessage: TSpaceCommentEditMessageMutation;
  SpaceCommentDeleteMessage: TSpaceCommentDeleteMessageMutation;
  SpaceDeploy: TSpaceDeployMutation;
  SpaceRollback: TSpaceRollbackMutation;
  SpaceRedeploy: TSpaceRedeployMutation;
  SpaceCancelDeploy: TSpaceCancelDeployMutation;
  SpaceSetTarget: TSpaceSetTargetMutation;
  SpaceRemoveDomain: TSpaceRemoveDomainMutation;
  SpaceVerifyDomain: TSpaceVerifyDomainMutation;
  SpaceAddDomain: TSpaceAddDomainMutation;
  SpaceSetDomainSecurity: TSpaceSetDomainSecurityMutation;
  SpaceCancelScheduledPublish: TSpaceCancelScheduledPublishMutation;
  SpaceSchedulePublish: TSpaceSchedulePublishMutation;
  SpaceTargetAutomation: TSpaceTargetAutomationMutation;
  SpaceUpdateSettings: unknown;
  SpaceSetTests: TSpaceSetTestsMutation;
  SpaceTestsStanding: TSpaceTestsStandingMutation;
  SpaceRunE2eTests: TSpaceRunE2eTestsMutation;

  StyleAddSelector: unknown;
  StyleUpdateSelector: unknown;
  StyleRemoveSelector: unknown;
  StyleRemoveSelectors: unknown;
  StyleAddSelectorVariable: unknown;
  StyleUpdateSelectorVariable: unknown;
  StyleRemoveSelectorVariable: unknown;
  StyleAddFont: unknown;
  StyleUpdateFont: unknown;
  StyleRemoveFont: unknown;
  StyleSetKeyframes: unknown;
  StyleRemoveKeyframes: unknown;
  StyleAddVariable: unknown;
  StyleUpdateVariable: unknown;
  StyleRemoveVariable: unknown;
  StyleUpdate: unknown;
  StyleUpdateSettings: unknown;
};

const BuilderMutations: Record<keyof BuilderMutationsMap, string> = {
  SpaceUpdateSchema: SpaceUpdateSchemaMutation,
  SpaceAddPage: SpaceAddPageMutation,
  SpaceHomePage: SpaceHomePageMutation,
  SpaceUpdatePage: SpaceUpdatePageMutation,
  SpaceRemovePage: SpaceRemovePageMutation,
  SpaceAddPageFolder: SpaceAddPageFolderMutation,
  SpaceUpdatePageFolder: SpaceUpdatePageFolderMutation,
  SpaceRemovePageFolder: SpaceRemovePageFolderMutation,
  SpaceAddVariable: SpaceAddVariableMutation,
  SpaceUpdateVariable: SpaceUpdateVariableMutation,
  SpaceRemoveVariable: SpaceRemoveVariableMutation,
  SpaceSetFlag: SpaceSetFlagMutation,
  SpaceRemoveFlag: SpaceRemoveFlagMutation,
  SpaceAddElement: SpaceAddElementMutation,
  SpaceUpdateElement: SpaceUpdateElementMutation,
  SpaceRenameElement: SpaceRenameElementMutation,
  SpaceUpdateElements: SpaceUpdateElementsMutation,
  SpaceRemoveElement: SpaceRemoveElementMutation,
  SpaceMoveElement: SpaceMoveElementMutation,
  SpaceAddComponent: SpaceAddComponentMutation,
  SpaceUpdateComponent: SpaceUpdateComponentMutation,
  SpaceRemoveComponent: SpaceRemoveComponentMutation,
  SpaceDetachInstance: SpaceDetachInstanceMutation,
  SpaceAddSnippet: SpaceAddSnippetMutation,
  SpaceAddPlugin: SpaceAddPluginMutation,
  SpaceUpdatePlugin: SpaceUpdatePluginMutation,
  SpaceRemovePlugin: SpaceRemovePluginMutation,
  SpaceAddResource: SpaceAddResourceMutation,
  SpaceMoveResource: SpaceMoveResourceMutation,
  SpaceRemoveResource: SpaceRemoveResourceMutation,
  SpaceCleanStorage: SpaceCleanStorageMutation,
  SpaceAddCdn: SpaceAddCdnMutation,
  SpaceUpdateCdn: SpaceUpdateCdnMutation,
  SpaceSetCdnCredential: SpaceSetCdnCredentialMutation,
  SpaceRemoveCdn: SpaceRemoveCdnMutation,
  SpaceAddCdnBucket: SpaceAddCdnBucketMutation,
  SpaceUpdateCdnBucket: SpaceUpdateCdnBucketMutation,
  SpaceRemoveCdnBucket: SpaceRemoveCdnBucketMutation,
  SpaceAddAction: SpaceAddActionMutation,
  SpaceUpdateAction: SpaceUpdateActionMutation,
  SpaceRemoveAction: SpaceRemoveActionMutation,
  SpaceRunAction: SpaceRunActionMutation,
  SpaceSaveData: SpaceSaveDataMutation,
  SpaceSaveFunctions: SpaceSaveFunctionsMutation,
  SpaceSaveInstructions: SpaceSaveInstructionsMutation,
  SpaceRemoveFunctions: SpaceRemoveFunctionsMutation,
  SpaceInstallTemplateFunctions: SpaceInstallTemplateFunctionsMutation,
  SpaceTryFunction: SpaceTryFunctionMutation,
  SpaceControlJob: SpaceControlJobMutation,
  SpaceAddConnector: SpaceAddConnectorMutation,
  SpaceUpdateConnector: SpaceUpdateConnectorMutation,
  SpaceRemoveConnector: SpaceRemoveConnectorMutation,
  SpaceSampleConnector: SpaceSampleConnectorMutation,
  SpaceAddCredential: SpaceAddCredentialMutation,
  SpaceUpdateCredential: SpaceUpdateCredentialMutation,
  SpaceRemoveCredential: SpaceRemoveCredentialMutation,
  SpaceAddVisitor: SpaceAddVisitorMutation,
  SpaceRemoveVisitor: SpaceRemoveVisitorMutation,
  SpaceSetTenancy: SpaceSetTenancyMutation,
  SpaceMakeShareImage: SpaceMakeShareImageMutation,
  SpaceSetAccounts: SpaceSetAccountsMutation,
  SpaceExportDataKey: SpaceExportDataKeyMutation,
  SpaceCreateTenant: SpaceCreateTenantMutation,
  SpaceUpdateTenant: SpaceUpdateTenantMutation,
  SpaceDeleteTenant: SpaceDeleteTenantMutation,
  SpaceAddTenantDomain: SpaceAddTenantDomainMutation,
  SpaceVerifyTenantDomain: SpaceVerifyTenantDomainMutation,
  SpaceRemoveTenantDomain: SpaceRemoveTenantDomainMutation,
  SpaceInviteTenantMember: SpaceInviteTenantMemberMutation,
  SpaceSetRuntimeVariable: SpaceSetRuntimeVariableMutation,
  SpaceSetRuntimeSize: SpaceSetRuntimeSizeMutation,
  SpaceStartRuntime: SpaceStartRuntimeMutation,
  SpaceStopRuntime: SpaceStopRuntimeMutation,
  SpaceRemoveRuntimeVariable: SpaceRemoveRuntimeVariableMutation,
  SpaceRemoveRuntime: SpaceRemoveRuntimeMutation,
  SpacePublish: SpacePublishMutation,
  SpacePublishFlags: SpacePublishFlagsMutation,
  SpaceMaintenanceBegin: SpaceMaintenanceBeginMutation,
  SpaceMaintenanceEnd: SpaceMaintenanceEndMutation,
  SpaceFixIssues: SpaceFixIssuesMutation,
  SpaceRestoreElement: SpaceRestoreElementMutation,
  SpaceCommentCreate: SpaceCommentCreateMutation,
  SpaceCommentReply: SpaceCommentReplyMutation,
  SpaceCommentSetMessageInternal: SpaceCommentSetMessageInternalMutation,
  SpaceCommentAssign: SpaceCommentAssignMutation,
  SpaceCommentDeleteThread: SpaceCommentDeleteThreadMutation,
  SpaceReviewRequest: SpaceReviewRequestMutation,
  SpaceBranchMerge: SpaceBranchMergeMutation,
  SpaceBranchUpdate: SpaceBranchUpdateMutation,
  SpaceBranchRemove: SpaceBranchRemoveMutation,
  SpaceBranchCreate: SpaceBranchCreateMutation,
  SpaceMarkDelivered: SpaceMarkDeliveredMutation,
  SpaceDecisionWrite: SpaceDecisionWriteMutation,
  SpaceDecisionRemove: SpaceDecisionRemoveMutation,
  SpaceSetDesignSystemLock: SpaceSetDesignSystemLockMutation,
  SpaceSetSlack: SpaceSetSlackMutation,
  SpaceWebhookPing: SpaceWebhookPingMutation,
  SpaceWebhookRemove: SpaceWebhookRemoveMutation,
  SpaceWebhookTurnSecret: SpaceWebhookTurnSecretMutation,
  SpaceWebhookUpdate: SpaceWebhookUpdateMutation,
  SpaceWebhookCreate: SpaceWebhookCreateMutation,
  SpaceFollow: SpaceFollowMutation,
  SetNotificationPrefs: SetNotificationPrefsMutation,
  InboxMarkRead: InboxMarkReadMutation,
  SpaceMarkLooked: SpaceMarkLookedMutation,
  SpaceReviewVerdict: SpaceReviewVerdictMutation,
  SpaceReviewWithdraw: SpaceReviewWithdrawMutation,
  SpaceReviewSetPolicy: SpaceReviewSetPolicyMutation,
  SpaceCommentSetSettings: SpaceCommentSetSettingsMutation,
  SpaceCommentRevert: SpaceCommentRevertMutation,
  SpaceRollbackDraft: SpaceRollbackDraftMutation,
  SpaceCommentSetVisibility: SpaceCommentSetVisibilityMutation,
  SpaceCommentApprove: SpaceCommentApproveMutation,
  SpaceReviewLinkCreate: SpaceReviewLinkCreateMutation,
  SpaceReviewLinkRevoke: SpaceReviewLinkRevokeMutation,
  SpaceCommentFollowSketchPage: SpaceCommentFollowSketchPageMutation,
  SpaceCommentSetStatus: SpaceCommentSetStatusMutation,
  SpaceCommentEditMessage: SpaceCommentEditMessageMutation,
  SpaceCommentDeleteMessage: SpaceCommentDeleteMessageMutation,
  SpaceDeploy: SpaceDeployMutation,
  SpaceRollback: SpaceRollbackMutation,
  SpaceRedeploy: SpaceRedeployMutation,
  SpaceCancelDeploy: SpaceCancelDeployMutation,
  SpaceSetTarget: SpaceSetTargetMutation,
  SpaceRemoveDomain: SpaceRemoveDomainMutation,
  SpaceVerifyDomain: SpaceVerifyDomainMutation,
  SpaceAddDomain: SpaceAddDomainMutation,
  SpaceSetDomainSecurity: SpaceSetDomainSecurityMutation,
  SpaceCancelScheduledPublish: SpaceCancelScheduledPublishMutation,
  SpaceSchedulePublish: SpaceSchedulePublishMutation,
  SpaceTargetAutomation: SpaceTargetAutomationMutation,
  SpaceUpdateSettings: SpaceUpdateSettingsMutation,
  SpaceSetTests: SpaceSetTestsMutation,
  SpaceTestsStanding: SpaceTestsStandingMutation,
  SpaceRunE2eTests: SpaceRunE2eTestsMutation,

  StyleAddSelector: StyleAddSelectorMutation,
  StyleUpdateSelector: StyleUpdateSelectorMutation,
  StyleRemoveSelector: StyleRemoveSelectorMutation,
  StyleRemoveSelectors: StyleRemoveSelectorsMutation,
  StyleAddSelectorVariable: StyleAddSelectorVariableMutation,
  StyleUpdateSelectorVariable: StyleUpdateSelectorVariableMutation,
  StyleRemoveSelectorVariable: StyleRemoveSelectorVariableMutation,
  StyleAddFont: StyleAddFontMutation,
  StyleUpdateFont: StyleUpdateFontMutation,
  StyleRemoveFont: StyleRemoveFontMutation,
  StyleSetKeyframes: StyleSetKeyframesMutation,
  StyleRemoveKeyframes: StyleRemoveKeyframesMutation,
  StyleAddVariable: StyleAddVariableMutation,
  StyleUpdateVariable: StyleUpdateVariableMutation,
  StyleRemoveVariable: StyleRemoveVariableMutation,
  StyleUpdate: StyleUpdateMutation,
  StyleUpdateSettings: StyleUpdateSettingsMutation
};

export type { TSpaceFix } from './Space/SpaceFixIssuesMutation';
export type { TSpaceRestoreElementMutation } from './Space/SpaceRestoreElementMutation';
export type { TSpaceE2eResult, TSpaceE2eStepResult, TSpaceRunE2eTestsMutation } from './Space/SpaceRunE2eTestsMutation';

export default BuilderMutations;
