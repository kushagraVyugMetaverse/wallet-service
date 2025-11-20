import { model, Schema, Types } from "mongoose";
import mongooseDelete from "mongoose-delete";
import hidden from "mongoose-hidden";
import mongooseMethods from "../services/method.mongoose.js";
import paginateService from "../services/paginate.service.js";
import User from "./User.js";
import Wallet from "./Wallet.js";

const schema = new Schema(
  {
    name: { type: String, required: true },
    symbol: { type: String, unique: true, required: true },
    type: { type: Array }, // 1.erc20, 2.bep20  3.trc20  4. btc  5.native  6. polygon 7 solana
    currencySymbolCode: { type: String }, //migration
    supply: { type: String, required: true },
    category: {
      type: [String],
      enum: [
        "All",
        "Layer1/Layer2",
        "Defi",
        "DePIN",
        "BNB chain",
        "Meme",
        "Solana",
        "RWA",
        "AI",
        "Metaverse",
        "Gaming",
        "Storage",
        "NFT",
        "Megadrop",
        "Launchpool",
        "Seed",
        "Liquid staking",
        "Monitoring",
        " Fan Token",
        "Infrastructure",
      ],
    },
    circulation: { type: String },
    contractAddress: { type: Array },
    icon: { type: String, required: true },
    withdrawFee: { type: Number, default: 0 },
    initPrice: { type: Number, default: 0 }, //usdt
    price: { type: Number, default: 0.0 },
    rank: { type: Number, default: 0 },
    networks: [{ type: Types.ObjectId, ref: "Network" }],
    p2p: { type: Boolean, default: false },
    mockSpot: { type: Boolean, default: true },
    mockP2P: { type: Boolean, default: true },
    active: { type: Boolean, default: true },
    withdrawStatus: {
      type: String,
      enum: ["enabled", "disabled"],
      default: "enabled",
    },
    depositStatus: {
      type: String,
      enum: ["enabled", "disabled"],
      default: "enabled",
    },
    spotStatus: {
      type: String,
      enum: ["enabled", "disabled"],
      default: "enabled",
    },
    spotDisbaledDirection: {
      type: Number,
      enum: [0, 1, 2, 3],
      default: 0,
    }, // 0: enable 1: buy, 2: sell , 3:all
    spotDisbaledTypeBuy: {
      type: Number,
      enum: [0, 1, 2, 3],
      default: 0,
    }, // 0: enable 1: market, 2: limit , 3:all
    spotDisbaledTypeSell: {
      type: Number,
      enum: [0, 1, 2, 3],
      default: 0,
    }, // 0: enable 1: market, 2: limit , 3:all
    listedOnBinance: { type: Boolean, required: true },
    isPaired: { type: Boolean, default: false },
    isNewListing: { type: Boolean, default: false },
  },
  { timestamps: true }
);

schema.pre("save", function (next) {
  this.wasNew = this.isNew;
  next();
});

schema.post("save", function () {
  if (!this.wasNew) return;

  User.find((error, users) => {
    users.forEach((user) => {
      Wallet.create({
        user,
        coin: this.id,
        symbol: this.symbol,
      });
    });
  });
});

schema.plugin(mongooseDelete, { overrideMethods: "all" });
schema.plugin(paginateService);
schema.plugin(hidden(), { hidden: { _id: false } });
schema.plugin(mongooseMethods);

const Coin = model("Coin", schema);

export default Coin;
