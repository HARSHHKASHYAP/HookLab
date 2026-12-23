export type ProjectAccessRecord = {
  sourceLead?: { createdByUserId?: string | null; assignedCreatorId?: string | null } | null;
  clientUserId?: string | null;
};

export function isClientProjectOwner(project: ProjectAccessRecord, userId: string): boolean {
  return Boolean(userId) && (project.clientUserId === userId || project.sourceLead?.createdByUserId === userId);
}

export function canCreatorAccessProject(
  project: ProjectAccessRecord,
  hasAssignedTask: boolean,
  creatorProfileId: string
): boolean {
  return Boolean(creatorProfileId) && (hasAssignedTask || project.sourceLead?.assignedCreatorId === creatorProfileId);
}

export function isWorkspaceProject(projectOrganizationId: string, userOrganizationId: string): boolean {
  return Boolean(userOrganizationId) && projectOrganizationId === userOrganizationId;
}

/**
 * Unassigned public website enquiries are platform-wide customer data.
 * Only the explicitly configured owner account may review them.
 */
export function canManageUnassignedPlatformLeads(userId: string): boolean {
  const platformAdminUserId = process.env.PLATFORM_ADMIN_USER_ID;
  return Boolean(platformAdminUserId && userId && userId === platformAdminUserId);
}
