import { Schema, model, Types } from "mongoose";

const schema = new Schema(
  {
    pair: { type: Types.ObjectId, ref: "Pair", required: true, unique: true },
    price: { type: Number, default: 0 },
    high: { type: Number, default: 0 },
    low: { type: Number, default: 0 },
    volume: { type: Number, default: 0 },
    change: { type: Number, default: 0 },
  },
  { timestamps: true }
);

schema.statics.findOneOrCreate = async function (filter = {}, defaults = {}) {
  const existing = await this.findOne(filter).exec();
  if (existing) return existing;
  return this.create({ ...filter, ...defaults });
};

const Ticker = model("Ticker", schema);
export default Ticker;


