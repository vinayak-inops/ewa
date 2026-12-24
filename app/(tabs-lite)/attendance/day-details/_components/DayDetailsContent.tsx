import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { SelectedEmployeeProvider } from '../../_components/month-trends/SelectedEmployee';
import { MonthTrendsHeader } from '../../_components/month-trends/MonthTrendsHeader';
import { PunchBar } from '../../_components/month-trends/PunchBar';
import { DayStrip } from './DayStrip';
import { DaySummaryCard } from './DaySummaryCard';
import { PunchList } from './PunchList';
import { useDayRange } from './useDayRange';
import { punchRows } from './utils';

function DayDetailsScreen() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const [selected, setSelected] = useState(date ?? new Date().toISOString().slice(0, 10));

  const { days, loaded, loadOlder, loadNewer } = useDayRange(selected);
  const day = days[selected];

  return (
    <View className="flex-1 bg-[#14231c]">
      <MonthTrendsHeader title="Day details" subtitle="Monthly muster" />

      <View className="flex-1 bg-[#f4f6f5]">
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}>
          {day ? (
            <>
              <DayStrip days={days} selected={selected} onSelect={setSelected} onNearStart={loadOlder} onNearEnd={loadNewer} />
              <Text className="text-xs font-bold tracking-widest uppercase text-gray-500 mt-1.5 mb-2">Summary</Text>
              <DaySummaryCard dateKey={selected} day={day} />
              <PunchList punches={punchRows(day)} />
            </>
          ) : (
            <View className="bg-white rounded-2xl items-center py-10 mt-4">
              <Text className="text-[15px] font-bold text-gray-900">{!loaded ? 'Loading…' : 'No data for this day'}</Text>
            </View>
          )}
        </ScrollView>
        <PunchBar />
      </View>
    </View>
  );
}

export function DayDetailsContent() {
  const { employeeId } = useLocalSearchParams<{ employeeId?: string }>();
  return (
    <SelectedEmployeeProvider value={employeeId}>
      <DayDetailsScreen />
    </SelectedEmployeeProvider>
  );
}
