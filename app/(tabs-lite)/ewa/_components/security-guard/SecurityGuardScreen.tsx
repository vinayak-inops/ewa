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
import { SgDutyStatus } from './_components/SgDutyStatus';
import { SgHeader } from './_components/SgHeader';
import { SgHero } from './_components/SgHero';
import { SgInsuranceCard } from './_components/SgInsuranceCard';
import { SgStatsRow } from './_components/SgStatsRow';
import { SgWeekRoster, type DutySlot } from './_components/SgWeekRoster';

const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function buildWeekSlots(): DutySlot[] {
  const today = new Date().getDay();
  return WEEK_DAYS.map((day, i) => ({
    day,
    code: i === 0 || i === 6 ? 'Off' : 'N',
    isToday: i === today,
    isOff: i === 0 || i === 6,
  }));
}

export function SecurityGuardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [employeeId, setEmployeeId]   = useState('');
  const [tenantCode, setTenantCode]   = useState('');
  const [employeeName, setEmployeeName] = useState('');
  const [ewaSummary, setEwaSummary]   = useState<Record<string, any> | null>(null);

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
      setEmployeeName(String(raw).split(' ')[0] ?? '');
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
  const inHandAmount     = useMemo(() => formatCurrency(ewaSummary?.inHand ?? ewaSummary?.netPay ?? 0), [ewaSummary]);
  const overtimeAdded    = useMemo(() => formatCurrency(ewaSummary?.overtimeAmount ?? 0), [ewaSummary]);
  const overtimeHours    = useMemo(() => parseNumericValue(ewaSummary?.overtimeHours ?? ewaSummary?.overtimeApproved ?? 0), [ewaSummary]);
  const dutiesCount      = useMemo(() => parseNumericValue(ewaSummary?.presentDays ?? ewaSummary?.dutiesCount ?? 0), [ewaSummary]);
  const includesOvertime = overtimeHours > 0;

  // Duty / shift placeholders — wire to real API when available
  const dutyType   = String(ewaSummary?.dutyType   ?? 'On night duty');
  const shiftTime  = String(ewaSummary?.shiftTiming ?? '20:00 – 08:00');
  const clientSite = String(ewaSummary?.clientSite  ?? '[Client site]');
  const postLabel  = String(ewaSummary?.post        ?? 'Post [2]');
  const premium    = formatCurrency(ewaSummary?.insurancePremium ?? 0);
  const paydayLabel = String(ewaSummary?.paydayLabel ?? '[Payday]');

  const weekSlots = useMemo(() => buildWeekSlots(), []);

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 32 }]}
      >
        <SgHeader employeeName={employeeName} paddingTop={0} />

        <SgDutyStatus
          dutyType={dutyType}
          shiftTime={shiftTime}
          clientSite={clientSite}
          postLabel={postLabel}
        />

        <SgHero
          availableBalance={availableBalance}
          dutiesCount={dutiesCount}
          includesOvertime={includesOvertime}
          onWithdraw={() => router.push('/(tabs-lite)/information' as any)}
        />

        <SgWeekRoster slots={weekSlots} />

        <SgStatsRow
          overtimeHours={overtimeHours}
          overtimeAdded={overtimeAdded}
          paydayLabel={paydayLabel}
          inHandAmount={inHandAmount}
        />

        <SgInsuranceCard premium={premium} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#0B0F24',
  },
  content: {
    paddingHorizontal: 16,
    gap: 12,
  },
});
