export { authFailureFromResponse, onAuthFailure, reportAuthFailure, sameRegistrableDomain } from './failureChannel';
export { checkVisitorRoles, rolesGrant, visitorAccess, VISITOR_NAME, visitorNameFrom } from './visitorRoles';

export type { AuthFailureListener, AuthFailureSignal } from './failureChannel';
export type { VisitorRoles } from './visitorRoles';
