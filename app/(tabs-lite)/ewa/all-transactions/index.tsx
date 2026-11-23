import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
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

  // Tab-specific counts (always from base with each filter applied)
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

  const NavBar = (onBack: () => void) => (
    <View style={[S.header, { paddingTop: insets.top + 12 }]}>
      <View style={S.headerRow}>
        <View style={S.headerLeft}>
          <Pressable onPress={onBack} hitSlop={8} style={S.backBtn}>
            <Ionicons name="arrow-back" size={18} color="#fff" />
          </Pressable>
          <View>
            <Text style={S.headerTitle}>All Transactions</Text>
            <Text style={S.headerSub}>
              {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
            </Text>
          </View>
        </View>
        <View style={S.headerIcons}>
          <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/notifications' as any)}><Ionicons name="notifications-outline" size={20} color="#fff" /></Pressable>
          <Pressable hitSlop={8}><Ionicons name="settings-outline" size={20} color="#fff" /></Pressable>
        </View>
      </View>
    </View>
  );

  const StatsAndTabs = (
    <View style={S.statsTabsWrap}>
      {/* stats */}
      <View style={S.statsCard}>
        <View style={S.statCol}>
          <Text style={S.statLbl}>Withdrawn {monthShort}</Text>
          <Text style={S.statVal}>₹{totalWithdrawn.toLocaleString('en-IN')}</Text>
        </View>
        <View style={S.statDivider} />
        <View style={S.statCol}>
          <Text style={S.statLbl}>Requests</Text>
          <Text style={S.statVal}>{totalCount}</Text>
        </View>
        <View style={S.statDivider} />
        <View style={S.statCol}>
          <Text style={S.statLbl}>Recovered on</Text>
          <Text style={S.statPayday}>[{paydayDate}]</Text>
        </View>
      </View>

      {/* tabs */}
      <View style={S.tabsContainer}>
        {TABS.map(({ key, label, danger }) => {
          const active = activeTab === key;
          const n = staticCounts[key];
          return (
            <Pressable key={key} onPress={() => setActiveTab(key)} style={[S.tabPill, active && S.tabPillActive]}>
              <Text style={[S.tabLabel, active && S.tabLabelActive]}>{label}</Text>
              <View style={[
                S.tabBadge,
                active ? S.tabBadgeActive : danger ? S.tabBadgeDanger : null,
              ]}>
                <Text style={[
                  S.tabBadgeText,
                  active ? S.tabBadgeTextActive : danger ? S.tabBadgeTextDanger : null,
                ]}>{n}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  if (selectedTransaction) {
    return (
      <View style={S.screen}>
        <StatusBar barStyle="light-content" backgroundColor="#0b1c4e" />
        <View style={[S.header, { paddingTop: insets.top + 12 }]}>
          <View style={S.headerRow}>
            <View style={S.headerLeft}>
              <Pressable onPress={() => setSelectedTransaction(null)} hitSlop={8} style={S.backBtn}>
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </Pressable>
              <View>
                <Text style={S.headerTitle}>Transaction Detail</Text>
              </View>
            </View>
          </View>
        </View>
        <View style={S.detailBody}>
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
    <View style={S.screen}>
      <StatusBar barStyle="light-content" backgroundColor="#0b1c4e" />
      {NavBar(() => router.back())}

      <ScrollView
        style={S.body}
        contentContainerStyle={S.bodyContent}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {StatsAndTabs}

        {/* transaction rows */}
        <View style={S.listCard}>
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
                  style={[S.row, !isLast && S.rowBorder]}
                  onPress={() => setSelectedTransaction(item)}
                  android_ripple={{ color: '#f1f5f9' }}
                >
                  {/* icon */}
                  <View style={S.iconCircle}>
                    <Ionicons name="arrow-up" size={16} color="#7c3aed" style={{ transform: [{ rotate: '45deg' }] }} />
                  </View>

                  {/* meta */}
                  <View style={S.rowMeta}>
                    <Text style={S.rowTitle} numberOfLines={1}>{title}</Text>
                    <View style={S.rowSub}>
                      <Text style={S.rowDate} numberOfLines={1}>{item.appliedDate}</Text>
                      <View style={S.dot} />
                      <Ionicons name={status.icon} size={11} color={status.color} />
                    </View>
                  </View>

                  {/* amount */}
                  <Text style={S.rowAmount}>₹{item.numericAmount.toLocaleString('en-IN')}</Text>
                </Pressable>
              );
            })
          ) : (
            <View style={S.empty}>
              <Ionicons name="receipt-outline" size={36} color="#cbd5e1" />
              <Text style={S.emptyText}>No transactions found.</Text>
            </View>
          )}
        </View>

        {isLoadingMore && (
          <View style={S.loader}>
            <ActivityIndicator size="small" color="#5f259f" />
          </View>
        )}
        {!hasMore && transactions.length > 0 && (
          <Text style={S.endText}>You've reached the end</Text>
        )}
      </ScrollView>
    </View>
  );
}

const S = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f1f5f9' },

  // Header
  header:      { backgroundColor: '#0b1c4e', paddingHorizontal: 16, paddingBottom: 18 },
  headerRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerLeft:  { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn:     { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  headerSub:   { color: '#93b4d8', fontSize: 11, marginTop: 2 },
  headerIcons: { flexDirection: 'row', gap: 16 },

  // Stats + tabs wrapper
  statsTabsWrap: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 0,
  },

  // Stats card
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0b1c4e',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  statCol:     { flex: 1, alignItems: 'center' },
  statLbl:     { fontSize: 10, color: 'rgba(255,255,255,0.5)', fontWeight: '500', marginBottom: 4, letterSpacing: 0.2 },
  statVal:     { fontSize: 15, color: '#fff', fontWeight: '800' },
  statPayday:  { fontSize: 13, color: '#93c5fd', fontWeight: '700' },
  statDivider: { width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.15)', marginHorizontal: 4 },

  // Tabs
  tabsContainer: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e4e7ee',
    borderRadius: 12,
    marginBottom: 14,
    shadowColor: '#101828',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    paddingHorizontal: 8, paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: 'transparent',
  },
  tabPillActive:        { backgroundColor: '#1f2a5c' },
  tabLabel:             { fontSize: 13, fontWeight: '500', color: '#3a4256' },
  tabLabelActive:       { color: '#fff', fontWeight: '600' },
  tabBadge:             { minWidth: 20, height: 20, borderRadius: 999, backgroundColor: '#eef1f6', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  tabBadgeActive:       { backgroundColor: '#fff' },
  tabBadgeDanger:       { backgroundColor: '#fdecec' },
  tabBadgeText:         { fontSize: 12, fontWeight: '600', color: '#5b6478' },
  tabBadgeTextActive:   { color: '#1f2a5c' },
  tabBadgeTextDanger:   { color: '#d64545' },

  // Body
  body:        { flex: 1, backgroundColor: '#f1f5f9' },
  bodyContent: { paddingBottom: 120 },
  detailBody:  { flex: 1, backgroundColor: '#f8fafc', paddingHorizontal: 14, paddingBottom: 24 },

  // List card
  listCard: {
    marginHorizontal: 14,
    marginTop: 4,
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 16,
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },

  // Rows
  row:       { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#f8fafc' },
  iconCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#f5f3ff',
    borderWidth: 1, borderColor: '#ede9fe',
    alignItems: 'center', justifyContent: 'center',
    marginRight: 12,
  },
  rowMeta:   { flex: 1, marginRight: 10 },
  rowTitle:  { fontSize: 14, fontWeight: '600', color: '#0f172a', marginBottom: 4 },
  rowSub:    { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rowDate:   { fontSize: 12, color: '#94a3b8' },
  dot:       { width: 3, height: 3, borderRadius: 2, backgroundColor: '#cbd5e1' },
  rowAmount: { fontSize: 14, fontWeight: '800', color: '#0f172a' },

  // States
  empty:     { paddingVertical: 36, alignItems: 'center', gap: 10 },
  emptyText: { fontSize: 13, color: '#94a3b8' },
  loader:    { paddingVertical: 16, alignItems: 'center' },
  endText:   { textAlign: 'center', color: '#cbd5e1', fontSize: 11, paddingVertical: 12 },
});
