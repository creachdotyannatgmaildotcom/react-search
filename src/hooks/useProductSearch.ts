import { useEffect, useState } from 'react';
import { searchProducts } from '../api/products';
import type { Product } from '../types/product';

const MIN_TERM_LENGTH = 3;

interface SearchState {
  products: Product[];
  isLoading: boolean;
  error: string | null;
}

const IDLE_STATE: SearchState = { products: [], isLoading: false, error: null };

/**
 * Lance une recherche de produits dès que `term` change.
 * - Ignore les termes de moins de 3 caractères (équivalent de `filter`).
 * - Annule la requête précédente si une nouvelle arrive
 *   (équivalent de `switchMap`, grâce à AbortController).
 */
export function useProductSearch(term: string): SearchState {
  const [state, setState] = useState<SearchState>(IDLE_STATE);

  useEffect(() => {
    const trimmedTerm = term.trim();

    if (trimmedTerm.length < MIN_TERM_LENGTH) {
      setState(IDLE_STATE);
      return;
    }

    const controller = new AbortController();

    setState((previous) => ({ ...previous, isLoading: true, error: null }));

    searchProducts(trimmedTerm, controller.signal)
      .then((products) => {
        setState({ products, isLoading: false, error: null });
      })
      .catch((error: unknown) => {
        // Une requête annulée n'est pas une erreur : une plus récente a pris le relais.
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setState({
          products: [],
          isLoading: false,
          error: 'Impossible de récupérer les produits.',
        });
      });

    return () => controller.abort();
  }, [term]);

  return state;
}
