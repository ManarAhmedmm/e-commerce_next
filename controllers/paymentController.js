import Stripe from "stripe";
import Order from "../models/order.js";
import Product from "../models/product.js";
import User from "../models/user.js";
import HttpError from "../utlis/httpError.js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// ─────────────────────────────────────────────────────────────────────────────
// POST /orders/create-payment-intent
// Creates a real Stripe PaymentIntent for the order
// ─────────────────────────────────────────────────────────────────────────────
export const createPaymentIntent = async (req, res, next) => {
  try {
    const { orderId } = req.body;
    const order = await Order.findById(orderId);

    if (!order) return next(new HttpError(404, "Order not found"));

    if (order.user.toString() !== req.user.userID && req.user.role !== "admin")
      return next(new HttpError(403, "Not authorized"));

    if (order.isPaid) return next(new HttpError(400, "Order already paid"));

    // Create or reuse Stripe customer
    const user = await User.findById(req.user.userID);
    if (!user.stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        name:  user.name,
        metadata: { userId: user._id.toString() },
      });
      user.stripeCustomerId = customer.id;
      await user.save();
    }

    // Create PaymentIntent
    const paymentIntent = await stripe.paymentIntents.create({
      amount:   Math.round(order.totalPrice * 100), // cents
      currency: "usd",
      customer: user.stripeCustomerId,
      metadata: { orderId: orderId.toString(), userId: req.user.userID },
      automatic_payment_methods: { enabled: true },
    });

    // Save client_secret reference on order
    order.stripePaymentIntentId = paymentIntent.id;
    await order.save();

    res.status(200).json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
    });
  } catch (err) { next(err); }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /orders/confirm-payment
// Called after Stripe.js confirms on the frontend
// ─────────────────────────────────────────────────────────────────────────────
export const confirmPayment = async (req, res, next) => {
  try {
    const { paymentIntentId } = req.body;

    // Verify with Stripe (don't trust the frontend alone)
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (paymentIntent.status !== "succeeded")
      return next(new HttpError(400, `Payment not successful: ${paymentIntent.status}`));

    const orderId = paymentIntent.metadata.orderId;
    const order   = await Order.findById(orderId);

    if (!order) return next(new HttpError(404, "Order not found"));
    if (order.isPaid) return res.status(200).json({ message: "Already paid", order });

    // Validate stock one final time before confirming
    for (const item of order.items) {
      const product = await Product.findById(item.product);
      if (!product) return next(new HttpError(400, `Product ${item.title} no longer available`));
      if (product.stock < item.quantity)
        return next(new HttpError(400, `Not enough stock for ${item.title}`));
    }

    // Deduct stock and update sold count
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: -item.quantity, soldCount: item.quantity },
      });
    }

    // Mark order paid
    order.isPaid  = true;
    order.paidAt  = new Date();
    order.status  = "confirmed";
    order.statusHistory.push({ status: "confirmed", message: "Payment confirmed via Stripe" });
    await order.save();

    // Add loyalty points (1 point per $1 spent)
    await User.findByIdAndUpdate(req.user.userID, {
      $inc: { loyaltyPoints: Math.floor(order.totalPrice) },
    });

    res.status(200).json({ message: "Payment confirmed", order });
  } catch (err) { next(err); }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /orders/stripe-webhook  (raw body, no auth)
// Stripe calls this endpoint when events happen
// ─────────────────────────────────────────────────────────────────────────────
export const stripeWebhook = async (req, res) => {
  const sig = req.headers["stripe-signature"];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error("⚠️ Webhook signature failed:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle events
  try {
    if (event.type === "payment_intent.succeeded") {
      const pi    = event.data.object;
      const order = await Order.findOne({ stripePaymentIntentId: pi.id });
      if (order && !order.isPaid) {
        // Deduct stock
        for (const item of order.items) {
          await Product.findByIdAndUpdate(item.product, {
            $inc: { stock: -item.quantity, soldCount: item.quantity },
          });
        }
        order.isPaid  = true;
        order.paidAt  = new Date();
        order.status  = "confirmed";
        order.statusHistory.push({ status: "confirmed", message: "Confirmed via webhook" });
        await order.save();
        console.log(`✅ Webhook: Order ${order._id} confirmed`);
      }
    }

    if (event.type === "payment_intent.payment_failed") {
      const pi    = event.data.object;
      const order = await Order.findOne({ stripePaymentIntentId: pi.id });
      if (order) {
        order.status = "pending";
        order.statusHistory.push({ status: "pending", message: "Payment failed" });
        await order.save();
      }
    }
  } catch (err) {
    console.error("Webhook handler error:", err);
  }

  res.json({ received: true });
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /orders/cash-on-delivery/:orderId
// COD: just confirm the order without Stripe
// ─────────────────────────────────────────────────────────────────────────────
export const cashOnDelivery = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return next(new HttpError(404, "Order not found"));
    if (order.user.toString() !== req.user.userID)
      return next(new HttpError(403, "Not authorized"));
    if (order.paymentMethod !== "cod")
      return next(new HttpError(400, "Order payment method is not COD"));

    // Deduct stock
    for (const item of order.items) {
      const product = await Product.findById(item.product);
      if (product && product.stock < item.quantity)
        return next(new HttpError(400, `Not enough stock for ${item.title}`));
    }
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: -item.quantity, soldCount: item.quantity },
      });
    }

    order.status = "confirmed";
    order.statusHistory.push({ status: "confirmed", message: "Cash on delivery order confirmed" });
    await order.save();

    res.status(200).json({ message: "COD order confirmed", order });
  } catch (err) { next(err); }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /orders/saved-cards  — retrieve saved payment methods from Stripe
// ─────────────────────────────────────────────────────────────────────────────
export const getSavedCards = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userID);
    if (!user.stripeCustomerId) return res.json({ cards: [] });

    const paymentMethods = await stripe.paymentMethods.list({
      customer: user.stripeCustomerId,
      type: "card",
    });

    const cards = paymentMethods.data.map((pm) => ({
      id:    pm.id,
      brand: pm.card.brand,
      last4: pm.card.last4,
      exp_month: pm.card.exp_month,
      exp_year:  pm.card.exp_year,
    }));

    res.json({ cards });
  } catch (err) { next(err); }
};
