import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedSuccessState } from '@/components/ui/animated-success-state';
import { useGetRequest } from '@/hooks/api/useGetRequest';
import {
  formatAppliedDate,
  formatCurrency,
  isMongoIdOrUuid,
  normalizeWorkflowState,
  parseNumericValue,
  resolveTransactionTitle,
  type WithdrawalTransaction,
} from '../_utils/ewa-formatters';

type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'FAILED';

function hasDataObject(value: unknown) {
  return Boolean(value && typeof value === 'object' && Object.keys(value as Record<string, unknown>).length > 0);
}

const TABS: { key: StatusFilter; label: string; danger?: boolean }[] = [
  { key: 'ALL',      label: 'All'      },
  { key: 'APPROVED', label: 'Credited' },
  { key: 'PENDING',  label: 'Pending'  },
  { key: 'FAILED',   label: 'Failed',  danger: true },
];

function getStatusInfo(rawState?: unknown) {
  const state = normalizeWorkflowState(rawState);
  switch (state) {
    case 'APPROVED':
    case 'SUCCESS':
    case 'COMPLETED':
      return { icon: 'checkmark-circle' as const, color: '#16a34a' };
    case 'FAILED':
    case 'REJECTED':
      return { icon: 'close-circle' as const, color: '#dc2626' };
    case 'CANCELLED':
    case 'CANCEL':
      return { icon: 'close-circle' as const, color: '#64748b' };
    default:
      return { icon: 'time' as const, color: '#d97706' };
  }
}

