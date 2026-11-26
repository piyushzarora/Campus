import mongoose from "mongoose";

const { Schema, model, models } = mongoose;

const userSchema = new Schema(
  {
    googleId: { type: String, required: true, unique: true, select: false },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      select: false,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    profileImage: { type: String, default: "", maxlength: 2048 },
    phone: { type: String, trim: true, default: "", maxlength: 30, select: false },
    department: { type: String, required: true, trim: true, maxlength: 100 },
    course: { type: String, required: true, trim: true, maxlength: 100 },
    graduationYear: { type: Number, required: true, min: 1950, max: 2200 },
    academicStatus: {
      type: String,
      enum: ["Student", "Alumni"],
      required: true,
    },
    verificationStatus: {
      type: String,
      enum: ["Pending", "Verified", "Rejected"],
      default: "Pending",
      required: true,
    },
    verifiedAt: { type: Date, default: null },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    verificationNote: { type: String, default: "", maxlength: 500, select: false },
    bio: { type: String, default: "", trim: true, maxlength: 200 },
    isAdmin: { type: Boolean, default: false, select: false },
    activeListingsCount: { type: Number, default: 0, min: 0 },
    totalSoldCount: { type: Number, default: 0, min: 0 },
    totalDonatedCount: { type: Number, default: 0, min: 0 },
    accountStatus: {
      type: String,
      enum: ["Active", "Suspended", "Deactivated"],
      default: "Active",
      required: true,
    },
    lastSeenAt: { type: Date, default: null },
    notificationsReadAt: { type: Date, default: null, select: false },
    moderationNote: { type: String, default: "", maxlength: 500, select: false },
    moderationNoticeAt: { type: Date, default: null, select: false },
    // A single rotating refresh session is stored as a hash; raw credentials never reach MongoDB.
    refreshTokenHash: { type: String, default: null, select: false },
    refreshTokenExpiresAt: { type: Date, default: null, select: false },
    previousRefreshTokenHash: { type: String, default: null, select: false },
    previousRefreshTokenExpiresAt: { type: Date, default: null, select: false },
  },
  { timestamps: true, versionKey: false },
);

userSchema.index({ verificationStatus: 1 });
userSchema.index({ academicStatus: 1 });

export default models.User || model("User", userSchema);
