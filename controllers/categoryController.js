import Category from "../models/category.js";
import HttpError from "../utlis/httpError.js";

// ➕ Create Category (admin)
export const createCategory = async (req, res, next) => {
  try {
    const { name } = req.body;

    const existing = await Category.findOne({ name });
    if (existing) {
      return next(new HttpError(400, "Category already exists"));
    }

    const category = new Category({
      name,
      image: req.file?.path,
      createdBy: req.user.userID,
    });

    await category.save();

    res.status(201).json({ message: "Category created", category });
  } catch (err) {
    next(err);
  }
};

// 📥 Get All (public)
export const getAllCategories = async (req, res, next) => {
  try {
    const categories = await Category.find().populate(
      "createdBy",
      "name email"
    );

    res.status(200).json({ categories });
  } catch (err) {
    next(err);
  }
};

// 🔍 Get By ID
export const getCategoryById = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);

    if (!category) return next(new HttpError(404, "Category not found"));

    res.status(200).json({ category });
  } catch (err) {
    next(err);
  }
};

// ✏️ Update (admin)
export const updateCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);

    if (!category) return next(new HttpError(404, "Category not found"));

    const updated = await Category.findByIdAndUpdate(
      req.params.id,
      {
        name: req.body.name || category.name,
        image: req.file?.path || category.image,
      },
      { new: true }
    );

    res.status(200).json({ message: "Category updated", category: updated });
  } catch (err) {
    next(err);
  }
};

// ❌ Delete (admin)
export const deleteCategory = async (req, res, next) => {
  try {
    const category = await Category.findById(req.params.id);

    if (!category) return next(new HttpError(404, "Category not found"));

    await category.deleteOne();

    res.status(200).json({ message: "Category deleted" });
  } catch (err) {
    next(err);
  }
};