import mongoose from "mongoose";
import Wallet from "./Wallet.js";

const botdemoSchema = Wallet.schema.clone();

const BotdemoWallet =
  mongoose.models.BotdemoWallet ||
  mongoose.model("BotdemoWallet", botdemoSchema);

export default BotdemoWallet;
