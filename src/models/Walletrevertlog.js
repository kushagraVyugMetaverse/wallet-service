import { model, Schema } from "mongoose";
import hidden from "mongoose-hidden";
import paginateService from "../services/paginate.service.js";

const schema = new Schema({}, { timestamps: true });

schema.plugin(paginateService);
schema.plugin(hidden());

const Walletrevertlog = model("Walletrevertlog", schema);

export default Walletrevertlog;
