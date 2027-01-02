import { afterEach, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import i18n from '../i18n'
import EpisodePage from './EpisodePage'
import ProviderButtons from '../components/account/ProviderButtons'
import ListCommunity from '../components/library/ListCommunity'
import AccountField from '../components/account/AccountField'
import { sessionKey } from '../hooks/useSession'
import { libraryKey } from '../hooks/useCollections'
import { scoutRequest } from '../services/scoutApi'
import { accountRequest } from '../services/accountApi'

vi.mock('../hooks/useMovies', () => ({
  useMediaDetailsShow: () => ({
    data: { name: 'Test show' },
    isPending: false,
  }),
  useTvSeason: () => ({
    data: {
      episodes: [
        {
          id: 401,
          episode_number: 1,
          name: 'First episode',
          overview: 'An episode',
        },
      ],
    },
    isPending: false,
  }),
}))
vi.mock('../services/scoutApi', () => ({ scoutRequest: vi.fn() }))
vi.mock('../services/accountApi', () => ({ accountRequest: vi.fn() }))
const user = { _id: 'viewer', username: 'viewer', firstName: 'Viewer' }
afterEach(async () => {
  await i18n.changeLanguage('en')
  document.documentElement.classList.remove('light')
  vi.clearAllMocks()
})

for (const lang of ['en', 'ar'])
  for (const theme of ['light', 'dark']) {
    it(`renders bilingual ${lang}/${theme} episode, list and signup components with independent scores`, async () => {
      await i18n.changeLanguage(lang)
      document.documentElement.classList.toggle('light', theme === 'light')
      const ar = lang === 'ar'
      let current = 4
      scoutRequest.mockImplementation(async (path, options) => {
        if (path.endsWith('/rating')) {
          current = options.body.rating
          return { data: { rating: current } }
        }
        if (
          path.includes('/episodes/100/1') &&
          !path.includes('/episodes/100/1/')
        )
          return {
            data: {
              items: [
                { episodeId: 401, average: current, count: 1, mine: current },
              ],
            },
          }
        if (path.endsWith('/mine')) return { data: { comment: null } }
        if (path.includes('/lists/'))
          return {
            data: {
              comments: [],
              ratingCount: 0,
              ratingAverage: 0,
              myRating: null,
              canInteract: true,
              canRate: true,
            },
          }
        return {
          data: {
            comments: [],
            page: 1,
            hasMore: false,
            ratingStats: { average: current, count: 1 },
          },
        }
      })
      accountRequest.mockResolvedValue({ data: { google: true, apple: true } })
      const client = new QueryClient({
        defaultOptions: {
          queries: { retry: false, staleTime: Infinity },
          mutations: { retry: false },
        },
      })
      client.setQueryData(sessionKey, user)
      const showRating = { mediaId: 100, mediaType: 'tv', userRating: 9 }
      client.setQueryData(libraryKey(user._id), [showRating])
      render(
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={['/tv/100/season/1/episode/1']}>
            <Routes>
              <Route
                path="/tv/:id/season/:season/episode/:episode"
                element={<EpisodePage />}
              />
            </Routes>
            <ProviderButtons />
            <ListCommunity
              id="list-1"
              ownerId="creator"
              user={user}
              L={(en, a) => (ar ? a : en)}
              ar={ar}
            />
            <form>
              <AccountField
                label={ar ? 'الاسم' : 'Name'}
                required
                value=""
                onChange={() => {}}
              />
            </form>
          </MemoryRouter>
        </QueryClientProvider>
      )
      expect(
        screen.getByRole('heading', { name: 'First episode' })
      ).toBeVisible()
      expect(
        screen.getByRole('link', {
          name: ar ? 'نقاش المسلسل بالكامل' : 'Whole-show discussion',
        })
      ).toHaveAttribute('href', '/tv/100#reviews')
      expect(
        await screen.findByRole('button', {
          name: ar ? 'المتابعة باستخدام Google' : 'Continue with Google',
        })
      ).toBeVisible()
      expect(
        await screen.findByRole('button', {
          name: ar ? 'المتابعة باستخدام Apple' : 'Continue with Apple',
        })
      ).toBeVisible()
      expect(
        screen.getByRole('textbox', { name: ar ? 'الاسم' : 'Name' })
      ).toBeVisible()
      fireEvent.invalid(
        screen.getByRole('textbox', { name: ar ? 'الاسم' : 'Name' })
      )
      expect(
        screen.getByRole('textbox', { name: ar ? 'الاسم' : 'Name' })
      ).toHaveAttribute('aria-invalid', 'true')
      const star = within(
        screen.getAllByRole('region', {
          name: ar ? 'النقاش والمراجعات' : 'Discussion and reviews',
        })[0]
      ).getByRole('button', {
        name: ar ? 'تقييم 8 من 10' : 'Rate 8 out of 10',
        exact: true,
      })
      await waitFor(() => expect(star).toBeEnabled())
      fireEvent.click(star)
      await waitFor(() => expect(star).toHaveAttribute('aria-pressed', 'true'))
      expect(client.getQueryData(libraryKey(user._id))).toEqual([showRating])
      expect(scoutRequest).toHaveBeenCalledWith(
        '/discussions/episodes/100/1/1/rating',
        { method: 'PUT', body: { rating: 8 } }
      )
      expect(document.documentElement.dir).toBe(ar ? 'rtl' : 'ltr')
      expect(document.documentElement.classList.contains('light')).toBe(
        theme === 'light'
      )
      expect(
        await screen.findByLabelText(
          ar ? 'قيّم القائمة من ١ إلى ١٠' : 'Rate this list from 1 to 10'
        )
      ).toBeVisible()
      client.clear()
    })
  }
