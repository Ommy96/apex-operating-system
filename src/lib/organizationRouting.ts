interface RegistrationRedirectInput {
  hasUser: boolean;
  orgResolved: boolean;
  error: string | null;
  membershipCount: number;
  isSuperAdmin: boolean;
  hasPendingInvitation: boolean;
}

/** Registration is only for authenticated users who genuinely have no organisation. */
export function shouldRedirectToRegistration({
  hasUser,
  orgResolved,
  error,
  membershipCount,
  isSuperAdmin,
  hasPendingInvitation,
}: RegistrationRedirectInput): boolean {
  return hasUser
    && orgResolved
    && !error
    && membershipCount === 0
    && !isSuperAdmin
    && !hasPendingInvitation;
}
