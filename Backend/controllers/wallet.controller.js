import User from "../models/User.js";
import WalletTransaction from "../models/WalletTransaction.js";
import { ensureReferralCode, referralRewards, walletBalance } from "../utils/wallet.js";

// GET /api/wallet → balance, recent transactions and the refer-and-earn details.
export const getMyWallet = async (req, res, next) => {
  try {
    const [balance, transactions, referralCode, referred] = await Promise.all([
      walletBalance(req.user._id),
      WalletTransaction.find({ user: req.user._id }).select("amount type note createdAt").sort({ createdAt: -1 }).limit(50).lean(),
      ensureReferralCode(req.user),
      User.countDocuments({ referredBy: req.user._id }),
    ]);
    const earned = await WalletTransaction.aggregate([
      { $match: { user: req.user._id, type: "referral_reward" } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    return res.json({
      balance,
      transactions,
      referral: { code: referralCode, friendsJoined: referred, earned: earned[0]?.total ?? 0, rewards: referralRewards() },
    });
  } catch (error) {
    return next(error);
  }
};
