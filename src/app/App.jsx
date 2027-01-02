import LoadingSkeleton from '../components/ui/LoadingSkeleton'
import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import './App.css'
import '../styles/social-experience.css'
import AppLayout from '../components/layout/AppLayout.jsx'
import HomePage from '../pages/HomePage.jsx'

const ListsPage = lazy(() => import('../pages/ListsPage.jsx'))
const MessagesPage = lazy(() => import('../pages/MessagesPage.jsx'))
const AdminPage = lazy(() => import('../pages/AdminPage.jsx'))
const SearchPage = lazy(() => import('../pages/SearchPage.jsx'))
const FavoritesPage = lazy(() => import('../pages/FavoritesPage.jsx'))
const WatchlistPage = lazy(() => import('../pages/WatchlistPage.jsx'))
const CategoryPage = lazy(() => import('../pages/CategoryPage.jsx'))
const FavoriteGenresPage = lazy(() => import('../pages/FavoriteGenresPage.jsx'))
const EpisodePage = lazy(() => import('../pages/EpisodePage.jsx'))
const MediaDetailsPage = lazy(() => import('../pages/MediaDetailsPage.jsx'))
const PublicProfilePage = lazy(() => import('../pages/PublicProfilePage.jsx'))
const ProfileCollection = lazy(
  () => import('../components/account/ProfileCollection.jsx')
)
const ProfilePage = lazy(() => import('../pages/ProfilePage.jsx'))
const ProviderPage = lazy(() => import('../pages/ProviderPage.jsx'))
const AccountPage = lazy(() => import('../pages/AccountPage.jsx'))
const PasswordPage = lazy(() => import('../pages/PasswordPage.jsx'))
const PrivacyPage = lazy(() => import('../pages/PrivacyPage.jsx'))
const NotFoundPage = lazy(() => import('../pages/NotFoundPage.jsx'))

function PageFallback() {
  return <LoadingSkeleton variant="cards" count={8} />
}

function App() {
  return (
    <div>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/u/:username" element={<PublicProfilePage />} />
            <Route path="/u/:username/:kind" element={<ProfileCollection />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/lists" element={<ListsPage />} />
            <Route path="/lists/:id" element={<ListsPage />} />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/messages/:id" element={<MessagesPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/discover" element={<HomePage />} />
            <Route path="/auth/provider" element={<ProviderPage />} />
            <Route path="/login" element={<AccountPage key="login" />} />
            <Route path="/signup" element={<AccountPage key="signup" />} />
            <Route
              path="/auth/continue"
              element={<AccountPage key="continue" />}
            />
            <Route
              path="/forgot-password"
              element={<PasswordPage key="forgot" mode="forgot" />}
            />
            <Route
              path="/reset-password/:token"
              element={<PasswordPage key="reset" mode="reset" />}
            />
            <Route
              path="/reset-password"
              element={<PasswordPage key="missing" mode="reset" />}
            />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<PrivacyPage terms />} />
            <Route
              path="/discover/favorite-genres"
              element={<FavoriteGenresPage />}
            />
            <Route path="/discover/genre/:id" element={<CategoryPage />} />
            <Route path="/discover/:category" element={<CategoryPage />} />
            <Route path="/discover/:id" element={<CategoryPage />} />
            <Route
              path="/tv/:id/season/:season/episode/:episode"
              element={<EpisodePage />}
            />
            <Route path="/:mediaType/:id" element={<MediaDetailsPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/favorites" element={<FavoritesPage />} />
            <Route path="/watchlist" element={<WatchlistPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </div>
  )
}

export default App
