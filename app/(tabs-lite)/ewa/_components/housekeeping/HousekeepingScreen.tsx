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
import { HkAskButton } from './_components/HkAskButton';
import { HkHeader } from './_components/HkHeader';
import { HkMoneyCard } from './_components/HkMoneyCard';
import { HkNavGrid } from './_components/HkNavGrid';
import { HkTodayWork, type WorkTask } from './_components/HkTodayWork';

const DEFAULT_TASKS: WorkTask[] = [
  { siteLabel: '[Site A]', timeRange: '7 – 11 AM', status: 'done' },
  { siteLabel: '[Site B]', timeRange: '12 – 4 PM', status: 'next' },
];

export function HousekeepingScreen() {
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

  // Build today's tasks from API data if available, else use defaults
  const tasks = useMemo<WorkTask[]>(() => {
    const apiTasks = ewaSummary?.todayTasks;
    if (Array.isArray(apiTasks) && apiTasks.length > 0) {
      return apiTasks.map((t: any) => ({
        siteLabel: String(t.site ?? t.location ?? t.name ?? '[Site]'),
        timeRange:  String(t.time ?? t.timeRange ?? ''),
        status:    (t.status === 'done' ? 'done' : t.status === 'next' ? 'next' : 'pending') as WorkTask['status'],
      }));
    }
    return DEFAULT_TASKS;
  }, [ewaSummary]);

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 96 },
        ]}
      >
        <HkHeader employeeName={employeeName} />
        <HkTodayWork tasks={tasks} />
        <HkMoneyCard
          availableBalance={availableBalance}
          onTakeMoney={() => router.push('/(tabs-lite)/information' as any)}
        />
        <HkNavGrid />
      </ScrollView>

      {/* Floating Ask button — outside ScrollView so it stays fixed */}
      <HkAskButton />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f6f3ee',
  },
  content: {
    paddingHorizontal: 16,
    gap: 12,
  },
});
