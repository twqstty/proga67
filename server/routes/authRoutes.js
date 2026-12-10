const express = require("express");
const { User } = require("../models");

const router = express.Router();

router.post("/login", async (req, res) => {
  try {
    const { login } = req.body || {};

    if (typeof login !== "string" || !login.trim()) {
      return res.status(400).json({ message: "Поле login обязательно" });
    }

    const user = await User.findOne({ where: { login: login.trim() } });
    if (!user) {
      return res.status(404).json({ message: "Пользователь не найден" });
    }

    return res.json({
      id: user.id,
      login: user.login,
      fullName: user.fullName,
      role: user.role,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Ошибка при входе в систему",
      error: error.message,
    });
  }
});

module.exports = router;
