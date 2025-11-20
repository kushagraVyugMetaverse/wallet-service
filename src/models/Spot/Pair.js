import { Schema, model, Types } from "mongoose";
import mongooseDelete from "mongoose-delete";
import hidden from "mongoose-hidden";
import mongooseMethods from "../../services/method.mongoose.js";
import Coin from "../Coin.js";

const schema = new Schema(
  {
    symbol: { type: String, required: true }, //btc_usdt
    base: { type: Types.ObjectId, required: true, ref: "Coin" },
    pairing: { type: Types.ObjectId, required: true, ref: "Coin" },
    tradeFee: { type: Number, default: 0 },
    takerFee: { type: Number, default: 0 },
    makerFee: { type: Number, default: 0 },
    minOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    autofillOrderbook: { type: Boolean, default: false, required: true },
    priceApi: { type: String },
    priceApiField: { type: String },
    autofillRunning: { type: Boolean, default: false, required: true },
    orderBookQuantity: { type: Number, default: 0 },
    orderBook24hHigh: { type: Number, default: 0 },
    orderBook24hLow: { type: Number, default: 0 },
    priceControl: {
      enabled: { type: Boolean, default: false },
      type: { type: String, enum: ["hourly", "daily", "custom"], default: "hourly" },
      durationInMs: { type: Number }, // e.g., 1 hour = 3600000
      maxPumpPrice: { type: Number }, // max allowed price
      minDumpPrice: { type: Number }, // min allowed price
      startTime: { type: Number }, // Unix timestamp (Date.now())
    }
  },
  { timestamps: true }
);

schema.pre("validate", function (next) {
  Coin.findById(this.base, (error, base) => {
    if (error) return next(error);
    Coin.findById(this.pairing, (err, pairing) => {
      if (err) return next(err);
      if (base._id === pairing._id)
        return next(new Error("pair can not be same coins"));
      this.symbol = base.symbol + "_" + pairing.symbol;
      next();
    });
  });
});

schema.plugin(hidden(), { hidden: { _id: false } });
schema.plugin(mongooseDelete, { overrideMethods: "all" });
schema.plugin(mongooseMethods);

const Pair = model("Pair", schema);

export default Pair;
