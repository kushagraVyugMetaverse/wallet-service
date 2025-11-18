import Wallet from "../models/Wallet.js";
import Address from "../models/Address.js";
import Network from "../models/Network.js";
import Transaction from "../models/Transaction.js";

const Web3 = require('web3');
const BigNumber = require('bignumber.js');

require('dotenv').config(); 

export default class BNBWithdrawService {
  constructor() {}

withdraw = async ({withdrawAddress, coin, networkId, amount, user, fee}) => {
  try {
    
    const hotWalletAddress = `${process.env.HOT_WALLET_ADDRESS}`; // Hot wallet address
    const hotWalletprivateKey = `${process.env.HOT_WALLET_PRIVATE_KEY}`; // Hot wallet private key
    const BSC_PROVIDER = `${process.env.BSC_TESTNET_PROVIDER}`;

    // const hotWalletAddress = `${process.env.UCS_HOT_WALLET_ADDRESS}` //Prod Hot Wallet Address
    // const hotWalletprivateKey = `${process.env.UCS_HOT_WALLET_PRIVATE_KEY}` //Prod Hot Wallet Private Key
    // const BSC_PROVIDER = `${process.env.BSC_PROVIDER}`;

    const web3 = new Web3(BSC_PROVIDER);
    console.log("coin: ",coin);

    // const tokenContractAddress = coin.contractAddress;
    // const tokenContractAbi = coin.contractABI

    // const tokenContractAddress = '0x1134550d88286ed7100a1282a0c857f4f9a73924'; // sanatani contract address
    // const tokenContractAbi = require("../build/Sanatani_ABI.json");

    // const tokenContractAddress = '0x337610d27c682E347C9cD60BD4b3b107C9d34dDd'; //USDT - BSC Testnet
    // const tokenContractAbi = require("../build/BUSD_testnet_ABI.json");

    // const tokenContract = new web3.eth.Contract(tokenContractAbi, tokenContractAddress);

    // const USDT_FEE = web3.utils.toWei('1', 'ether'); // 1 USDT
    // const MIN_WITHDRAWAL_AMOUNT = web3.utils.toWei('10', 'ether'); // 10 USDT n
    const MIN_WITHDRAWAL_AMOUNT = 10;

    // const USDT_FEE = 0.0018;
    const USDT_FEE = fee;
    console.log("USDT_FEE: ",USDT_FEE);

    // const MIN_WITHDRAWAL_AMOUNT = 0;
    let newTransaction;

    // Find the user's wallet
    // const userWallet = await Wallet.findOneOrCreate({ user: user, coin: coin._id, symbol: coin.symbol });
    // console.log("UserWallet ", userWallet);

    const senderExists = await Address.findOne({ user: user, network: networkId });
    if(!senderExists) {
      throw new Error("From Address doesn't exists");
    }
    const senderAddress = senderExists.address;

    if(amount < MIN_WITHDRAWAL_AMOUNT) {
      throw new Error("Minimum Withdraw limit is 10 USDT");
    }

    if (userWallet.balance >= amount) {
      
    // Deduct the withdrawal amount from the user's balance
    // console.log("Bal ", userWallet.balance, " amount ", amount);
    // userWallet.balance -= amount;
    // await userWallet.save();
    // console.log("Updated UserWallet: ", userWallet);

    // const hotWalletprivateKey = `${process.env.HOT_WALLET_PRIVATE_KEY}`;
    // const gas = 2000000; //0.002 Gwei
    const gas = 50000; //0.00005 Gwei
    const maxPriorityFeePerGas = 5000000000; //5 Gwei
    // const account = web3.eth.accounts.privateKeyToAccount(privateKey).address;

    // const balanceInHotWallet = (await tokenContract.methods.balanceOf(hotWalletAddress).call());
    // console.log("Balance", balanceInHotWallet);

    const balanceInHotWallet = Number(web3.utils.fromWei(await web3.eth.getBalance(hotWalletAddress), 'ether'));
    console.log("balanceInHotWallet: ", balanceInHotWallet);

    if(balanceInHotWallet == 0) {
      throw new Error("Zero Balance in Exchange");
    }

    // BigNumber { s: 1, e: 18, c: [ 90000 ] } for amount = 9
    // const decimals = 18; // Number of decimals for the token (e.g., 18 for Ether)
    // const amountInWei = new BigNumber(amount).times(new BigNumber(10).pow(decimals));   

    const amountInWei = web3.utils.toWei(amount, 'ether')

    console.log("amountInWei ", amountInWei);
    
    //if(Number(Web3.utils.fromWei(amountInWei, 'ether')) > Number(Web3.utils.fromWei(balanceInHotWallet, 'ether')))
    if(Number(Web3.utils.fromWei(amountInWei, 'ether')) > balanceInHotWallet)

     {
    //console.log("Amount In Wei ", Number(Web3.utils.fromWei(amountInWei, 'ether')), " Amount In Hot Wallet ",  Number(Web3.utils.fromWei(balanceInHotWallet, 'ether')));
    console.log("Amount In Wei ", Number(Web3.utils.fromWei(amountInWei, 'ether')), " Amount In Hot Wallet ",  balanceInHotWallet);

      throw new Error("Can't Withdraw, Insufficient Balance in Hot Wallet.");
    }

    const totalWithdrawalAmount = amountInWei - USDT_FEE;
    const totalWithdrawalAmountString = amountInWei.toString(10);
    console.log('Amount in Wei:', totalWithdrawalAmount);
    console.log('Amount in Wei(String):', totalWithdrawalAmountString);

    // Estimate gas required for the transaction
    // const gasEstimate = await tokenContract.methods.transfer(withdrawAddress, totalWithdrawalAmountString).estimateGas({ from: hotWalletAddress });
    // console.log("Gas Estimate: ", gasEstimate); //34467 = 0.000034467 Gwei

     // Estimate gas required for the transaction
     const gasEstimate = await web3.eth.estimateGas({
        to: withdrawAddress,
        value: web3.utils.toWei(amount.toString(), 'ether') // Convert amount to wei
      });


    const gasPrice = await web3.eth.getGasPrice();
    const maxFeePerGas = Math.max(maxPriorityFeePerGas, gasPrice) + 1;
        //maxPriorityFeesPerGAs = 1 Gwei, maxFeePerGas = 1.70 Gwei
        //maxFeePerGas = 5  Gwei, getGasPrice() = 5 Gwei

    // Construct the transaction object
    const transaction = {
      to: withdrawAddress,
      value: web3.utils.toWei(amount.toString(), 'ether'), // Convert amount to wei
      gas: gasEstimate,
      gasPrice: gasPrice
    };


    // var encodedABI = tokenContract.methods.transfer(withdrawAddress, totalWithdrawalAmountString).encodeABI();

    // console.log("EncodeABI ", encodedABI, " GasPrice ", gasPrice, " maxFeePerGas ", maxFeePerGas);
    // const transaction = {
    //     to: tokenContract.options.address,
    //     data: encodedABI,
    //     gas: gasEstimate, 
    //     maxPriorityFeePerGas: maxPriorityFeePerGas,
    //     maxFeePerGas: maxFeePerGas,
    //   };

    // Sign the transaction using the hot wallet's private key
    const signedTx = await web3.eth.accounts.signTransaction(transaction, hotWalletprivateKey);

    // Send the signed transaction
    const receipt = await web3.eth.sendSignedTransaction(signedTx.rawTransaction);
    console.log(`Transferred ${amount}, BNB to ${withdrawAddress}. Transaction hash: ${receipt.transactionHash}`);
     
    // Find the user's wallet
    const userWallet = await Wallet.findOneOrCreate({ user: user, coin: coin._id, symbol: coin.symbol });
    console.log("UserWallet ", userWallet);

     // Deduct the withdrawal amount from the user's balance
     console.log("Bal ", userWallet.balance, " amount ", amount);
     userWallet.balance -= amount;
     await userWallet.save();
     console.log("Updated UserWallet: ", userWallet);

    // Create a new transaction record
     newTransaction = new Transaction({
      user: user,
      coin: coin._id, //BNB
      network: networkId, //BSC
      address: senderAddress,
      amount: amount,
      fee: USDT_FEE, 
      networkFee: 0, 
      type: 2,
      status: 5, 
      blockNumber: receipt.blockNumber,
      senderAddress: senderAddress,
      receiverAddress: withdrawAddress,
      transactionHash: receipt.transactionHash,
    });

    
    // Save the new transaction record
    await newTransaction.save();
    console.log("Transaction saved in the database:", newTransaction);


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

    }
     else {
      throw new Error("Insufficient balance for withdrawal.");
    }
    return newTransaction.save();
  
  } catch (error) {
    throw error;
  }
};
}
