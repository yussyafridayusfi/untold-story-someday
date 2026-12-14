import { createBrowserRouter } from 'react-router';
import { AppLayout } from './components/AppLayout.jsx';
import { PublicOnly, RequireAuth } from './components/AuthGates.jsx';
import { CalendarPage } from './pages/CalendarPage.jsx';
import { CallsPage } from './pages/CallsPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { EntryEditorPage } from './pages/EntryEditorPage.jsx';
import { JournalPage } from './pages/JournalPage.jsx';
import { LetterEditorPage } from './pages/LetterEditorPage.jsx';
import { LettersPage } from './pages/LettersPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { JarPage } from './pages/JarPage.jsx';
import { MessagesPage } from './pages/MessagesPage.jsx';
import { MoodsPage } from './pages/MoodsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { VerifyEmailPage } from './pages/VerifyEmailPage.jsx';
import { WelcomePage } from './pages/WelcomePage.jsx';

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
      // The first visit: meet your companion. Full screen, outside the app shell.
      { path: 'welcome', element: <WelcomePage /> },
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
          { path: 'calls', element: <CallsPage /> },
          { path: 'messages', element: <MessagesPage /> },
          { path: 'jar', element: <JarPage /> },
          { path: 'settings', element: <SettingsPage /> },
        ],
      },
    ],
  },
  // The emailed link: works whether or not this browser is signed in.
  { path: '/verify-email', element: <VerifyEmailPage /> },
  { path: '*', element: <NotFoundPage /> },
]);
