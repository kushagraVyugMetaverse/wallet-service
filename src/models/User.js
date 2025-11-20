import { Schema, model, Types } from "mongoose";
import hidden from "mongoose-hidden";
import paginate from "../services/paginate.service.js";
import bcrypt from "bcrypt";
import { generateReferralCode } from "../utils/index.js";
import Coin from "./Coin.js";
import Wallet from "./Wallet.js";


const schema = new Schema(
  {
    userId: { type: String },
    name: { type: String },
    dob: { type: String },
    email: { type: String, required: true, unique: true },
    emailVerified: { type: Boolean, default: false },
    password: { type: String },
    isEligibleToUpdatePass: { type: Boolean, default: false },
    hasUsedFreeTrial: {
      type: Boolean,
      default: false
    },   
    hasUsedBotFreeTrial: {
      type: Boolean,
      default: false
    },   
     // Strategy investments
     investments: {
      type: Map,
      of: Number,
      default: {},
    }, 
    // Timestamp for first investment in each strategy
    investmentTimestamps: {
      type: Map,
      of: Date,
      default: {},
    },
     // Subscriptions
     subscription: {
      plan: { type: String },
      price: { type: Number }, 
      isFreeTrial: { type: Boolean },
      timestamp: { type: Date },
      endDate: { type: Date }, // Optional: set by subscription duration
    },
    subscriptions: [{ type: Schema.Types.ObjectId, ref: 'Subscription' }],
    countryCode: { type: String },
    countryId: { type: Types.ObjectId, ref: "Country" },
    state: { type: Types.ObjectId, ref: "States" },
    city: { type: Types.ObjectId, ref: "Cities" },
    mobile: { type: Number },
    mobileVerified: { type: Boolean, default: false },
    userReferralCode: { type: String },
    referredFromReferralCode : { type: String },
    isProfile: { type: Boolean, default: false },
    referrer: { type: Types.ObjectId, ref: "User" },
    loginPin: { type: Number, default: null },
    walletPin: { type: Number, default: null },
    type: { type: Number, enum: [1, 2], default: 1 }, //1.pro, 2.lite
    language: { type: String, default: "en" },
    withdrawStatus: { type: Boolean, default: true },
    spotTradeStatus: { type: Boolean, default: true },
    p2pTradeStatus: { type: Boolean, default: true },
    depositStatus: { type: Boolean, default: true },
    isEligibleToAddPayMethod: { type: Boolean, default: false },
    twoFaEnabled: { type: Boolean, default: false },
    status: {
      type: Number,
      enum: [1, 2, 3, 4, 5],
      default: 2,
    }, // 1.scammer, 2.pending, 3.email verified, 4.mobile verified, 5.verified
    active: { type: Boolean, default: true },
    loginActivities: { type: Types.ObjectId, ref: "Loginactivities" },
    twoFaSecret: { type: String },
  },
  { timestamps: true }
);


/**hash the password */
schema.pre("save", function (next) {
  if (!this.isModified("password")) return next();
  console.debug("pre save password");
  bcrypt.hash(this.password, 10, (error, hash) => {
    if (error) return next(error);
    this.password = hash;
    next();
  });
});

schema.pre("updateOne", function (next) {
  console.debug("pre update password");
  bcrypt.hash(this._update.$set.password, 10, (error, hash) => {
    if (error) return next(error);
    this._update.$set.password = hash;
    next();
  });
});

/**find and replace referrer user */
// schema.pre("save", async function (next) {
//   if (!this.isNew || !this.referralCode) return next();
//   try {
//     console.debug("pre save referrer");
//     const referrer = this.$model("User").findOne({
//       referralCode: this.referralCode,
//     });
//     this.referrer = referrer;
//     next();
//   } catch (error) {
//     next(error);
//   }
// });

// schema.pre("validate", function (next) {
//   if (!this.isNew) return next();
//   console.debug("pre save referralCode");
//   this.referralCode = generateReferralCode();
//   next();
// });

// schema.pre("save", function (next) {
//   // console.log("creating user coin wallets")
//   if (!this.isNew) return;
//   try {
//     Coin.find((error, coin) => {
//       try {
//         coin.forEach((coin) => {
//           Wallet.create({
//             user: this._id,
//             coin,
//             symbol: coin.symbol,
//           });
//         });
//       } catch (error) {
//         next();
//       }
//     });
//     next();
//   } catch (error) {
//     next();
//   }
// });
//above schema issue -> p2p payment verify OTP API -> user model not saving the data
schema.pre("save", async function (next) {
  if (!this.isNew) return next();
  try {
    const coins = await Coin.find();  // Use await to ensure it resolves
    await Promise.all(coins.map(async (coin) => {
      await Wallet.create({
        user: this._id,
        coin,
        symbol: coin.symbol,
      });
    }));
    next();
  } catch (error) {
    console.error("Error in pre-save hook:", error);
    next(error);
  }
});


/**validate password */
schema.methods.comparePassword = bcrypt.compare;

schema.plugin(hidden(), { hidden: { _id: false } });
schema.plugin(paginate);

const User = model("User", schema);

export default User;
