const express = require("express");
const { sequelize, Order, Product, User, Category } = require("../models");
const { requireUser } = require("../middleware/auth");
const { hasRecentNonCancelledOrder } = require("../utils/discount");

const router = express.Router();

const ORDER_INCLUDES = [
  {
    model: Product,
    as: "product",
    include: [{ model: Category, as: "category", attributes: ["id", "name"] }],
  },
  {
    model: User,
    as: "user",
    attributes: ["id", "login", "fullName", "role"],
  },
];

router.use(requireUser);

router.get("/", async (req, res) => {
  try {
    const where =
      req.user.role === "manager" || req.user.role === "admin"
        ? {}
        : { userId: req.user.id };

    const orders = await Order.findAll({
      where,
      include: ORDER_INCLUDES,
      order: [
        ["createdAt", "DESC"],
        ["id", "DESC"],
      ],
    });

    return res.json(orders);
  } catch (error) {
    return res.status(500).json({
      message: "Ошибка при получении заказов",
      error: error.message,
    });
  }
});

router.post("/", async (req, res) => {
  const { productId, quantity } = req.body || {};

  const parsedProductId = Number(productId);
  const parsedQuantity = Number(quantity);

  if (!Number.isInteger(parsedProductId) || parsedProductId <= 0) {
    return res.status(400).json({ message: "Некорректный productId" });
  }

  if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
    return res
      .status(400)
      .json({ message: "Количество (quantity) должно быть целым числом >= 1" });
  }

  try {
    const createdOrder = await sequelize.transaction(async (t) => {
      const product = await Product.findByPk(parsedProductId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!product) {
        const err = new Error("Товар не найден");
        err.statusCode = 400;
        throw err;
      }

      if (product.stock < parsedQuantity) {
        const err = new Error(
          `Недостаточно товара на складе (доступно: ${product.stock})`
        );
        err.statusCode = 400;
        throw err;
      }

      const hasRecentOrder = await hasRecentNonCancelledOrder(product.id, t);
      const discountPercent = hasRecentOrder ? 0 : 25;
      const unitPrice =
        Math.round(product.price * (1 - discountPercent / 100) * 100) / 100;
      const totalPrice = Math.round(unitPrice * parsedQuantity * 100) / 100;

      product.stock -= parsedQuantity;
      await product.save({ transaction: t });

      const order = await Order.create(
        {
          userId: req.user.id,
          productId: product.id,
          quantity: parsedQuantity,
          totalPrice,
          status: "new",
        },
        { transaction: t }
      );

      return order;
    });

    const fullOrder = await Order.findByPk(createdOrder.id, {
      include: ORDER_INCLUDES,
    });

    return res.status(201).json(fullOrder);
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.statusCode ? error.message : "Ошибка при создании заказа",
      ...(error.statusCode ? {} : { error: error.message }),
    });
  }
});

router.patch("/:id", async (req, res) => {
  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({ message: "Некорректный ID заказа" });
  }

  const { status } = req.body || {};
  const allowedStatuses = ["new", "completed", "cancelled"];
  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({
      message: "Некорректный статус. Допустимые значения: new, completed, cancelled",
    });
  }

  try {
    await sequelize.transaction(async (t) => {
      const order = await Order.findByPk(orderId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!order) {
        const err = new Error("Заказ не найден");
        err.statusCode = 404;
        throw err;
      }

      if (req.user.role === "client" && order.userId !== req.user.id) {
        const err = new Error("Нет прав для изменения чужого заказа");
        err.statusCode = 403;
        throw err;
      }

      if (order.status === "cancelled") {
        const err = new Error("Заказ уже отменён");
        err.statusCode = 400;
        throw err;
      }

      if (status === "cancelled") {
        const product = await Product.findByPk(order.productId, {
          transaction: t,
          lock: t.LOCK.UPDATE,
        });
        if (product) {
          product.stock += order.quantity;
          await product.save({ transaction: t });
        }
      }

      order.status = status;
      await order.save({ transaction: t });
    });

    const updatedOrder = await Order.findByPk(orderId, {
      include: ORDER_INCLUDES,
    });

    return res.json(updatedOrder);
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.statusCode
        ? error.message
        : "Ошибка при обновлении заказа",
      ...(error.statusCode ? {} : { error: error.message }),
    });
  }
});

router.delete("/:id", async (req, res) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({
      message: "Доступ запрещён. Удалять заказы может только Администратор.",
    });
  }

  const orderId = Number(req.params.id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({ message: "Некорректный ID заказа" });
  }

  try {
    await sequelize.transaction(async (t) => {
      const order = await Order.findByPk(orderId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!order) {
        const err = new Error("Заказ не найден");
        err.statusCode = 404;
        throw err;
      }

      if (order.status === "new") {
        const product = await Product.findByPk(order.productId, {
          transaction: t,
          lock: t.LOCK.UPDATE,
        });
        if (product) {
          product.stock += order.quantity;
          await product.save({ transaction: t });
        }
      }

      await order.destroy({ transaction: t });
    });

    return res.json({ message: "Заказ удалён", id: orderId });
  } catch (error) {
    const status = error.statusCode || 500;
    return res.status(status).json({
      message: error.statusCode ? error.message : "Ошибка при удалении заказа",
      ...(error.statusCode ? {} : { error: error.message }),
    });
  }
});

module.exports = router;
