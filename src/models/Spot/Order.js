import { model, Schema, Types } from "mongoose";
import hidden from "mongoose-hidden";
import paginatePlugin from "../../services/paginate.service.js";
import { depthAggregate } from "../../utils/aggregates.js";
import MqttService from "../../services/mqtt.service.js";
import Wallet from "../Wallet.js";

const schema = new Schema(
  {
    user: { type: Types.ObjectId, ref: "User", required: true },
    admin: { type: Types.ObjectId, ref: "Admin" },
    // adminOrderId : { type: Types.ObjectId, ref: "Order", required: true},
    pair: { type: Types.ObjectId, ref: "Pair", required: true },
    price: { type: Number, required: true },
    executionPrice: { type: Number },
    quantity: { type: Number, required: true },
    limitQuantity: { type: Number, default: 0 },
    matchedQuantity: { type: Number, default: 0 },
    totalUSDT: { type: Number, required: true },
    remainingUSDT: { type: Number, default: 0 },
    matchedUSDT: { type: Number, default: 0 },
    available: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
    partialAmount: { type: Number, default: 0 },
    type: {
      type: Number,
      enum: [1, 2, 3], // 1.market, 2.limit, 3.stopLimit
      required: true,
      default: 2,
    },
    direction: { type: Number, enum: [1, 2], required: true }, // 1.buy, 2.sell
    triggerPrice: { type: Number },
    isGyreFeeEnabled: { type: Boolean },
    isAdminOrder: { type: Boolean },
    isAdminOrderCreated: { type: Boolean },
    processed: { type: Boolean },
    triggerPrice: { type: Number },
    isGyreFeeEnabled: { type: Boolean },
    isAdminOrder: { type: Boolean },
    isBotOrder: { type: Boolean },
    adminWalletBalance : { type: Number },
    status: {
      type: Number,
      enum: [1, 2, 3, 4, 5, 6, 7, 8],// 1.pending, 2.active, 3.failed, 4.cancelled, 5.completed  6. stopLimit  7.processing  8. partial fill
      default: 2,
    },
    fee: { type: String },
    orderId: { type: String },
    // feeType: { type: Number, enum: [1, 2, 3] }, // 1.voucher, 2.gyre, 3.respective
    feeType: { type: Number, enum: [1] }, // 1. respective 
    partialOrder: [{
      date: { type: Date, default: Date.now },
      price: { type: Number, required: true },
      fee: { type: String },
      amount: { type: Number, default: 0 },
      matchedUSDT: { type: Number, default: 0 }, 
      matchorderId: { type: Types.ObjectId, ref: "Order"}
    }],
    partialOrderFee: { type: String },

  },
  { timestamps: true }
);

/**publish mqtt */
schema.post("save", async function () {
  const promises = [
    this.$model("Order").aggregate([
      {
        $match: {
          pair: this.pair._id,
          direction: 2,
          available: { $gt: 0 },
          status: 2,
        },
      },
      ...depthAggregate,
    ]),
    this.$model("Order").aggregate([
      {
        $match: {
          pair: this.pair._id,
          direction: 1,
          available: { $gt: 0 },
          status: 2,
        },
      },
      ...depthAggregate,
    ]),
    this.populate(["pair"]),
  ];

  try {
    const [asks, bids] = await Promise.all(promises);
    const mqttService = new MqttService();
    mqttService.publishData(`depth_${this.pair.symbol}`, {
      pair: this.pair.symbol,
      type: "depth",
      asks,
      bids,
    });
  } catch (error) {
    console.error(error.message);
    console.log("could not publish depth");
  }
});

schema.post("save", async function () {
  if (this.status !== 4) return;
  /**unfreeze wallet */
  await this.populate("pair");
  const coin = this.direction === 2 ? this.pair.base : this.pair.pairing;

  const wallet = await Wallet.findOneOrCreate({ user: this.user, coin });
  const totalAmount =
    this.direction === 1 ? this.price * this.available : this.available;
  wallet.balance += totalAmount;
  wallet.holdBalance -= totalAmount;
  await wallet.save();
});

schema.plugin(hidden(), { hidden: { _id: false } });
schema.plugin(paginatePlugin);

const Order = model("Order", schema);

export default Order;
