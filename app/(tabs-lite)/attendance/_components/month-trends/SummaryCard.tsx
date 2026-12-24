import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

import type { AttendanceSummary } from './useAttendanceSummary';
import { dur } from './utils';

const num = (n: number) => String(Math.round(n * 10) / 10);
const mm = (n: number) => dur(Math.round(n));

type Props = {
  summary: AttendanceSummary | null;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  daysInMonth: number;
};

export function SummaryCard({ summary, loading, error, onRetry, daysInMonth }: Props) {
  if (!summary) {
    return (
      <View className="bg-white rounded-2xl p-4 items-center py-8">
        <Text className="text-[15px] font-bold text-gray-900">Where the {daysInMonth} days went</Text>
        {error ? (
          <>
            <Text className="text-xs text-gray-500 mt-1">Couldn't load the summary.</Text>
            <Pressable onPress={onRetry} className="mt-3 px-4 h-9 rounded-full bg-[#f4f6f5] items-center justify-center">
              <Text className="text-xs font-bold text-gray-900">Retry</Text>
            </Pressable>
          </>
        ) : (
          <Text className="text-xs text-gray-500 mt-1">{loading ? 'Loading…' : 'No summary for this month.'}</Text>
        )}
      </View>
    );
  }

  const s = summary;
  // The API has no absent count: whatever isn't accounted for is shown as "Absent / other".
  const accounted = s.totalPresentDays + s.totalLeaves + s.totalWFH + s.totalHolidays + s.totalWeekOffs;
  const absent = Math.max(0, daysInMonth - accounted);
  const working = Math.max(0, daysInMonth - s.totalWeekOffs - s.totalHolidays);

  const segments = [
    { label: 'Present',       color: '#1e7a4a', value: s.totalPresentDays },
    { label: 'Leave',         color: '#2160e8', value: s.totalLeaves },
    { label: 'Work from home', color: '#7c4dcc', value: s.totalWFH },
    { label: 'Holiday',       color: '#e8892b', value: s.totalHolidays },
    { label: 'Weekly off',    color: '#b4bdb8', value: s.totalWeekOffs },
    { label: 'Absent / other', color: '#d64045', value: absent },
  ];

  const r = 42;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const arcs = segments.map(seg => {
    const len = (seg.value / daysInMonth) * c;
    const arc = len > 0 ? (
      <Circle
        key={seg.label} cx={50} cy={50} r={r} fill="none" stroke={seg.color} strokeWidth={13}
        strokeDasharray={`${Math.max(len - 1, 0)} ${c}`} strokeDashoffset={-offset}
      />
    ) : null;
    offset += len;
    return arc;
  });

  const stats: [string, string, string?][] = [
    ['Worked', mm(s.totalHoursWorked)],
    ['Extra', mm(s.totalExtraHours), '#1e7a4a'],
    ['Late in', mm(s.totalLateIn), '#b3262d'],
    ['Early out', mm(s.totalEarlyOut), '#b0480f'],
  ];

  return (
    <View className="bg-white rounded-2xl p-4">
      <Text className="text-[15px] font-bold text-gray-900">Where the {daysInMonth} days went</Text>
      <View className="flex-row items-center mt-3" style={{ gap: 20 }}>
        <View style={{ width: 116, height: 116 }}>
          <Svg width={116} height={116} viewBox="0 0 100 100">
            {/* rotate so the first arc starts at 12 o'clock */}
            <G rotation={-90} origin="50, 50">{arcs}</G>
          </Svg>
          <View className="absolute inset-0 items-center justify-center">
            <Text className="text-[11px] text-gray-500">
              <Text className="text-[21px] font-bold text-gray-900">{num(s.totalPresentDays)}</Text>
              {' / '}{working}
            </Text>
            <Text className="text-[11px] text-gray-500">present</Text>
          </View>
        </View>
        <View className="flex-1" style={{ gap: 7 }}>
          {segments.map(seg => (
            <View key={seg.label} className="flex-row items-center" style={{ gap: 9 }}>
              <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: seg.color }} />
              <Text className="text-[13px] text-gray-500">{seg.label}</Text>
              <Text className="ml-auto text-[13px] font-bold text-gray-900">{num(seg.value)}</Text>
            </View>
          ))}
        </View>
      </View>

      <View className="flex-row mt-4 pt-3.5 border-t border-gray-200">
        {stats.map(([label, value, color], i) => (
          <View key={label} className={`flex-1 items-center ${i ? 'border-l border-gray-200' : ''}`}>
            <Text className="text-xs text-gray-500">{label}</Text>
            <Text className="text-sm font-bold text-gray-900" style={color && value !== '—' ? { color } : undefined}>{value}</Text>
          </View>
        ))}
      </View>
      <Text className="text-[11px] text-gray-500 text-center mt-2.5">
        {s.lateInCount} late in · {s.earlyOutCount} early out
      </Text>
    </View>
  );
}
