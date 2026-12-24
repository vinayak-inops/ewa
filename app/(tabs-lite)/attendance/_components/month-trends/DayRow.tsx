import { Pressable, Text, View } from 'react-native';

import type { DayRecord } from './types';
import { STATUS, codeMessage, dur, late } from './utils';

type Props = {
  day: DayRecord; n: number; weekday: string;
  onOpen: () => void;
};

export function DayRow({ day, n, weekday, onOpen }: Props) {
  const s = STATUS[day.status];
  const l = late(day);

  const detail =
    day.status === 'nodata' ? 'Nothing recorded for this day'
    : day.status === 'absent' ? 'No punches recorded'
    : day.status === 'off' ? 'Scheduled day off'
    : day.status === 'holiday' ? 'Public holiday'
    : day.status === 'leave' && !day.in ? 'On approved leave'
    : !day.in ? 'No punches recorded'
    : day.out ? `In ${day.in} · Out ${day.out}`
    : `In ${day.in} · out missing`;

  return (
    <View className="bg-[#f7f8f6] rounded-xl mb-2">
      <View className="flex-row items-center pr-2.5">
        <Pressable
          onPress={onOpen}
          className="flex-1 flex-row items-center p-[9px]" style={{ gap: 12 }}
        >
          <View className="w-11 h-[46px] rounded-[10px] bg-white border border-gray-200 items-center justify-center">
            <Text className="text-[15px] font-bold text-gray-900">{n}</Text>
            <Text className="text-[11px] text-gray-500">{weekday}</Text>
          </View>
          <View className="flex-1">
            <View className="flex-row items-center" style={{ gap: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: s.color }} />
              <Text className="text-sm font-bold text-gray-900">{codeMessage(day.code) ?? s.label}</Text>
            </View>
            <Text className="text-xs text-gray-500">{detail}</Text>
          </View>
        </Pressable>

        {day.status === 'absent' && day.code ? (
          <View className="bg-white border border-gray-200 px-2.5 py-1 rounded-full">
            <Text className="text-xs font-bold text-gray-500">{day.code}</Text>
          </View>
        ) : l ? (
          <View className="bg-[#fdeaea] px-2.5 py-1 rounded-full">
            <Text className="text-xs font-bold text-[#b3262d]">{dur(l)} late</Text>
          </View>
        ) : null}
      </View>

    </View>
  );
}
