import { useEffect, useState } from "react";
import Header from "./components/Header";
import NoticeBanner from "./components/NoticeBanner";
import rawMockData from "./data/mockData.json";
import CatalogPage from "./pages/CatalogPage";
import LoginPage from "./pages/LoginPage";
import OrdersPage from "./pages/OrdersPage";
import ProductDetailPage from "./pages/ProductDetailPage";
import { loadFromStorage, saveToStorage } from "./services/storage";
import {
  deductProductStock,
  enrichProduct,
  getTodayIsoDate,
  restoreProductStock,
} from "./utils/catalogLogic";

// Вариант А ("variantA" — обувь) или Вариант Б ("variantB" — спортинвентарь)
const ACTIVE_VARIANT = "variantA";
const STORAGE_KEY = `pr_de_state_${ACTIVE_VARIANT}`;

const initialDataset = rawMockData[ACTIVE_VARIANT];
const COMPANY_NAME = initialDataset.companyName;

const PAGE_TITLES = {
  catalog: `${COMPANY_NAME} — ${initialDataset.catalogTitle}`,
  detail: `${COMPANY_NAME} — Карточка товара`,
  login: `${COMPANY_NAME} — Вход в систему`,
  orders: `${COMPANY_NAME} — Управление заказами`,
};

function getInitialAppState() {
  const fallback = {
    products: initialDataset.products,
    orders: initialDataset.orders,
  };
  const saved = loadFromStorage(STORAGE_KEY, fallback);
  if (
    !saved ||
    !Array.isArray(saved.products) ||
    !Array.isArray(saved.orders)
  ) {
    return fallback;
  }
  return saved;
}

