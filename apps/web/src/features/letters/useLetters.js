import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api.js';

export const letterKeys = {
  list: ['letters', 'list'],
  detail: (id) => ['letters', 'detail', id],
};

/** Letters without bodies, each with { phase, lockAt, canEdit, canSchedule, canCancel, canDelete, sealed }. */
export function useLetters() {
  return useQuery({
    queryKey: letterKeys.list,
    queryFn: ({ signal }) => api('/letters', { signal }).then((data) => data.items),
  });
}

export function useLetter(id) {
  return useQuery({
    queryKey: letterKeys.detail(id),
    queryFn: ({ signal }) => api(`/letters/${id}`, { signal }),
  });
}

/**
 * Every letter action returns the updated letter; cache it and refresh the list and calendar
 * (scheduled letters show there as markers).
 */
function useLetterAction(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (letter) => {
      if (letter?.id) queryClient.setQueryData(letterKeys.detail(letter.id), letter);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: letterKeys.list });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      queryClient.invalidateQueries({ queryKey: ['home'] });
      queryClient.invalidateQueries({ queryKey: ['progress'] });
    },
  });
}

export const useCreateLetter = () => useLetterAction((body) => api('/letters', { method: 'POST', body }));

export const useSaveLetter = () =>
  useLetterAction(({ id, ...body }) => api(`/letters/${id}`, { method: 'PATCH', body }));

export const useScheduleLetter = () =>
  useLetterAction(({ id, ...body }) => api(`/letters/${id}/schedule`, { method: 'POST', body }));

/** Breaking the seal on a letter whose day has come. The first opening is recorded. */
export const useOpenLetter = () => useLetterAction((id) => api(`/letters/${id}/open`, { method: 'POST' }));

export const useCancelLetter =() => useLetterAction((id) => api(`/letters/${id}/cancel`, { method: 'POST' }));

export function useDeleteLetter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/letters/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => queryClient.removeQueries({ queryKey: letterKeys.detail(id) }),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: letterKeys.list });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      queryClient.invalidateQueries({ queryKey: ['home'] });
      queryClient.invalidateQueries({ queryKey: ['progress'] });
    },
  });
}
