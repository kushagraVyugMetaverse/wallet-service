import { model, Schema, Types } from "mongoose";
import mongooseMethods from "../services/method.mongoose.js";
import MqttService from "../services/mqtt.service.js";
import Coin from "./Coin.js";
import WalletLog from "./WalletLog.js";

const schema = new Schema(
  {
    admin: { type: Types.ObjectId, required: true, ref: "Admin" },
    coin: { type: Types.ObjectId, required: true, ref: "Coin" },
    symbol: { type: String, required: true },
    balance: { type: Number, default: 0 },
    holdBalance: { type: Number, default: 0 },
  },
  { timestamps: true }
);

schema.pre("validate", function (next) {
  if (this.symbol) {
    next();
    return;
  }

  Coin.findById(this.coin, (err, coin) => {
    if (err) return next(err);
    if (!coin) return next(new Error("coin does not exists"));
    this.symbol = coin.symbol;
    next();
  });
});

/**for Logs */
schema.path("balance").set(function (newBalance) {
  this._prevBalance = this.balance;
  return newBalance;
});

schema.post("save", function (wallet) {
  /**publish data */

  //Need to test and fix.
  // const mqtt = new MqttService();
  // mqtt.publishData(wallet.id, wallet);

  if (this.balance > 0 && !isNaN(this._prevBalance)) {
    WalletLog.create({
      user: this.admin,
      wallet,
      amount: this._prevBalance - this.balance,
    });
  }
});

schema.plugin(mongooseMethods);

const AdminWallet = model("AdminWallet", schema);

export default AdminWallet;
