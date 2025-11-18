// src/models/Wallet.js
import mongoose from "mongoose";

const { Schema, Types } = mongoose;

/**
 * Standalone Wallet model adapted from monolith.
 *
 * Notes:
 * - Avoids absolute monolith imports.
 * - Uses mongoose.models.* lookups to optionally use other models if present.
 * - Implements a lightweight findOneOrCreate static used by services.
 */

const walletSchema = new Schema(
  {
    user: { type: Types.ObjectId, required: true, ref: "User" },
    coin: { type: Types.ObjectId, required: true, ref: "Coin" },
    symbol: { type: String, required: false },
    balance: { type: Number, default: 0 },
    holdBalance: { type: Number, default: 0 },
  },
  { timestamps: true }
);

/**
 * If symbol is not provided, attempt to resolve coin -> symbol
 * Only executes if a Coin model is registered in mongoose.models.
 */
walletSchema.pre("validate", async function (next) {
  try {
    if (this.symbol) return next();

    const Coin = mongoose.models.Coin;
    if (!Coin) return next(); // coin model not present in this standalone service

    const coinDoc = await Coin.findById(this.coin).exec();
    if (!coinDoc) return next(new Error("coin does not exists"));
    this.symbol = coinDoc.symbol;
    return next();
  } catch (err) {
    return next(err);
  }
});

/** keep previous balance for logs */
walletSchema.path("balance").set(function (newBalance) {
  this._prevBalance = this.balance;
  return newBalance;
});

/** post-save: create a WalletLog entry if the WalletLog model is available */
walletSchema.post("save", async function (walletDoc) {
  try {
    const WalletLog = mongoose.models.WalletLog;
    if (!WalletLog) {
      // WalletLog not present — skip logging in standalone mode.
      return;
    }

    // Create a log only if balance changed (simple heuristic)
    if (typeof walletDoc._prevBalance !== "undefined" && walletDoc._prevBalance !== walletDoc.balance) {
      await WalletLog.create({
        user: walletDoc.user,
        wallet: walletDoc._id,
        amount: walletDoc.balance - walletDoc._prevBalance,
        prevBalance: walletDoc._prevBalance,
        balance: walletDoc.balance,
        symbol: walletDoc.symbol,
        createdAt: new Date(),
      });
    }
  } catch (err) {
    // Don't throw inside post hook - just log to console for now
    // (Replace with proper logger or sentry in production)
    // eslint-disable-next-line no-console
    console.warn("Wallet post-save logging failed:", err);
  }
});

/**
 * Simple helper: findOneOrCreate
 * The monolith used helper methods; this provides a minimal equivalent.
 */
walletSchema.statics.findOneOrCreate = async function (query = {}, defaults = {}) {
  const doc = await this.findOne(query).exec();
  if (doc) return doc;
  const toCreate = Object.assign({}, query, defaults);
  return this.create(toCreate);
};

// Export model (avoid duplicate model registration errors)
const Wallet = mongoose.models.Wallet || mongoose.model("Wallet", walletSchema);
export default Wallet;
