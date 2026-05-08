import User from "../models/user.js";
import HttpError from "../utlis/httpError.js";

// ─── Admin Routes ────────────────────────────────────────────────────────────

// GET /users  [admin only] — ✅ FIX: was unprotected
export const getAllUsers = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search, role } = req.query;
    const filter = { isDeleted: false };
    if (role)   filter.role = role;
    if (search) filter.$or = [
      { name:  { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
    ];

    const skip = (Number(page) - 1) * Number(limit);
    const [users, total] = await Promise.all([
      User.find(filter).select("-password").sort("-createdAt").skip(skip).limit(Number(limit)),
      User.countDocuments(filter),
    ]);

    res.status(200).json({ users, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
  } catch (err) { next(err); }
};

// GET /users/:id  [admin]
export const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return next(new HttpError(404, "User not found"));
    res.status(200).json({ user });
  } catch (err) { next(err); }
};

// PUT /users/:id/toggle-status  [admin] — soft activate/deactivate
export const toggleUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return next(new HttpError(404, "User not found"));
    if (user.role === "admin") return next(new HttpError(403, "Cannot modify admin"));
    user.isActive = !user.isActive;
    await user.save();
    res.status(200).json({ message: `User ${user.isActive ? "activated" : "deactivated"}`, isActive: user.isActive });
  } catch (err) { next(err); }
};

// DELETE /users/:id  [admin] — soft delete
export const deleteUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return next(new HttpError(404, "User not found"));
    if (user.role === "admin") return next(new HttpError(403, "Cannot delete admin"));
    user.isDeleted = true;
    user.isActive  = false;
    await user.save();
    res.status(200).json({ message: "User deleted (soft)" });
  } catch (err) { next(err); }
};

// ─── Profile ─────────────────────────────────────────────────────────────────

// GET /users/me
export const getMyProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userID)
      .select("-password")
      .populate("wishlist", "title price image finalPrice rating");
    if (!user) return next(new HttpError(404, "User not found"));
    res.status(200).json({ user });
  } catch (err) { next(err); }
};

// PUT /users/me
export const updateMyProfile = async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    const updates = { name, phone };
    if (req.file) updates.avatar = `/uploads/${req.file.filename}`;

    const user = await User.findByIdAndUpdate(req.user.userID, updates, { new: true }).select("-password");
    res.status(200).json({ message: "Profile updated", user });
  } catch (err) { next(err); }
};

// DELETE /users/me
export const deleteMyAccount = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userID);
    user.isDeleted = true;
    user.isActive  = false;
    await user.save();
    res.status(200).json({ message: "Account deleted" });
  } catch (err) { next(err); }
};

// ─── Addresses ───────────────────────────────────────────────────────────────

// GET /users/me/addresses
export const getAddresses = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userID).select("addresses");
    res.status(200).json({ addresses: user.addresses });
  } catch (err) { next(err); }
};

// POST /users/me/addresses
export const addAddress = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userID);
    if (req.body.isDefault) user.addresses.forEach((a) => (a.isDefault = false));
    user.addresses.push(req.body);
    await user.save();
    res.status(201).json({ addresses: user.addresses });
  } catch (err) { next(err); }
};

// PUT /users/me/addresses/:addressId
export const updateAddress = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userID);
    const address = user.addresses.id(req.params.addressId);
    if (!address) return next(new HttpError(404, "Address not found"));
    if (req.body.isDefault) user.addresses.forEach((a) => (a.isDefault = false));
    Object.assign(address, req.body);
    await user.save();
    res.status(200).json({ addresses: user.addresses });
  } catch (err) { next(err); }
};

// DELETE /users/me/addresses/:addressId
export const deleteAddress = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userID);
    user.addresses = user.addresses.filter((a) => a._id.toString() !== req.params.addressId);
    await user.save();
    res.status(200).json({ addresses: user.addresses });
  } catch (err) { next(err); }
};

// ─── Wishlist ────────────────────────────────────────────────────────────────

// GET /users/me/wishlist
export const getWishlist = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userID)
      .populate("wishlist", "title price image finalPrice rating numReviews stock");
    res.status(200).json({ wishlist: user.wishlist });
  } catch (err) { next(err); }
};

// POST /users/me/wishlist/:productId
export const addToWishlist = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userID);
    if (user.wishlist.includes(req.params.productId))
      return next(new HttpError(400, "Product already in wishlist"));
    user.wishlist.push(req.params.productId);
    await user.save();
    res.status(200).json({ message: "Added to wishlist" });
  } catch (err) { next(err); }
};

// DELETE /users/me/wishlist/:productId
export const removeFromWishlist = async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user.userID, { $pull: { wishlist: req.params.productId } });
    res.status(200).json({ message: "Removed from wishlist" });
  } catch (err) { next(err); }
};
