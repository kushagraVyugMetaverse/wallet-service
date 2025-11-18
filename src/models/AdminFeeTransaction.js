import { model, Schema, Types } from "mongoose";
import paginatePlugin from "../services/paginate.service.js";

const schema = new Schema(
  {
    admin: { type: Types.ObjectId, ref: "Admin", required: true },
    coin: { type: Types.ObjectId, ref: "Coin", required: true },
    network: { type: Types.ObjectId, ref: "Network", required: true },
    address: { type: String, required: true },
    amount: { type: String, required: true },
    fee: { type: Number, default: 0 },
    networkFee: { type: Number, default: 0 },
    type: { type: Number, enum: [1, 2], required: true },  // 1.deposit, 2.withdraw
    fee: { type: String },
    status: {
      type: Number,
      enum: [1, 2, 3, 4, 5], // 1.pending, 2.approved, 3.cancelled, 4.rejected, 5.completed
      default: 1,
    },
    blockNumber: { type: Number },
    senderAddress: { type: String }, 
    receiverAddress: { type: String }, 
    transactionHash: { type: String },
  },
  { timestamps: true }
);

schema.plugin(paginatePlugin);

export default model("AdminFeeTransaction", schema);
