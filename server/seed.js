const fs = require("fs");
const path = require("path");
const { sequelize, Category, User, Product, Order } = require("./models");

function loadMockData() {
  const candidates = [
    path.resolve(__dirname, "../src/data/mockData.json"),
    path.resolve(__dirname, "./data/mockData.json"),
  ];

  const foundPath = candidates.find((filePath) => fs.existsSync(filePath));
  if (!foundPath) {
    throw new Error("Файл mockData.json не найден");
  }

  const raw = fs.readFileSync(foundPath, "utf-8");
  const parsed = JSON.parse(raw);
  return parsed.variantA;
}

async function resetSequence(tableName) {
  await sequelize.query(
    `SELECT setval(pg_get_serial_sequence('${tableName}', 'id'), COALESCE((SELECT MAX(id) FROM "${tableName}"), 1), true);`
  );
}

async function seed() {
  try {
    await sequelize.authenticate();
    await sequelize.sync();

    const dataset = loadMockData();

    for (const cat of dataset.categories) {
      await Category.findOrCreate({
        where: { name: cat.name },
        defaults: {
          id: cat.id,
          name: cat.name,
        },
      });
    }

    for (const user of dataset.users) {
      await User.findOrCreate({
        where: { login: user.login },
        defaults: {
          id: user.id,
          login: user.login,
          fullName: user.full_name,
          role: user.role_code,
        },
      });
    }

    for (const product of dataset.products) {
      const totalStock = Array.isArray(product.variants)
        ? product.variants.reduce((sum, v) => sum + (v.quantity || 0), 0)
        : 0;
      const sizes = Array.isArray(product.variants)
        ? product.variants.map((v) => v.size).join(", ")
        : null;

      await Product.findOrCreate({
        where: { id: product.id },
        defaults: {
          id: product.id,
          name: product.name,
          description: product.description,
          manufacturerName: product.manufacturer_name || null,
          composition: product.composition || null,
          sizes,
          price: product.base_price,
          stock: totalStock,
          image: product.image && product.image.trim() ? product.image : null,
          categoryId: product.category_id,
        },
      });
    }

    let orderSeqId = 1;
    for (const order of dataset.orders) {
      const orderDate = new Date(`${order.order_date}T10:00:00.000Z`);
      for (const item of order.items) {
        const currentId = orderSeqId++;
        await Order.findOrCreate({
          where: { id: currentId },
          defaults: {
            id: currentId,
            userId: order.user_id,
            productId: item.product_id,
            quantity: item.quantity,
            totalPrice: item.unit_price * item.quantity,
            status: "completed",
            createdAt: orderDate,
          },
        });
      }
    }

    await resetSequence("categories");
    await resetSequence("users");
    await resetSequence("products");
    await resetSequence("orders");

    console.log("База данных успешно заполнена (Вариант А: ООО «СтепМаркет»).");
  } catch (error) {
    console.error("Ошибка при заполнении базы данных:", error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

seed();
