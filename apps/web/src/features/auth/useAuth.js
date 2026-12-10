import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api.js';
import { rememberEmail } from './rememberedEmail.js';
import { markSessionEnded } from './session.js';

export const ME_KEY = ['me'];

/**
 * Switch the cached account: drop every other query (so no data from a previous account lingers)
 * and set `me`. Not a full cache clear, which would detach the mounted `me` observer.
 */
export function setAccount(queryClient, me) {
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ME_KEY[0] });
  queryClient.setQueryData(ME_KEY, me);
}

/** data: { user, settings, session } when signed in, null when signed out. */
export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        return await api('/auth/me');
      } catch (err) {
        if (err.status === 401) return null;
        throw err;
      }
    },
    staleTime: Infinity,
    retry: false,
  });
}

function useAuthMutation(path) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { auth: true },
    mutationFn: (body) => api(path, { method: 'POST', body }),
    onSuccess: (data) => {
      markSessionEnded(null);
      rememberEmail(data.user?.email);
      setAccount(queryClient, data);
    },
  });
}

export const useLogin = () => useAuthMutation('/auth/login');
export const useRegister = () => useAuthMutation('/auth/register');

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { auth: true },
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    onSettled: () => {
      markSessionEnded(null);
      setAccount(queryClient, null);
    },
  });
}
