import Wallet from "../models/Wallet.js";
import Address from "../models/Address.js";
import Network from "../models/Network.js";
import Transaction from "../models/Transaction.js";
import AdminWallet from "../models/Adminwallet.js";
import Admin from "../models/Admin.js";
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";
import User from "../models/User.js";
import AdminFeeTransaction from "../models/AdminFeeTransaction.js";
import axios from "axios";
// import { decryptPrivateKey } from "src/routes/v1/addKey.router";

const Web3 = require('web3');
const BigNumber = require('bignumber.js');

require('dotenv').config();

async function getWalletSecret() {
  try {
    console.log("getWalletSecret is running....................");

    const client = new SecretsManagerClient({ region: "ap-south-1" });
    const resp = await client.send(new GetSecretValueCommand({
      SecretId: "secret-key",
    }));

    if (!resp.SecretString) {
      throw new Error("Error");
    }

    const secret = JSON.parse(resp.SecretString); 
    
    return secret["secret-key"];
  }
  catch (error) {
    console.error("Error retrieving secret", error);
    throw error;
  }
}

export default class BEP20WithdrawService {
  constructor() { }

  withdraw = async ({ withdrawAddress, coin, networkId, amount, user, fee }) => {
    try {

      // const hotWalletAddress = `${process.env.HOT_WALLET_ADDRESS}`; // Hot wallet address
      // const hotWalletprivateKey = `${process.env.HOT_WALLET_PRIVATE_KEY}`; // Hot wallet private key
      // const BNB_PROVIDER = `${process.env.BNB_TESTNET_PROVIDER}`;

      const hotWalletAddress = `${process.env.WITHDRAW_WALLET_ADDRESS}` //Prod Hot Wallet Address
      const BNB_PROVIDER = `${process.env.BNB_PROVIDER}`;

      console.log("bep20 withdraw is running...");

      const web3 = new Web3(BNB_PROVIDER);
      console.log("coin: ", coin);

      // const coins = await Coin.find({ type: { $in: "2" } });
      // console.log("coins: ", coins);

      // for (const coin of coins) {
      // Find the index of type 2 in the type array
      const typeIndex = coin.type.indexOf(2);
      console.log("typeIndex: ", typeIndex);

      let tokenContractAddress;
      // If type 2 exists in the type array, get the corresponding contract address
      if (typeIndex !== -1 && coin.contractAddress[typeIndex]) {
        tokenContractAddress = coin.contractAddress[typeIndex];
        console.log(`Coin: ${coin.name}, Contract Address for BEP20: ${tokenContractAddress}`);
      } else {
        console.log(`Coin: ${coin.name}, No contract address found for BEP20`);
      }

      // const tokenContractAddress = "0x00be722D44aFdCCda511aBD49A6A77294458a993";  //testnet
      // const tokenContractAddress = "0x55d398326f99059ff775485246999027b3197955";  //mainnet
      // console.log("tokenContractAddress: ", tokenContractAddress);

      // const tokenContractAbi = require("../build/USDT_TestnetABI.json");  //testnet
      const tokenContractAbi = require("../build/BEP20_mainnet_ABI.json");    //mainnet
      const tokenContract = new web3.eth.Contract(tokenContractAbi, tokenContractAddress);

      // const USDT_FEE = web3.utils.toWei('1', 'ether'); // 1 USDT
      // const MIN_WITHDRAWAL_AMOUNT = web3.utils.toWei('10', 'ether'); // 10 USDT n
      const MIN_WITHDRAWAL_AMOUNT = 10;

      // const USDT_FEE = 0.0018;  
      // const USDT_FEE = fee;
      console.log("fee is ", fee);

      // const MIN_WITHDRAWAL_AMOUNT = 0;
      let newTransaction;


      // Find the user's wallet
      const userWallet = await Wallet.findOneOrCreate({ user: user, coin: coin._id, symbol: coin.symbol });
      console.log("UserWallet ", userWallet);

      const senderExists = await Address.findOne({ user: user, network: networkId });
      if (!senderExists) {
        throw new Error("From Address doesn't exists");
      }
      const senderAddress = senderExists.address;
      console.log("senderAddress: ", senderAddress);

      if (!userWallet || !senderAddress) {
        throw new Error("User wallet or address not found");
      }

      // if (amount < MIN_WITHDRAWAL_AMOUNT) {
      //   throw new Error("Minimum Withdraw limit is 10 USDT");
      // }

      const amountInWei = web3.utils.toWei(amount, 'ether');
      console.log("amountInWei is ", amountInWei);

      // if (userWallet.balance >= amount) {

      const balanceInHotWallet = (await tokenContract.methods.balanceOf(hotWalletAddress).call());
      console.log("Balance", balanceInHotWallet);

      if (balanceInHotWallet == 0) {
        throw new Error("Zero Balance in Exchange");
      }

      if (Number(Web3.utils.fromWei(amountInWei, 'ether')) > Number(Web3.utils.fromWei(balanceInHotWallet, 'ether'))) {
        console.log("Amount In Wei ", Number(Web3.utils.fromWei(amountInWei, 'ether')), " Amount In Hot Wallet ", Number(Web3.utils.fromWei(balanceInHotWallet, 'ether')));
        throw new Error("Can't Withdraw, Insufficient Balance in Hot Wallet.");
      }

      const admin = await Admin.findOne({ name: 'Ubaid Chand' });
      // const admin = await Admin.findOne({ name: 'shikha rana' });
      console.log("admin is ", admin);

      if (!admin) {
        throw new Error('Admin not found');
      }

      const adminUserId = admin._id;
      console.log("adminUserId: ", adminUserId);

      console.log("coin is ", coin);

      const adminWallet = await AdminWallet.findOneOrCreate({ admin: adminUserId, coin: coin, symbol: coin.symbol });
      console.log("adminWallet: ", adminWallet);

      console.log("fee is ", fee);

      // const hotWalletprivateKey = `${process.env.HOT_WALLET_PRIVATE_KEY}`;
      // const gas = 2000000; //0.002 Gwei
      const gas = 50000; //0.00005 Gwei
      const maxPriorityFeePerGas = 5000000000; //5 Gwei
      // const account = web3.eth.accounts.privateKeyToAccount(privateKey).address;

      adminWallet.balance += fee;   //deduct balance in last
      await adminWallet.save();

      console.log("updated admin wallet is ", adminWallet);

      // Convert fee and amount to BigNumber for precision handling
      const feeBN = new BigNumber(fee);
      console.log("feeBN: ", feeBN);
      const amountBN = new BigNumber(amount);
      console.log("amountBN: ", amountBN);

      // const usdtFeeString = feeBN.toString(10);
      // console.log("usdtFeeString ", usdtFeeString);

      // const usdtFeeInWei = await web3.utils.toWei(usdtFeeString, 'ether');
      // console.log("usdtFeeInWei: ", usdtFeeInWei);

      console.log("withdrawAddress is ", withdrawAddress)

      const gasPrice = await web3.eth.getGasPrice();
      const maxFeePerGas = Math.max(maxPriorityFeePerGas, gasPrice) + 1;

      // Deduct the fee from the withdrawal amount
      const amountAfterFee = amountBN.minus(feeBN);
      console.log("amountAfterFee: ", amountAfterFee);

      // Convert the result back to a string for consistency
      const amountAfterFeeString = amountAfterFee.toString(10);
      console.log("amountAfterFeeString: ", amountAfterFeeString);

      const amountFee = amountAfterFee.toFixed(10);
      console.log("amountFee: ", amountFee);

      // const amountAfterFeeInwei = web3.utils.toWei(amountAfterFeeString, 'ether');
      const amountAfterFeeInwei = web3.utils.toWei(amountFee, 'ether');
      console.log("amountAfterFeeInwei is ", amountAfterFeeInwei);

      // Estimate gas required for the transaction
      // const gasEstimate = await tokenContract.methods.transfer(withdrawAddress, totalWithdrawalAmountString).estimateGas({ from: hotWalletAddress });
      const gasEstimate = await tokenContract.methods.transfer(withdrawAddress, amountAfterFeeInwei).estimateGas({ from: hotWalletAddress });

      console.log("Gas Estimate: ", gasEstimate); //34467 = 0.000034467 Gwei


      // var encodedABI = tokenContract.methods.transfer(withdrawAddress, totalWithdrawalAmountString).encodeABI();
      var encodedABI = tokenContract.methods.transfer(withdrawAddress, amountAfterFeeInwei).encodeABI();


      console.log("EncodeABI ", encodedABI, " GasPrice ", gasPrice, " maxFeePerGas ", maxFeePerGas);
      const transaction = {
        to: tokenContract.options.address,
        data: encodedABI,
        gas: gasEstimate,
        maxPriorityFeePerGas: maxPriorityFeePerGas,
        maxFeePerGas: maxFeePerGas,
      };

      // const data = process.env.HEX_IV;
      // const decryptedPrivateKey = await decryptPrivateKey(data);

      let Secret = await getWalletSecret();

      // Sign the transaction using the hot wallet's private key
      // const signedTx = await web3.eth.accounts.signTransaction(transaction, hotWalletprivateKey);
      const signedTx = await web3.eth.accounts.signTransaction(transaction, Secret);

      // Send the signed transaction
      const receipt = await web3.eth.sendSignedTransaction(signedTx.rawTransaction);
      console.log(`Transferred ${amountAfterFee}, USDT to ${withdrawAddress}. Transaction hash: ${receipt.transactionHash}`);

      Secret = null; 

      // Create a new transaction record
      // newTransaction = new Transaction({
      //   user: user,
      //   coin: coin._id, //USDT
      //   network: networkId, //BSC
      //   address: senderAddress,
      //   amount: amount,
      //   fee: fee,
      //   networkFee: 0,
      //   type: 2,
      //   status: 5,
      //   blockNumber: receipt.blockNumber,
      //   senderAddress: senderAddress,
      //   receiverAddress: withdrawAddress,
      //   transactionHash: receipt.transactionHash,
      // });

      // Save the new transaction record
      // await newTransaction.save();
      // console.log("Transaction saved in the database:", newTransaction);

      userWallet.holdBalance -= amount
      await userWallet.save();


      //Updating the network
      try {

        const network = await Network.findOne({ _id: networkId });
        console.log("Network", network);
        const availableGas = Number(Web3.utils.fromWei(await web3.eth.getBalance(hotWalletAddress), 'ether'));

        network.lastBlockProcessed = receipt.blockNumber;
        network.balance = availableGas;

        console.log("network.lastBlockProcessed", network.lastBlockProcessed);
        console.log("network.balance", network.balance);
        await network.save();
      }

      catch (error) {
        console.error(error.message);
      }

      // }
      // else {
      //   throw new Error("Insufficient balance for withdrawal.");
      // }
      // return newTransaction.save();
      return {
        blockNumber: receipt.blockNumber,
        transactionHash: receipt.transactionHash,
      };

    } catch (error) {
      throw error;
    }
  };

}
