import User from "../models/User.js";

export const MAX_ACTIVE_LISTINGS = 20;

export async function ensureActiveListingCapacity(request, response, next) {
  const user = await User.findById(request.authUser._id).select("activeListingsCount accountStatus verificationStatus");
  if (!user || user.accountStatus !== "Active") {
    return response.status(403).json({ error: "AccountUnavailable", message: "This account cannot create listings." });
  }
  if (user.verificationStatus !== "Verified") {
    return response.status(403).json({ error: "VerificationRequired", message: "Your campus profile must be verified before you can list an item." });
  }
  if (user.activeListingsCount >= MAX_ACTIVE_LISTINGS) {
    return response.status(409).json({
      error: "ListingLimitReached",
      message: "You've reached the maximum of 20 active listings. Archive or delete some listings to create new ones.",
      limit: MAX_ACTIVE_LISTINGS,
    });
  }
  return next();
}

export async function claimActiveListingSlot(userId) {
  return User.updateOne(
    {
      _id: userId,
      accountStatus: "Active",
      verificationStatus: "Verified",
      activeListingsCount: { $lt: MAX_ACTIVE_LISTINGS },
    },
    { $inc: { activeListingsCount: 1 } },
  );
}

export async function releaseActiveListingSlot(userId) {
  return User.updateOne(
    { _id: userId, activeListingsCount: { $gt: 0 } },
    { $inc: { activeListingsCount: -1 } },
  );
}
