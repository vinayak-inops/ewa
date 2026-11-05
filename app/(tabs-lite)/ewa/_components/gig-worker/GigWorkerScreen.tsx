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
import { GwActionsBar } from './_components/GwActionsBar';
import { GwEarningsChart, type DailyEarning } from './_components/GwEarningsChart';
import { GwHero } from './_components/GwHero';
import { GwOfferCards } from './_components/GwOfferCards';

function buildCycleLabel(): string {
  const now = new Date();
  const day = now.getDate();
  const month = now.toLocaleDateString('en-IN', { month: 'short' });
  const year = now.getFullYear();
  const cycleStart = day <= 15 ? 1 : 16;
  const cycleEnd = day <= 15 ? 15 : new Date(year, now.getMonth() + 1, 0).getDate();
  return `Payout cycle ${cycleStart} – ${cycleEnd} ${month}`;
}

function buildNextPayoutLabel(): string {
  const now = new Date();
  const day = now.getDate();
  const isFirstHalf = day <= 15;
  const nextPayout = isFirstHalf
    ? new Date(now.getFullYear(), now.getMonth(), 16)
    : new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const diff = Math.ceil((nextPayout.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diff <= 0) return 'Payout available today';
  if (diff === 1) return 'Next payout in 1 day';
  return `Next payout in ${diff} days`;
}

function buildDummyEarnings(): DailyEarning[] {
  const heights = [620, 780, 540, 820, 690, 400, 720, 860, 610, 740, 520, 700, 650, 590, 540];
  const now = new Date();
  const cycleStart = now.getDate() <= 15 ? 1 : 16;
  return heights.map((amount, i) => ({
    label: `${cycleStart + i}`,
    amount,
    isToday: i === heights.length - 1,
  }));
}

export function GigWorkerScreen() {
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

  const availableBalance = useMemo(() => formatCurrency(ewaSummary?.available), [ewaSummary]);
  const earnedBalance    = useMemo(() => formatCurrency(ewaSummary?.earned ?? ewaSummary?.limit), [ewaSummary]);
  const todayAmount      = useMemo(() => formatCurrency(ewaSummary?.todayEarned ?? ewaSummary?.todayAmount ?? 0), [ewaSummary]);
  const todayOrders      = useMemo(() => parseNumericValue(ewaSummary?.todayOrders ?? ewaSummary?.ordersToday ?? 0), [ewaSummary]);
  const premiumPerDay    = useMemo(() => formatCurrency(ewaSummary?.insurancePremiumPerDay ?? 0), [ewaSummary]);

  const cycleLabel      = useMemo(() => buildCycleLabel(), []);
  const nextPayoutLabel = useMemo(() => buildNextPayoutLabel(), []);
  const earnings        = useMemo(() => buildDummyEarnings(), []);

  const now = new Date();
  const cycleStart = now.getDate() <= 15 ? 1 : 16;
  const midPoint   = cycleStart + 7;
  const rangeEnd   = now.getDate() <= 15 ? 15 : new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const month      = now.toLocaleDateString('en-IN', { month: 'short' });
  const rangeLabel = `${cycleStart} – ${rangeEnd} ${month}`;

  return (
    <View style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} scrollEventThrottle={16}>
        <GwHero
          cycleLabel={cycleLabel}
          nextPayoutLabel={nextPayoutLabel}
          availableBalance={availableBalance}
          earnedBalance={earnedBalance}
          todayAmount={`+${todayAmount}`}
          todayOrders={todayOrders}
          paddingTop={insets.top}
          onWithdraw={() => router.push('/(tabs-lite)/information' as any)}
        />

        <View style={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
          <GwEarningsChart
            earnings={earnings}
            rangeLabel={rangeLabel}
            axisStart={String(cycleStart)}
            axisMid={String(midPoint)}
          />
          <GwActionsBar />
          <GwOfferCards premiumPerDay={premiumPerDay} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#fff',
  },
  content: {
    paddingHorizontal: 12,
    paddingTop: 0,
    gap: 14,
  },
});