export default function App() {
  const [initialState] = useState(getInitialAppState);

  const [products, setProducts] = useState(initialState.products);
  const [orders, setOrders] = useState(initialState.orders);
  const users = initialDataset.users;
  const categories = initialDataset.categories;

  const [user, setUser] = useState(null);
  const [loginInput, setLoginInput] = useState("");

  const [screen, setScreen] = useState("catalog");
  const [prevScreen, setPrevScreen] = useState("catalog");
  const [selectedProductId, setSelectedProductId] = useState(null);

  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [sortBy, setSortBy] = useState("");

  const [draftItems, setDraftItems] = useState([]);
  const [targetClient, setTargetClient] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    document.title = PAGE_TITLES[screen] || COMPANY_NAME;
  }, [screen]);

  useEffect(() => {
    saveToStorage(STORAGE_KEY, { products, orders });
  }, [products, orders]);

  const navigateTo = (nextScreen) => {
    if (nextScreen !== screen) {
      setPrevScreen(screen);
      setScreen(nextScreen);
    }
  };

  const handleBack = () => {
    if (screen === "detail" && prevScreen && prevScreen !== "detail") {
      setScreen(prevScreen);
      return;
    }
    setScreen("catalog");
  };

  const handleSelectProduct = (productId) => {
    setSelectedProductId(productId);
    navigateTo("detail");
  };

  const handleLogin = (event) => {
    event.preventDefault();
    const cleanedLogin = loginInput.trim();

    if (!cleanedLogin) {
      setNotice({
        type: "error",
        title: "Ошибка авторизации",
        message: "Поле «Логин» не может быть пустым.",
      });
      return;
    }

    const foundUser = users.find((item) => item.login === cleanedLogin);

    if (!foundUser) {
      setNotice({
        type: "error",
        title: "Ошибка авторизации",
        message: `Пользователь с логином «${cleanedLogin}» не найден.`,
      });
      return;
    }

    const defaultClient =
      foundUser.role_code === "client"
        ? foundUser
        : users.find((item) => item.role_code === "client") || foundUser;

    setUser(foundUser);
    setTargetClient(defaultClient);
    setLoginInput("");
    setScreen("catalog");
    setPrevScreen("catalog");
    setNotice({
      type: "info",
      title: "Вход выполнен",
      message: `Добро пожаловать, ${foundUser.full_name} (${foundUser.role_name}).`,
    });
  };

  const handleLogout = () => {
    setUser(null);
    setTargetClient(null);
    setDraftItems([]);
    setSearch("");
    setCategoryId("all");
    setSortBy("");
    setScreen("catalog");
    setPrevScreen("catalog");
    setNotice({
      type: "info",
      title: "Выход выполнен",
      message: "Вы перешли в гостевой режим.",
    });
  };

  const handleAddToDraft = (newItem) => {
    setDraftItems((prev) => {
      const existing = prev.find(
        (item) => item.variant_id === newItem.variant_id
      );
      if (existing) {
        return prev.map((item) =>
          item.variant_id === newItem.variant_id
            ? {
                ...item,
                quantity: item.quantity + newItem.quantity,
                unit_price: newItem.unit_price,
              }
            : item
        );
      }
      return [...prev, newItem];
    });

    setNotice({
      type: "info",
      title: "Черновик обновлён",
      message: `Добавлено: ${newItem.manufacturer_name} | ${newItem.product_name} (${newItem.size}) — ${newItem.quantity} шт.`,
    });
  };

  const handleRemoveDraftItem = (variantId) => {
    setDraftItems((prev) =>
      prev.filter((item) => item.variant_id !== variantId)
    );
  };

  const handleClearDraft = () => {
    setDraftItems([]);
    setNotice({
      type: "warning",
      title: "Заказ отменён",
      message: "Черновик заказа очищен, остатки товаров не изменены.",
    });
  };

  const handleConfirmOrder = () => {
    const orderOwner = targetClient || user;
    if (!orderOwner || draftItems.length === 0) {
      return;
    }

    const nextOrderId =
      orders.length > 0
        ? Math.max(...orders.map((order) => order.id)) + 1
        : 1;

    const newOrder = {
      id: nextOrderId,
      user_id: orderOwner.id,
      client_full_name: orderOwner.full_name,
      order_date: getTodayIsoDate(),
      items: draftItems.map((item, index) => ({
        id: Date.now() + index,
        variant_id: item.variant_id,
        product_id: item.product_id,
        product_name: item.product_name,
        manufacturer_name: item.manufacturer_name,
        size: item.size,
        quantity: item.quantity,
        unit_price: item.unit_price,
      })),
    };

    setProducts((prev) => deductProductStock(prev, draftItems));
    setOrders((prev) => [newOrder, ...prev]);
    setDraftItems([]);

    if (screen === "detail") {
      setScreen(prevScreen === "orders" ? "orders" : "catalog");
    }

    setNotice({
      type: "info",
      title: "Заказ оформлен",
      message: `Заказ №${newOrder.id} успешно сохранён, остатки в каталоге обновлены.`,
    });
  };

  const handleDeleteOrder = (orderId) => {
    const targetOrder = orders.find((order) => order.id === orderId);
    if (!targetOrder) {
      return;
    }

    setProducts((prev) => restoreProductStock(prev, targetOrder.items));
    setOrders((prev) => prev.filter((order) => order.id !== orderId));
    setNotice({
      type: "warning",
      title: "Заказ удалён",
      message: `Заказ №${orderId} удалён, списанные остатки возвращены в каталог.`,
    });
  };

  const handleUpdateOrderDate = (orderId, nextDate) => {
    if (user?.role_code !== "admin") {
      return;
    }

    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              order_date: nextDate,
            }
          : order
      )
    );

    setNotice({
      type: "info",
      title: "Дата обновлена",
      message: `Для заказа №${orderId} установлена дата ${nextDate}.`,
    });
  };

  const handleDeleteOrderItem = (orderId, itemId) => {
    if (user?.role_code !== "admin") {
      return;
    }

    const targetOrder = orders.find((order) => order.id === orderId);
    if (!targetOrder) {
      return;
    }

    const targetItem = targetOrder.items.find((item) => item.id === itemId);
    if (!targetItem) {
      return;
    }

    setProducts((prev) => restoreProductStock(prev, [targetItem]));
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? {
              ...order,
              items: order.items.filter((item) => item.id !== itemId),
            }
          : order
      )
    );

    setNotice({
      type: "warning",
      title: "Позиция удалена",
      message: `Позиция «${targetItem.product_name} (${targetItem.size})» удалена из заказа №${orderId}, ${targetItem.quantity} шт. возвращено на склад.`,
    });
  };

  const canManageOrders =
    user !== null &&
    (user.role_code === "manager" || user.role_code === "admin");

  const rawSelectedProduct =
    products.find((item) => item.id === selectedProductId) || null;
  const selectedProduct = rawSelectedProduct
    ? enrichProduct(rawSelectedProduct, categories, orders)
    : null;

  return (
    <div>
      <Header
        companyName={COMPANY_NAME}
        user={user}
        canManageOrders={canManageOrders}
        onNavigate={navigateTo}
        onLogout={handleLogout}
      />

      <main className="container">
        <NoticeBanner
          notice={notice}
          onClose={() => setNotice(null)}
        />

        {screen === "login" && (
          <LoginPage
            loginInput={loginInput}
            users={users}
            onLoginInputChange={setLoginInput}
            onSubmit={handleLogin}
            onBack={handleBack}
          />
        )}

        {screen === "catalog" && (
          <CatalogPage
            catalogTitle={initialDataset.catalogTitle}
            user={user}
            products={products}
            categories={categories}
            orders={orders}
            search={search}
            categoryId={categoryId}
            sortBy={sortBy}
            draftItemsCount={draftItems.length}
            onSearchChange={setSearch}
            onCategoryChange={setCategoryId}
            onSortChange={setSortBy}
            onSelectProduct={handleSelectProduct}
          />
        )}

        {screen === "detail" && (
          <ProductDetailPage
            product={selectedProduct}
            user={user}
            draftItems={draftItems}
            onAddToDraft={handleAddToDraft}
            onRemoveDraftItem={handleRemoveDraftItem}
            onClearDraft={handleClearDraft}
            onConfirmOrder={handleConfirmOrder}
            onBack={handleBack}
            onGoToLogin={() => navigateTo("login")}
          />
        )}

        {screen === "orders" && canManageOrders && (
          <OrdersPage
            user={user}
            users={users}
            products={products}
            categories={categories}
            orders={orders}
            draftItems={draftItems}
            targetClient={targetClient}
            onTargetClientChange={setTargetClient}
            onAddToDraft={handleAddToDraft}
            onRemoveDraftItem={handleRemoveDraftItem}
            onClearDraft={handleClearDraft}
            onConfirmOrder={handleConfirmOrder}
            onSelectProduct={handleSelectProduct}
            onDeleteOrder={handleDeleteOrder}
            onUpdateOrderDate={handleUpdateOrderDate}
            onDeleteOrderItem={handleDeleteOrderItem}
            onBack={handleBack}
          />
        )}
      </main>
    </div>
  );
}
