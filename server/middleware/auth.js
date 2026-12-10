const { User } = require("../models");

async function requireUser(req, res, next) {
  try {
    const rawUserId = req.headers["x-user-id"];
    if (!rawUserId) {
      return res.status(401).json({
        message: "Требуется авторизация (заголовок x-user-id не передан)",
      });
    }

    const userId = Number(rawUserId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({
        message: "Некорректный заголовок x-user-id",
      });
    }

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(401).json({
        message: "Пользователь не найден",
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    return res.status(500).json({
      message: "Ошибка проверки пользователя",
      error: error.message,
    });
  }
}

module.exports = { requireUser };
