# react-search

Recherche de produits instantanée (API [dummyjson](https://dummyjson.com)) — version **React 19 + TypeScript + Vite** du projet Angular `rxjs-search19`.

À chaque frappe : debounce de 500 ms, minimum 3 caractères, annulation des requêtes obsolètes (`AbortController`), affichage titre + vignette.

## Démarrer

```bash
npm install
npm run dev
```

Puis ouvrir http://localhost:5173.

## Scripts

| Commande | Effet |
|---|---|
| `npm run dev` | serveur de développement (rechargement à chaud) |
| `npm run build` | vérification TypeScript + build de production dans `dist/` |
| `npm run preview` | sert le build de production |
| `npm run lint` | lint du code (oxlint) |

## Apprendre

👉 **[TUTORIEL.md](./TUTORIEL.md)** : guide pas à pas pour débutant, de la première commande à la dernière ligne de code, avec les concepts React expliqués et la correspondance Angular/RxJS ↔ React.

## Structure

```
src/
├── types/product.ts            # interfaces des données de l'API
├── api/products.ts             # appel réseau (fetch + AbortSignal), sans React
├── hooks/useDebouncedValue.ts  # équivalent de debounceTime
├── hooks/useProductSearch.ts   # équivalent du SearchService (filter + switchMap)
├── components/Search.tsx       # champ contrôlé + orchestration
├── components/ProductList.tsx  # affichage de la liste
├── App.tsx                     # composant racine
└── main.tsx                    # point d'entrée
```
