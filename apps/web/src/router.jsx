import { createBrowserRouter } from 'react-router';
import { AppLayout } from './components/AppLayout.jsx';
import { PublicOnly, RequireAuth } from './components/AuthGates.jsx';
import { CalendarPage } from './pages/CalendarPage.jsx';
import { ComingSoonPage } from './pages/ComingSoonPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { EntryEditorPage } from './pages/EntryEditorPage.jsx';
import { JournalPage } from './pages/JournalPage.jsx';
import { LetterEditorPage } from './pages/LetterEditorPage.jsx';
import { LettersPage } from './pages/LettersPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { MoodsPage } from './pages/MoodsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';

export const router = createBrowserRouter([
  {
    element: <PublicOnly />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
  },
  {
    path: '/',
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'calendar', element: <CalendarPage /> },
          { path: 'moods', element: <MoodsPage /> },
          { path: 'journal', element: <JournalPage /> },
          // 'new' or an entry id; one route so the editor stays mounted when a new entry gets its id.
          { path: 'journal/:entryId', element: <EntryEditorPage /> },
          { path: 'letters', element: <LettersPage /> },
          { path: 'letters/:letterId', element: <LetterEditorPage /> },
          {
            path: 'settings',
            element: (
              <ComingSoonPage
                title="Settings"
                phase={5}
                description="Display name, time zone, theme, password and exporting your data."
              />
            ),
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);
