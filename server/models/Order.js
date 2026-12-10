const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const Order = sequelize.define(
  "Order",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    productId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        isInt: { msg: "Количество должно быть целым числом" },
        min: { args: [1], msg: "Количество должно быть не меньше 1" },
      },
    },
    totalPrice: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        min: { args: [0], msg: "Итоговая сумма не может быть отрицательной" },
      },
      get() {
        const raw = this.getDataValue("totalPrice");
        return raw === null || raw === undefined ? null : Number(raw);
      },
    },
    status: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "new",
      validate: {
        isIn: {
          args: [["new", "completed", "cancelled"]],
          msg: "Статус должен быть new, completed или cancelled",
        },
      },
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "orders",
    timestamps: true,
    updatedAt: false,
  }
);

module.exports = Order;
