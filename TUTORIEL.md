# Créer une recherche instantanée en React — tutoriel pas à pas

Ce tutoriel vous guide de la **première ligne de commande** à la **dernière ligne de code** pour construire une application React qui recherche des produits en temps réel : à chaque lettre tapée, la liste de résultats se met à jour (avec un petit délai intelligent pour ne pas bombarder le serveur).

C'est la version React du projet Angular `rxjs-search19` présent dans ce même dossier. À chaque étape, on expliquera **la logique propre à React**, et quand c'est utile, on la comparera à Angular.

---

L'application (React 19 + TypeScript 6 + Vite 8, créée avec npm create vite) reproduit exactement le comportement du
  projet Angular rxjs-search19 : recherche sur dummyjson.com/products/search actualisée à la frappe, debounce de 500 ms,
  minimum 3 caractères, annulation des requêtes obsolètes, affichage titre + vignette, « no product » si vide. La
  structure suit les bonnes pratiques actuelles :

  - src/api/products.ts — couche réseau pure (fetch + AbortSignal, réponse typée, encodeURIComponent), sans dépendance à
  React
  - src/hooks/useDebouncedValue.ts — équivalent de debounceTime (setTimeout + nettoyage d'effet)
  - src/hooks/useProductSearch.ts — équivalent du SearchService : filtre 3 caractères, état { products, isLoading, error
  } regroupé, et AbortController dans le cleanup du useEffect pour reproduire switchMap (pas de race condition
  possible)
  - src/components/Search.tsx — champ contrôlé + orchestration ; ProductList.tsx — affichage avec key stable sur l'id
  - Quelques améliorations par rapport à l'original : indicateur de chargement, message d'erreur visible, réponse API
  typée (l'Angular utilisait any), lazy-loading des images. Compatible StrictMode (tous les effets se nettoient).

  Vérification réelle : build TypeScript + production sans erreur, lint propre, puis test dans un navigateur headless
  (Playwright) sur le serveur de dev : 0 requête sous 3 caractères, une seule requête API en tapant « phone » lettre par
  lettre (debounce confirmé), produits affichés (« Apple AirPods Max Silver », …), liste masquée quand on efface, zéro
  erreur console.

  La documentation :
  - TUTORIEL.md — le guide débutant demandé : les 5 idées fondatrices de React (composant-fonction, UI = f(state),
  useState, useEffect + nettoyage, flux unidirectionnel), puis la construction from scratch étape par étape, de npm
  create vite à la dernière ligne de CSS, chaque fichier étant reproduit intégralement et expliqué. Il se termine par un
  tableau de correspondance complet RxJS ↔ React (debounceTime → hook de debounce, switchMap → AbortController,
  distinctUntilChanged → gratuit via les dépendances, etc.).
  - README.md — démarrage rapide et structure du projet.

  Pour le lancer : cd react-search && npm run dev (ou pnpm run dev) puis ouvrir http://localhost:5173.
---

## Table des matières

1. [Ce que fait l'application](#1-ce-que-fait-lapplication)
2. [Comprendre React en 5 idées](#2-comprendre-react-en-5-idées)
3. [Prérequis et création du projet](#3-prérequis-et-création-du-projet)
4. [Nettoyer le projet de démarrage](#4-nettoyer-le-projet-de-démarrage)
5. [Étape 1 — Décrire les données : les types](#5-étape-1--décrire-les-données--les-types)
6. [Étape 2 — Parler au serveur : la couche API](#6-étape-2--parler-au-serveur--la-couche-api)
7. [Étape 3 — Le hook `useDebouncedValue`](#7-étape-3--le-hook-usedebouncedvalue)
8. [Étape 4 — Le hook `useProductSearch`](#8-étape-4--le-hook-useproductsearch)
9. [Étape 5 — Le composant `ProductList`](#9-étape-5--le-composant-productlist)
10. [Étape 6 — Le composant `Search`](#10-étape-6--le-composant-search)
11. [Étape 7 — Brancher le tout : `App` et `main`](#11-étape-7--brancher-le-tout--app-et-main)
12. [Étape 8 — Le style](#12-étape-8--le-style)
13. [Lancer et vérifier](#13-lancer-et-vérifier)
14. [Récapitulatif : Angular/RxJS vs React](#14-récapitulatif--angularrxjs-vs-react)

---

## 1. Ce que fait l'application

- Un champ de texte dans lequel l'utilisateur tape un mot (ex. « phone »).
- Dès que le terme fait **au moins 3 caractères**, l'application interroge l'API publique `https://dummyjson.com/products/search`.
- Pour éviter d'envoyer une requête **à chaque lettre**, on attend **500 ms** après la dernière frappe (c'est le *debounce*).
- Si une nouvelle recherche part alors que la précédente n'a pas fini, **l'ancienne requête est annulée** (on ne veut jamais afficher un résultat périmé).
- Les produits trouvés s'affichent avec leur **titre** et leur **vignette**. S'il n'y a aucun résultat : « no product ».

Exactement le comportement du projet Angular, mais avec les outils de React.

---

## 2. Comprendre React en 5 idées

Avant de coder, prenons 5 minutes pour comprendre comment React « pense ». Si vous venez d'Angular, c'est la section la plus importante.

### Idée n°1 : un composant est une fonction

En Angular, un composant est une **classe** décorée par `@Component`, avec un template HTML séparé. En React, un composant est **une simple fonction JavaScript** qui retourne du balisage :

```jsx
function Bonjour() {
  return <h1>Bonjour !</h1>;
}
```

Ce balisage qui ressemble à du HTML dans du JavaScript s'appelle **JSX**. Ce n'est pas un langage de template avec des directives spéciales (`*ngIf`, `@for`…) : c'est du JavaScript. Pour afficher une variable, on utilise des accolades : `<h1>{titre}</h1>`. Pour une condition ou une boucle, on utilise… les conditions et boucles de JavaScript (`&&`, ternaire, `.map()`).

### Idée n°2 : l'interface est le reflet de l'état (UI = f(state))

C'est LE principe fondateur. En React, on ne manipule jamais le DOM à la main (« ajoute ce div, change ce texte »). On décrit **à quoi doit ressembler l'interface pour un état donné**, et React se charge de mettre à jour le DOM quand l'état change.

L'« état » (*state*), c'est toute donnée qui peut changer au fil du temps : le texte tapé dans le champ, la liste des produits reçus, un booléen « chargement en cours »…

### Idée n°3 : le state se déclare avec `useState`

```jsx
const [term, setTerm] = useState('');
```

Cette ligne dit à React : « je veux une donnée `term`, qui vaut `''` au départ, et une fonction `setTerm` pour la modifier ». Quand on appelle `setTerm('pho')`, React **ré-exécute la fonction composant** avec la nouvelle valeur, compare le nouveau rendu à l'ancien, et met à jour uniquement ce qui a changé dans le DOM. Ce cycle s'appelle un **re-render** (nouveau rendu).

> ⚠️ On ne modifie **jamais** le state directement (`term = 'pho'` ne déclenchera rien). On passe **toujours** par la fonction `set…`.

### Idée n°4 : les effets de bord se déclarent avec `useEffect`

Appeler un serveur, lancer un minuteur, écouter un événement global… tout ce qui sort du simple « calculer de l'affichage » est un **effet de bord**. En React, on le déclare avec `useEffect` :

```jsx
useEffect(() => {
  // code exécuté APRÈS le rendu
  return () => {
    // code de NETTOYAGE, exécuté avant le prochain effet
    // ou quand le composant disparaît
  };
}, [dependance]); // ré-exécuté seulement si `dependance` change
```

Le tableau de **dépendances** (le deuxième argument) est crucial : il dit à React « ne relance cet effet que si l'une de ces valeurs a changé ». La fonction de **nettoyage** retournée est l'équivalent du `ngOnDestroy` d'Angular, mais en plus fin : elle tourne aussi entre deux exécutions de l'effet. C'est elle qui va nous permettre d'annuler le minuteur du debounce et les requêtes obsolètes.

`useState`, `useEffect` (et leurs cousins) s'appellent des **hooks**. Deux règles d'or : on les appelle **uniquement** au premier niveau d'un composant ou d'un autre hook (jamais dans un `if` ou une boucle), et leur nom commence toujours par `use`.

### Idée n°5 : les données descendent, les événements remontent

Un composant parent passe des données à ses enfants via les **props** (les « attributs » du JSX), en lecture seule. Si un enfant doit prévenir son parent, le parent lui passe une fonction en prop, que l'enfant appelle. C'est le **flux de données unidirectionnel** — pas de two-way binding `[(ngModel)]` comme en Angular.

Dernier point de vocabulaire : un **hook personnalisé** (*custom hook*) est une simple fonction commençant par `use` qui combine d'autres hooks pour encapsuler une logique réutilisable. C'est l'équivalent React du **service** Angular. Nous en écrirons deux.

---

## 3. Prérequis et création du projet

### Prérequis

- **Node.js 20 ou plus récent** (vérifiez avec `node --version`).
- Un éditeur de code (VS Code recommandé).

### Créer le projet

React n'a pas de CLI officiel comme `ng new`. L'outil standard est **Vite** (prononcé « vit », c'est du français !), qui crée le projet et sert de serveur de développement ultra-rapide.

Dans un terminal, placez-vous dans le dossier où vous voulez créer le projet, puis :

```bash
npm create vite@latest react-search -- --template react-ts
```

Ou avec pnpm :

```bash
pnpm create vite@latest react-search --template react-ts
```

Décryptage :

- `npm create vite@latest` : lance le générateur de projets Vite, dernière version.
- `react-search` : le nom du dossier qui sera créé.
- `--template react-ts` : le modèle **React + TypeScript**. (Le `--` seul au milieu est nécessaire pour que npm transmette l'option à Vite ; pnpm, lui, n'en a pas besoin.)

Ensuite :

```bash
cd react-search
npm install
npm run dev
```

Ou avec pnpm :

```bash
cd react-search
pnpm install
pnpm run dev
```

`npm install` (ou `pnpm install`) télécharge les dépendances, `npm run dev` (ou `pnpm run dev`) démarre le serveur de développement. Ouvrez l'adresse affichée (en général `http://localhost:5173`) : vous voyez la page de démonstration de Vite. Laissez ce serveur tourner : chaque fichier sauvegardé rafraîchit la page instantanément.

### Visite guidée des fichiers générés

```
react-search/
├── index.html          ← LA page HTML (unique) de l'application
├── package.json        ← dépendances et scripts (dev, build, lint…)
├── tsconfig*.json      ← configuration TypeScript
├── vite.config.ts      ← configuration Vite
├── public/             ← fichiers servis tels quels (favicon…)
└── src/
    ├── main.tsx        ← point d'entrée : monte React dans la page
    ├── App.tsx         ← le composant racine
    └── index.css       ← styles globaux
```

Contrairement à Angular (`angular.json`, modules, `main.ts` + `app.module.ts` + `app.component.*`…), il y a très peu de plomberie : `index.html` charge `main.tsx`, qui monte `<App />` dans la `<div id="root">`. C'est tout.

---

## 4. Nettoyer le projet de démarrage

Le modèle Vite contient une page de démo dont nous n'avons pas besoin. Supprimez :

```bash
rm src/App.css
rm -rf src/assets
```

Puis créez l'arborescence de notre application :

```bash
mkdir src/types src/api src/hooks src/components
```

Notre plan de bataille — chaque dossier a une responsabilité claire :

| Dossier | Rôle | Équivalent Angular |
|---|---|---|
| `src/types/` | Les formes de données (interfaces TypeScript) | interfaces / models |
| `src/api/` | Les appels réseau, purs, sans React | la partie `HttpClient` du service |
| `src/hooks/` | La logique réutilisable avec état | la partie RxJS du service |
| `src/components/` | L'affichage | les composants + templates |

C'est une bonne pratique clé en React : **séparer la logique (hooks) de l'affichage (composants)**, et garder la couche réseau indépendante de React pour pouvoir la tester seule.

---

## 5. Étape 1 — Décrire les données : les types

Créez le fichier **`src/types/product.ts`** :

```ts
export interface Product {
  id: number;
  title: string;
  thumbnail: string;
}

export interface ProductSearchResponse {
  products: Product[];
  total: number;
  skip: number;
  limit: number;
}
```

**Pourquoi ?** L'API dummyjson renvoie un objet JSON contenant un tableau `products`. En décrivant sa forme avec des interfaces TypeScript, l'éditeur nous autocomplète `product.title` et nous signale toute faute de frappe **avant** d'exécuter le code.

> 💡 Le projet Angular utilisait `response: any`, ce qui désactive toutes ces vérifications. Typer les réponses d'API est une bonne pratique dans les deux frameworks. On ne garde ici que les champs qu'on utilise (`id`, `title`, `thumbnail`) — inutile de recopier les 20 champs de l'API.

---

## 6. Étape 2 — Parler au serveur : la couche API

Créez **`src/api/products.ts`** :

```ts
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
```

Points importants :

- **`fetch`** est l'API standard du navigateur pour les requêtes HTTP. Pas besoin d'un module à injecter comme `HttpClient` : React ne fournit pas de couche HTTP, on utilise celle du web.
- **`async/await`** : `fetch` renvoie une **Promise** (une valeur « qui arrivera plus tard »). `await` permet de l'attendre en écrivant du code qui se lit de haut en bas. Là où Angular manipule des Observables RxJS, l'écosystème React travaille avec des Promises.
- **`AbortSignal`** : c'est notre arme secrète pour l'étape 4. Une requête `fetch` à laquelle on passe un `signal` peut être **annulée** à tout moment. Gardez ça en tête.
- **`encodeURIComponent`** : encode les caractères spéciaux du terme (espaces, accents, `&`…) pour construire une URL valide. Le projet Angular ne le faisait pas — petite amélioration au passage.
- `response.ok` : `fetch` ne considère pas un statut 404 ou 500 comme une erreur ; il faut le vérifier soi-même et lancer (`throw`) une erreur le cas échéant.

Remarquez : **ce fichier n'importe rien de React**. C'est du TypeScript pur, testable et réutilisable n'importe où.

---

## 7. Étape 3 — Le hook `useDebouncedValue`

Le besoin : si l'utilisateur tape « phone » vite, on ne veut pas 5 requêtes (`p`, `ph`, `pho`, `phon`, `phone`) mais **une seule**, 500 ms après la dernière lettre. En RxJS, c'est l'opérateur `debounceTime(500)`. En React, on l'écrit soi-même — et ça tient en 15 lignes.

Créez **`src/hooks/useDebouncedValue.ts`** :

```ts
import { useEffect, useState } from 'react';

/**
 * Renvoie `value` avec un retard de `delayMs` millisecondes.
 * Équivalent React de l'opérateur RxJS `debounceTime`.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
}
```

**Comment ça marche ?** Suivez le fil quand l'utilisateur tape « ph » puis « pho » :

1. `value` passe à `"ph"` → le composant qui utilise ce hook fait un re-render → `useEffect` voit que `value` a changé → il programme un `setTimeout` de 500 ms.
2. 200 ms plus tard, `value` passe à `"pho"` → nouveau re-render → **avant** de relancer l'effet, React exécute la fonction de nettoyage de l'effet précédent : `clearTimeout(timer)`. Le minuteur de « ph » est **annulé** — il ne sonnera jamais.
3. Un nouveau `setTimeout` est programmé pour « pho ».
4. L'utilisateur ne tape plus rien : 500 ms plus tard, le minuteur sonne, `setDebouncedValue("pho")` est appelé, et le hook renvoie enfin la nouvelle valeur.

Ce motif « l'effet programme quelque chose, le nettoyage l'annule » est **le** réflexe React à acquérir. C'est exactement lui qui remplace `debounceTime`.

Notez le `<T>` : le hook est **générique**, il fonctionne avec une chaîne, un nombre, n'importe quoi. Et il est réutilisable dans tous vos futurs projets.

---

## 8. Étape 4 — Le hook `useProductSearch`

Le cœur du réacteur. Ce hook reçoit un terme (déjà débouncé) et gère tout le cycle de vie de la recherche : requête, chargement, erreurs, annulation. C'est l'équivalent du `SearchService` Angular.

Créez **`src/hooks/useProductSearch.ts`** :

```ts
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
```

Décortiquons les décisions de conception :

### Un seul objet d'état

On regroupe `products`, `isLoading` et `error` dans **un seul `useState`** plutôt que trois séparés, parce que ces trois valeurs changent **toujours ensemble** : quand la réponse arrive, on veut poser les produits ET éteindre le chargement ET effacer l'erreur en une seule mise à jour cohérente. C'est une bonne pratique : *regrouper l'état qui évolue ensemble*.

### Le filtre des 3 caractères

Si le terme est trop court, on remet l'état au repos (`IDLE_STATE`) et on sort de l'effet avec `return` — aucune requête ne part. C'est l'équivalent du `filter(term => term.trim().length > 2)` de la version RxJS.

### `switchMap` en version React : `AbortController`

C'est le point le plus subtil, alors prenons le temps. Scénario : l'utilisateur cherche « phone », puis corrige en « laptop » pendant que la requête « phone » est encore en vol. Danger : si « phone » répond **après** « laptop », on afficherait les résultats de « phone » pour la recherche « laptop » ! (C'est ce qu'on appelle une *race condition*.)

En RxJS, `switchMap` règle ça : il se désabonne de la requête précédente. En React :

1. À chaque exécution de l'effet, on crée un `new AbortController()` — un objet qui possède un `signal` et un bouton `abort()`.
2. On passe le `signal` à `fetch`.
3. La fonction de nettoyage retournée par l'effet appelle `controller.abort()`.

Quand `term` change, React exécute d'abord le nettoyage de l'effet précédent → l'ancienne requête est **physiquement annulée par le navigateur**. Impossible qu'elle vienne écraser les résultats plus récents. Même mécanique que pour le `setTimeout` du debounce : *l'effet lance, le nettoyage annule*.

Bonus : `fetch` rejette alors sa Promise avec une `DOMException` nommée `AbortError`. Ce n'est **pas** une vraie erreur (c'est nous qui avons annulé !), d'où le `return` silencieux dans le `catch`.

### Et `distinctUntilChanged` ?

En RxJS, il fallait le demander explicitement. En React, il est **gratuit** : `useEffect` ne se ré-exécute que si `term` a réellement changé (comparaison du tableau de dépendances). Deux valeurs identiques d'affilée ne déclenchent rien.

### La forme fonctionnelle de `setState`

`setState((previous) => ({ ...previous, isLoading: true }))` : quand la nouvelle valeur dépend de l'ancienne, on passe une **fonction** à `set…`. React nous donne la valeur la plus à jour en argument — plus fiable que de lire la variable du rendu courant, qui peut être périmée.

---

## 9. Étape 5 — Le composant `ProductList`

Un composant de pur affichage : il reçoit des produits, il les montre. Créez **`src/components/ProductList.tsx`** :

```tsx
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
```

Concepts React à retenir :

- **Props** : `ProductListProps` décrit ce que le composant reçoit de son parent. La syntaxe `{ products }` dans les paramètres est une *déstructuration* : on extrait directement la prop `products`. Les props sont en lecture seule.
- **Boucle = `.map()`** : là où Angular a `@for (product of products)`, React utilise la méthode standard des tableaux JavaScript, qui transforme chaque produit en un morceau de JSX.
- **`key={product.id}`** : obligatoire dans une liste. Cette clé permet à React de reconnaître chaque élément d'un rendu à l'autre et de ne toucher que ce qui change. Règle : une clé **stable et unique**, donc l'`id` de la donnée — pas l'index du tableau. (Le `track $index` du projet Angular est l'équivalent, et l'`id` y aurait aussi été préférable.)
- **Condition = `if` + `return`** : pour le cas « aucun produit » (`@empty` en Angular), on retourne tout simplement autre chose. C'est du JavaScript ordinaire.
- **`className`** au lieu de `class` : JSX est du JavaScript, où `class` est un mot réservé.
- **`loading="lazy"`** : le navigateur ne charge les vignettes que lorsqu'elles approchent de l'écran. Gratuit et efficace.

---

## 10. Étape 6 — Le composant `Search`

Le composant qui orchestre tout. Créez **`src/components/Search.tsx`** :

```tsx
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
```

Admirez les **trois premières lignes du corps** : toute la tuyauterie de l'application y est décrite comme un pipeline.

```
term (frappe brute) → debouncedTerm (calmé, 500 ms) → { products, isLoading, error }
```

À chaque frappe, `setTerm` déclenche un re-render ; la nouvelle valeur traverse les hooks ; quand les données arrivent, un autre re-render affiche les résultats. On ne dit jamais *comment* mettre à jour l'écran — on décrit *ce que* l'écran doit être pour l'état courant. **UI = f(state)**, en action.

Deux notions nouvelles :

### Le champ contrôlé (*controlled input*)

```tsx
<input value={term} onChange={(e) => setTerm(e.target.value)} />
```

Le `value` de l'input vient du state, et chaque frappe remet le state à jour. Le state React est donc **la seule source de vérité** — le DOM ne fait que la refléter. C'est le remplaçant du two-way binding d'Angular, mais explicite : on voit les deux sens du flux. (Le projet Angular utilisait ici une variable de template `#searchTerm` avec `(input)` — même esprit.)

### L'affichage conditionnel avec `&&`

```tsx
{isLoading && <p>Chargement…</p>}
```

En JavaScript, `a && b` vaut `b` si `a` est vrai, sinon `a` (donc rien d'affichable). C'est l'idiome JSX pour « affiche ceci seulement si… » — l'équivalent du `@if` d'Angular. La dernière condition reproduit le comportement du template Angular : la liste (ou « no product ») n'apparaît que lorsqu'une recherche a réellement eu lieu.

Au passage, on a amélioré l'expérience : le projet Angular n'affichait ni état de chargement ni message d'erreur à l'écran. Quelques lignes suffisent, autant les écrire.

---

## 11. Étape 7 — Brancher le tout : `App` et `main`

Remplacez le contenu de **`src/App.tsx`** :

```tsx
import { Search } from './components/Search';

export default function App() {
  return <Search />;
}
```

`App` est le composant racine ; il se contente d'afficher `<Search />`. Remarquez qu'utiliser un composant, c'est l'écrire **comme une balise** — pas de `declarations`, pas de module : un simple `import` suffit.

Le point d'entrée **`src/main.tsx`** généré par Vite est déjà bon, ne le modifiez pas :

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

- `createRoot(...).render(...)` : monte l'application React dans la `<div id="root">` de `index.html` (l'équivalent du `bootstrapModule` d'Angular).
- **`<StrictMode>`** : un mode de développement qui, entre autres, **monte chaque composant deux fois** pour vérifier que vos effets se nettoient correctement. Si votre app se comporte mal en StrictMode, c'est qu'un `useEffect` oublie son nettoyage. Grâce à nos `clearTimeout` et `controller.abort()`, la nôtre le traverse sans broncher — c'est précisément le but. (En production, ce doublement disparaît.)

Enfin, dans **`index.html`**, personnalisez le titre de l'onglet :

```html
<title>React Search</title>
```

---

## 12. Étape 8 — Le style

Remplacez le contenu de **`src/index.css`** :

```css
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  line-height: 1.5;
  padding: 1rem 2rem;
}

input[type='text'] {
  width: 100%;
  max-width: 24rem;
  padding: 0.5rem 0.75rem;
  font-size: 1rem;
  border: 1px solid #ccc;
  border-radius: 0.375rem;
}

.product {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
  gap: 1rem;
  margin-top: 1rem;
}

.product-card {
  border: 1px solid #e0e0e0;
  border-radius: 0.5rem;
  padding: 0.75rem;
  text-align: center;
}

.product-card h3 {
  font-size: 1rem;
  margin: 0 0 0.5rem;
}

.thumbnail {
  max-width: 100%;
  height: auto;
}
```

Une grille responsive pour les cartes produit, rien d'exotique. À noter : contrairement à Angular, React n'isole pas les styles par composant par défaut — ce fichier est global. (Pour de l'isolation, l'écosystème propose les CSS Modules — `Search.module.css` — intégrés d'office à Vite ; inutile ici vu la taille du projet.)

---

## 13. Lancer et vérifier

```bash
npm run dev
# ou avec pnpm :
pnpm run dev
```

Ouvrez `http://localhost:5173` et vérifiez le comportement :

1. Tapez `ph` → **rien ne se passe** (moins de 3 caractères). Ouvrez l'onglet *Réseau* des outils de développement (F12) pour le constater : aucune requête.
2. Tapez `pho`, puis vite `phone` → **une seule** requête part, 500 ms après la dernière lettre. Le debounce fonctionne.
3. Les produits s'affichent avec titre et vignette.
4. Tapez très vite `phone`, effacez, tapez `laptop` → dans l'onglet *Réseau*, vous pouvez voir une requête au statut *(annulée)* : c'est notre `AbortController` au travail.
5. Tapez `zzzzz` → « no product ».
6. Effacez tout → la liste disparaît.

Autres commandes utiles :

```bash
npm run build     # compile TypeScript + construit la version optimisée dans dist/
npm run preview   # sert le contenu de dist/ pour tester la version de production
npm run lint      # vérifie la qualité du code
```

Ou avec pnpm :

```bash
pnpm run build    # compile TypeScript + construit la version optimisée dans dist/
pnpm run preview  # sert le contenu de dist/ pour tester la version de production
pnpm run lint     # vérifie la qualité du code
```

Si `npm run build` (ou `pnpm run build`) passe sans erreur, votre typage est cohérent de bout en bout. 🎉

---

## 14. Récapitulatif : Angular/RxJS vs React

| Besoin | Angular (rxjs-search19) | React (ce projet) |
|---|---|---|
| Composant | classe + décorateur + template séparé | fonction qui retourne du JSX |
| État local | propriétés de classe | `useState` |
| Logique partagée | service injectable (`@Injectable`) | hook personnalisé (`useProductSearch`) |
| Flux de la saisie | `Subject` + `.next()` | state + champ contrôlé |
| Attendre la fin de frappe | `debounceTime(500)` | `setTimeout` + nettoyage d'effet (`useDebouncedValue`) |
| Ignorer les doublons | `distinctUntilChanged()` | gratuit : tableau de dépendances de `useEffect` |
| Minimum 3 caractères | `filter(...)` | simple `if` dans l'effet |
| Annuler la requête précédente | `switchMap(...)` | `AbortController` + nettoyage d'effet |
| Appel HTTP | `HttpClient` (Observable) | `fetch` (Promise) |
| Gestion d'erreur | `catchError(...)` | `try/catch` / `.catch(...)` |
| Affichage asynchrone | `pipe async` dans le template | le state déclenche un re-render |
| Condition dans la vue | `@if` | `{condition && <JSX />}` |
| Boucle dans la vue | `@for ... track` | `.map()` + `key` |
| Liste vide | `@empty` | `if (products.length === 0)` |

La différence de philosophie en une phrase : **Angular/RxJS décrit des flux de données qui poussent des valeurs à travers des opérateurs** ; **React décrit des états, et re-calcule l'interface à chaque changement d'état** — les effets (`useEffect`) faisant le pont avec le monde extérieur, chacun sachant se nettoyer derrière lui.

### Pour aller plus loin

- La documentation officielle, excellente et traduite : [react.dev](https://react.dev) — en particulier *Thinking in React* et *Synchronizing with Effects*.
- Prochaine marche pour ce projet : remplacer `useProductSearch` par **TanStack Query**, la bibliothèque standard de l'écosystème pour les données serveur (cache, retry, revalidation automatiques) — le hook maison reste la meilleure façon de comprendre ce qu'elle fait sous le capot.

Bon code ! 🚀
