import { Schema, Types, model } from "mongoose";
import MongooseDelete from "mongoose-delete";
import mongooseMethods from "../services/method.mongoose.js";

const schema = new Schema(
  {
    coin: { type: Types.ObjectId, ref: "Coin", required: true },
    user: { type: Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true },
    from: { type: String },
    to: { type: String },
    direction: { type: Number, enum: [1, 2], required: true }, // 1.deposit, 2.withdraw
    type: { type: Number, enum: [1, 2], default: 2 }, // 1.internal, 2.outside
    status: {
      type: Number,
      enum: [1, 2, 3, 4, 5],
      default: 1,
    },  //1.pending, 2.processing, 3.completed, 4.cancelled, 5.failed
  },
  { timestamps: true }
);

schema.plugin(mongooseMethods);
schema.plugin(MongooseDelete);

export default model("WalletTransaction", schema);
