import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { getBffUserProfile } from '@/hooks/auth/bff-session';

import {
  formatCurrency,
  hasDataObject,
} from '../../_utils/ewa-formatters';
import { CwContractorCard } from './_components/CwContractorCard';
import { CwHero } from './_components/CwHero';
import { CwLinkCards } from './_components/CwLinkCards';
import { CwWeekCard, type WeekDay } from './_components/CwWeekCard';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function buildWeekDays(): WeekDay[] {
  const today = new Date();
  const todayIdx = today.getDay();
  return DAY_NAMES.map((day, i) => {
    if (i === todayIdx) return { day, status: 'working', isToday: true };
    if (i === 0 || i === 6) return { day, status: 'rest' };
    if (i < todayIdx) return { day, status: 'earned' };
    return { day, status: 'upcoming' };
  });
}

function buildWeekRangeLabel(): string {
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return `${fmt(monday)} – ${fmt(sunday)}`;
}

function buildPayoutLabel(): string {
  const now = new Date();
  const daysUntilSat = (6 - now.getDay() + 7) % 7;
  if (daysUntilSat === 0) return 'Weekly payout today, Saturday';
  if (daysUntilSat === 1) return 'Weekly payout tomorrow, Saturday';
  return `Weekly payout in ${daysUntilSat} days, Saturday`;
}

export function CwScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [employeeId, setEmployeeId] = useState('');
  const [tenantCode, setTenantCode] = useState('');
  const [ewaSummary, setEwaSummary] = useState<Record<string, any> | null>(null);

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

  const availableBalance   = useMemo(() => formatCurrency(ewaSummary?.available), [ewaSummary]);
  const ratePerDay         = useMemo(() => formatCurrency(ewaSummary?.dailyRate ?? ewaSummary?.rate ?? 0), [ewaSummary]);
  const accidentPremium    = useMemo(() => formatCurrency(ewaSummary?.weeklyPremium ?? ewaSummary?.insurancePremium ?? 0), [ewaSummary]);
  const welfareRegistered  = Boolean(ewaSummary?.welfareRegistered ?? false);

  // Placeholders — wire to real API fields when available
  const projectName      = String(ewaSummary?.projectName  ?? '[Project name]');
  const area             = String(ewaSummary?.area         ?? '[Area]');
  const role             = String(ewaSummary?.role         ?? 'Mason');
  const contractorName   = String(ewaSummary?.contractorName  ?? '[Contractor name]');
  const contractorPhone  = ewaSummary?.contractorPhone ? String(ewaSummary.contractorPhone) : undefined;

  const weekDays     = useMemo(() => buildWeekDays(), []);
  const weekLabel    = useMemo(() => buildWeekRangeLabel(), []);
  const payoutLabel  = useMemo(() => buildPayoutLabel(), []);

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        <CwHero
          projectName={projectName}
          area={area}
          role={role}
          ratePerDay={ratePerDay}
          availableBalance={availableBalance}
          payoutLabel={payoutLabel}
          paddingTop={insets.top}
          onTakeWage={() => router.push('/(tabs-lite)/information' as any)}
        />

        <View style={styles.content}>
          <CwWeekCard days={weekDays} weekRangeLabel={weekLabel} />
          <CwContractorCard
            contractorName={contractorName}
            contractorPhone={contractorPhone}
          />
          <CwLinkCards
            welfareRegistered={welfareRegistered}
            accidentPremium={accidentPremium}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f4f1ec',
  },
  content: {
    paddingHorizontal: 12,
    paddingTop: 14,
    gap: 10,
  },
});
