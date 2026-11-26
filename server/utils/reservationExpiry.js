import Product from "../models/Product.js";
import { createProductSystemMessages } from "../services/chat.js";

let expiryTimer;
let expiryRunInFlight = false;

export async function expireReservations(now = new Date()) {
  if (expiryRunInFlight) return 0;
  expiryRunInFlight = true;
  let expiredCount = 0;
  try {
    const due = await Product.find({
      productStatus: "Reserved",
      isDeleted: false,
      reservationExpiresAt: { $lte: now },
    }).select("_id reservedBuyerId").limit(100);
    for (const item of due) {
      const updated = await Product.findOneAndUpdate(
        { _id: item._id, productStatus: "Reserved", reservationExpiresAt: { $lte: now } },
        { $set: { productStatus: "Available", reservedBuyerId: null, reservedAt: null, reservationExpiresAt: null } },
        { new: true },
      );
      if (!updated) continue;
      expiredCount += 1;
      try {
        await createProductSystemMessages(item._id, "🔄 Reservation has expired. This item is available again.", { buyerId: item.reservedBuyerId });
      } catch (messageError) {
        console.error("Could not add reservation expiry messages:", messageError.message);
      }
    }
  } finally {
    expiryRunInFlight = false;
  }
  return expiredCount;
}

export function startReservationExpiryJob(intervalMs = 60_000) {
  if (expiryTimer) return expiryTimer;
  expireReservations().catch((error) => console.error("Reservation expiry scan failed:", error.message));
  expiryTimer = setInterval(() => {
    expireReservations().catch((error) => console.error("Reservation expiry scan failed:", error.message));
  }, intervalMs);
  expiryTimer.unref?.();
  return expiryTimer;
}
