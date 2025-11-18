// src/services/wallet.service.js
import mongoose from "mongoose";
import dotenv from "dotenv";
import Web3 from "web3";
import * as web3_utils from "web3-utils";
import BigNumber from "bignumber.js";

dotenv.config();

/**
 * WalletService (standalone-friendly)
 *
 * - Resolves models from mongoose.models if present.
 * - Falls back to Wallet for missing wallet-like models for basic transfer functionality.
 * - Withdraw flow attempts to run but will fail fast with clear errors if required blockchain configuration or models are missing.
 */

function getModel(name) {
  return mongoose.models && mongoose.models[name] ? mongoose.models[name] : null;
}

export default class WalletService {
  constructor() {}

  /**
   * Transfer funds between two wallet types.
   * params: { _id: coinId, from: Number, to: Number, amount: Number, user: ObjectId }
   *
   * from/to mapping:
   * 1 = Wallet (spot)
   * 2 = P2pwallet
   * 3 = Botwallet
   */
  transferFunds = ({ _id, from, to, amount, user }) => {
    return new Promise(async (resolve, reject) => {
      try {
        amount = Number(amount);
        if (!amount || amount <= 0) return reject(new Error("invalid amount"));
        if (from === to) return reject(new Error("wallet cannot be the same"));

        // Primary Wallet model (required)
        const Wallet = getModel("Wallet");
        if (!Wallet) return reject(new Error("Wallet model is not loaded"));

        // Optional wallet-type models - fall back to Wallet for standalone behaviour
        let P2pwallet = getModel("P2pwallet") || Wallet;
        let Botwallet = getModel("Botwallet") || Wallet;
        let BotdemoWallet = getModel("BotdemoWallet") || null;

        // Map from integer to model
        let FromModel = Wallet;
        if (from === 2) FromModel = P2pwallet;
        else if (from === 3) FromModel = Botwallet;

        let ToModel = Wallet;
        if (to === 2) ToModel = P2pwallet;
        else if (to === 3) ToModel = Botwallet;

        // Get or create wallets
        const fromWallet = await FromModel.findOneOrCreate({ user, coin: _id });
        if (!fromWallet) return reject(new Error("from wallet not found for the user."));

        const toWallet = await ToModel.findOneOrCreate({ user, coin: _id });
        if (!toWallet) return reject(new Error("to wallet not found for the user."));

        // Disallow transferring to same wallet document
        if (fromWallet._id.equals(toWallet._id)) return reject(new Error("wallet cannot be the same"));

        if (fromWallet.balance < amount) return reject(new Error("Not enough funds."));

        // Adjust balances
        fromWallet.balance -= amount;
        toWallet.balance += amount;

        // Reset demo wallet if applicable
        if ((from === 1 || from === 2) && to === 3 && BotdemoWallet) {
          try {
            const demoWallet = await BotdemoWallet.findOne({ user, coin: _id });
            if (demoWallet) {
              demoWallet.balance = 0;
              await demoWallet.save();
            }
          } catch (err) {
            // Non-fatal for transfer
            console.warn("BotdemoWallet reset failed:", err);
          }
        }

        // Record the transfer using WalletTransfer model if present
        const WalletTransfer = getModel("WalletTransfer");
        if (WalletTransfer) {
          try {
            await WalletTransfer.create({
              from,
              to,
              user,
              coin: _id,
              amount,
              createdAt: new Date()
            });
          } catch (err) {
            // Non-fatal: we will still commit the balances
            console.warn("Failed to create WalletTransfer record:", err);
          }
        }

        // Save both wallets atomically-ish (Mongo doesn't support cross-collection transaction without replica sets)
        // We'll persist both and resolve when both succeed.
        await Promise.all([fromWallet.save(), toWallet.save()]);
        return resolve({ from: fromWallet, to: toWallet });
      } catch (error) {
        return reject(error);
      }
    });
  };

