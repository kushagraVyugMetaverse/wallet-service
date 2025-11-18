import Order from "../models/Spot/Order.js";
import Pair from "../models/Spot/Pair.js";
import Trade from "../models/Spot/Trade.js";
import Wallet from "../models/Wallet.js";

export default class SpotService {
  constructor(order) {
    this.order = order;

    if (order.direction == 1 && order.type != 1) {
      this.totalAmount = order.price * order.available;
    } else this.totalAmount = order.available;

    this.opDirection = order.direction == 2 ? 1 : 2;
  }

  createOrder = async () => {
    await this.freezAsset();

    const { type } = this.order;

    if (type == 1) {
      await this.createInstantOrder();
      return this.order;
    }

    /**check for order type */
    if (type == 2) {
      const available = await this.createMatchOrders(this.order);
      console.log("available", available);

      if (available <= 0) return this.order;

      await this.order.save();
      return this.order;
    }
  };

  createInstantOrder = async () => {
    console.log("instant order---");
    const { pair, direction } = this.order;
    const bestOrder = await Order.findOne({
      status: 2,
      pair,
      direction: this.opDirection,
      available: { $gt: 0 },
    })
      .populate(["pair"])
      .sort({ price: direction == 2 ? -1 : 1 });

    if (!bestOrder) {
      await this.unfreezAsset();
      throw new Error("no more quote orders");
    }

    /**update orders */
    await this.updateOrders(this.order, bestOrder);

    if (this.order.available > bestOrder.available) {
      console.debug("bestOrder.available", bestOrder.available);
      console.debug("order.available", this.order.available);
      return await this.createInstantOrder();
    }

    return this.order;
  };

  /**freez assets */
  freezAsset = async () => {
    const { user, pair, direction } = this.order;
    let coin = pair.pairing;

    if (direction == 2) coin = pair.base;
    const wallet = await Wallet.findOneOrCreate({ user, coin });

    if (wallet.balance < this.totalAmount) {
      console.debug("Not enough balance");
      throw new Error("Not enough balance");
    }
    wallet.balance -= this.totalAmount;
    wallet.holdBalance += this.totalAmount;
    await wallet.save();
    if (direction == 2) this.sellerWallet = wallet;
    else this.buyerWallet = wallet;
  };

  /**unfreeze assets */
  unfreezAsset = async () => {
    const { user, pair, direction } = this.order;
    let coin = pair.pairing;
    if (direction == 2) coin = pair.base;
    const wallet = await Wallet.findOneOrCreate({ user, coin });
    wallet.balance += this.totalAmount;
    wallet.holdBalance -= this.totalAmount;
    await wallet.save();
  };

  /**update orders available and quantities */
  updateOrders = async (order, matchedOrder) => {
    let quantity = (this.quantity = order.available);
    /**matchedorder available is more */
    if (matchedOrder.available <= order.available) {
      quantity = matchedOrder.available;
    }

    matchedOrder.available -= quantity;
    order.available -= quantity;

    if (matchedOrder.available <= 0) matchedOrder.status = 5; //"completed"
    if (order.available <= 0) order.status = 5; 

    const trade = new Trade({
      order,
      matchedOrder,
      pair: order.pair,
      price: order.price,
      quantity,
      direction: order.direction,
    });

    this.order = order;
    if (order.type != 1) await order.save();

    await matchedOrder.save();
    await trade.save();
    await this.updateWallets(order, matchedOrder, quantity);
  };

  createMatchOrders = async (order) => {
    const matchQuery = {
      pair: order.pair,
      direction: this.opDirection,
      status: 2, //"active"
      price: { $lte: order.price },
      available: { $gt: 0 },
    };

    if (order.direction == 2) {
      matchQuery.price = { $gte: order.price };
    }

    const matchedOrder = await Order.findOne(matchQuery)
      .populate("pair")
      .sort({ price: 1 });

    if (!matchedOrder) {
      return order.available;
    }

    console.debug("matchedOrder.available", matchedOrder.available);
    console.debug("order.available", order.available);

    await this.updateOrders(order, matchedOrder);

    if (order.available > matchedOrder.available) {
      console.debug("matchedOrder.available", matchedOrder.available);
      console.debug("order.available", order.available);
      return await this.createMatchOrders(this.order);
    }
    return 0;
  };

  updateWallets = async (order1, order2, quantity) => {
    const baseWallet1 = await Wallet.findOneOrCreate({
      user: order1.user,
      coin: order1.pair.base,
    }); // BTC
    console.debug("baseWallet1", baseWallet1.symbol);

    const pairingWallet1 = await Wallet.findOneOrCreate({
      user: order1.user,
      coin: order1.pair.pairing,
    }); // USDT
    console.debug("pairingWallet1", pairingWallet1.symbol);

    /**for another user */
    const baseWallet2 = await Wallet.findOneOrCreate({
      user: order2.user,
      coin: order2.pair.base,
    }); //BTC
    console.debug("baseWallet2", baseWallet2.symbol);
    const pairingWallet2 = await Wallet.findOneOrCreate({
      user: order2.user,
      coin: order2.pair.pairing,
    }); // USDT
    console.debug("pairingWallet2", pairingWallet2.symbol);

    const totalAmount = order1.price * quantity;

    if (order1.direction == 1) {
      baseWallet2.holdBalance -= quantity;
      baseWallet1.balance += quantity;
      //pairing
      pairingWallet1.holdBalance -= totalAmount;
      pairingWallet2.balance += totalAmount;
    } else if (order1.direction == 2) {
      baseWallet1.holdBalance -= quantity;
      baseWallet2.balance += quantity;
      //pairng
      pairingWallet1.balance += totalAmount;
      pairingWallet2.holdBalance -= totalAmount;
    }
    const promises = [
      pairingWallet1.save(),
      pairingWallet2.save(),
      baseWallet1.save(),
      baseWallet2.save(),
    ];
    Promise.all(promises)
      .then((wallets) => {
        // console.debug("wallets", wallets);
        console.log("wallets updated");
        Promise.resolve(wallets);
      })
      .catch((error) => {
        Promise.reject(error);
      });
  };
}
