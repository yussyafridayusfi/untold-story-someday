import '@fontsource-variable/figtree';
// The island's signposts and menu labels; body text stays in Figtree.
import '@fontsource/pixelify-sans/500.css';
import '@fontsource/pixelify-sans/600.css';
import './styles/index.css';
import './styles/journal.css';
import './styles/calendar.css';
import './styles/moods.css';
import './styles/letters.css';
import './styles/calls.css';
import './styles/messages.css';
import './styles/jar.css';
import './styles/settings.css';
import './styles/island.css';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { ME_KEY, setAccount } from './features/auth/useAuth.js';
import { markSessionEnded } from './features/auth/session.js';
import { applyIslandTheme, rememberedIslandTheme } from './features/settings/islandTheme.js';
import { router } from './router.jsx';

// The look this browser last used, before anything renders, so a Forest island never flashes Garden.
applyIslandTheme(rememberedIslandTheme());

// A 401 from any data request means the server session ended (idle timeout or sign-out elsewhere).
function handleUnauthorized(error, isAuthRequest) {
  if (error?.status !== 401 || isAuthRequest) return;
  markSessionEnded('expired');
  setAccount(queryClient, null);
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => handleUnauthorized(error, query.queryKey[0] === ME_KEY[0]),
  }),
  mutationCache: new MutationCache({
    // Sign-in failures are 401s too; those are shown on the form, not treated as an expired session.
    onError: (error, _vars, _ctx, mutation) => handleUnauthorized(error, mutation.options.meta?.auth === true),
  }),
  defaultOptions: {
    queries: {
      retry: (count, error) => error?.status !== 401 && error?.status !== 404 && count < 2,
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
