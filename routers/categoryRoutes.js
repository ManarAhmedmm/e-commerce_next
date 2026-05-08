import { Router } from "express";
import {
  createCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
  deleteCategory,
} from "../controllers/categoryController.js";

import { authMiddleware, allowedTo } from "../middelwares/authMW.js";
import upload from "../utlis/multer.js";
import { validationMiddleware } from "../middelwares/validationMiddleware.js";
import {
  CategoryValidation,
  UpdateCategoryValidation,
} from "../validation/categoryValidation.js";

const router = Router();

// ➕ admin فقط
router.post(
  "/",
  authMiddleware,
  allowedTo("admin"),
  upload.single("image"),
  CategoryValidation,
  createCategory
);

// 📥 public
router.get("/", getAllCategories);
router.get("/:id", getCategoryById);

// ✏️ admin فقط
router.put(
  "/:id",
  authMiddleware,
  allowedTo("admin"),
  upload.single("image"),
  UpdateCategoryValidation,
  updateCategory
);

// ❌ admin فقط
router.delete(
  "/:id",
  authMiddleware,
  allowedTo("admin"),
  deleteCategory
);

export default router;