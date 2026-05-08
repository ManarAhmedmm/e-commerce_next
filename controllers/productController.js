import Product from "../models/product.js";
import HttpError from "../utlis/httpError.js";

// ➕ Create Product
export const createProduct = async (req, res, next) => {
  try {
    const { title, description, price, stock, category, discount } = req.body;

    const product = new Product({
      title, description, price, stock, category,
      discount: discount || 0,
      image: req.file ? `/uploads/${req.file.filename}` : undefined,
      createdBy: req.user.userID,
    });

    await product.save();
    res.status(201).json({ message: "Product created", product });
  } catch (err) { next(err); }
};

// 📥 Get All Products — ✅ FIX: search + filter + pagination
export const getAllProducts = async (req, res, next) => {
  try {
    const {
      search, category, minPrice, maxPrice,
      minRating, sort, page = 1, limit = 12,
    } = req.query;

    const filter = { isActive: true };

    // Search by title/description
    if (search) {
      filter.$or = [
        { title:       { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    // Filter by category (ObjectId)
    if (category) filter.category = category;

    // Filter by price range
    if (minPrice || maxPrice) {
      filter.finalPrice = {};
      if (minPrice) filter.finalPrice.$gte = Number(minPrice);
      if (maxPrice) filter.finalPrice.$lte = Number(maxPrice);
    }

    // Filter by minimum rating
    if (minRating) filter.rating = { $gte: Number(minRating) };

    // Sorting
    let sortQuery = "-createdAt";
    if (sort === "price_asc")  sortQuery = "finalPrice";
    if (sort === "price_desc") sortQuery = "-finalPrice";
    if (sort === "rating")     sortQuery = "-rating";
    if (sort === "popular")    sortQuery = "-soldCount";
    if (sort === "newest")     sortQuery = "-createdAt";

    const skip = (Number(page) - 1) * Number(limit);

    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate("category", "name")
        .populate("createdBy", "name")
        .sort(sortQuery)
        .skip(skip)
        .limit(Number(limit)),
      Product.countDocuments(filter),
    ]);

    res.status(200).json({
      products,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
    });
  } catch (err) { next(err); }
};

// 🔍 Get Product By ID
export const getProductById = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate("category", "name")
      .populate("createdBy", "name email")
      .populate("reviews.user", "name avatar");

    if (!product) return next(new HttpError(404, "Product not found"));
    res.status(200).json({ product });
  } catch (err) { next(err); }
};

// ✏️ Update Product — ✅ FIX: admin can update any product
export const updateProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return next(new HttpError(404, "Product not found"));

    // Admin can update any product, seller only their own
    if (
      req.user.role !== "admin" &&
      product.createdBy.toString() !== req.user.userID
    ) {
      return next(new HttpError(403, "Not authorized"));
    }

    const updateData = { ...req.body };
    if (req.file) updateData.image = `/uploads/${req.file.filename}`;

    const updated = await Product.findByIdAndUpdate(req.params.id, updateData, {
      new: true, runValidators: true,
    });

    res.status(200).json({ message: "Product updated", product: updated });
  } catch (err) { next(err); }
};

// ❌ Delete Product — ✅ FIX: admin can delete any product
export const deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return next(new HttpError(404, "Product not found"));

    if (
      req.user.role !== "admin" &&
      product.createdBy.toString() !== req.user.userID
    ) {
      return next(new HttpError(403, "Not authorized"));
    }

    await product.deleteOne();
    res.status(200).json({ message: "Product deleted" });
  } catch (err) { next(err); }
};

// ⭐ Add Review — ✅ NEW
export const addReview = async (req, res, next) => {
  try {
    const { rating, comment } = req.body;
    const product = await Product.findById(req.params.id);
    if (!product) return next(new HttpError(404, "Product not found"));

    const alreadyReviewed = product.reviews.find(
      (r) => r.user.toString() === req.user.userID
    );
    if (alreadyReviewed)
      return next(new HttpError(400, "You already reviewed this product"));

    product.reviews.push({
      user:    req.user.userID,
      name:    req.user.name,
      rating:  Number(rating),
      comment,
    });

    // Recalculate average rating
    const total = product.reviews.reduce((sum, r) => sum + r.rating, 0);
    product.rating     = Math.round((total / product.reviews.length) * 10) / 10;
    product.numReviews = product.reviews.length;

    await product.save();
    res.status(201).json({ message: "Review added", rating: product.rating });
  } catch (err) { next(err); }
};

// ❌ Delete Review — ✅ NEW
export const deleteReview = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return next(new HttpError(404, "Product not found"));

    const review = product.reviews.id(req.params.reviewId);
    if (!review) return next(new HttpError(404, "Review not found"));

    if (review.user.toString() !== req.user.userID && req.user.role !== "admin")
      return next(new HttpError(403, "Not authorized"));

    review.deleteOne();
    const total = product.reviews.reduce((sum, r) => sum + r.rating, 0);
    product.rating     = product.reviews.length > 0 ? Math.round((total / product.reviews.length) * 10) / 10 : 0;
    product.numReviews = product.reviews.length;
    await product.save();

    res.status(200).json({ message: "Review deleted" });
  } catch (err) { next(err); }
};
