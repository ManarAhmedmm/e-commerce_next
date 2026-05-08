import User from "../models/user.js";
import Product from "../models/product.js";
import Order from "../models/order.js";
import PromoCode from "../models/promoCode.js";
import HttpError from "../utlis/httpError.js";

// GET /admin/dashboard
export const getDashboard = async (req, res, next) => {
  try {
    const [totalUsers, totalProducts, totalOrders, pendingOrders, revenue, topProducts, recentOrders] =
      await Promise.all([
        User.countDocuments({ isDeleted: false }),
        Product.countDocuments({ isActive: true }),
        Order.countDocuments(),
        Order.countDocuments({ status: "pending" }),
        Order.aggregate([{ $match: { isPaid: true } }, { $group: { _id: null, total: { $sum: "$totalPrice" } } }]),
        Product.find({ isActive: true }).sort("-soldCount").limit(5).select("title soldCount finalPrice image"),
        Order.find().sort("-createdAt").limit(10).populate("user", "name email"),
      ]);

    res.json({
      stats: {
        totalUsers, totalProducts, totalOrders, pendingOrders,
        totalRevenue: revenue[0]?.total || 0,
      },
      topProducts,
      recentOrders,
    });
  } catch (err) { next(err); }
};

// ─── Promo Codes ─────────────────────────────────────────────────────────────
export const getPromoCodes = async (req, res, next) => {
  try {
    const codes = await PromoCode.find().sort("-createdAt");
    res.json({ codes });
  } catch (err) { next(err); }
};

export const createPromoCode = async (req, res, next) => {
  try {
    req.body.createdBy = req.user.userID;
    const code = await PromoCode.create(req.body);
    res.status(201).json({ message: "Promo code created", code });
  } catch (err) { next(err); }
};

export const updatePromoCode = async (req, res, next) => {
  try {
    const code = await PromoCode.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!code) return next(new HttpError(404, "Promo code not found"));
    res.json({ code });
  } catch (err) { next(err); }
};

export const deletePromoCode = async (req, res, next) => {
  try {
    await PromoCode.findByIdAndDelete(req.params.id);
    res.json({ message: "Promo code deleted" });
  } catch (err) { next(err); }
};
