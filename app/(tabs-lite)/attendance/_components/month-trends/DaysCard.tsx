import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { DayRow } from './DayRow';
import { useSelectedEmployeeId } from './SelectedEmployee';
import type { DayRecord } from './types';
import { dur, late, monthName, sum, weekday } from './utils';

type Props = {
  days: DayRecord[]; month: Date; monthKey: string;
};

export function DaysCard({ days, month, monthKey }: Props) {
  const router = useRouter();
  const employeeId = useSelectedEmployeeId();
  const weeks: DayRecord[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  return (
    <View className="bg-white rounded-2xl p-4">
      <Text className="text-[15px] font-bold text-gray-900">Day-wise details</Text>
      <Text className="text-xs text-gray-500">A short summary of every day · tap a day for details</Text>

      <View className="mt-3">
        {weeks.map((week, w) => ({ week, w })).reverse().map(({ week, w }) => {
          const start = w * 7;
          const lateTotal = sum(week, late);
          return (
            <View key={w}>
              <View className="flex-row justify-between py-2 px-0.5">
                <Text className="text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  Week {w + 1} · {start + 1}–{start + week.length} {monthName(month)}
                </Text>
                <Text className="text-[11px] font-bold text-gray-500">{lateTotal ? `${dur(lateTotal)} late` : ''}</Text>
              </View>
              {week.map((d, j) => ({ d, n: start + j + 1 })).reverse().map(({ d, n }) => {
                const id = `${monthKey}-${n}`;
                return (
                  <DayRow
                    key={id} day={d} n={n} weekday={weekday(month, n)}
                    onOpen={() => router.push({ pathname: '/attendance/day-details', params: { date: `${monthKey}-${String(n).padStart(2, '0')}`, employeeId } } as any)}
                  />
                );
              })}
            </View>
          );
        })}
      </View>
    </View>
  );
}
