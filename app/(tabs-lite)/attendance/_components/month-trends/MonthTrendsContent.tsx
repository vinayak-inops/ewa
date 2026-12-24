import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { DaysCard } from './DaysCard';
import { EmptyMonth } from './EmptyMonth';
import { MonthTrendsHeader } from './MonthTrendsHeader';
import { PunchBar } from './PunchBar';
import { SelectedEmployeeProvider } from './SelectedEmployee';
import { RequestsCard } from './RequestsCard';
import { SummaryCard } from './SummaryCard';
import { TrendCard } from './TrendCard';
import { useAttendanceSummary } from './useAttendanceSummary';
import { toDayRecord, useMonthAttendance } from './useMonthAttendance';
import { monthKey as toKey, monthName } from './utils';

function MonthTrendsScreen() {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));

  const { summary, loading, error, refetch } = useAttendanceSummary(month);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();

  const key = toKey(month);
  const attendance = useMonthAttendance(month);
  // day list: day 1 up to the last day that has data (future days are left out)
  const days = useMemo(() => {
    const prefix = `${key}-`;
    const keys = Object.keys(attendance.details).filter(k => k.startsWith(prefix)).sort();
    if (!keys.length || keys.every(k => attendance.details[k].status === 'nodata')) return null;
    const lastDay = Number(keys[keys.length - 1].slice(-2));
    return Array.from({ length: lastDay }, (_, i) =>
      toDayRecord(attendance.details[`${prefix}${String(i + 1).padStart(2, '0')}`] ?? { status: 'nodata', punches: [] }));
  }, [attendance.details, key]);

  // nothing at all for this month (and nothing still loading) → one clear message
  const empty = !summary && !days && !loading && !attendance.loading;

  const shiftMonth = (n: number) => setMonth(m => new Date(m.getFullYear(), m.getMonth() + n, 1));

  return (
    <View className="flex-1 bg-[#14231c]">
      <MonthTrendsHeader title="Month trends" subtitle="Monthly muster" month={month} onShift={shiftMonth} />

      <View className="flex-1 bg-[#f4f6f5]">
        <ScrollView contentContainerStyle={empty ? { flexGrow: 1 } : { padding: 16, gap: 16 }}>
          {empty ? (
            <EmptyMonth
              monthLabel={`${monthName(month)} ${month.getFullYear()}`}
              failed={!!(error || attendance.error)}
              onRetry={() => { refetch(); attendance.refetch(); }}
            />
          ) : (
            <>
              <SummaryCard summary={summary} loading={loading} error={error} onRetry={refetch} daysInMonth={daysInMonth} />
              {days ? (
                <>
                  <RequestsCard days={days} monthName={monthName(month)} month={month} />
                  <TrendCard days={days} monthLabel={monthName(month)} />
                  <DaysCard days={days} month={month} monthKey={key} />
                </>
              ) : (
                <View className="bg-white rounded-2xl items-center py-10 px-4">
                  <Text className="text-[15px] font-bold text-gray-900">
                    {attendance.loading ? 'Loading day-wise data…' : 'No day-wise data'}
                  </Text>
                  <Text className="text-xs text-gray-500">
                    {attendance.loading ? '' : `Nothing is recorded for ${monthName(month)} ${month.getFullYear()}.`}
                  </Text>
                </View>
              )}
            </>
          )}
        </ScrollView>
        <PunchBar inset={false} />
      </View>
    </View>
  );
}

export function MonthTrendsContent({ employeeId }: { employeeId?: string }) {
  return (
    <SelectedEmployeeProvider value={employeeId}>
      <MonthTrendsScreen />
    </SelectedEmployeeProvider>
  );
}
