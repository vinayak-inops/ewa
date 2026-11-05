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
import { FwActionsBar } from './_components/FwActionsBar';
import { FwBenefitsRow } from './_components/FwBenefitsRow';
import { FwHeroSection } from './_components/FwHeroSection';
import { FwOvertimeCard } from './_components/FwOvertimeCard';
import { FwSendMoneyCard } from './_components/FwSendMoneyCard';

export function FactoryWorkerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [employeeId, setEmployeeId] = useState('');
  const [tenantCode, setTenantCode] = useState('');
  const [employeeName, setEmployeeName] = useState('');
  const [ewaSummary, setEwaSummary] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    const run = async () => {
      const profile = await getBffUserProfile();
      if (!profile) return;
      setEmployeeId(profile.username);
      setTenantCode(profile.tenantCode);
      const name =
        (profile as any).name ??
        (profile as any).displayName ??
        (profile as any).firstName ??
        '';
      setEmployeeName(String(name).split(' ')[0] ?? '');
    };
    void run();
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (employeeId && tenantCode) refetchSummary();
    }, [employeeId, tenantCode])
  );

  const currentMonthNumber = useMemo(() => new Date().getMonth() + 1, []);
  const currentYearNumber = useMemo(() => new Date().getFullYear(), []);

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
  const limitBalance     = useMemo(() => formatCurrency(ewaSummary?.limit), [ewaSummary]);
  const takenBalance     = useMemo(
    () => formatCurrency(ewaSummary?.withdrawn ?? ewaSummary?.withdrawal ?? ewaSummary?.spent),
    [ewaSummary]
  );
  const limitAmount  = useMemo(() => parseNumericValue(ewaSummary?.limit), [ewaSummary]);
  const takenAmount  = useMemo(
    () => parseNumericValue(ewaSummary?.withdrawn ?? ewaSummary?.withdrawal ?? ewaSummary?.spent),
    [ewaSummary]
  );
  const presentDays = useMemo(() => parseNumericValue(ewaSummary?.presentDays ?? ewaSummary?.present ?? ewaSummary?.attendedDays), [ewaSummary]);
  const totalDays   = useMemo(() => parseNumericValue(ewaSummary?.totalDays ?? ewaSummary?.workingDays ?? 26), [ewaSummary]);

  // Placeholder values — wire up to real APIs when available
  const shiftLabel     = (ewaSummary?.shiftName  ?? 'Shift A') as string;
  const shiftTime      = (ewaSummary?.shiftTiming ?? '06:00 - 14:00') as string;
  const punchInTime    = (ewaSummary?.punchIn     ?? '--:--') as string;
  const gateLabel      = (ewaSummary?.gate        ?? 'Gate [S]') as string;
  const approvedHours  = parseNumericValue(ewaSummary?.overtimeApproved ?? 0);
  const pendingHours   = parseNumericValue(ewaSummary?.overtimePending  ?? 0);
  const pfBalance      = formatCurrency(ewaSummary?.pfBalance ?? 0);
  const uanLinked      = Boolean(ewaSummary?.uanLinked ?? true);
  const esiActive      = Boolean(ewaSummary?.esiActive ?? true);

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: insets.bottom + 92 }}
      >
        <FwHeroSection
          employeeName={employeeName}
          availableBalance={availableBalance}
          limitBalance={limitBalance}
          takenBalance={takenBalance}
          limitAmount={limitAmount}
          takenAmount={takenAmount}
          presentDays={presentDays || 18}
          totalDays={totalDays || 26}
          shiftLabel={shiftLabel}
          shiftTime={shiftTime}
          punchInTime={punchInTime}
          gateLabel={gateLabel}
          paddingTop={insets.top}
          onWithdraw={() => router.push('/(tabs-lite)/information' as any)}
        />

        <View style={styles.sheet}>
          <FwActionsBar />
          <FwOvertimeCard approvedHours={approvedHours} pendingHours={pendingHours} />
          <FwBenefitsRow pfBalance={pfBalance} uanLinked={uanLinked} esiActive={esiActive} />
          <FwSendMoneyCard />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f4f5f8',
  },
  sheet: {
    paddingHorizontal: 12,
    paddingTop: 16,
    gap: 0,
  },
});
