import InitQuery from './InitQuery';
import InboxQuery from './Space/InboxQuery';
import NotificationPrefsQuery from './Space/NotificationPrefsQuery';
import SpaceActionEventsQuery from './Space/SpaceActionEventsQuery';
import SpaceActionsQuery from './Space/SpaceActionsQuery';
import SpaceActionTasksQuery from './Space/SpaceActionTasksQuery';
import SpaceActivityQuery from './Space/SpaceActivityQuery';
import SpaceBranchCompareQuery from './Space/SpaceBranchCompareQuery';
import SpaceBranchesQuery from './Space/SpaceBranchesQuery';
import SpaceCdnsQuery from './Space/SpaceCdnsQuery';
import SpaceCheckActionQuery from './Space/SpaceCheckActionQuery';
import SpaceClientGuideQuery from './Space/SpaceClientGuideQuery';
import SpaceCommentsQuery from './Space/SpaceCommentsQuery';
import SpaceConnectorsQuery from './Space/SpaceConnectorsQuery';
import SpaceCredentialsQuery from './Space/SpaceCredentialsQuery';
import SpaceDataQuery from './Space/SpaceDataQuery';
import SpaceDecisionsQuery from './Space/SpaceDecisionsQuery';
import SpaceDeliveriesQuery from './Space/SpaceDeliveriesQuery';
import SpaceDeliveryNotesQuery from './Space/SpaceDeliveryNotesQuery';
import SpaceDeployDetailQuery from './Space/SpaceDeployDetailQuery';
import SpaceDeploymentsQuery from './Space/SpaceDeploymentsQuery';
import SpaceDesignSystemQuery from './Space/SpaceDesignSystemQuery';
import SpaceFollowsQuery from './Space/SpaceFollowsQuery';
import SpaceFunctionsQuery from './Space/SpaceFunctionsQuery';
import SpaceHandoverSummaryQuery from './Space/SpaceHandoverSummaryQuery';
import SpaceInstructionsQuery from './Space/SpaceInstructionsQuery';
import SpaceIntegrationsQuery from './Space/SpaceIntegrationsQuery';
import SpaceIssuesQuery from './Space/SpaceIssuesQuery';
import SpaceJobsQuery from './Space/SpaceJobsQuery';
import SpaceLatestRevisionQuery from './Space/SpaceLatestRevisionQuery';
import SpaceMaintenanceQuery from './Space/SpaceMaintenanceQuery';
import SpacePageStatusQuery from './Space/SpacePageStatusQuery';
import SpacePublishCheckQuery from './Space/SpacePublishCheckQuery';
import SpaceQuotaQuery from './Space/SpaceQuotaQuery';
import SpaceReleasesQuery from './Space/SpaceReleasesQuery';
import SpaceResourcesQuery from './Space/SpaceResourcesQuery';
import SpaceReviewLinksQuery from './Space/SpaceReviewLinksQuery';
import SpaceReviewsQuery from './Space/SpaceReviewsQuery';
import SpaceRuntimeQuery from './Space/SpaceRuntimeQuery';
import SpaceScheduledPublishesQuery from './Space/SpaceScheduledPublishesQuery';
import SpaceSecurityQuery from './Space/SpaceSecurityQuery';
import SpaceShareImageQuery from './Space/SpaceShareImageQuery';
import SpaceSinceLastLookedQuery from './Space/SpaceSinceLastLookedQuery';
import SpaceSnapshotsQuery from './Space/SpaceSnapshotsQuery';
import SpaceStorageItemsQuery from './Space/SpaceStorageItemsQuery';
import SpaceStorageQuery from './Space/SpaceStorageQuery';
import SpaceTargetsQuery from './Space/SpaceTargetsQuery';
import SpaceTeamMetricsQuery from './Space/SpaceTeamMetricsQuery';
import SpaceTenancyQuery from './Space/SpaceTenancyQuery';
import SpaceTenantsQuery from './Space/SpaceTenantsQuery';
import SpaceTestsQuery from './Space/SpaceTestsQuery';
import SpaceVersionChangesQuery from './Space/SpaceVersionChangesQuery';
import SpaceVersionCompareQuery from './Space/SpaceVersionCompareQuery';
import SpaceVersionContentsQuery from './Space/SpaceVersionContentsQuery';
import SpaceVisitorsQuery from './Space/SpaceVisitorsQuery';
import SpaceWebhookDeliveriesQuery from './Space/SpaceWebhookDeliveriesQuery';

