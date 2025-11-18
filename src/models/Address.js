import { model, Schema, Types } from "mongoose";
import MongooseDelete from "mongoose-delete";
import mongooseMethods from "../services/method.mongoose.js";
import paginatePlugin from "../services/paginate.service.js";
import hidden from "mongoose-hidden";

const schema = new Schema(
  {
    user: { type: Types.ObjectId, ref: "User", required: true },
    coin: { type: Types.ObjectId, ref: "Coin" },
    network: [{ type: Types.ObjectId, ref: "Network", required: true }],
    address: { type: String, required: true },
    type: { type: Number, enum: [1, 2, 3]}, // 1.Ethereum and BSC  3.Tron  4. Bitcoin
    memo: { type: String },
    // privateKey: { type: String, required: true, hide: true },
    privateKey: { type: String, hide: true },
    index: { type: Number, required: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

schema.plugin(paginatePlugin);
schema.plugin(MongooseDelete, { overrideMethods: "all" });
schema.plugin(mongooseMethods);
schema.plugin(hidden(), { _id: false });

const Address = model("Address", schema);

export default Address;
