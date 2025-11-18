// src/routes/walletRoutes.js
import { Router } from "express";
import mongoose from "mongoose";
import WalletService from "../services/wallet.service.js";

const router = Router();
const walletService = new WalletService();

// sanity root for router
router.get("/", (req, res) => {
  return res.json({ message: "wallets router OK" });
});

// fetch wallet document by wallet _id
router.get("/id/:id", async (req, res) => {
  try {
    const Wallet = mongoose.models.Wallet;
    if (!Wallet) return res.status(500).json({ error: "Wallet model not registered" });

    const doc = await Wallet.findById(req.params.id).lean().exec();
    if (!doc) return res.status(404).json({ error: "not found" });
    return res.json(doc);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// fetch a user's wallet(s) by user id and optional coin id
router.get("/user/:userId", async (req, res) => {
  try {
    const Wallet = mongoose.models.Wallet;
    if (!Wallet) return res.status(500).json({ error: "Wallet model not registered" });

    const query = { user: req.params.userId };
    if (req.query.coinId) query.coin = req.query.coinId;

    const docs = await Wallet.find(query).lean().exec();
    return res.json({ count: docs.length, wallets: docs });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// transfer endpoint — validates inputs then calls service
router.post("/transfer", async (req, res) => {
  try {
    const { coinId, from, to, amount, userId } = req.body;

    // basic validation
    if (!coinId) return res.status(400).json({ error: "coinId required" });
    if (![1, 2, 3].includes(Number(from))) return res.status(400).json({ error: "invalid from value" });
    if (![1, 2, 3].includes(Number(to))) return res.status(400).json({ error: "invalid to value" });
    if (!userId) return res.status(400).json({ error: "userId required" });
    const nAmount = Number(amount);
    if (!nAmount || nAmount <= 0) return res.status(400).json({ error: "amount must be > 0" });

    const result = await walletService.transferFunds({ _id: coinId, from: Number(from), to: Number(to), amount: nAmount, user: userId });
    return res.json({ ok: true, result });
  } catch (err) {
    // service throws Error objects or strings; return 400 for expected failures
    const message = err && err.message ? err.message : String(err);
    return res.status(400).json({ error: message });
  }
});

export default router;