import type { TInitQuery } from './InitQuery';
import type { TInboxQuery } from './Space/InboxQuery';
import type { TNotificationPrefsQuery } from './Space/NotificationPrefsQuery';
import type { TSpaceActionEventsQuery } from './Space/SpaceActionEventsQuery';
import type { TSpaceActionsQuery } from './Space/SpaceActionsQuery';
import type { TSpaceActionTasksQuery } from './Space/SpaceActionTasksQuery';
import type { TSpaceActivityQuery } from './Space/SpaceActivityQuery';
import type { TSpaceBranchCompareQuery } from './Space/SpaceBranchCompareQuery';
import type { TSpaceBranchesQuery } from './Space/SpaceBranchesQuery';
import type { TSpaceCdnsQuery } from './Space/SpaceCdnsQuery';
import type { TSpaceCheckActionQuery } from './Space/SpaceCheckActionQuery';
import type { TSpaceClientGuideQuery } from './Space/SpaceClientGuideQuery';
import type { TSpaceCommentsQuery } from './Space/SpaceCommentsQuery';
import type { TSpaceConnectorsQuery } from './Space/SpaceConnectorsQuery';
import type { TSpaceCredentialsQuery } from './Space/SpaceCredentialsQuery';
import type { TSpaceDataQuery } from './Space/SpaceDataQuery';
import type { TSpaceDecisionsQuery } from './Space/SpaceDecisionsQuery';
import type { TSpaceDeliveriesQuery } from './Space/SpaceDeliveriesQuery';
import type { TSpaceDeliveryNotesQuery } from './Space/SpaceDeliveryNotesQuery';
import type { TSpaceDeployDetailQuery } from './Space/SpaceDeployDetailQuery';
import type { TSpaceDeploymentsQuery } from './Space/SpaceDeploymentsQuery';
import type { TSpaceDesignSystemQuery } from './Space/SpaceDesignSystemQuery';
import type { TSpaceFollowsQuery } from './Space/SpaceFollowsQuery';
import type { TSpaceFunctionsQuery } from './Space/SpaceFunctionsQuery';
import type { TSpaceHandoverSummaryQuery } from './Space/SpaceHandoverSummaryQuery';
import type { TSpaceInstructionsQuery } from './Space/SpaceInstructionsQuery';
import type { TSpaceIntegrationsQuery } from './Space/SpaceIntegrationsQuery';
import type { TSpaceIssuesQuery } from './Space/SpaceIssuesQuery';
import type { TSpaceJobsQuery } from './Space/SpaceJobsQuery';
import type { TSpaceLatestRevisionQuery } from './Space/SpaceLatestRevisionQuery';
import type { TSpaceMaintenanceQuery } from './Space/SpaceMaintenanceQuery';
import type { TSpacePageStatusQuery } from './Space/SpacePageStatusQuery';
import type { TSpacePublishCheckQuery } from './Space/SpacePublishCheckQuery';
import type { TSpaceQuotaQuery } from './Space/SpaceQuotaQuery';
import type { TSpaceReleasesQuery } from './Space/SpaceReleasesQuery';
import type { TSpaceResourcesQuery } from './Space/SpaceResourcesQuery';
import type { TSpaceReviewLinksQuery } from './Space/SpaceReviewLinksQuery';
import type { TSpaceReviewsQuery } from './Space/SpaceReviewsQuery';
import type { TSpaceRuntimeQuery } from './Space/SpaceRuntimeQuery';
import type { TSpaceScheduledPublishesQuery } from './Space/SpaceScheduledPublishesQuery';
import type { TSpaceSecurityQuery } from './Space/SpaceSecurityQuery';
import type { TSpaceShareImageQuery } from './Space/SpaceShareImageQuery';
import type { TSpaceSinceLastLookedQuery } from './Space/SpaceSinceLastLookedQuery';
import type { TSpaceSnapshotsQuery } from './Space/SpaceSnapshotsQuery';
import type { TSpaceStorageItemsQuery } from './Space/SpaceStorageItemsQuery';
import type { TSpaceStorageQuery } from './Space/SpaceStorageQuery';
import type { TSpaceTargetsQuery } from './Space/SpaceTargetsQuery';
import type { TSpaceTeamMetricsQuery } from './Space/SpaceTeamMetricsQuery';
import type { TSpaceTenancyQuery } from './Space/SpaceTenancyQuery';
import type { TSpaceTenantsQuery } from './Space/SpaceTenantsQuery';
import type { TSpaceTestsQuery } from './Space/SpaceTestsQuery';
import type { TSpaceVersionChangesQuery } from './Space/SpaceVersionChangesQuery';
import type { TSpaceVersionCompareQuery } from './Space/SpaceVersionCompareQuery';
import type { TSpaceVersionContentsQuery } from './Space/SpaceVersionContentsQuery';
import type { TSpaceVisitorsQuery } from './Space/SpaceVisitorsQuery';
import type { TSpaceWebhookDeliveriesQuery } from './Space/SpaceWebhookDeliveriesQuery';

