import { model, Schema, Types } from "mongoose";
import paginatePlugin from "../services/paginate.service.js";

const schema = new Schema(
  {
    user: { type: Types.ObjectId, ref: "User", required: true },
    coin: { type: Types.ObjectId, ref: "Coin", required: true },
    network: { type: Types.ObjectId, ref: "Network", required: true },
    address: { type: String, required: true },
    amount: { type: Number, required: true },
    strategy: { type: String }, // Optional: "Omega-3X"
    message: { type: String },
    fee: { type: Number, default: 0 },
    networkFee: { type: Number, default: 0 },
    type: { type: Number, enum: [1, 2, 3, 4, 5, 6, 7, 8], required: true },  // 1.deposit, 2.withdraw 3. wallet Transfer 4. bot_investment_subscription 5. bot_withdrawal 6.investment 7 investment_withdrawal 8 subscription 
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
    description: { type: String },
    profitSplit: {
      totalProfit: { type: Number },
      userShare: { type: Number },
      adminShare: { type: Number },
      investmentAmountBeforeSplit: { type: Number },
      investmentAmountAfterSplit: { type: Number }
    },
    description: { type: String },
    distribution: [
  {
    type: { type: String, enum: ['user', 'admin', 'referral'], required: true },
    name: { type: String },
    email: { type: String },
    share: { type: Number },
    level: { type: Number } // only for referral
  }
]
  },
  { timestamps: true }
);

schema.plugin(paginatePlugin);

export default model("Transaction", schema);
