import mongoose from "mongoose";
import Wallet from "../Wallet.js";

const p2pSchema = Wallet.schema.clone();

const P2pwallet =
  mongoose.models.P2pwallet || mongoose.model("P2pwallet", p2pSchema);

export default P2pwallet;
