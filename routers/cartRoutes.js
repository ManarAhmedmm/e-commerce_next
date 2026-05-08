import { Router } from "express";
import { addToCart, getCart, removeFromCart, updateQuantity, clearCart } from "../controllers/cartController.js";
import { authMiddleware } from "../middelwares/authMW.js";

const router = Router();

router.get(   "/",            authMiddleware, getCart);
router.post(  "/",            authMiddleware, addToCart);
router.put(   "/",            authMiddleware, updateQuantity);     // ✅ FIX: was missing
router.delete("/clear",       authMiddleware, clearCart);
router.delete("/:productId",  authMiddleware, removeFromCart);

export default router;
