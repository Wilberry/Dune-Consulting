/** Private programme content requires a verified, linked, active enrolment. */
export type MembershipAccess = {
  emailVerified: boolean;
  applicationStatus: string | null;
  enrolmentStatus: string | null;
  applicationLinkedUserId: string | null;
  enrolmentUserId: string | null;
  userId: string;
  applicationId: string | null;
  enrolmentApplicationId: string | null;
};

export function hasActiveMembership(access: MembershipAccess): boolean {
  return (
    Boolean(access.userId) &&
    access.emailVerified &&
    access.applicationStatus === "accepted" &&
    access.enrolmentStatus === "active" &&
    access.applicationLinkedUserId === access.userId &&
    access.enrolmentUserId === access.userId &&
    Boolean(access.applicationId) &&
    access.applicationId === access.enrolmentApplicationId
  );
}
