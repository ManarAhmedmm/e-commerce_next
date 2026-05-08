import { Router } from "express";
import { checkout } from "../controllers/chckoutController.js";
import {
  createPaymentIntent, confirmPayment, stripeWebhook,
  cashOnDelivery, getSavedCards,
} from "../controllers/paymentController.js";
import {
  getMyOrders, getOrderById, getAllOrders,
  updateOrderStatus, cancelOrder, getOrderStats,
} from "../controllers/orderController.js";
import { authMiddleware, allowedTo } from "../middelwares/authMW.js";

const router = Router();

// ── Stripe webhook (raw body, before express.json) ──────────────────
router.post("/stripe-webhook", stripeWebhook);

// ── Checkout & Payment ───────────────────────────────────────────────
router.post("/checkout",              authMiddleware, checkout);
router.post("/create-payment-intent", authMiddleware, createPaymentIntent);
router.post("/confirm-payment",       authMiddleware, confirmPayment);
router.post("/cod/:orderId",          authMiddleware, cashOnDelivery);
router.get( "/saved-cards",           authMiddleware, getSavedCards);

// ── Order management ─────────────────────────────────────────────────
router.get("/my-orders",              authMiddleware, getMyOrders);
router.get("/stats",                  authMiddleware, allowedTo("admin"), getOrderStats);
router.get("/",                       authMiddleware, allowedTo("admin"), getAllOrders);
router.get("/:id",                    authMiddleware, getOrderById);
router.put("/:id/status",             authMiddleware, allowedTo("admin"), updateOrderStatus);
router.put("/:id/cancel",             authMiddleware, cancelOrder);

export default router;
