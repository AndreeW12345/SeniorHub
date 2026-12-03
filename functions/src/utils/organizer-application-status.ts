export const ORGANIZER_APPLICATION_STATUS = {
  new: 'Ny',
  underReview: 'Under granskning',
  approved: 'Godkänd',
  rejected: 'Avslagen',
} as const;

export type OrganizerApplicationStatus =
  (typeof ORGANIZER_APPLICATION_STATUS)[keyof typeof ORGANIZER_APPLICATION_STATUS];

export function isOrganizerApplicationReviewableStatus(status: unknown): boolean {
  return (
    status === ORGANIZER_APPLICATION_STATUS.new ||
    status === ORGANIZER_APPLICATION_STATUS.underReview
  );
}