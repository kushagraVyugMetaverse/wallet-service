import { model, Schema } from "mongoose";
import hidden from "mongoose-hidden";
import paginateService from "../services/paginate.service.js";

const schema = new Schema(
  {
    id: { type: String },
    walletTransactionId: { type: String },
    userId: { type: String },
    leftWalletAmount: { type: String },
    updatedAmount: { type: String },
    type: { type: String },
    remark: { type: String },
    addDate: { type: String },
  },
  { timestamps: true }
);

schema.plugin(paginateService);
schema.plugin(hidden());

const Walletupdates = model("Walletupdates", schema);

export default Walletupdates;
