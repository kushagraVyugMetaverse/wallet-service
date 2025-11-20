import mongoose from "mongoose";
import Wallet from "./Wallet.js";

const botWalletSchema = Wallet.schema.clone();

const Botwallet =
  mongoose.models.Botwallet || mongoose.model("Botwallet", botWalletSchema);

export default Botwallet;
