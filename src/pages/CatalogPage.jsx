import ProductCard from "../components/ProductCard";
import { enrichProduct } from "../utils/catalogLogic";

export default function CatalogPage({
  catalogTitle,
  user,
  products,
  categories,
  orders,
  search,
  categoryId,
  sortBy,
  draftItemsCount,
  onSearchChange,
  onCategoryChange,
  onSortChange,
  onSelectProduct,
}) {
  const enrichedProducts = products.map((item) =>
    enrichProduct(item, categories, orders)
  );

  const visibleProducts = user
    ? enrichedProducts
        .filter((item) => {
          if (
            categoryId &&
            categoryId !== "all" &&
            String(item.category_id) !== categoryId
          ) {
            return false;
          }

          const query = search.trim().toLowerCase();
          if (!query) {
            return true;
          }

          return (
            item.name.toLowerCase().includes(query) ||
            item.description.toLowerCase().includes(query)
          );
        })
        .sort((a, b) => {
          if (sortBy === "price_asc") {
            return a.discountedPrice - b.discountedPrice;
          }
          if (sortBy === "price_desc") {
            return b.discountedPrice - a.discountedPrice;
          }
          return 0;
        })
    : enrichedProducts;

  return (
    <div>
      <div className="page-bar">
        <h1>{catalogTitle}</h1>
        {user && draftItemsCount > 0 && (
          <span className="discount-badge">
            В черновике заказа позиций: {draftItemsCount}
          </span>
        )}
      </div>

      {user && (
        <div className="filters-bar">
          <input
            type="text"
            className="input"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Поиск по названию и описанию..."
            aria-label="Поиск по названию и описанию"
          />

          <select
            className="select"
            value={categoryId}
            onChange={(event) => onCategoryChange(event.target.value)}
            aria-label="Фильтр по категориям"
          >
            <option value="all">Все категории</option>
            {categories.map((category) => (
              <option
                key={category.id}
                value={String(category.id)}
              >
                {category.name}
              </option>
            ))}
          </select>

          <select
            className="select"
            value={sortBy}
            onChange={(event) => onSortChange(event.target.value)}
            aria-label="Сортировка по цене"
          >
            <option value="">Сортировка: по умолчанию</option>
            <option value="price_asc">Цена: по возрастанию</option>
            <option value="price_desc">Цена: по убыванию</option>
          </select>
        </div>
      )}

      {visibleProducts.length === 0 ? (
        <div className="panel empty-state">
          По вашему запросу товары не найдены. Попробуйте изменить параметры
          поиска или фильтрации.
        </div>
      ) : (
        <div className="catalog-list">
          {visibleProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onSelect={onSelectProduct}
            />
          ))}
        </div>
      )}
    </div>
  );
}
