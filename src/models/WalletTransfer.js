// src/models/WalletTransfer.js
import mongoose from "mongoose";

const { Schema, Types } = mongoose;

/**
 * WalletTransfer
 * Records transfers between wallet-types (spot / p2p / bot)
 *
 * Fields:
 *  - user: user id who initiated transfer
 *  - coin: coin id
 *  - from: numeric wallet type (1|2|3)
 *  - to: numeric wallet type (1|2|3)
 *  - amount: numeric amount transferred
 *  - status: string enum (default: "completed")
 */

const walletTransferSchema = new Schema(
  {
    user: { type: Types.ObjectId, ref: "User", required: true },
    coin: { type: Types.ObjectId, ref: "Coin", required: true },
    from: { type: Number, enum: [1, 2, 3], required: true }, // 1.spot, 2.p2p, 3.bot
    to: { type: Number, enum: [1, 2, 3], required: true },   // 1.spot, 2.p2p, 3.bot
    amount: { type: Number, required: true },
    status: { type: String, default: "completed" }, // e.g. "pending", "completed"
    meta: { type: Schema.Types.Mixed }, // optional place for extra info
  },
  { timestamps: true }
);

// Export model safely (avoid re-registration errors in dev)
const WalletTransfer =
  mongoose.models.WalletTransfer || mongoose.model("WalletTransfer", walletTransferSchema);

export default WalletTransfer;
