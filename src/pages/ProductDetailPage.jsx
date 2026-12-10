import { useEffect, useState } from "react";
import { calculateOrderTotal, formatPrice } from "../utils/catalogLogic";

export default function ProductDetailPage({
  product,
  user,
  draftItems,
  onAddToDraft,
  onRemoveDraftItem,
  onClearDraft,
  onConfirmOrder,
  onBack,
  onGoToLogin,
}) {
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [quantity, setQuantity] = useState("1");
  const [fieldError, setFieldError] = useState("");

  useEffect(() => {
    if (!product) {
      return;
    }
    const firstAvailable = product.variants.find(
      (variant) => variant.quantity > 0
    );
    setSelectedVariantId(firstAvailable ? firstAvailable.id : null);
    setQuantity("1");
    setFieldError("");
  }, [product?.id]);

  if (!product) {
    return (
      <div className="panel">
        <div className="page-bar">
          <h1>Товар не найден</h1>
          <button
            type="button"
            className="btn"
            onClick={onBack}
          >
            ← Назад
          </button>
        </div>
        <p>Выберите товар из каталога.</p>
      </div>
    );
  }

  const selectedVariant =
    product.variants.find((variant) => variant.id === selectedVariantId) ||
    null;

  const alreadyInDraft = selectedVariant
    ? draftItems.find((item) => item.variant_id === selectedVariant.id)
        ?.quantity || 0
    : 0;

  const availableToAdd = selectedVariant
    ? Math.max(0, selectedVariant.quantity - alreadyInDraft)
    : 0;

  const imgSrc = product.image ? product.image : "/picture.png";

  const handleImageError = (event) => {
    event.currentTarget.onerror = null;
    event.currentTarget.src = "/picture.png";
  };

  const handleVariantSelect = (variant) => {
    setSelectedVariantId(variant.id);
    setQuantity("1");
    setFieldError("");
  };

  const handleQuantityChange = (event) => {
    const raw = event.target.value;

    if (!/^\d*$/.test(raw)) {
      setFieldError("Введите целое положительное число.");
      return;
    }

    if (selectedVariant && Number(raw) > availableToAdd) {
      setFieldError(`Доступно не более ${availableToAdd} шт.`);
      return;
    }

    setFieldError("");
    setQuantity(raw);
  };

  const handleAddClick = (event) => {
    event.preventDefault();

    if (!selectedVariant || selectedVariant.quantity <= 0) {
      setFieldError("Выберите доступный размер из наличия.");
      return;
    }

    const parsedQty = Number(quantity);
    if (!quantity || !Number.isInteger(parsedQty) || parsedQty <= 0) {
      setFieldError("Количество должно быть больше нуля.");
      return;
    }

    if (parsedQty > availableToAdd) {
      setFieldError(`Доступно не более ${availableToAdd} шт.`);
      return;
    }

    onAddToDraft({
      variant_id: selectedVariant.id,
      product_id: product.id,
      product_name: product.name,
      manufacturer_name: product.manufacturer_name,
      size: selectedVariant.size,
      quantity: parsedQty,
      unit_price: product.discountedPrice,
    });

    setFieldError("");
    setQuantity("1");
  };

  const draftTotal = calculateOrderTotal(draftItems);

  return (
    <div>
      <div className="panel">
        <div className="page-bar">
          <h1>
            {product.manufacturer_name} | {product.name}
          </h1>
          <button
            type="button"
            className="btn"
            onClick={onBack}
          >
            ← Назад
          </button>
        </div>

        <div className="detail-grid">
          <img
            className="detail-image"
            src={imgSrc}
            alt={product.name}
            onError={handleImageError}
          />

          <div>
            <div className="detail-price-block">
              <span className="price-current">
                {formatPrice(product.discountedPrice)}
              </span>
              {product.discountPercent > 0 && (
                <>
                  <span className="price-old">
                    {formatPrice(product.base_price)}
                  </span>
                  <span className="discount-badge">
                    Скидка −{product.discountPercent}%
                  </span>
                </>
              )}
            </div>

            <div className="detail-meta-list">
              <div>
                <strong>Категория:</strong> {product.categoryName}
              </div>
              <div>
                <strong>Производитель:</strong> {product.manufacturer_name}
              </div>
              <div>
                <strong>Состав:</strong> {product.composition}
              </div>
              <div>
                <strong>Описание:</strong> {product.description}
              </div>
              <div>
                <strong>Наличие:</strong> {product.stockLabel} (всего{" "}
                {product.totalStock} шт.)
              </div>
            </div>

            <div>
              <strong>Размерный ряд / доступные варианты:</strong>
              <div className="size-buttons">
                {product.variants.map((variant) => {
                  const isActive =
                    selectedVariant && selectedVariant.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={variant.quantity <= 0}
                      className={isActive ? "size-btn active" : "size-btn"}
                      onClick={() => handleVariantSelect(variant)}
                    >
                      {variant.size} (ост. {variant.quantity})
                    </button>
                  );
                })}
              </div>
            </div>

            {user ? (
              <form onSubmit={handleAddClick}>
                <label htmlFor="detail-qty-input">
                  <strong>Количество (пар / единиц):</strong>
                </label>
                <div className="qty-row">
                  <input
                    id="detail-qty-input"
                    type="text"
                    inputMode="numeric"
                    className="input"
                    value={quantity}
                    onChange={handleQuantityChange}
                    disabled={!selectedVariant || availableToAdd <= 0}
                    placeholder="1"
                  />
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={!selectedVariant || availableToAdd <= 0}
                  >
                    Добавить в заказ
                  </button>
                </div>

                {selectedVariant && (
                  <div className="field-hint">
                    Выбран размер {selectedVariant.size}. На складе:{" "}
                    {selectedVariant.quantity} шт.
                    {alreadyInDraft > 0 &&
                      ` (в черновике уже ${alreadyInDraft} шт., доступно ещё ${availableToAdd} шт.)`}
                  </div>
                )}

                {fieldError && (
                  <div className="field-error">{fieldError}</div>
                )}
              </form>
            ) : (
              <div className="notice notice-info">
                <div className="notice-body">
                  <span>
                    Оформление заказа доступно только авторизованным
                    пользователям.
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onGoToLogin}
                >
                  Войти
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {user && draftItems.length > 0 && (
        <div className="panel">
          <div className="page-bar">
            <h2>Черновик заказа</h2>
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
              Подтвердить заказ
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={onClearDraft}
            >
              Отказаться от заказа
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
