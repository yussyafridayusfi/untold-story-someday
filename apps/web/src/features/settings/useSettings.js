import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api.js';
import { ME_KEY } from '../auth/useAuth.js';

/** Put the saved account into the `me` cache, which feeds the HUD and every page. */
function mergeIntoMe(queryClient, { user, settings }) {
  queryClient.setQueryData(ME_KEY, (me) => (me ? { ...me, user, settings } : me));
}

/**
 * PATCH /settings. A time zone change moves letters between calendar days (the server buckets them
 * in your zone), so the calendar and letters are refetched.
 */
export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes) => api('/settings', { method: 'PATCH', body: changes }),
    onSuccess: (account, changes) => {
      mergeIntoMe(queryClient, account);
      if ('timezone' in changes) {
        queryClient.invalidateQueries({ queryKey: ['calendar'] });
        queryClient.invalidateQueries({ queryKey: ['letters'] });
      }
    },
  });
}

// PATCH /settings takes both; these live on the user, the rest on their settings.
const USER_KEYS = new Set(['displayName', 'username', 'bio', 'persona']);

/**
 * Choices that apply the moment they're picked (your persona, the companion's switches).
 * `mutate({ persona: 'tide' })` shows it at once; if saving fails it goes back to what was saved.
 */
export function useSetSetting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes) => api('/settings', { method: 'PATCH', body: changes }),
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: ME_KEY });
      const previous = queryClient.getQueryData(ME_KEY);
      const pick = (wantUser) => Object.fromEntries(Object.entries(changes).filter(([k]) => USER_KEYS.has(k) === wantUser));
      queryClient.setQueryData(ME_KEY, (me) =>
        me ? { ...me, user: { ...me.user, ...pick(true) }, settings: { ...me.settings, ...pick(false) } } : me,
      );
      return { previous };
    },
    onError: (_error, _changes, context) => {
      if (context?.previous) queryClient.setQueryData(ME_KEY, context.previous);
    },
    onSuccess: (account) => mergeIntoMe(queryClient, account),
  });
}

/** The server keeps this browser signed in (new cookie) and signs out every other one. */
export function useChangePassword() {
  return useMutation({
    mutationFn: (body) => api('/auth/password', { method: 'POST', body }),
  });
}

/** Change the sign-in email. The new address starts unconfirmed, so the reminder banner shows again. */
export function useChangeEmail() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => api('/auth/email', { method: 'POST', body }),
    onSuccess: (account) => mergeIntoMe(queryClient, account),
  });
}

/** Fetches the export and saves it as a file. Returns the file name. */
export function useExportData() {
  return useMutation({
    mutationFn: async ({ fileDate }) => {
      const data = await api('/export');
      const fileName = `untold-story-export-${fileDate}.json`;
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.append(link);
      link.click();
      link.remove();
      // Some browsers start the download after the click returns; give it a moment before revoking.
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      return { fileName, counts: { entries: data.entries.length, letters: data.letters.length } };
    },
  });
}
