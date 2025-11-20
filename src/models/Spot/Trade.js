import { model, Schema, Types } from "mongoose";
import MongooseDelete from "mongoose-delete";
import hidden from "mongoose-hidden";
import paginatePlugin from "../../services/paginate.service.js";
import MqttService from "../../services/mqtt.service.js";
import Ticker from "./Ticker.js";

const schema = new Schema(
  {
    order: { type: Types.ObjectId, ref: "Order", required: true },
    matchedOrder: { type: Types.ObjectId, ref: "Order", required: true },
    pair: { type: Types.ObjectId, ref: "Pair", required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true },
    direction: { type: Number, enum: [1, 2], required: true }, // 1.buy, 2.sell
    isBotTrade:{type:Boolean,default:false}
  },
  { timestamps: true }
);

schema.post("save", async function () {
  // const mqtt = new MqttService();
  // mqtt.publishData(`price_${this.pair.symbol}`, {
  //   price: this.price,
  // });

  // const klines = await this.$model("Trade").aggregate([
  //   { $match: { pair: this.pair._id } },
  //   {
  //     $group: {
  //       _id: {
  //         // minute: { $minute: "$createdAt" },
  //         day: { $dayOfMonth: "$createdAt" },
  //         month: { $month: "$createdAt" },
  //         year: { $year: "$createdAt" },
  //       },
  //       open: { $first: "$price" },
  //       high: { $max: "$price" },
  //       low: { $min: "$price" },
  //       close: { $last: "$price" },
  //       volume: { $sum: "$quantity" },
  //       time: { $first: "$createdAt" },
  //     },
  //   },
  //   { $unset: ["_id"] },
  //   { $sort: { time: 1 } },
  // ]);

  // mqtt.publishData(`kline_${this.pair.symbol}`, klines);
});

/**Update pair ticker */
schema.post("save", async function () {
  // console.log("Update ticker price");

  const ticker = await Ticker.findOneOrCreate({ pair: this.pair });

  if (!ticker) return console.log("can not create ticker");

  ticker.volume = ticker.volume + this.quantity;
  ticker.price = this.price;
  if (this.price > ticker.high) ticker.high = this.price;
  if (this.price < ticker.low || ticker.low <= 0) ticker.low = this.price;

  const last24hTrade = await Trade.findOne({
    pair: this.pair,
    createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }, //  >= 24h
  });

  ticker.change = 0;
  if (last24hTrade)
    ticker.change =
      ((this.price - last24hTrade.price) * 100) / last24hTrade.price;

  ticker.save();
});

schema.plugin(hidden());
schema.plugin(paginatePlugin);
schema.plugin(MongooseDelete, { overrideMethods: "all" });

const Trade = model("Trade", schema);

export default Trade;
