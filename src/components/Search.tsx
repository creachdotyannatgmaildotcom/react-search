import { useState } from 'react';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useProductSearch } from '../hooks/useProductSearch';
import { ProductList } from './ProductList';

const DEBOUNCE_DELAY_MS = 500;

export function Search() {
  const [term, setTerm] = useState('');
  const debouncedTerm = useDebouncedValue(term, DEBOUNCE_DELAY_MS);
  const { products, isLoading, error } = useProductSearch(debouncedTerm);

  const hasActiveSearch = debouncedTerm.trim().length >= 3;

  return (
    <div>
      <h1>Search</h1>
      <input
        type="text"
        value={term}
        onChange={(event) => setTerm(event.target.value)}
        placeholder="Rechercher un produit (3 lettres minimum)…"
        aria-label="Recherche de produits"
      />

      {isLoading && <p>Chargement…</p>}
      {error && <p role="alert">{error}</p>}
      {hasActiveSearch && !isLoading && !error && (
        <ProductList products={products} />
      )}
    </div>
  );
}
