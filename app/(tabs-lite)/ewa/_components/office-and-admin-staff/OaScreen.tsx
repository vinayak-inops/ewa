import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { getBffUserProfile } from '@/hooks/auth/bff-session';

import {
  formatCurrency,
  hasDataObject,
  parseNumericValue,
} from '../../_utils/ewa-formatters';
import { OaHeader } from './_components/OaHeader';
import { OaInsuranceCard } from './_components/OaInsuranceCard';
import { OaLeaveCard } from './_components/OaLeaveCard';
import { OaQuickLinks } from './_components/OaQuickLinks';
import { OaSalaryCard } from './_components/OaSalaryCard';
import { OaSavingsCard } from './_components/OaSavingsCard';

function buildPaydayLabel(): string {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return now.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }).replace(String(now.getDate()), String(lastDay));
}

export function OaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [employeeId, setEmployeeId]     = useState('');
  const [tenantCode, setTenantCode]     = useState('');
  const [employeeName, setEmployeeName] = useState('');
  const [ewaSummary, setEwaSummary]     = useState<Record<string, any> | null>(null);

  useEffect(() => {
    const run = async () => {
      const profile = await getBffUserProfile();
      if (!profile) return;
      setEmployeeId(profile.username);
      setTenantCode(profile.tenantCode);
      const raw =
        (profile as any).name ??
        (profile as any).displayName ??
        (profile as any).firstName ??
        '';
      setEmployeeName(String(raw));
    };
    void run();
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (employeeId && tenantCode) refetchSummary();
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

  const availableBalance = useMemo(() => formatCurrency(ewaSummary?.available), [ewaSummary]);
  const usedAmount       = useMemo(() => formatCurrency(ewaSummary?.withdrawn ?? ewaSummary?.spent ?? 0), [ewaSummary]);
  const totalAmount      = useMemo(() => formatCurrency(ewaSummary?.limit ?? ewaSummary?.salary ?? 0), [ewaSummary]);
  const limitNum         = useMemo(() => parseNumericValue(ewaSummary?.limit ?? ewaSummary?.salary), [ewaSummary]);
  const usedNum          = useMemo(() => parseNumericValue(ewaSummary?.withdrawn ?? ewaSummary?.spent ?? 0), [ewaSummary]);
  const usedPercent      = useMemo(() => (limitNum > 0 ? (usedNum / limitNum) * 100 : 6), [limitNum, usedNum]);

  const savedAmount    = useMemo(() => formatCurrency(ewaSummary?.savedAmount ?? 0), [ewaSummary]);
  const targetAmount   = useMemo(() => formatCurrency(ewaSummary?.savingsTarget ?? 0), [ewaSummary]);
  const savedNum       = useMemo(() => parseNumericValue(ewaSummary?.savedAmount ?? 0), [ewaSummary]);
  const targetNum      = useMemo(() => parseNumericValue(ewaSummary?.savingsTarget ?? 1), [ewaSummary]);
  const savedPercent   = useMemo(() => Math.min((savedNum / targetNum) * 100, 100), [savedNum, targetNum]);
  const autoSaveAmount = useMemo(() => formatCurrency(ewaSummary?.autoSaveAmount ?? 0), [ewaSummary]);
  const goalLabel      = String(ewaSummary?.savingsGoal ?? '[goal]');
  const leaveDays      = useMemo(() => parseNumericValue(ewaSummary?.leaveBalance ?? ewaSummary?.leaveDays ?? 0), [ewaSummary]);
  const paydayLabel    = useMemo(() => buildPaydayLabel(), []);

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 32 },
        ]}
      >
        <OaHeader employeeName={employeeName} paddingTop={0} />

        <OaSalaryCard
          availableBalance={availableBalance}
          paydayLabel={paydayLabel}
          usedAmount={usedAmount}
          totalAmount={totalAmount}
          usedPercent={usedPercent}
          onWithdraw={() => router.push('/(tabs-lite)/information' as any)}
          onPaydayPreview={() => router.push('/(tabs-lite)/ewa/payday-preview' as any)}
        />

        <OaQuickLinks />

        <OaSavingsCard
          goalLabel={goalLabel}
          savedAmount={savedAmount}
          targetAmount={targetAmount}
          savedPercent={savedPercent}
          autoSaveAmount={autoSaveAmount}
        />

        <OaLeaveCard
          leaveDays={leaveDays}
          onApply={() => router.push('/(tabs-lite)/ewa/attendance' as any)}
        />

        <OaInsuranceCard />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f7f8fb',
  },
  content: {
    paddingHorizontal: 16,
    gap: 12,
  },
});