export default function AllTransactionsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [transactions, setTransactions] = useState<WithdrawalTransaction[]>([]);
  const [selectedTransaction, setSelectedTransaction] = useState<WithdrawalTransaction | null>(null);
  const [activeTab, setActiveTab] = useState<StatusFilter>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const pageSize = 20;

  useEffect(() => {
    setCurrentPage(1);
    setTransactions([]);
    setTotalCount(0);
  }, [activeTab]);

  const buildRequestData = useMemo(() => {
    const base: any[] = [{ field: 'createdOn', value: '', operator: 'desc' }];
    if (activeTab === 'PENDING') {
      base.push({ field: 'workflowState', value: ['APPROVED', 'REJECTED', 'CANCELLED', 'FAILED'], operator: 'nin' });
    } else if (activeTab === 'APPROVED') {
      base.push({ field: 'workflowState', value: 'APPROVED', operator: 'eq' });
    } else if (activeTab === 'FAILED') {
      base.push({ field: 'workflowState', value: 'FAILED', operator: 'eq' });
    }
    return base;
  }, [activeTab]);

  const offset = useMemo(() => (currentPage - 1) * pageSize, [currentPage]);
  const totalPages = Math.ceil(totalCount / pageSize);
  const hasMore = currentPage < totalPages;

  useGetRequest<number>({
    url: `EWA_withdrawal_application/count`,
    method: 'POST',
    data: buildRequestData,
    enabled: true,
    dependencies: [JSON.stringify(buildRequestData)],
    onSuccess: (data) => setTotalCount(typeof data === 'number' && Number.isFinite(data) ? data : 0),
    onError: () => setTotalCount(0),
  });

  useGetRequest<any[]>({
    url: `EWA_withdrawal_application/search?offset=${offset}&limit=${pageSize}`,
    method: 'POST',
    data: buildRequestData,
    enabled: true,
    dependencies: [JSON.stringify(buildRequestData), offset],
    onSuccess: (data) => {
      if (!Array.isArray(data)) { if (currentPage === 1) setTransactions([]); setIsLoadingMore(false); return; }
      const mapped: WithdrawalTransaction[] = data
        .filter(hasDataObject)
        .map((item, i) => ({
          id: String(item._id ?? item.id ?? `t-${offset + i}`),
          reference: resolveTransactionTitle(item),
          appliedDate: formatAppliedDate(item.createdOn ?? item.date ?? item.createdAt ?? item.applyDate),
          amount: formatCurrency(item.amount),
          numericAmount: parseNumericValue(item.amount),
          createdAt: String(item.createdOn ?? item.date ?? item.createdAt ?? item.applyDate ?? ''),
          workflowState: item.workflowState,
          reason: typeof item.reason === 'string' ? item.reason : undefined,
        }));
      setTransactions((prev) => {
        if (currentPage === 1) return mapped;
        const seen = new Set(prev.map((t) => t.id));
        return [...prev, ...mapped.filter((t) => !seen.has(t.id))];
      });
      setIsLoadingMore(false);
    },
    onError: () => { if (currentPage === 1) setTransactions([]); setIsLoadingMore(false); },
  });

  const creditedFilter = useMemo(() => [{ field: 'createdOn', value: '', operator: 'desc' }, { field: 'workflowState', value: 'APPROVED', operator: 'eq' }], []);
  const pendingFilter  = useMemo(() => [{ field: 'createdOn', value: '', operator: 'desc' }, { field: 'workflowState', value: ['APPROVED','REJECTED','CANCELLED','FAILED'], operator: 'nin' }], []);
  const failedFilter   = useMemo(() => [{ field: 'createdOn', value: '', operator: 'desc' }, { field: 'workflowState', value: 'FAILED', operator: 'eq' }], []);

  const { data: creditedCount } = useGetRequest<number>({ url: 'EWA_withdrawal_application/count', method: 'POST', data: creditedFilter, enabled: true, dependencies: [] });
  const { data: pendingCount }  = useGetRequest<number>({ url: 'EWA_withdrawal_application/count', method: 'POST', data: pendingFilter,  enabled: true, dependencies: [] });
  const { data: failedCount }   = useGetRequest<number>({ url: 'EWA_withdrawal_application/count', method: 'POST', data: failedFilter,   enabled: true, dependencies: [] });

  const staticCounts: Record<StatusFilter, number> = {
    ALL:      totalCount,
    APPROVED: typeof creditedCount === 'number' ? creditedCount : 0,
    PENDING:  typeof pendingCount  === 'number' ? pendingCount  : 0,
    FAILED:   typeof failedCount   === 'number' ? failedCount   : 0,
  };

  const handleScroll = (e: any) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 120 && !isLoadingMore && hasMore) {
      setIsLoadingMore(true);
      setCurrentPage((p) => p + 1);
    }
  };

  const totalWithdrawn = transactions.reduce((s, t) => s + t.numericAmount, 0);
  const monthShort = new Date().toLocaleString('en-IN', { month: 'short' });
  const paydayDate = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)
    .toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  const NavBar = (onBack: () => void, subtitle?: string) => (
    <View className="bg-[#0b1c4e] px-4 pb-[18px]" style={{ paddingTop: insets.top + 12 }}>
      <View className="flex-row justify-between items-center">
        <View className="flex-row items-center gap-3">
          <Pressable onPress={onBack} hitSlop={8} className="w-8 h-8 rounded-full bg-white/[0.12] items-center justify-center">
            <Ionicons name="arrow-back" size={18} color="#fff" />
          </Pressable>
          <View>
            <Text className="text-white text-[17px] font-bold">{subtitle ?? 'All Transactions'}</Text>
            {!subtitle && (
              <Text className="text-[#93b4d8] text-[11px] mt-[2px]">
                {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
              </Text>
            )}
          </View>
        </View>
        {!subtitle && (
          <View className="flex-row gap-4">
            <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/notifications' as any)}>
              <Ionicons name="notifications-outline" size={20} color="#fff" />
            </Pressable>
            <Pressable hitSlop={8}>
              <Ionicons name="settings-outline" size={20} color="#fff" />
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );

  const StatsAndTabs = (
    <View className="bg-[#f1f5f9] px-4 pt-4">
      {/* stats */}
      <View className="flex-row items-center bg-[#0b1c4e] rounded-[14px] py-3 px-4 mb-[14px]">
        <View className="flex-1 items-center">
          <Text className="text-[10px] text-white/50 font-medium mb-1 tracking-[0.2px]">Withdrawn {monthShort}</Text>
          <Text className="text-[15px] text-white font-extrabold">₹{totalWithdrawn.toLocaleString('en-IN')}</Text>
        </View>
        <View className="w-px h-[30px] bg-white/[0.15] mx-1" />
        <View className="flex-1 items-center">
          <Text className="text-[10px] text-white/50 font-medium mb-1 tracking-[0.2px]">Requests</Text>
          <Text className="text-[15px] text-white font-extrabold">{totalCount}</Text>
        </View>
        <View className="w-px h-[30px] bg-white/[0.15] mx-1" />
        <View className="flex-1 items-center">
          <Text className="text-[10px] text-white/50 font-medium mb-1 tracking-[0.2px]">Recovered on</Text>
          <Text className="text-[13px] text-[#93c5fd] font-bold">[{paydayDate}]</Text>
        </View>
      </View>

      {/* tabs */}
      <View className="flex-row gap-1 p-1 bg-white border border-[#e4e7ee] rounded-xl mb-[14px] elevation-1 shadow-sm shadow-black/[0.04]">
        {TABS.map(({ key, label, danger }) => {
          const active = activeTab === key;
          const n = staticCounts[key];
          return (
            <Pressable
              key={key}
              onPress={() => setActiveTab(key)}
              className={`flex-1 flex-row items-center justify-center gap-[5px] px-2 py-[5px] rounded-[9px] ${active ? 'bg-[#1f2a5c]' : 'bg-transparent'}`}
            >
              <Text className={`text-[13px] ${active ? 'text-white font-semibold' : 'text-[#3a4256] font-medium'}`}>{label}</Text>
              <View className={`min-w-5 h-5 rounded-full items-center justify-center px-[5px] ${
                active ? 'bg-white' : danger ? 'bg-[#fdecec]' : 'bg-[#eef1f6]'
              }`}>
                <Text className={`text-[12px] font-semibold ${
                  active ? 'text-[#1f2a5c]' : danger ? 'text-[#d64545]' : 'text-[#5b6478]'
                }`}>{n}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  if (selectedTransaction) {
    return (
      <View className="flex-1 bg-[#f1f5f9]">
        <StatusBar barStyle="light-content" backgroundColor="#0b1c4e" />
        {NavBar(() => setSelectedTransaction(null), 'Transaction Detail')}
        <View className="flex-1 bg-[#f8fafc] px-[14px] pb-6">
          <AnimatedSuccessState
            title="Request Status"
            message="This is the saved withdrawal request status for your selected transaction."
            id={selectedTransaction.id}
            amountLabel="Amount"
            amountValue={selectedTransaction.amount}
            balanceLabel="Available Balance"
            balanceValue="-"
            employeeLabel="Employee ID"
            employeeValue="-"
            reasonLabel="Applied Date"
            reasonValue={selectedTransaction.appliedDate}
            workflowState={selectedTransaction.workflowState}
            buttonLabel="Back to All Transactions"
            onPressButton={() => setSelectedTransaction(null)}
          />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#f1f5f9]">
      <StatusBar barStyle="light-content" backgroundColor="#0b1c4e" />
      {NavBar(() => router.back())}

      <ScrollView
        className="flex-1 bg-[#f1f5f9]"
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {StatsAndTabs}

        {/* transaction rows */}
        <View className="mx-[14px] mt-1 bg-white rounded-2xl px-4 overflow-hidden elevation-2 shadow-sm shadow-black/[0.05]">
          {transactions.length > 0 ? (
            transactions.map((item, idx) => {
              const status = getStatusInfo(item.workflowState);
              const isLast = idx === transactions.length - 1;
              const title = (!item.reference || isMongoIdOrUuid(item.reference))
                ? (item.reason?.trim() || 'Withdrawal to Bank')
                : item.reference;

              return (
                <Pressable
                  key={item.id}
                  className={`flex-row items-center py-[14px]${!isLast ? ' border-b border-[#f8fafc]' : ''}`}
                  onPress={() => setSelectedTransaction(item)}
                  android_ripple={{ color: '#f1f5f9' }}
                >
                  {/* icon */}
                  <View className="w-10 h-10 rounded-full bg-[#f5f3ff] border border-[#ede9fe] items-center justify-center mr-3">
                    <View className="rotate-45">
                      <Ionicons name="arrow-up" size={16} color="#7c3aed" />
                    </View>
                  </View>

                  {/* meta */}
                  <View className="flex-1 mr-[10px]">
                    <Text className="text-[14px] font-semibold text-[#0f172a] mb-1" numberOfLines={1}>{title}</Text>
                    <View className="flex-row items-center gap-[5px]">
                      <Text className="text-[12px] text-[#94a3b8]" numberOfLines={1}>{item.appliedDate}</Text>
                      <View className="w-[3px] h-[3px] rounded-full bg-[#cbd5e1]" />
                      <Ionicons name={status.icon} size={11} color={status.color} />
                    </View>
                  </View>

                  {/* amount */}
                  <Text className="text-[14px] font-extrabold text-[#0f172a]">₹{item.numericAmount.toLocaleString('en-IN')}</Text>
                </Pressable>
              );
            })
          ) : (
            <View className="py-9 items-center gap-[10px]">
              <Ionicons name="receipt-outline" size={36} color="#cbd5e1" />
              <Text className="text-[13px] text-[#94a3b8]">No transactions found.</Text>
            </View>
          )}
        </View>

        {isLoadingMore && (
          <View className="py-4 items-center">
            <ActivityIndicator size="small" color="#5f259f" />
          </View>
        )}
        {!hasMore && transactions.length > 0 && (
          <Text className="text-center text-[#cbd5e1] text-[11px] py-3">You've reached the end</Text>
        )}
      </ScrollView>
    </View>
  );
}