  /**
   * Withdraw (blockchain). This attempts the on-chain flow but will error early if required pieces missing.
   * params: { withdrawAddress, coin, network, amount, user }
   *
   * NOTES:
   * - This implementation preserves original checks but will throw helpful errors in standalone mode.
   * - Make sure env vars like HOT_WALLET_PRIVATE_KEY and BSC_TESTNET_PROVIDER are set when enabling real withdrawals.
   */
  withdraw = async ({ withdrawAddress, coin, network, amount, user }) => {
    try {
      // Validate address early
      if (!web3_utils.isAddress(withdrawAddress)) {
        throw new Error("Withdraw address does not exist");
      }

      // Required models
      const Wallet = getModel("Wallet");
      const Address = getModel("Address");
      const Transaction = getModel("Transaction");

      if (!Wallet) throw new Error("Wallet model is not loaded");
      if (!Address) throw new Error("Address model is not loaded - cannot determine sender address");
      if (!Transaction) throw new Error("Transaction model is not loaded - cannot save tx record");

      const userWallet = await Wallet.findOne({ user: user, symbol: "USDT" });
      if (!userWallet) throw new Error("User wallet not found");

      // get user address document
      const senderExists = await Address.findOne({ user: user, coin: coin, network: network });
      if (!senderExists || !senderExists.address) throw new Error("Sender address not found for user");

      const senderAddress = senderExists.address;

      // perform basic balance checks
      if (Number(amount) <= 0) throw new Error("invalid withdraw amount");

      // minimal constants - adapt from env or config as needed
      const BSC_PROVIDER = process.env.BSC_TESTNET_PROVIDER || process.env.BSC_PROVIDER;
      const hotWalletPrivateKey = process.env.HOT_WALLET_PRIVATE_KEY;
      const hotWalletAddress = process.env.HOT_WALLET_ADDRESS;

      if (!BSC_PROVIDER) throw new Error("BSC provider not configured in env");
      if (!hotWalletPrivateKey) throw new Error("HOT_WALLET_PRIVATE_KEY not configured");
      if (!hotWalletAddress) throw new Error("HOT_WALLET_ADDRESS not configured");

      const web3 = new Web3(BSC_PROVIDER);

      // Attempt to load ABI - in the monolith this required a local file.
      // In standalone mode, ensure the ABI exists at src/build/USDT_ABI.json or throw.
      let tokenContractAbi;
      try {
        // dynamic import relative to project root
        tokenContractAbi = (await import("../build/USDT_ABI.json", { assert: { type: "json" } })).default;
      } catch (err) {
        // fallback: try require (CommonJS)
        try {
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          // const requireFunc = require;
          // tokenContractAbi = requireFunc("../build/USDT_ABI.json");
          throw err;
        } catch (err2) {
          throw new Error("token ABI not found at src/build/USDT_ABI.json");
        }
      }

      // token contract address - keep the testnet address used in monolith or use env override
      const tokenContractAddress = process.env.USDT_TOKEN_ADDRESS || "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd";
      const tokenContract = new web3.eth.Contract(tokenContractAbi, tokenContractAddress);

      // fees and limits
      const USDT_FEE = 0;
      const MIN_WITHDRAWAL_AMOUNT = Number(process.env.MIN_WITHDRAWAL_AMOUNT || 0);

      if (Number(amount) < MIN_WITHDRAWAL_AMOUNT) {
        throw new Error(`Minimum Withdraw limit is ${MIN_WITHDRAWAL_AMOUNT}`);
      }

      if (userWallet.balance < Number(amount)) {
        throw new Error("Insufficient balance for withdrawal.");
      }

      // Deduct the withdrawal amount from the user's wallet
      userWallet.balance -= Number(amount);
      await userWallet.save();

      // Build transaction
      const decimals = Number(process.env.TOKEN_DECIMALS || 18);
      const amountInWei = new BigNumber(amount).times(new BigNumber(10).pow(decimals));
      const totalWithdrawalAmountString = amountInWei.toFixed(0);

      // Estimate gas and gas price
      const gasEstimate = await tokenContract.methods.transfer(withdrawAddress, totalWithdrawalAmountString).estimateGas({ from: hotWalletAddress });
      const gasPrice = await web3.eth.getGasPrice();
      const maxPriorityFeePerGas = Number(process.env.MAX_PRIORITY_FEE || 1000000000); // 1 Gwei default
      const maxFeePerGas = Math.max(maxPriorityFeePerGas, Number(gasPrice)) + 1;

      const encodedABI = tokenContract.methods.transfer(withdrawAddress, totalWithdrawalAmountString).encodeABI();

      const txObject = {
        to: tokenContract.options.address,
        data: encodedABI,
        gas: gasEstimate,
        maxPriorityFeePerGas,
        maxFeePerGas,
      };

      // Sign and send tx
      const account = web3.eth.accounts.privateKeyToAccount(hotWalletPrivateKey);
      const signedTx = await web3.eth.accounts.signTransaction(txObject, hotWalletPrivateKey);
      const receipt = await web3.eth.sendSignedTransaction(signedTx.rawTransaction);

      // Persist transaction record
      await Transaction.create({
        user: user,
        coin: coin,
        network: network,
        address: senderAddress,
        amount: Number(amount),
        fee: USDT_FEE,
        networkFee: 0,
        type: 2, // withdraw
        status: 5, // completed
        blockNumber: receipt.blockNumber,
        senderAddress,
        receiverAddress: withdrawAddress,
        transactionHash: receipt.transactionHash,
        createdAt: new Date(),
      });

      return userWallet;
    } catch (error) {
      // Re-throw caller will handle
      throw error;
    }
  };
}
