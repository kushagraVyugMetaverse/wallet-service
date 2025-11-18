import { model, Schema } from "mongoose";
import mongooseDelete from "mongoose-delete";
import paginatePlugin from "../services/paginate.service.js";
import hidden from "mongoose-hidden";

const schema = new Schema(
  {
    name: { type: String, required: true },
    symbol: { type: String, required: true },
    // type: { type: Number, enum: [1, 2], default: 2 }, // 1.native, 2.web3
    type: { type: Number, enum: [1, 2, 3, 4, 5, 6] }, //  1.Ethereum 2.Binance smart chain 3.Tron 4.Bitcoin 5.Polygon 6. Solana
    url: { type: String, hideJSON: false },
    ws: { type: String, hideJSON: false },
    username: { type: String, hideJSON: true },
    password: { type: String, hideJSON: true },
    confirmations: { type: Number, default: 0 },
    minDeposit: { type: Number },
    startBlock: { type: Number , default: 0 },
    syncedBlock: { type: Number, default: 0 },
    lastBlockProcessed: { type: Number, default: 0 },
    balance: { type: Number, default: 0 },
    fee: {type: String, required: true },
    active: { type: Boolean, default: true },
    syncing: { type: Boolean, default: false },
    withdrawStatus: { type: String, enum: ["enabled", "disabled"], default: "enabled" },
    depositStatus: { type: String, enum: ["enabled", "disabled"], default: "enabled" },
  },
  { timestamps: true }
);

schema.pre("save", function (next) {
  if (!this.isModified("startBlock")) return next();
  this.syncedBlock = this.startBlock;
  next();
});

schema.plugin(mongooseDelete, { overrideMethods: "all" });
schema.plugin(paginatePlugin);
schema.plugin(hidden(), { hidden: { _id: false, deleted: true } });

const Network = model("Network", schema);

export default Network;