// The quota shape is read by whatever renders it (the builder's own meter today), so it travels with the query.
export type { TQuotaPlane, TSpaceQuota } from './Space/SpaceQuotaQuery';
export type { TSpaceIssue, TSpaceIssues, TSpaceSuggestion } from './Space/SpaceIssuesQuery';
export type { TSpaceServerPlays, TSpaceTests, TSpaceUnitTestResult } from './Space/SpaceTestsQuery';
export type { TActivityChange, TSnapshotMarker, TSpaceActivity, TSpaceActivityItem } from './Space/SpaceActivityQuery';
export type { TCollaborationTool, TSpaceComments } from './Space/SpaceCommentsQuery';
export type { TSpaceReviews } from './Space/SpaceReviewsQuery';
export type { TSpaceDecision } from './Space/SpaceDecisionsQuery';
export type { TSpaceDelivery } from './Space/SpaceDeliveriesQuery';
export type { TSpaceDesignSystem } from './Space/SpaceDesignSystemQuery';
export type { TSpacePageStatus } from './Space/SpacePageStatusQuery';
export type { TSpaceMaintenanceEntry } from './Space/SpaceMaintenanceQuery';

export type BuilderQueriesMap = {
  Init: TInitQuery;
  SpaceLatestRevision: TSpaceLatestRevisionQuery;
  SpaceQuota: TSpaceQuotaQuery;
  SpaceIssues: TSpaceIssuesQuery;
  SpaceTests: TSpaceTestsQuery;
  SpaceActivity: TSpaceActivityQuery;
  SpaceComments: TSpaceCommentsQuery;
  SpaceReviews: TSpaceReviewsQuery;
  SpaceBranchCompare: TSpaceBranchCompareQuery;
  SpaceBranches: TSpaceBranchesQuery;
  SpaceHandoverSummary: TSpaceHandoverSummaryQuery;
  SpaceClientGuide: TSpaceClientGuideQuery;
  SpaceDeliveryNotes: TSpaceDeliveryNotesQuery;
  SpaceDeliveries: TSpaceDeliveriesQuery;
  SpaceDecisions: TSpaceDecisionsQuery;
  SpaceDesignSystem: TSpaceDesignSystemQuery;
  SpaceTeamMetrics: TSpaceTeamMetricsQuery;
  SpaceWebhookDeliveries: TSpaceWebhookDeliveriesQuery;
  SpaceIntegrations: TSpaceIntegrationsQuery;
  SpaceFollows: TSpaceFollowsQuery;
  NotificationPrefs: TNotificationPrefsQuery;
  Inbox: TInboxQuery;
  SpacePageStatus: TSpacePageStatusQuery;
  SpaceSinceLastLooked: TSpaceSinceLastLookedQuery;
  SpaceVersionCompare: TSpaceVersionCompareQuery;
  SpaceReviewLinks: TSpaceReviewLinksQuery;
  SpaceResources: TSpaceResourcesQuery;
  SpaceDeployments: TSpaceDeploymentsQuery;
  SpaceCdns: TSpaceCdnsQuery;
  SpaceActions: TSpaceActionsQuery;
  SpaceActionEvents: TSpaceActionEventsQuery;
  SpaceCheckAction: TSpaceCheckActionQuery;
  SpaceActionTasks: TSpaceActionTasksQuery;
  SpaceData: TSpaceDataQuery;
  SpaceInstructions: TSpaceInstructionsQuery;
  SpaceFunctions: TSpaceFunctionsQuery;
  SpaceJobs: TSpaceJobsQuery;
  SpaceConnectors: TSpaceConnectorsQuery;
  SpaceCredentials: TSpaceCredentialsQuery;
  SpaceVersionContents: TSpaceVersionContentsQuery;
  SpaceVersionChanges: TSpaceVersionChangesQuery;
  SpaceSnapshots: TSpaceSnapshotsQuery;
  SpaceReleases: TSpaceReleasesQuery;
  SpaceMaintenance: TSpaceMaintenanceQuery;
  SpaceTargets: TSpaceTargetsQuery;
  SpaceSecurity: TSpaceSecurityQuery;
  SpaceStorage: TSpaceStorageQuery;
  SpaceStorageItems: TSpaceStorageItemsQuery;
  SpaceScheduledPublishes: TSpaceScheduledPublishesQuery;
  SpacePublishCheck: TSpacePublishCheckQuery;
  SpaceDeployDetail: TSpaceDeployDetailQuery;
  SpaceVisitors: TSpaceVisitorsQuery;
  SpaceShareImage: TSpaceShareImageQuery;
  SpaceTenancy: TSpaceTenancyQuery;
  SpaceTenants: TSpaceTenantsQuery;
  SpaceRuntime: TSpaceRuntimeQuery;
};

