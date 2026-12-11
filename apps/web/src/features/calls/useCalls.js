import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api.js';

const CALLS_KEY = ['calls'];

/** { calls: your own calls, opened: keys of opened chests, limit } */
export function useCalls() {
  return useQuery({ queryKey: CALLS_KEY, queryFn: ({ signal }) => api('/calls', { signal }) });
}

function useCallsAction(mutationFn, onSuccess) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (data, vars) => onSuccess?.(queryClient, data, vars),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CALLS_KEY }),
  });
}

export const useAddCall = () => useCallsAction((body) => api('/calls', { method: 'POST', body }));

export const useRemoveCall = () => useCallsAction((id) => api(`/calls/${id}`, { method: 'DELETE' }));

/** Mark a chest open straight away, so it shows open when the call ends even before the refetch. */
export const useOpenCall = () =>
  useCallsAction(
    (key) => api('/calls/open', { method: 'POST', body: { key } }),
    (queryClient, _data, key) =>
      queryClient.setQueryData(CALLS_KEY, (old) =>
        old && !old.opened.includes(key) ? { ...old, opened: [...old.opened, key] } : old,
      ),
  );

export const useResetCalls = () => useCallsAction(() => api('/calls/reset', { method: 'POST' }));
