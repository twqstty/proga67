const path = require("path");
const { Sequelize } = require("sequelize");

require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const sequelize = new Sequelize(
  process.env.DB_NAME || "de_store",
  process.env.DB_USER || "postgres",
  process.env.DB_PASSWORD ?? "",
  {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    dialect: "postgres",
    logging: false,
  }
);

module.exports = sequelize;
