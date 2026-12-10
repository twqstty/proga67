const { Op } = require("sequelize");
const { Order } = require("../models");

function getOneMonthAgoDate(now = new Date()) {
  const date = new Date(now);
  date.setMonth(date.getMonth() - 1);
  return date;
}

async function getRecentOrderedProductIds(transaction) {
  const oneMonthAgo = getOneMonthAgoDate();
  const orders = await Order.findAll({
    where: {
      status: { [Op.ne]: "cancelled" },
      createdAt: { [Op.gte]: oneMonthAgo },
    },
    attributes: ["productId"],
    raw: true,
    transaction,
  });

  return new Set(orders.map((order) => order.productId));
}

async function hasRecentNonCancelledOrder(productId, transaction) {
  const oneMonthAgo = getOneMonthAgoDate();
  const count = await Order.count({
    where: {
      productId,
      status: { [Op.ne]: "cancelled" },
      createdAt: { [Op.gte]: oneMonthAgo },
    },
    transaction,
  });

  return count > 0;
}

function formatProductWithDiscount(productInstance, hasRecentOrder) {
  const plain = productInstance.toJSON();
  const discountPercent = hasRecentOrder ? 0 : 25;
  const finalPrice =
    Math.round(plain.price * (1 - discountPercent / 100) * 100) / 100;

  return {
    ...plain,
    discountPercent,
    finalPrice,
  };
}

module.exports = {
  getRecentOrderedProductIds,
  hasRecentNonCancelledOrder,
  formatProductWithDiscount,
};
