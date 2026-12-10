const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const Product = sequelize.define(
  "Product",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: { msg: "Название товара не может быть пустым" },
      },
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    manufacturerName: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    composition: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    sizes: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        min: { args: [0], msg: "Цена не может быть отрицательной" },
      },
      get() {
        const raw = this.getDataValue("price");
        return raw === null || raw === undefined ? null : Number(raw);
      },
    },
    stock: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      validate: {
        isInt: { msg: "Остаток должен быть целым числом" },
        min: { args: [0], msg: "Остаток не может быть отрицательным" },
      },
    },
    image: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    categoryId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    tableName: "products",
    timestamps: false,
  }
);

module.exports = Product;
