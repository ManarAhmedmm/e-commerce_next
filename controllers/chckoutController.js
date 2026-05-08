import Cart from "../models/cart.js";
import Order from "../models/order.js";
import PromoCode from "../models/promoCode.js";
import Product from "../models/product.js";
import HttpError from "../utlis/httpError.js";

// POST /orders/checkout
export const checkout = async (req, res, next) => {
  try {
    const { paymentMethod, promoCode: promoCodeStr, shippingAddress } = req.body;

    if (!shippingAddress?.street || !shippingAddress?.city)
      return next(new HttpError(400, "Shipping address is required"));

    const cart = await Cart.findOne({ user: req.user.userID }).populate("items.product");
    if (!cart || cart.items.length === 0)
      return next(new HttpError(400, "Cart is empty"));

    // Validate stock for all items
    for (const item of cart.items) {
      if (!item.product) return next(new HttpError(400, "A product in cart no longer exists"));
      if (item.product.stock < item.quantity)
        return next(new HttpError(400, `Not enough stock for ${item.product.title}`));
    }

    // Build order items snapshot (don't just ref, snapshot price)
    const orderItems = cart.items.map((item) => ({
      product:  item.product._id,
      title:    item.product.title,
      image:    item.product.image,
      quantity: item.quantity,
      price:    item.price,
    }));

    let subtotal = orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
    let discount = 0;

    // ✅ FIX: Real promo code lookup (was hardcoded 'SALE10')
    if (promoCodeStr) {
      const promo = await PromoCode.findOne({ code: promoCodeStr.toUpperCase(), isActive: true });

      if (!promo) return next(new HttpError(400, "Invalid promo code"));
      if (promo.expiryDate && promo.expiryDate < Date.now())
        return next(new HttpError(400, "Promo code has expired"));
      if (promo.usageLimit && promo.usedCount >= promo.usageLimit)
        return next(new HttpError(400, "Promo code usage limit reached"));
      if (subtotal < promo.minOrderAmount)
        return next(new HttpError(400, `Minimum order amount is $${promo.minOrderAmount}`));

      discount =
        promo.discountType === "percentage"
          ? Math.min((subtotal * promo.discountValue) / 100, promo.maxDiscount || Infinity)
          : Math.min(promo.discountValue, subtotal);

      promo.usedCount += 1;
      await promo.save();
    }

    const shippingCost = subtotal > 100 ? 0 : 10;
    const finalPrice   = Math.max(0, subtotal - discount) + shippingCost;

    const order = new Order({
      user:            req.user.userID,
      items:           orderItems,
      shippingAddress,
      totalPrice:      finalPrice,
      discount,
      shippingCost,
      paymentMethod,
      promoCode:       promoCodeStr?.toUpperCase(),
      status:          "pending",
      statusHistory:   [{ status: "pending", message: "Order created" }],
    });

    await order.save();

    // ⚠️ Stock NOT deducted here — deducted only after payment confirmed
    // Clear cart
    cart.items = [];
    cart.totalPrice = 0;
    await cart.save();

    res.status(201).json({
      message: "Order created, proceed to payment",
      order,
      orderId: order._id,
    });
  } catch (err) { next(err); }
};
