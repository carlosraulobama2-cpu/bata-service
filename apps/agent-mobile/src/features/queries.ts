import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { endpoints, Period } from '../api/endpoints';
import type { TransactionType } from '../api/types';

/** Profile, agent status and float (one call: the float comes with /me). */
export const useMe = () => useQuery({ queryKey: ['me'], queryFn: endpoints.me, staleTime: 15_000 });
export const useLimits = () => useQuery({ queryKey: ['limits'], queryFn: endpoints.limits, staleTime: 30_000 });
/** Only for an active agent: anyone else gets agent_not_active from the API. */
export const useToday = (enabled = true) =>
  useQuery({ queryKey: ['transactions', 'today', 'recent'], queryFn: () => endpoints.transactions({ period: 'today', limit: 5 }), staleTime: 15_000, enabled });

export const useTransactionList = (period: Period, type?: TransactionType) =>
  useInfiniteQuery({
    queryKey: ['transactions', period, 'list', type ?? 'all'],
    queryFn: ({ pageParam }) => endpoints.transactions({ period, type, offset: pageParam, limit: 20 }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.next_offset ?? undefined
  });

export const useTransaction = (id: string) => useQuery({ queryKey: ['transaction', id], queryFn: () => endpoints.transaction(id).then((r) => r.transaction) });

export const useCommissionSummary = () => useQuery({ queryKey: ['commissions', 'summary'], queryFn: endpoints.commissionSummary, staleTime: 30_000 });
/** Latest operations of the month: each one shows what the agent earned on it. */
export const useCommissionLines = () =>
  useInfiniteQuery({
    queryKey: ['transactions', 'this_month', 'commissions'],
    queryFn: ({ pageParam }) => endpoints.transactions({ period: 'this_month', offset: pageParam, limit: 20 }),
    initialPageParam: 0,
    getNextPageParam: (last) => last.next_offset ?? undefined
  });

/** Conversations with customers; the count of unread ones goes on the home screen. Refreshed every 30 s while the app is open. */
export const useChats = (enabled = true) => useQuery({ queryKey: ['chats'], queryFn: endpoints.chats, refetchInterval: 30_000, staleTime: 10_000, enabled });
/** One conversation: refreshed every 10 s while it is open, so the customer's messages arrive. */
export const useChat = (id: string) => useQuery({ queryKey: ['chat', id], queryFn: () => endpoints.chat(id), refetchInterval: 10_000 });

/** Bell badge: refreshed every minute while the app is open. */
export const useUnreadCount = () => useQuery({ queryKey: ['notifications', 'unread'], queryFn: endpoints.unreadCount, refetchInterval: 60_000, staleTime: 15_000 });
export const useNotifications = () =>
  useInfiniteQuery({
    queryKey: ['notifications', 'list'],
    queryFn: ({ pageParam }) => endpoints.notifications(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => last.next_offset ?? undefined
  });
