import { Text, View } from 'react-native';

import { DayGroup } from '../_utils';

type Props = { group: DayGroup };

export function DayCard({ group }: Props) {
  return (
    <View>
      <View className="flex-row justify-between items-center px-4 pt-[18px] pb-2">
        <Text className="text-[11.5px] font-bold tracking-wide text-gray-500 uppercase">
          {group.label}
        </Text>
        <Text className={`text-xs font-semibold ${group.isLive ? 'text-green-700' : 'text-[#1b2033]'}`}>
          {group.total}
        </Text>
      </View>

      <View className="mx-3.5 rounded-xl border border-[#e3e6ec] bg-white py-3.5 pl-3 pr-3.5">
        {group.entries.map((entry, index) => {
          const isLast = index === group.entries.length - 1;
          if (entry.type === 'pending') {
            return (
              <View key={`pending-${index}`} className="flex-row gap-3">
                <View className="w-[10px] items-center pt-1">
                  <View className="w-[10px] h-[10px] rounded-full border-[1.5px] border-gray-400 bg-transparent shrink-0" />
                </View>
                <Text className="flex-1 text-[13.5px] font-medium text-gray-500">
                  Punch out · due {entry.time}
                </Text>
              </View>
            );
          }

          const label = entry.type === 'in' ? 'Punch in' : entry.type === 'out' ? 'Punch out' : 'Face punch';
          const statusLabel = entry.verified === true
            ? 'Face verified'
            : entry.verified === false
              ? entry.status || 'Verification failed'
              : entry.status;

          return (
            <View key={`${entry.type}-${entry.time}-${index}`} className="flex-row gap-3">
              <View className="w-[10px] items-center pt-1">
                <View className={`w-[9px] h-[9px] rounded-full shrink-0 ${entry.verified === false ? 'bg-red-500' : entry.type === 'out' ? 'bg-[#1b2033]' : entry.type === 'in' ? 'bg-green-600' : 'bg-blue-500'}`} />
                {!isLast && <View className="flex-1 w-[1.5px] bg-[#cfd3db] mt-1" />}
              </View>

              <View className={`flex-1 ${isLast ? '' : 'pb-4'}`}>
                <View className="flex-row justify-between items-center gap-2">
                  <Text className="text-[13.5px] font-bold text-[#1b2033]">
                    {label} · {entry.time}
                  </Text>
                  {!!statusLabel && (
                    <Text className={`text-[11.5px] font-medium shrink-0 ${entry.verified === false ? 'text-red-600' : 'text-green-700'}`}>
                      {statusLabel}
                    </Text>
                  )}
                </View>
                {!!entry.area && <Text className="text-[11.5px] text-gray-500 mt-0.5">Area: {entry.area}</Text>}
                {!!entry.error && (
                  <View className="mt-2 rounded-lg bg-red-50 px-2.5 py-2">
                    <Text className="text-[11px] leading-4 text-red-700">{entry.error}</Text>
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
