import { Router } from "express";
import {
  getAllUsers, getUserById, toggleUserStatus, deleteUser,
  getMyProfile, updateMyProfile, deleteMyAccount,
  getAddresses, addAddress, updateAddress, deleteAddress,
  getWishlist, addToWishlist, removeFromWishlist,
} from "../controllers/userController.js";
import { authMiddleware, allowedTo } from "../middelwares/authMW.js";
import upload from "../utlis/multer.js";

const router = Router();

// ── My profile ───────────────────────────────────────────────────────
router.get(   "/me",                   authMiddleware, getMyProfile);
router.put(   "/me",                   authMiddleware, upload.single("avatar"), updateMyProfile);
router.delete("/me",                   authMiddleware, deleteMyAccount);

// ── Addresses ────────────────────────────────────────────────────────
router.get(   "/me/addresses",         authMiddleware, getAddresses);
router.post(  "/me/addresses",         authMiddleware, addAddress);
router.put(   "/me/addresses/:addressId", authMiddleware, updateAddress);
router.delete("/me/addresses/:addressId", authMiddleware, deleteAddress);

// ── Wishlist ─────────────────────────────────────────────────────────
router.get(   "/me/wishlist",              authMiddleware, getWishlist);
router.post(  "/me/wishlist/:productId",   authMiddleware, addToWishlist);
router.delete("/me/wishlist/:productId",   authMiddleware, removeFromWishlist);

// ── Admin: user management ───────────────────────────────────────────
router.get("/",    authMiddleware, allowedTo("admin"), getAllUsers);
router.get("/:id", authMiddleware, allowedTo("admin"), getUserById);
router.put("/:id/toggle-status", authMiddleware, allowedTo("admin"), toggleUserStatus);
router.delete("/:id",            authMiddleware, allowedTo("admin"), deleteUser);

export default router;
