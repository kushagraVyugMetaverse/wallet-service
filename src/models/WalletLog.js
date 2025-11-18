// src/models/WalletLog.js
import mongoose from "mongoose";

const { Schema, Types } = mongoose;

/**
 * Standalone WalletLog model
 * - No monolith plugins
 * - Automatically sets type based on amount:
 *    1 = added
 *    2 = deducted
 */

const walletLogSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: "User", required: true },
    wallet: { type: Types.ObjectId, ref: "Wallet", required: true },
    amount: { type: Number, required: true },
    type: { type: Number, enum: [1, 2] }, // 1.added, 2.deducted
    meta: { type: Schema.Types.Mixed },  // optional metadata for debugging/future use
  },
  { timestamps: true }
);

/** Automatically determine type based on amount */
walletLogSchema.pre("validate", function (next) {
  if (this.amount >= 0) this.type = 1; // added
  else this.type = 2; // deducted
  next();
});

/** Export model safely (avoid re-registration) */
const WalletLog =
  mongoose.models.WalletLog || mongoose.model("WalletLog", walletLogSchema);

export default WalletLog;
