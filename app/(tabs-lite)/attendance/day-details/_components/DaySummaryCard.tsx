import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

import type { DayStatus } from '../../_components/month-trends/types';
import { STATUS } from '../../_components/month-trends/utils';
import { SHIFT, calc, dur, fmt, toDate, type DayDetail } from './utils';

/** Badge colours per status (text / background). */
const BADGE: Record<DayStatus, { color: string; bg: string }> = {
  absent:  { color: '#b3262d', bg: '#fdeaea' },
  noout:   { color: '#96500a', bg: '#fdf0e1' },
  off:     { color: '#4f5b55', bg: '#e9edea' },
  half:    { color: '#1d55cf', bg: '#e4ecfd' },
  present: { color: '#1c6b42', bg: '#e3f2e8' },
  leave:   { color: '#5b34a8', bg: '#efe9fa' },
  holiday: { color: '#96500a', bg: '#fdf0e1' },
  nodata:  { color: '#4f5b55', bg: '#eceef1' },
};

function Stat({ label, m, color }: { label: string; m: number; color?: string }) {
  return (
    <View className="flex-1 flex-row items-center justify-between rounded-[10px] bg-[#f4f6f4] px-3 py-2.5" style={{ gap: 6 }}>
      <Text className="text-xs text-[#66716b]">{label}</Text>
      <Text className="text-[15px] font-bold" style={{ color: m > 0 && color ? color : '#17211c' }}>{m > 0 ? dur(m) : '00'}</Text>
    </View>
  );
}

export function DaySummaryCard({ dateKey, day }: { dateKey: string; day: DayDetail }) {
  const date = toDate(dateKey), b = BADGE[day.status], c = calc(day);

  return (
    <View className="bg-white rounded-2xl p-4">
      <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
        <View className="flex-1">
          <Text className="text-[17px] font-bold text-[#17211c]">
            {fmt(date, { weekday: 'short' })}, {date.getDate()} {fmt(date, { month: 'long' })}
          </Text>
          <View className="flex-row items-center mt-[3px]" style={{ gap: 6 }}>
            <Ionicons name="time-outline" size={14} color="#66716b" />
            <Text className="text-xs text-[#66716b]">{SHIFT.name} · {SHIFT.start} – {SHIFT.end}</Text>
          </View>
        </View>
        <View className="px-2.5 py-[5px] rounded-lg" style={{ backgroundColor: b.bg }}>
          <Text className="text-xs font-bold" style={{ color: b.color }}>{STATUS[day.status].label}</Text>
        </View>
      </View>

      <View className="mt-3.5" style={{ gap: 8 }}>
        <View className="flex-row" style={{ gap: 8 }}>
          <Stat label="Late" m={c.late} color="#b3262d" />
          <Stat label="Worked" m={c.worked} />
        </View>
        <View className="flex-row" style={{ gap: 8 }}>
          <Stat label="Early out" m={c.early} color="#b0480f" />
          <Stat label="Extra" m={c.extra} color="#1c6b42" />
        </View>
      </View>
    </View>
  );
}
