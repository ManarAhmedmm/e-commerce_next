import { body } from "express-validator";

// ➕ Create
export const CategoryValidation = [
  body("name")
    .notEmpty()
    .withMessage("Category name is required")
    .isLength({ min: 2 })
    .withMessage("Category name must be at least 2 characters"),
];

// ✏️ Update
export const UpdateCategoryValidation = [
  body("name")
    .optional()
    .isLength({ min: 2 })
    .withMessage("Category name must be at least 2 characters"),
];