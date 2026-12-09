export type PostingPolicy = {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  listingsOpen: boolean;
};

export type PolicyBlock = {
  status: number;
  code: string;
  message: string;
};

export function postingBlockReason(policy: PostingPolicy): PolicyBlock | null {
  if (policy.maintenanceMode) {
    const message = policy.maintenanceMessage.trim();
    return {
      status: 503,
      code: "MAINTENANCE",
      message: message || "The marketplace is under maintenance",
    };
  }
  if (!policy.listingsOpen) {
    return {
      status: 403,
      code: "POSTING_DISABLED",
      message: "New listings are paused",
    };
  }
  return null;
}

export function listingLimitBlock(
  postsToday: number,
  pending: number,
  dailyLimit: number,
  maxPending: number,
): PolicyBlock | null {
  if (postsToday >= dailyLimit) {
    return { status: 429, code: "DAILY_LIMIT", message: "Daily listing limit reached" };
  }
  if (pending >= maxPending) {
    return { status: 409, code: "TOO_MANY_PENDING", message: "Too many listings pending review" };
  }
  return null;
}
