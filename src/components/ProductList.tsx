import type { Product } from '../types/product';

interface ProductListProps {
  products: Product[];
}

export function ProductList({ products }: ProductListProps) {
  if (products.length === 0) {
    return <p>no product</p>;
  }

  return (
    <div className="product">
      {products.map((product) => (
        <div key={product.id} className="product-card">
          <h3>{product.title}</h3>
          <img
            className="thumbnail"
            alt={product.title}
            src={product.thumbnail}
            loading="lazy"
          />
        </div>
      ))}
    </div>
  );
}
