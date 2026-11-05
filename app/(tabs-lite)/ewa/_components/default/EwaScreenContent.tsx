import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedSuccessState } from '@/components/ui/animated-success-state';
import { useGetRequest } from '@/hooks/api/useGetRequest';
import { getBffUserProfile } from '@/hooks/auth/bff-session';

import {
  formatAppliedDate,
  formatCurrency,
  hasDataObject,
  parseNumericValue,
  resolveTransactionTitle,
  type WithdrawalTransaction,
} from '../../_utils/ewa-formatters';
import { EwaActionsBar } from './_components/EwaActionsBar';
import { EwaHeroCard } from './_components/EwaHeroCard';
import { EwaMoreForYou } from './_components/EwaMoreForYou';
import { EwaSyncGate } from './_components/EwaSyncGate';
import { EwaTransactionList } from './_components/EwaTransactionList';
import { EwaWithdrawalChart } from './_components/EwaWithdrawalChart';

export function EwaScreenContent() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [employeeId, setEmployeeId] = useState('');
  const [tenantCode, setTenantCode] = useState('');
  const [ewaSummary, setEwaSummary] = useState<Record<string, any> | null>(null);
  const [transactions, setTransactions] = useState<WithdrawalTransaction[]>([]);
  const [selectedTransaction, setSelectedTransaction] = useState<WithdrawalTransaction | null>(null);
  const [transactionsVisibleCount, setTransactionsVisibleCount] = useState(15);

  useEffect(() => {
    const run = async () => {
      const profile = await getBffUserProfile();
      if (!profile) return;
      setEmployeeId(profile.username);
      setTenantCode(profile.tenantCode);
    };
    void run();
  }, []);

  useFocusEffect(
    useCallback(() => {
      setSelectedTransaction(null);
      if (employeeId && tenantCode) {
        refetchSummary();
        refetchTransactions();
      }
    }, [employeeId, tenantCode])
  );

  const currentMonthNumber = useMemo(() => new Date().getMonth() + 1, []);
  const currentYearNumber  = useMemo(() => new Date().getFullYear(), []);

  const { refetch: refetchSummary } = useGetRequest<any[]>({
    url: 'EWA_allowed_withdrawl/search',
    method: 'POST',
    data: [
      { field: 'employeeID', value: employeeId,         operator: 'eq' },
      { field: 'tenantCode', value: tenantCode,         operator: 'eq' },
      { field: 'month',      value: currentMonthNumber, operator: 'eq' },
      { field: 'year',       value: currentYearNumber,  operator: 'eq' },
    ],
    enabled: Boolean(employeeId && tenantCode),
    dependencies: [employeeId, tenantCode],
    onSuccess: (data) => {
      if (Array.isArray(data) && data.length > 0 && hasDataObject(data[0])) {
        setEwaSummary(data[0] as Record<string, any>);
      } else {
        setEwaSummary(null);
      }
    },
    onError: () => setEwaSummary(null),
  });

  const { refetch: refetchTransactions } = useGetRequest<any[]>({
    url: 'EWA_withdrawal_application/search',
    method: 'POST',
    data: [
      { field: 'employeeID', value: employeeId, operator: 'eq'   },
      { field: 'tenantCode', value: tenantCode, operator: 'eq'   },
      { field: 'createdOn',  value: tenantCode, operator: 'desc' },
    ],
    enabled: Boolean(employeeId && tenantCode),
    dependencies: [employeeId, tenantCode],
    onSuccess: (data) => {
      if (!Array.isArray(data) || data.length === 0) { setTransactions([]); return; }
      const validItems = data.filter((item) => hasDataObject(item));
      if (validItems.length === 0) { setTransactions([]); return; }

      const now = new Date();
      const mapped = validItems
        .filter((item) => {
          const rawDate = item.createdOn ?? item.date ?? item.createdAt ?? item.applyDate;
          const d = new Date(String(rawDate ?? ''));
          if (Number.isNaN(d.getTime())) return false;
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        })
        .map((item, index) => ({
          id:            String(item._id ?? item.id ?? `withdrawal-${index}`),
          reference:     resolveTransactionTitle(item),
          appliedDate:   formatAppliedDate(item.createdOn ?? item.date ?? item.createdAt ?? item.applyDate),
          amount:        formatCurrency(item.amount),
          numericAmount: parseNumericValue(item.amount),
          createdAt:     String(item.createdOn ?? item.date ?? item.createdAt ?? item.applyDate ?? ''),
          workflowState: item.workflowState,
          reason:        typeof item.reason === 'string' ? item.reason : undefined,
        }));

      setTransactions(mapped);
      setTransactionsVisibleCount(15);
    },
    onError: () => { setTransactions([]); setTransactionsVisibleCount(15); },
  });

  const availableBalance = useMemo(() => formatCurrency(ewaSummary?.available), [ewaSummary]);
  const limitBalance     = useMemo(() => formatCurrency(ewaSummary?.limit), [ewaSummary]);
  const takenBalance     = useMemo(
    () => formatCurrency(ewaSummary?.withdrawn ?? ewaSummary?.withdrawal ?? ewaSummary?.spent),
    [ewaSummary]
  );
  const limitAmount = useMemo(() => parseNumericValue(ewaSummary?.limit), [ewaSummary]);
  const takenAmount = useMemo(
    () => parseNumericValue(ewaSummary?.withdrawn ?? ewaSummary?.withdrawal ?? ewaSummary?.spent),
    [ewaSummary]
  );

  const handleScroll = (event: any) => {
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
    if (
      contentOffset.y + layoutMeasurement.height >= contentSize.height - 120 &&
      transactionsVisibleCount < transactions.length
    ) {
      setTransactionsVisibleCount((prev) => Math.min(prev + 15, transactions.length));
    }
  };

  if (selectedTransaction) {
    return (
      <EwaSyncGate>
        <View style={[styles.statusScreen, { paddingTop: insets.top + 16 }]}>
          <AnimatedSuccessState
            title="Request Status"
            message="This is the saved withdrawal request status for your selected transaction."
            id={selectedTransaction.id}
            amountLabel="Amount"
            amountValue={selectedTransaction.amount}
            balanceLabel="Available Balance"
            balanceValue={availableBalance}
            employeeLabel="Employee ID"
            employeeValue={employeeId || '-'}
            reasonLabel="Applied Date"
            reasonValue={selectedTransaction.appliedDate}
            workflowState={selectedTransaction.workflowState}
            buttonLabel="Back to Launchpad"
            onPressButton={() => setSelectedTransaction(null)}
          />
        </View>
      </EwaSyncGate>
    );
  }

  return (
    <EwaSyncGate>
      <View style={styles.screen}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingBottom: insets.bottom + 92 }}
        >
          {/* ── DARK HERO SECTION ── */}
          <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>
            <View style={styles.headerRow}>
              <View>
                <Text style={styles.brandSmall}>Salary++</Text>
                <Text style={styles.brandTitle}>Earned Wage Access</Text>
              </View>
              <View style={styles.headerIcons}>
                <TouchableOpacity activeOpacity={0.7} hitSlop={8}>
                  <Ionicons name="notifications-outline" size={22} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity activeOpacity={0.7} hitSlop={8}>
                  <Ionicons name="settings-outline" size={22} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            <EwaHeroCard
              availableBalance={availableBalance}
              limitBalance={limitBalance}
              takenBalance={takenBalance}
              limitAmount={limitAmount}
              takenAmount={takenAmount}
              onWithdraw={() => router.push('/(tabs-lite)/information' as any)}
            />
          </View>

          {/* ── WHITE CONTENT SHEET ── */}
          <View style={styles.sheet}>
            <EwaActionsBar />
            <EwaWithdrawalChart
              transactions={transactions}
              takenBalance={takenBalance}
              onSelectTransaction={setSelectedTransaction}
            />
            <EwaTransactionList
              transactions={transactions}
              visibleCount={transactionsVisibleCount}
              onSelectTransaction={setSelectedTransaction}
            />
            <EwaMoreForYou />
          </View>
        </ScrollView>
      </View>
    </EwaSyncGate>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  statusScreen: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingHorizontal: 14,
    paddingBottom: 24,
  },
  hero: {
    backgroundColor: '#0a1c63',
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    zIndex: 2,
    elevation: 6,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  brandSmall: { color: '#93afd4', fontSize: 12, fontWeight: '600' },
  brandTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  headerIcons: { flexDirection: 'row', gap: 16 },
  sheet: {
    backgroundColor: '#f8fafc',
    marginTop: -24,
    paddingHorizontal: 14,
    paddingTop: 46,
    zIndex: 1,
  },
});
