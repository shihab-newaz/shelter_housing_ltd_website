/** Kept out of the Drizzle schema so client components can import it without pulling in drizzle-orm. */
export const INQUIRY_STATUSES_LIST = ["new", "contacted", "closed"] as const;
export type InquiryStatusValue = (typeof INQUIRY_STATUSES_LIST)[number];

export const INQUIRY_STATUS_LABELS: Record<InquiryStatusValue, string> = {
  new: "New",
  contacted: "Contacted",
  closed: "Closed",
};
