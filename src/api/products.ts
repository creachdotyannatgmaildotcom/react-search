import type { Product, ProductSearchResponse } from '../types/product';

const API_URL = 'https://dummyjson.com/products/search';

export async function searchProducts(
  term: string,
  signal: AbortSignal,
): Promise<Product[]> {
  const url = `${API_URL}?q=${encodeURIComponent(term)}`;

  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`Erreur HTTP ${response.status}`);
  }

  const data: ProductSearchResponse = await response.json();
  return data.products;
}
