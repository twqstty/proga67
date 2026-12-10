function parseOrderYearMonth(orderDateString) {
  if (typeof orderDateString === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(orderDateString.trim());
    if (match) {
      return {
        year: Number(match[1]),
        monthIndex: Number(match[2]) - 1,
      };
    }
  }

  const parsed = new Date(orderDateString);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return {
    year: parsed.getFullYear(),
    monthIndex: parsed.getMonth(),
  };
}

export function hasOrdersInPreviousMonth(productId, orders, today = new Date()) {
  // Конструктор с днём 1 и month - 1 корректно переходит с января на декабрь прошлого года
  const prevMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const targetYear = prevMonthDate.getFullYear();
  const targetMonth = prevMonthDate.getMonth();

  return orders.some((order) => {
    const ym = parseOrderYearMonth(order.order_date);
    if (!ym) {
      return false;
    }

    const samePrevMonth =
      ym.year === targetYear && ym.monthIndex === targetMonth;

    if (!samePrevMonth) {
      return false;
    }

    return order.items.some((item) => item.product_id === productId);
  });
}

export function enrichProduct(product, categories, orders, today = new Date()) {
  const totalStock = product.variants.reduce(
    (sum, variant) => sum + variant.quantity,
    0
  );
  const hasPrevOrders = hasOrdersInPreviousMonth(product.id, orders, today);
  const discountPercent = hasPrevOrders ? 0 : 25;
  const discountedPrice = Math.round(
    product.base_price * (1 - discountPercent / 100)
  );
  const category = categories.find((item) => item.id === product.category_id);

  return {
    ...product,
    categoryName: category
      ? category.name
      : product.category_name || "Без категории",
    totalStock,
    stockLabel: totalStock > 5 ? "много" : "мало",
    isLowStock: totalStock <= 3,
    discountPercent,
    discountedPrice,
  };
}

export function deductProductStock(products, orderedItems) {
  const qtyByVariant = new Map();

  orderedItems.forEach((item) => {
    const prev = qtyByVariant.get(item.variant_id) || 0;
    qtyByVariant.set(item.variant_id, prev + item.quantity);
  });

  return products.map((product) => {
    const hasOrderedVariant = product.variants.some((variant) =>
      qtyByVariant.has(variant.id)
    );

    if (!hasOrderedVariant) {
      return product;
    }

    return {
      ...product,
      variants: product.variants.map((variant) => {
        const deduct = qtyByVariant.get(variant.id);
        if (!deduct) {
          return variant;
        }
        return {
          ...variant,
          quantity: Math.max(0, variant.quantity - deduct),
        };
      }),
    };
  });
}

export function restoreProductStock(products, restoredItems) {
  const qtyByVariant = new Map();

  restoredItems.forEach((item) => {
    const prev = qtyByVariant.get(item.variant_id) || 0;
    qtyByVariant.set(item.variant_id, prev + item.quantity);
  });

  return products.map((product) => {
    const hasRestoredVariant = product.variants.some((variant) =>
      qtyByVariant.has(variant.id)
    );

    if (!hasRestoredVariant) {
      return product;
    }

    return {
      ...product,
      variants: product.variants.map((variant) => {
        const addBack = qtyByVariant.get(variant.id);
        if (!addBack) {
          return variant;
        }
        return {
          ...variant,
          quantity: variant.quantity + addBack,
        };
      }),
    };
  });
}

export function calculateOrderTotal(items) {
  return items.reduce(
    (sum, item) => sum + item.unit_price * item.quantity,
    0
  );
}

export function formatPrice(value) {
  return `${Number(value).toLocaleString("ru-RU")} ₽`;
}

export function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
