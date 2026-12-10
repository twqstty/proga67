const express = require("express");
const { Category } = require("../models");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const categories = await Category.findAll({
      order: [["id", "ASC"]],
    });
    return res.json(categories);
  } catch (error) {
    return res.status(500).json({
      message: "Ошибка при получении категорий",
      error: error.message,
    });
  }
});

module.exports = router;
