export type ProjectAccessRecord = {
  sourceLead?: { createdByUserId?: string | null; assignedCreatorId?: string | null } | null;
};

export function isClientProjectOwner(project: ProjectAccessRecord, userId: string): boolean {
  return Boolean(userId) && project.sourceLead?.createdByUserId === userId;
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
