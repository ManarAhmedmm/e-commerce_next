import { Router } from "express";
import {
  createProduct, getAllProducts, getProductById,
  updateProduct, deleteProduct, addReview, deleteReview,
} from "../controllers/productController.js";
import { authMiddleware, allowedTo } from "../middelwares/authMW.js";
import upload from "../utlis/multer.js";
import { validationMiddleware } from "../middelwares/validationMiddleware.js";
import { ProductValidation, UpdateProductValidation } from "../validation/productValidation.js";

const router = Router();

router.get("/",    getAllProducts);
router.get("/:id", getProductById);
router.post("/",   authMiddleware, allowedTo("admin", "seller"), upload.single("image"), ProductValidation, validationMiddleware, createProduct);
router.put("/:id", authMiddleware, allowedTo("admin", "seller"), upload.single("image"), UpdateProductValidation, validationMiddleware, updateProduct);
router.delete("/:id", authMiddleware, allowedTo("admin", "seller"), deleteProduct);

// ✅ NEW: Reviews
router.post("/:id/reviews",              authMiddleware, addReview);
router.delete("/:id/reviews/:reviewId",  authMiddleware, deleteReview);

export default router;
