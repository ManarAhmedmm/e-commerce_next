import Order from "../models/order.js";
import HttpError from "../utlis/httpError.js";
import nodemailer from "nodemailer";

// ─── Email helper ─────────────────────────────────────────────────────────────
const sendOrderEmail = async (toEmail, subject, html) => {
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.EMAIL, pass: process.env.EMAIL_PASS },
  });
  await transporter.sendMail({ from: `"ShopEase" <${process.env.EMAIL}>`, to: toEmail, subject, html });
};

// GET /orders/my-orders  — customer's own orders
export const getMyOrders = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const filter = { user: req.user.userID };
    if (status) filter.status = status;

    const skip = (Number(page) - 1) * Number(limit);
    const [orders, total] = await Promise.all([
      Order.find(filter).sort("-createdAt").skip(skip).limit(Number(limit))
        .populate("items.product", "title image"),
      Order.countDocuments(filter),
    ]);
    res.json({ orders, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) { next(err); }
};

// GET /orders/:id  — single order (owner or admin)
export const getOrderById = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).populate("items.product", "title image price");
    if (!order) return next(new HttpError(404, "Order not found"));
    if (order.user.toString() !== req.user.userID && req.user.role !== "admin")
      return next(new HttpError(403, "Not authorized"));
    res.json({ order });
  } catch (err) { next(err); }
};

// GET /orders  — all orders (admin)
export const getAllOrders = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, paymentMethod } = req.query;
    const filter = {};
    if (status)        filter.status        = status;
    if (paymentMethod) filter.paymentMethod = paymentMethod;

    const skip = (Number(page) - 1) * Number(limit);
    const [orders, total] = await Promise.all([
      Order.find(filter).sort("-createdAt").skip(skip).limit(Number(limit))
        .populate("user", "name email"),
      Order.countDocuments(filter),
    ]);
    res.json({ orders, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) { next(err); }
};

// PUT /orders/:id/status  — admin updates status + sends email
export const updateOrderStatus = async (req, res, next) => {
  try {
    const { status, trackingNumber, message } = req.body;
    const validStatuses = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
    if (!validStatuses.includes(status)) return next(new HttpError(400, "Invalid status"));

    const order = await Order.findById(req.params.id).populate("user", "email name");
    if (!order) return next(new HttpError(404, "Order not found"));

    order.status = status;
    if (trackingNumber) order.trackingNumber = trackingNumber;
    order.statusHistory.push({ status, message: message || `Order ${status}` });
    await order.save();

    // Send email notification
    if (order.user?.email) {
      await sendOrderEmail(
        order.user.email,
        `Order #${order.orderNumber} Update — ${status}`,
        `<h2>Your order is now <strong>${status}</strong></h2>
         <p>Order: #${order.orderNumber}</p>
         ${trackingNumber ? `<p>Tracking: ${trackingNumber}</p>` : ""}
         <p>Total: $${order.totalPrice}</p>`
      );
    }

    res.json({ message: "Order status updated", order });
  } catch (err) { next(err); }
};

// PUT /orders/:id/cancel  — customer cancels (only pending/confirmed)
export const cancelOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return next(new HttpError(404, "Order not found"));
    if (order.user.toString() !== req.user.userID)
      return next(new HttpError(403, "Not authorized"));
    if (!["pending", "confirmed"].includes(order.status))
      return next(new HttpError(400, "Cannot cancel order in current status"));

    order.status = "cancelled";
    order.statusHistory.push({ status: "cancelled", message: "Cancelled by customer" });
    await order.save();

    // Restore stock if already paid
    if (order.isPaid) {
      const Product = (await import("../models/product.js")).default;
      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.product, {
          $inc: { stock: item.quantity, soldCount: -item.quantity },
        });
      }
    }

    res.json({ message: "Order cancelled", order });
  } catch (err) { next(err); }
};

// GET /orders/stats  — admin dashboard stats
export const getOrderStats = async (req, res, next) => {
  try {
    const [statusBreakdown, revenueData, monthlyData] = await Promise.all([
      Order.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 }, revenue: { $sum: "$totalPrice" } } },
      ]),
      Order.aggregate([
        { $match: { isPaid: true } },
        { $group: { _id: null, total: { $sum: "$totalPrice" } } },
      ]),
      Order.aggregate([
        {
          $match: {
            createdAt: { $gte: new Date(new Date().setFullYear(new Date().getFullYear() - 1)) },
          },
        },
        {
          $group: {
            _id:     { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } },
            revenue: { $sum: "$totalPrice" },
            orders:  { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
      ]),
    ]);

    res.json({
      statusBreakdown,
      totalRevenue:  revenueData[0]?.total || 0,
      monthlyRevenue: monthlyData,
    });
  } catch (err) { next(err); }
};
