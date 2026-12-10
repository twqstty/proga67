const express = require("express");
const { Op } = require("sequelize");
const { Category, Product } = require("../models");
const {
  getRecentOrderedProductIds,
  hasRecentNonCancelledOrder,
  formatProductWithDiscount,
} = require("../utils/discount");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const { search, categoryId, sort } = req.query;
    const where = {};

    if (typeof search === "string" && search.trim()) {
      const term = `%${search.trim()}%`;
      where[Op.or] = [
        { name: { [Op.iLike]: term } },
        { description: { [Op.iLike]: term } },
      ];
    }

    if (
      categoryId !== undefined &&
      categoryId !== "" &&
      categoryId !== "all"
    ) {
      const parsedCategoryId = Number(categoryId);
      if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
        return res
          .status(400)
          .json({ message: "Некорректный параметр categoryId" });
      }
      where.categoryId = parsedCategoryId;
    }

    let order = [["id", "ASC"]];
    if (sort === "price_asc") {
      order = [["price", "ASC"]];
    } else if (sort === "price_desc") {
      order = [["price", "DESC"]];
    }

    const [products, recentProductIds] = await Promise.all([
      Product.findAll({
        where,
        include: [
          {
            model: Category,
            as: "category",
            attributes: ["id", "name"],
          },
        ],
        order,
      }),
      getRecentOrderedProductIds(),
    ]);

    const result = products.map((product) =>
      formatProductWithDiscount(product, recentProductIds.has(product.id))
    );

    return res.json(result);
  } catch (error) {
    return res.status(500).json({
      message: "Ошибка при получении товаров",
      error: error.message,
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ message: "Некорректный ID товара" });
    }

    const product = await Product.findByPk(productId, {
      include: [
        {
          model: Category,
          as: "category",
          attributes: ["id", "name"],
        },
      ],
    });

    if (!product) {
      return res.status(404).json({ message: "Товар не найден" });
    }

    const hasRecentOrder = await hasRecentNonCancelledOrder(product.id);
    return res.json(formatProductWithDiscount(product, hasRecentOrder));
  } catch (error) {
    return res.status(500).json({
      message: "Ошибка при получении товара",
      error: error.message,
    });
  }
});

module.exports = router;
