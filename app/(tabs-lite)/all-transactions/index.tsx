import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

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
} from '../ewa/_utils/ewa-formatters';
// ─── Types ────────────────────────────────────────────────────────────────────

type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'FAILED';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function hasDataObject(value: unknown) {
  return Boolean(value && typeof value === 'object' && Object.keys(value as Record<string, unknown>).length > 0);
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AllTransactionsScreen() {
  const router = useRouter();

  // UI state
  const [transactions, setTransactions] = useState<WithdrawalTransaction[]>([]);
  const [selectedTransaction, setSelectedTransaction] = useState<WithdrawalTransaction | null>(null);
  const [activeTab, setActiveTab] = useState<StatusFilter>('ALL');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const pageSize = 20;

  // Reset pagination when tab changes
  useEffect(() => {
    setCurrentPage(1);
    setTransactions([]);
    setTotalCount(0);
  }, [activeTab]);

  const getStatusInfo = (rawState?: unknown) => {
    const state = normalizeWorkflowState(rawState);
    switch (state) {
      case 'APPROVED':
      case 'SUCCESS':
      case 'COMPLETED':
        return {
          label: 'Successful',
          icon: 'checkmark-circle' as const,
          color: '#16a34a',
        };
      case 'FAILED':
        return {
          label: 'Failed',
          icon: 'close-circle' as const,
          color: '#dc2626',
        };
      case 'REJECTED':
        return {
          label: 'Rejected',
          icon: 'close-circle' as const,
          color: '#dc2626',
        };
      case 'CANCELLED':
      case 'CANCEL':
        return {
          label: 'Cancelled',
          icon: 'close-circle' as const,
          color: '#64748b',
        };
      case 'PENDING':
      case 'INITIATED':
      default:
        return {
          label: 'Pending',
          icon: 'time' as const,
          color: '#d97706',
        };
    }
  };

  // ── Collection name – mirrors web component logic ───────────────────────────
  // PENDING / FAILED  → source collection  (EWA_withdrawal_application)
  // APPROVED / REJECTED / CANCELLED → transaction collection (EWA_withdrawal_application_transaction)
  const collectionName = useMemo(() => {
    if (activeTab === 'PENDING' || activeTab === 'FAILED' || activeTab === 'ALL') {
      return 'EWA_withdrawal_application';
    }
    // APPROVED, REJECTED, CANCELLED
    return 'EWA_withdrawal_application';
  }, [activeTab]);

  // ── Build request data – mirrors buildRequestData in web component ──────────
  const buildRequestData = useMemo(() => {
    const base: any[] = [
      { field: 'createdOn', value: '', operator: 'desc' },
    ];

    // APPROVED: filter by approvedBy (matches web pattern)
    if (activeTab === 'PENDING') {
      base.push({ field: 'workflowState', value: ["APPROVED", "REJECTED", "CANCELLED", "FAILED"], operator: 'nin' });
    }

    // PENDING: no extra workflowState filter — backend treats no-filter as pending queue
    // (matches web: workflowState filter is commented out for pending)

    // APPROVED: filter by approvedBy (matches web pattern)
    if (activeTab === 'APPROVED') {
      base.push({ field: 'workflowState', value: "APPROVED", operator: 'eq' });
    }

    // FAILED: filter by workflowState FAILED
    if (activeTab === 'FAILED') {
      base.push({ field: 'workflowState', value: 'FAILED', operator: 'eq' });
    }

    

    // REJECTED: filter by rejectedBy
    // if (activeTab === 'REJECTED') {
    //   base.push({ field: 'rejectedBy', value: employeeId, operator: 'eq' });
    // }

    // CANCELLED: filter by cancelledBy
    // if (activeTab === 'CANCELLED') {
    //   base.push({ field: 'cancelledBy', value: employeeId, operator: 'eq' });
    // }

    return base;
  }, [activeTab]);

  // Derived pagination offset
  const offset = useMemo(() => (currentPage - 1) * pageSize, [currentPage]);
  const totalPages = Math.ceil(totalCount / pageSize);
  const hasMore = currentPage < totalPages;

  // ── Count API ───────────────────────────────────────────────────────────────
  useGetRequest<number>({
    url: `${collectionName}/count`,
    method: 'POST',
    data: buildRequestData,
    enabled: true,
    dependencies: [collectionName, JSON.stringify(buildRequestData)],
    onSuccess: (data) => {
      setTotalCount(typeof data === 'number' && Number.isFinite(data) ? data : 0);
    },
    onError: () => setTotalCount(0),
  });

  // ── Search / list API ───────────────────────────────────────────────────────
  const { refetch: refetchTransactions } = useGetRequest<any[]>({
    url: `${collectionName}/search?offset=${offset}&limit=${pageSize}`,
    method: 'POST',
    data: buildRequestData,
    enabled: true,
    dependencies: [collectionName, JSON.stringify(buildRequestData), offset],
    onSuccess: (data) => {
      if (!Array.isArray(data)) {
        if (currentPage === 1) setTransactions([]);
        setIsLoadingMore(false);
        return;
      }

      const mapped: WithdrawalTransaction[] = data
        .filter((item) => hasDataObject(item))
        .map((item, index) => ({
          id: String(item._id ?? item.id ?? `withdrawal-${offset + index}`),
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
        const existing = new Set(prev.map((t) => t.id));
        return [...prev, ...mapped.filter((t) => !existing.has(t.id))];
      });

      setIsLoadingMore(false);
    },
    onError: () => {
      if (currentPage === 1) setTransactions([]);
      setIsLoadingMore(false);
    },
  });

  // ── Status-specific counts for summary badges ───────────────────────────────
  // These always query the source collection so counts are consistent
  const { data: approvedCount } = useGetRequest<number>({
    url: `EWA_withdrawal_application/count`,
    method: 'POST',
    data: [...buildRequestData],
    enabled: true,
    dependencies: [],
  });

  const { data: rejectedCount } = useGetRequest<number>({
    url: `EWA_withdrawal_application/count`,
    method: 'POST',
    data: [...buildRequestData],
    enabled: true,
    dependencies: [],
  });

  const { data: cancelledCount } = useGetRequest<number>({
    url: `EWA_withdrawal_application/count`,
    method: 'POST',
    data: [...buildRequestData],
    enabled: true,
    dependencies: [],
  });

  // ── Pagination handlers ─────────────────────────────────────────────────────
  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    setCurrentPage((prev) => prev + 1);
  };

  const handleScroll = (event: any) => {
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
    const isNearBottom = contentOffset.y + layoutMeasurement.height >= contentSize.height - 120;
    if (isNearBottom) handleLoadMore();
  };

  // ── Tab definitions ─────────────────────────────────────────────────────────
  const TABS: { key: StatusFilter; label: string }[] = [
    { key: 'ALL', label: 'All' },
    { key: 'PENDING', label: 'Pending' },
    { key: 'APPROVED', label: 'Approved' },
    // { key: 'REJECTED', label: 'Rejected' },
    // { key: 'CANCELLED', label: 'Cancelled' },
    { key: 'FAILED', label: 'Failed' },
  ];

  // Badge counts per tab
  const tabBadge: Partial<Record<StatusFilter, number>> = {
    APPROVED: typeof approvedCount === 'number' ? approvedCount : 0,
    REJECTED: typeof rejectedCount === 'number' ? rejectedCount : 0,
    CANCELLED: typeof cancelledCount === 'number' ? cancelledCount : 0,
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <View style={styles.screen}>
      {selectedTransaction ? (
        // Detail / status view
        <View style={styles.statusScreen}>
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
      ) : (
        <>
          {/* ── Header ── */}
          <View style={styles.header}>
            <View style={styles.topRow}>
              <View style={styles.leftGroup}>
                <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backButton}>
                  <Ionicons name="arrow-back" size={18} color="#fff" />
                </Pressable>
                <Text style={styles.title}>All Transactions</Text>
              </View>
            </View>

            {/* ── Tab bar (inside header for dark bg) ── */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabRow}
              style={styles.tabScroll}>
              {TABS.map(({ key, label }) => {
                const active = activeTab === key;
                const badge = tabBadge[key];
                return (
                  <Pressable
                    key={key}
                    onPress={() => setActiveTab(key)}
                    style={[styles.tab, active && styles.tabActive]}>
                    <Text style={[styles.tabText, active && styles.tabTextActive]}>{label}</Text>
                    {badge !== undefined && badge > 0 ? (
                      <View style={[styles.tabBadge, active && styles.tabBadgeActive]}>
                        <Text style={[styles.tabBadgeText, active && styles.tabBadgeTextActive]}>
                          {badge > 99 ? '99+' : badge}
                        </Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* ── Sheet ── */}
          <ScrollView
            style={styles.sheet}
            contentContainerStyle={styles.sheetContent}
            showsVerticalScrollIndicator={false}
            onScroll={handleScroll}
            scrollEventThrottle={16}>

            {/* Summary card */}
            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>
                {activeTab === 'ALL' ? 'Transaction History' : `${activeTab.charAt(0) + activeTab.slice(1).toLowerCase()} Transactions`}
              </Text>
              <Text style={styles.summaryText}>
                {activeTab === 'PENDING' && 'Transactions awaiting approval from the approver.'}
                {activeTab === 'APPROVED' && 'Transactions that have been approved.'}
                {/* {activeTab === 'REJECTED' && 'Transactions that were rejected.'}
                {activeTab === 'CANCELLED' && 'Transactions that were cancelled.'} */}
                {activeTab === 'FAILED' && 'Transactions that failed during processing.'}
                {activeTab === 'ALL' && 'Showing all transaction details without filter.'}
              </Text>
            </View>

            {/* Transaction list panel */}
            <View style={styles.panel}>
              <View style={styles.panelHead}>
                <View style={styles.panelTitleRow}>
                  <Text style={styles.panelTitle}>Transactions</Text>
                  <View style={styles.badgeWrap}>
                    <Text style={styles.badgeCount}>{totalCount}</Text>
                  </View>
                </View>
              </View>

              {transactions.length > 0 ? (
                transactions.map((item, index) => {
                  const status = getStatusInfo(item.workflowState);
                  const isLast = index === transactions.length - 1;
                  const displayTitle = (!item.reference || isMongoIdOrUuid(item.reference))
                    ? (item.reason?.trim() ? item.reason.trim() : 'Withdrawal to Bank')
                    : item.reference;

                  return (
                    <Pressable
                      key={item.id}
                      style={[styles.txRow, !isLast && styles.txRowBorder]}
                      onPress={() => setSelectedTransaction(item)}
                      android_ripple={{ color: '#f8fafc' }}>
                      {/* PhonePe Debit avatar */}
                      <View style={styles.avatar}>
                        <Ionicons
                          name="arrow-up"
                          size={19}
                          color="#5f259f"
                          style={{ transform: [{ rotate: '45deg' }] }}
                        />
                      </View>

                      {/* Title & Timestamp */}
                      <View style={styles.txMeta}>
                        <Text style={styles.txTitle} numberOfLines={1}>
                          {displayTitle}
                        </Text>
                        <Text style={styles.txDate} numberOfLines={1}>
                          {item.appliedDate}
                        </Text>
                      </View>

                      {/* Amount & PhonePe Status */}
                      <View style={styles.txRight}>
                        <Text style={styles.txAmount} numberOfLines={1}>
                          {item.amount}
                        </Text>
                        <View style={styles.statusRow}>
                          <Ionicons name={status.icon} size={12} color={status.color} />
                          <Text style={[styles.statusText, { color: status.color }]}>
                            {status.label}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })
              ) : (
                <View style={styles.emptyWrap}>
                  <Ionicons name="receipt-outline" size={32} color="#cbd5e1" />
                  <Text style={styles.emptyStateText}>No records found for the selected tab.</Text>
                </View>
              )}
            </View>

            {/* Load more indicator */}
            {isLoadingMore ? (
              <View style={styles.loaderWrap}>
                <ActivityIndicator size="small" color="#2563eb" />
                <Text style={styles.loaderText}>Loading more...</Text>
              </View>
            ) : null}

            {!hasMore && transactions.length > 0 ? (
              <Text style={styles.endText}>No more records.</Text>
            ) : null}
          </ScrollView>
        </>
      )}
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0a1c63' },
  statusScreen: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 14,
    paddingTop: 58,
    paddingBottom: 24,
  },

  // Header
  header: { paddingTop: 58, paddingHorizontal: 16, paddingBottom: 0 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  leftGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  title: { color: '#fff', fontSize: 19, fontWeight: '800' },

  // Tab bar
  tabScroll: { marginBottom: 0 },
  tabRow: { paddingHorizontal: 0, gap: 6, paddingBottom: 0 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  tabActive: {
    backgroundColor: '#f8fafc',
  },
  tabText: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.7)' },
  tabTextActive: { color: '#0a1c63' },
  tabBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabBadgeActive: { backgroundColor: '#0a1c63' },
  tabBadgeText: { fontSize: 9, fontWeight: '800', color: '#fff' },
  tabBadgeTextActive: { color: '#fff' },

  // Sheet
  sheet: { flex: 1, backgroundColor: '#f8fafc', borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  sheetContent: { padding: 14, gap: 12, paddingBottom: 120 },

  // Summary card
  summaryCard: {
    backgroundColor: '#eef2ff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#c7d2fe',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  summaryTitle: { fontSize: 14, fontWeight: '800', color: '#1e3a8a' },
  summaryText: { marginTop: 2, fontSize: 12, color: '#334155', lineHeight: 17 },

  panel: {
    backgroundColor: '#fff',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 6,
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  panelHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  panelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  panelTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  badgeWrap: {
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  badgeCount: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
  },
  txRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#f5f3ff',
    borderWidth: 1,
    borderColor: '#ede9fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  txMeta: {
    flex: 1,
    marginRight: 10,
    justifyContent: 'center',
  },
  txTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
    letterSpacing: -0.2,
    marginBottom: 3,
  },
  txDate: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '400',
  },
  txRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 3,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  emptyWrap: {
    paddingVertical: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyStateText: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
  },

  // Loader / end text
  loaderWrap: { paddingVertical: 8, alignItems: 'center', justifyContent: 'center', gap: 6 },
  loaderText: { fontSize: 11, color: '#64748b' },
  endText: { textAlign: 'center', color: '#94a3b8', fontSize: 11, paddingVertical: 6 },
});