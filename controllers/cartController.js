import Cart from "../models/cart.js";
import Product from "../models/product.js";
import HttpError from "../utlis/httpError.js";

// ➕ Add to cart
export const addToCart = async (req, res, next) => {
  try {
    const { productId, quantity = 1 } = req.body;

    const product = await Product.findById(productId);
    if (!product) return next(new HttpError(404, "Product not found"));
    if (product.stock < quantity) return next(new HttpError(400, "Not enough stock"));

    let cart = await Cart.findOne({ user: req.user.userID });
    if (!cart) {
      cart = new Cart({ user: req.user.userID, items: [], totalPrice: 0 });
    }

    const existingItem = cart.items.find((item) => item.product.toString() === productId);
    if (existingItem) {
      existingItem.quantity += Number(quantity);
    } else {
      cart.items.push({ product: productId, quantity: Number(quantity), price: product.finalPrice || product.price });
    }

    cart.totalPrice = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    await cart.save();
    await cart.populate("items.product", "title image finalPrice price stock");

    res.status(200).json({ message: "Added to cart", cart });
  } catch (err) { next(err); }
};

// 📥 Get cart
export const getCart = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user.userID })
      .populate("items.product", "title image finalPrice price stock");
    if (!cart) return res.json({ cart: { items: [], totalPrice: 0 } });
    res.json({ cart });
  } catch (err) { next(err); }
};

// ❌ Remove item from cart
export const removeFromCart = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user.userID });
    if (!cart) return next(new HttpError(404, "Cart not found"));

    cart.items = cart.items.filter((item) => item.product.toString() !== req.params.productId);
    cart.totalPrice = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    await cart.save();
    res.json({ message: "Item removed", cart });
  } catch (err) { next(err); }
};

// ✏️ Update quantity — ✅ FIX: was missing route
export const updateQuantity = async (req, res, next) => {
  try {
    const { productId, quantity } = req.body;
    if (!quantity || quantity < 1) return next(new HttpError(400, "Quantity must be at least 1"));

    const cart = await Cart.findOne({ user: req.user.userID });
    if (!cart) return next(new HttpError(404, "Cart not found"));

    const item = cart.items.find((i) => i.product.toString() === productId);
    if (!item) return next(new HttpError(404, "Item not in cart"));

    // Check stock
    const product = await Product.findById(productId);
    if (product && product.stock < quantity)
      return next(new HttpError(400, `Only ${product.stock} items available`));

    item.quantity   = Number(quantity);
    cart.totalPrice = cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    await cart.save();
    await cart.populate("items.product", "title image finalPrice price stock");

    res.json({ message: "Quantity updated", cart });
  } catch (err) { next(err); }
};

// 🧹 Clear cart
export const clearCart = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user.userID });
    if (cart) { cart.items = []; cart.totalPrice = 0; await cart.save(); }
    res.json({ message: "Cart cleared" });
  } catch (err) { next(err); }
};
