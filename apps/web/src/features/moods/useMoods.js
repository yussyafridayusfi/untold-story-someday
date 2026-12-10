import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api.js';

export const MOODS_KEY = ['moods'];

/** All moods, archived included, in the user's order: { id, name, emoji, color, isDefault, isArchived, sortOrder, entryCount }. */
export function useMoods() {
  return useQuery({
    queryKey: MOODS_KEY,
    queryFn: ({ signal }) => api('/moods', { signal }).then((data) => data.items),
    staleTime: 60_000,
  });
}

// Mood names and colors appear on entries too, so any change refreshes both.
function useMoodMutation(mutationFn, options = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    ...options,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: MOODS_KEY });
      queryClient.invalidateQueries({ queryKey: ['entries'] });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      queryClient.invalidateQueries({ queryKey: ['home'] });
      queryClient.invalidateQueries({ queryKey: ['progress'] });
    },
  });
}

export const useCreateMood = () => useMoodMutation((body) => api('/moods', { method: 'POST', body }));

export const useUpdateMood = () =>
  useMoodMutation(({ id, ...changes }) => api(`/moods/${id}`, { method: 'PATCH', body: changes }));

/** Save a new order. The list moves at once; on failure it snaps back when the moods reload. */
export function useReorderMoods() {
  const queryClient = useQueryClient();
  return useMoodMutation((ids) => api('/moods/order', { method: 'PUT', body: { ids } }), {
    onMutate: async (ids) => {
      await queryClient.cancelQueries({ queryKey: MOODS_KEY });
      queryClient.setQueryData(MOODS_KEY, (moods) => {
        if (!moods) return moods;
        const position = new Map(ids.map((id, index) => [id, index]));
        return [...moods]
          .map((mood) => ({ ...mood, sortOrder: position.get(mood.id) ?? mood.sortOrder }))
          .sort((a, b) => a.sortOrder - b.sortOrder);
      });
    },
  });
}