const BuilderQueries: Record<keyof BuilderQueriesMap, string> = {
  Init: InitQuery,
  SpaceLatestRevision: SpaceLatestRevisionQuery,
  SpaceQuota: SpaceQuotaQuery,
  SpaceIssues: SpaceIssuesQuery,
  SpaceTests: SpaceTestsQuery,
  SpaceActivity: SpaceActivityQuery,
  SpaceComments: SpaceCommentsQuery,
  SpaceReviews: SpaceReviewsQuery,
  SpaceBranchCompare: SpaceBranchCompareQuery,
  SpaceBranches: SpaceBranchesQuery,
  SpaceHandoverSummary: SpaceHandoverSummaryQuery,
  SpaceClientGuide: SpaceClientGuideQuery,
  SpaceDeliveryNotes: SpaceDeliveryNotesQuery,
  SpaceDeliveries: SpaceDeliveriesQuery,
  SpaceDecisions: SpaceDecisionsQuery,
  SpaceDesignSystem: SpaceDesignSystemQuery,
  SpaceTeamMetrics: SpaceTeamMetricsQuery,
  SpaceWebhookDeliveries: SpaceWebhookDeliveriesQuery,
  SpaceIntegrations: SpaceIntegrationsQuery,
  SpaceFollows: SpaceFollowsQuery,
  NotificationPrefs: NotificationPrefsQuery,
  Inbox: InboxQuery,
  SpacePageStatus: SpacePageStatusQuery,
  SpaceSinceLastLooked: SpaceSinceLastLookedQuery,
  SpaceVersionCompare: SpaceVersionCompareQuery,
  SpaceReviewLinks: SpaceReviewLinksQuery,
  SpaceResources: SpaceResourcesQuery,
  SpaceDeployments: SpaceDeploymentsQuery,
  SpaceCdns: SpaceCdnsQuery,
  SpaceActions: SpaceActionsQuery,
  SpaceActionEvents: SpaceActionEventsQuery,
  SpaceCheckAction: SpaceCheckActionQuery,
  SpaceActionTasks: SpaceActionTasksQuery,
  SpaceData: SpaceDataQuery,
  SpaceInstructions: SpaceInstructionsQuery,
  SpaceFunctions: SpaceFunctionsQuery,
  SpaceJobs: SpaceJobsQuery,
  SpaceConnectors: SpaceConnectorsQuery,
  SpaceCredentials: SpaceCredentialsQuery,
  SpaceVersionContents: SpaceVersionContentsQuery,
  SpaceVersionChanges: SpaceVersionChangesQuery,
  SpaceSnapshots: SpaceSnapshotsQuery,
  SpaceReleases: SpaceReleasesQuery,
  SpaceMaintenance: SpaceMaintenanceQuery,
  SpaceTargets: SpaceTargetsQuery,
  SpaceSecurity: SpaceSecurityQuery,
  SpaceStorage: SpaceStorageQuery,
  SpaceStorageItems: SpaceStorageItemsQuery,
  SpaceScheduledPublishes: SpaceScheduledPublishesQuery,
  SpacePublishCheck: SpacePublishCheckQuery,
  SpaceDeployDetail: SpaceDeployDetailQuery,
  SpaceVisitors: SpaceVisitorsQuery,
  SpaceShareImage: SpaceShareImageQuery,
  SpaceTenancy: SpaceTenancyQuery,
  SpaceTenants: SpaceTenantsQuery,
  SpaceRuntime: SpaceRuntimeQuery
};

export default BuilderQueries;
