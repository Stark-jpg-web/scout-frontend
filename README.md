<div align="center">

# 📽️ Scout — Frontend Client
### Modern Cinematic Discovery & Personal Film Journal Web Application

[![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite_8-646CFF?style=for-the-badge&logo=vite&logoColor=FFD62E)](https://vitejs.dev/)
[![TailwindCSS v4](https://img.shields.io/badge/TailwindCSS_v4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![TanStack Query](https://img.shields.io/badge/TanStack_Query_v5-FF4154?style=for-the-badge&logo=react-query&logoColor=white)](https://tanstack.com/query/latest)
[![Zustand](https://img.shields.io/badge/Zustand_v5-443E3B?style=for-the-badge&logo=zustand&logoColor=white)](https://zustand.docs.pmnd.rs/)
[![i18next](https://img.shields.io/badge/i18next-26A69A?style=for-the-badge&logo=i18next&logoColor=white)](https://www.i18next.com/)
[![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)
[![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/)

<p align="center">
  <b>Discover movies and TV shows in English and Arabic and keep a personal journal.</b>
</p>

[Local setup](#local-development) | [Backend](https://github.com/Stark-jpg-web/scout-backend)

---

</div>

## 🌟 Feature Showcase

### 🎬 1. Trending Spotlight (`TrendingSpotlight.jsx`)
* **Dual-Engine Viewport Intelligence**: Uses `IntersectionObserver` paired with a custom `SmoothScrollbar` listener to monitor screen visibility.
* **Scroll-Past Autoplay Pausing**: When the user scrolls down to browse lower carousels, the autoplay timer **pauses automatically** to prevent disruptive shifts or skipped titles, and resumes the instant the spotlight returns to view.
* **Interactive Quick-Jump Rail**: Horizontal thumbnail rail with smooth centering on the active title.

### 🎠 2. High-Performance Horizontal Carousels (`MediaCarousel.jsx`)
* **4 Primary Categories**: Dedicated snap-scrolling carousels for **Trending Now**, **Popular**, **Top Rated (All-Time)**, and **New Releases**.
* **Curated Genre Feeds**: Action, Sci-Fi, Drama, Animation, and Comedy.
* Portrait cards and skeletons share a `2:3` aspect ratio.

### 🔍 3. Debounced Search & URL Synchronization
* Custom 400ms `useDebounce` hook prevents request spamming while typing.
* Automatic two-way binding between search input and URL query parameters (`/search?q=oppenheimer`).
* Dedicated category explore views with responsive vertical grids (`/discover/:category`).

### 🌍 4. Bi-Directional Internationalization (i18n & RTL)
* Fully translated English (LTR) and Arabic (RTL) via `react-i18next`.
* Arabic typography styled using Google’s Cairo font family.
* 100% compliant with Tailwind CSS **logical properties** (`ms-*`, `me-*`, `start-*`, `end-*`, `text-start`) guaranteeing zero flipped layout bugs.

### 5. Personal library

Favorites, watchlist, ratings and comments persist in `frame-finder-storage` in the current browser. The store migrates older numeric keys to `movie:42` or `tv:42` using the saved media type. The entry keeps its numeric `id`. Data overwritten before migration cannot be recovered.

The backend supports guest import. Sign-in and password recovery are connected. Automatic import is pending. AI chat is a proposal.

## 🎨 Cinematic Design System Tokens

Scout uses a warm, theater-inspired color palette configured directly in `src/index.css` via TailwindCSS v4 `@theme inline` and CSS Custom Properties:

| Semantic Token | Dark Mode (Default) | Light Mode (Warm Ivory) | Intended Usage |
| :--- | :--- | :--- | :--- |
| `background` | `#171312` | `#F8F3EB` | Root viewport & app background |
| `foreground` | `#F8F4EF` | `#2A211D` | Headings and primary high-contrast text |
| `surface` | `#2A2422` | `#FFFFFF` | Cards, input fields, header bar |
| `surface-elevated` | `#342B28` | `#FFFAF4` | Raised popovers, menus, and modals |
| `primary` | `#E5A93C` | `#C88514` | Gold star highlights, active indicators, CTA buttons |
| `accent` | `#D9534F` | `#C9302C` | Fire badges, active favorite ❤️ indicators |
| `muted` | `#9E928B` | `#7D726A` | Subtitles, release years, helper text |
| `border` | `#3D3532` | `#E2D9CC` | Subtle component borders and dividers |

---

## 🏛 The 4 Pillars of State Management

| State Category | Mechanism | Examples in Scout | Why It Belongs Here |
| :--- | :--- | :--- | :--- |
| **1. Server State** | `TanStack React Query v5` | Trending, top rated, genre lists, search results | Remote data requiring automated caching, 5m stale-times, deduplication, and retries. |
| **2. Persistent State** | `Zustand v5` (`persist`) | Favorites, Watchlist, 1–10 Ratings, Theme | Persists guest collections and preferences across reloads. |
| **3. URL State** | `React Router DOM v7` | `?q=dune`, `/movie/:id`, `/discover/:category` | Single source of truth for sharable, bookmarkable browser history states. |
| **4. Local UI State** | React `useState`, `useRef` | Drawer open/close, hover star preview, touch drag | Ephemeral component-only state that unmounts with the component. |

---

## Code map

- `src/services/tmdb/movieApi.js` fetches TMDB data. `src/hooks/useMovies.js` defines queries and cache keys.
- `src/store/useStore.js` manages local settings and collections. `src/hooks/useLibrary.js` reads entries and loads localized details.
- `src/pages/` composes screens from `src/components/`. Add new strings to both `src/locales/en/common.json` and `src/locales/ar/common.json`.

## Accounts

Open /login to sign in or start the shared email-first signup flow. /signup uses the same entry. Password recovery is available at /forgot-password and emailed reset links open /reset-password/:token. Guest collections stay local in both signed-in and guest states.

The Vite dev server forwards /api to http://localhost:8000. Start the backend separately. See [account configuration, tests and social sign-in setup](../scout-backend/docs/ACCOUNTS_AND_SOCIAL_SIGNIN.md). Keep VITE_API_BASE_URL=/api/v1 for the development proxy. A production deployment needs a working same-origin API proxy or a same-site API host with credentials-enabled CORS.

## Local development

Use Node.js 24 and npm. From this repository run `npm ci`. Copy [.env.example](.env.example) to `.env` if you have no local configuration. Set `VITE_TMDB_ACCESS_TOKEN` to your TMDB read token and keep the defaults for `VITE_TMDB_BASE_URL` and `VITE_TMDB_IMAGE_BASE_URL`.

Vite includes `VITE_*` values in browser code. Keep private credentials on the server.

### Running the App

```bash
# Start local development server with Hot Module Replacement (HMR)
npm run dev

# App runs locally at http://localhost:5173
```

---

## 🧪 Testing Suite & Quality Checks

Scout includes an automated unit and integration test suite configured with **Vitest** and **React Testing Library**:

```bash
# Execute unit tests
npm run test

# Run tests in interactive watch mode
npm run test:watch

# Validate ESLint rules
npm run lint

# Auto-format codebase with Prettier
npm run format

# Compile optimized production bundle
npm run build

# Preview production build locally
npm run preview
```

---

## 🌐 Production Deployment

This frontend is optimized for deployment on **Vercel** or **Netlify**:

* Includes [`vercel.json`](vercel.json) with single-page application (SPA) rewrite rules preventing `404` errors on deep routes (e.g. `/movie/:id`, `/discover/:category`).
* Configure your host to serve `dist/` and redirect deep links to `index.html`.

---

## 📄 License & Attribution

* **License**: ISC License
* **Author**: [Stark-jpg-web](https://github.com/Stark-jpg-web)
* **Notice**: This product uses the TMDB API but is not endorsed or certified by TMDB.

## User profiles

The `/profile` page supports editable identity and date of birth, profile pictures, expiring emoji statuses, featured favorites, backdrops, genres and database preferences. See the [profile implementation and testing guide](../scout-backend/docs/PROFILE.md). Profile activity reads the database library. Browser collection syncing remains separate.

## Vercel deployment

See the [Vercel deployment guide](../scout-backend/docs/VERCEL.md) for MongoDB connection reuse, frontend API routing, Cloudinary Free avatar storage, environment variables, migration and verification.
