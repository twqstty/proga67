import { useState } from "react";
import {
  calculateOrderTotal,
  enrichProduct,
  formatPrice,
} from "../utils/catalogLogic";

export default function OrdersPage({
  user,
  users,
  products,
  categories,
  orders,
  draftItems,
  targetClient,
  onTargetClientChange,
  onAddToDraft,
  onRemoveDraftItem,
  onClearDraft,
  onConfirmOrder,
  onSelectProduct,
  onDeleteOrder,
  onUpdateOrderDate,
  onDeleteOrderItem,
  onBack,
}) {
  const isAdmin = user?.role_code === "admin";

  // Поиск и выбор товара при создании нового заказа
  const [catalogSearch, setCatalogSearch] = useState("");
  const [selectedProductId, setSelectedProductId] = useState(
    products[0] ? products[0].id : null
  );
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [qtyInput, setQtyInput] = useState("1");
  const [builderError, setBuilderError] = useState("");

  // Черновики дат для редактирования (только Администратор)
  const [editingDates, setEditingDates] = useState({});
  // Подтверждение необратимого удаления позиции (только Администратор)
  const [pendingDeleteItem, setPendingDeleteItem] = useState(null);

  const enrichedProducts = products.map((item) =>
    enrichProduct(item, categories, orders)
  );

  const filteredProducts = enrichedProducts.filter((item) => {
    const query = catalogSearch.trim().toLowerCase();
    if (!query) {
      return true;
    }
    return (
      item.name.toLowerCase().includes(query) ||
      item.manufacturer_name.toLowerCase().includes(query)
    );
  });

  const activeProduct =
    enrichedProducts.find((item) => item.id === selectedProductId) || null;

  const activeVariant = activeProduct
    ? activeProduct.variants.find((variant) => variant.id === selectedVariantId) ||
      activeProduct.variants.find((variant) => variant.quantity > 0) ||
      null
    : null;

  const alreadyInDraft = activeVariant
    ? draftItems.find((item) => item.variant_id === activeVariant.id)
        ?.quantity || 0
    : 0;

  const availableToAdd = activeVariant
    ? Math.max(0, activeVariant.quantity - alreadyInDraft)
    : 0;

  const handleSelectProductInBuilder = (product) => {
    setSelectedProductId(product.id);
    const firstAvailable = product.variants.find(
      (variant) => variant.quantity > 0
    );
    setSelectedVariantId(firstAvailable ? firstAvailable.id : null);
    setQtyInput("1");
    setBuilderError("");
  };

  const handleQtyChange = (event) => {
    const raw = event.target.value;

    if (!/^\d*$/.test(raw)) {
      setBuilderError("Введите целое положительное число.");
      return;
    }

    if (activeVariant && Number(raw) > availableToAdd) {
      setBuilderError(`Доступно не более ${availableToAdd} шт.`);
      return;
    }

    setBuilderError("");
    setQtyInput(raw);
  };

  const handleAddBuilderItem = (event) => {
    event.preventDefault();

    if (!activeProduct || !activeVariant || activeVariant.quantity <= 0) {
      setBuilderError("Выберите товар и доступный размер.");
      return;
    }

    const parsedQty = Number(qtyInput);
    if (!qtyInput || !Number.isInteger(parsedQty) || parsedQty <= 0) {
      setBuilderError("Количество должно быть больше нуля.");
      return;
    }

    if (parsedQty > availableToAdd) {
      setBuilderError(`Доступно не более ${availableToAdd} шт.`);
      return;
    }

    onAddToDraft({
      variant_id: activeVariant.id,
      product_id: activeProduct.id,
      product_name: activeProduct.name,
      manufacturer_name: activeProduct.manufacturer_name,
      size: activeVariant.size,
      quantity: parsedQty,
      unit_price: activeProduct.discountedPrice,
    });

    setBuilderError("");
    setQtyInput("1");
  };

  const handleDateInputChange = (orderId, value) => {
    setEditingDates((prev) => ({
      ...prev,
      [orderId]: value,
    }));
  };

  const handleSaveDateClick = (order) => {
    const nextDate = editingDates[order.id] ?? order.order_date;
    if (!nextDate) {
      return;
    }
    onUpdateOrderDate(order.id, nextDate);
  };

  const clientOptions = users.filter((item) => item.role_code === "client");
  const selectableUsers = clientOptions.length > 0 ? clientOptions : users;
  const draftTotal = calculateOrderTotal(draftItems);

  return (
    <div>
      <div className="panel">
        <div className="page-bar">
          <h1>Управление заказами ({user.role_name})</h1>
          <button
            type="button"
            className="btn"
            onClick={onBack}
          >
            ← Назад
          </button>
        </div>

        <h2 style={{ marginTop: 0 }}>Новый заказ</h2>

        <div style={{ marginBottom: 14 }}>
          <label htmlFor="order-client-select">
            <strong>Клиент:</strong>
          </label>
          <select
            id="order-client-select"
            className="select"
            style={{ maxWidth: 360, display: "block", marginTop: 6 }}
            value={targetClient ? String(targetClient.id) : ""}
            onChange={(event) => {
              const found = users.find(
                (u) => String(u.id) === event.target.value
              );
              if (found) {
                onTargetClientChange(found);
              }
            }}
          >
            {selectableUsers.map((client) => (
              <option
                key={client.id}
                value={String(client.id)}
              >
                {client.full_name} ({client.login})
              </option>
            ))}
          </select>
        </div>

        <div className="order-builder-grid">
          <div>
            <label htmlFor="orders-catalog-search">
              <strong>Поиск позиции в каталоге:</strong>
            </label>
            <input
              id="orders-catalog-search"
              type="text"
              className="input"
              style={{ marginTop: 6 }}
              value={catalogSearch}
              onChange={(event) => setCatalogSearch(event.target.value)}
              placeholder="Поиск по наименованию..."
            />

            <div className="search-results-list">
              {filteredProducts.map((item) => {
                const isSelected = activeProduct?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={
                      isSelected
                        ? "search-result-item selected"
                        : "search-result-item"
                    }
                  >
                    <div>
                      <div>
                        <strong>{item.manufacturer_name}</strong> | {item.name}
                      </div>
                      <div className="field-hint">
                        {formatPrice(item.discountedPrice)} • ост.{" "}
                        {item.totalStock} шт. ({item.stockLabel})
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => handleSelectProductInBuilder(item)}
                      >
                        Выбрать
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => onSelectProduct(item.id)}
                      >
                        Карточка
                      </button>
                    </div>
                  </div>
                );
              })}

              {filteredProducts.length === 0 && (
                <div className="field-hint">Товары не найдены.</div>
              )}
            </div>
          </div>

          <div>
            {activeProduct ? (
              <form onSubmit={handleAddBuilderItem}>
                <div>
                  <strong>
                    {activeProduct.manufacturer_name} | {activeProduct.name}
                  </strong>
                  <div className="field-hint">
                    Цена с учётом скидки:{" "}
                    {formatPrice(activeProduct.discountedPrice)}
                  </div>
                </div>

                <div style={{ marginTop: 10 }}>
                  <strong>Выберите параметр / размер:</strong>
                  <div className="size-buttons">
                    {activeProduct.variants.map((variant) => {
                      const isActive =
                        activeVariant && activeVariant.id === variant.id;
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          disabled={variant.quantity <= 0}
                          className={isActive ? "size-btn active" : "size-btn"}
                          onClick={() => {
                            setSelectedVariantId(variant.id);
                            setQtyInput("1");
                            setBuilderError("");
                          }}
                        >
                          {variant.size} (ост. {variant.quantity})
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label htmlFor="orders-qty-input">
                  <strong>Количество:</strong>
                </label>
                <div className="qty-row">
                  <input
                    id="orders-qty-input"
                    type="text"
                    inputMode="numeric"
                    className="input"
                    value={qtyInput}
                    onChange={handleQtyChange}
                    disabled={!activeVariant || availableToAdd <= 0}
                  />
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={!activeVariant || availableToAdd <= 0}
                  >
                    Добавить позицию
                  </button>
                </div>

                {activeVariant && (
                  <div className="field-hint">
                    Доступно для добавления: {availableToAdd} шт.
                  </div>
                )}

                {builderError && (
                  <div className="field-error">{builderError}</div>
                )}
              </form>
            ) : (
              <div className="field-hint">Выберите товар слева.</div>
            )}
          </div>
        </div>

        {draftItems.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div className="page-bar">
              <h3>Состав нового заказа</h3>
              <strong>Итого: {formatPrice(draftTotal)}</strong>
            </div>
            <table className="table">
              <thead>
                <tr>
                  <th>Модель</th>
                  <th>Размер</th>
                  <th>Кол-во</th>
                  <th>Цена</th>
                  <th>Сумма</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {draftItems.map((item) => (
                  <tr key={item.variant_id}>
                    <td>
                      {item.manufacturer_name} | {item.product_name}
                    </td>
                    <td>{item.size}</td>
                    <td>{item.quantity}</td>
                    <td>{formatPrice(item.unit_price)}</td>
                    <td>{formatPrice(item.unit_price * item.quantity)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => onRemoveDraftItem(item.variant_id)}
                      >
                        Убрать
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="draft-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={onConfirmOrder}
              >
                Оформить заказ
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={onClearDraft}
              >
                Отменить черновик
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="panel">
        <h2 style={{ marginTop: 0 }}>Список заказов ({orders.length})</h2>

        {orders.length === 0 ? (
          <div className="empty-state">Заказов пока нет.</div>
        ) : (
          orders.map((order) => {
            const totalSum = calculateOrderTotal(order.items);
            const dateDraftValue = editingDates[order.id] ?? order.order_date;

            return (
              <div
                key={order.id}
                className="order-card"
              >
                <div className="order-head">
                  <div className="order-meta">
                    <strong>Заказ №{order.id}</strong>
                    <span>Клиент: {order.client_full_name}</span>
                    <span>Дата заказа: {order.order_date}</span>
                    <strong>Итоговая сумма: {formatPrice(totalSum)}</strong>
                  </div>

                  <div className="order-actions">
                    {isAdmin && (
                      <div className="date-edit-row">
                        <input
                          type="date"
                          className="input"
                          value={dateDraftValue}
                          onChange={(event) =>
                            handleDateInputChange(order.id, event.target.value)
                          }
                          aria-label={`Дата заказа №${order.id}`}
                        />
                        <button
                          type="button"
                          className="btn"
                          onClick={() => handleSaveDateClick(order)}
                        >
                          Сохранить дату
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => onDeleteOrder(order.id)}
                    >
                      Удалить заказ
                    </button>
                  </div>
                </div>

                {order.items.length === 0 ? (
                  <div className="field-hint">В заказе нет позиций.</div>
                ) : (
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Модель</th>
                        <th>Параметр</th>
                        <th>Кол-во</th>
                        <th>Цена за ед.</th>
                        <th>Сумма</th>
                        {isAdmin && <th>Действие</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {order.items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            {item.manufacturer_name} | {item.product_name}
                          </td>
                          <td>{item.size}</td>
                          <td>{item.quantity}</td>
                          <td>{formatPrice(item.unit_price)}</td>
                          <td>{formatPrice(item.unit_price * item.quantity)}</td>
                          {isAdmin && (
                            <td>
                              <button
                                type="button"
                                className="btn btn-danger"
                                onClick={() =>
                                  setPendingDeleteItem({
                                    orderId: order.id,
                                    item,
                                  })
                                }
                              >
                                Удалить позицию
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {isAdmin &&
                  pendingDeleteItem &&
                  pendingDeleteItem.orderId === order.id && (
                    <div className="inline-confirm">
                      <span>
                        <strong>Предупреждение:</strong> удаление позиции «
                        {pendingDeleteItem.item.manufacturer_name} |{" "}
                        {pendingDeleteItem.item.product_name} (
                        {pendingDeleteItem.item.size})» необратимо. Количество (
                        {pendingDeleteItem.item.quantity} шт.) будет возвращено
                        в остаток каталога.
                      </span>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => {
                            onDeleteOrderItem(
                              order.id,
                              pendingDeleteItem.item.id
                            );
                            setPendingDeleteItem(null);
                          }}
                        >
                          Подтвердить удаление
                        </button>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setPendingDeleteItem(null)}
                        >
                          Отмена
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
