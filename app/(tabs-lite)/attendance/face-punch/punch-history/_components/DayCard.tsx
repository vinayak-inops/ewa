import { Text, View } from 'react-native';

import { DayGroup } from '../_utils';

type Props = { group: DayGroup };

export function DayCard({ group }: Props) {
  return (
    <View>
      {/* Day header */}
      <View className="flex-row justify-between items-center px-4 pt-[18px] pb-2">
        <Text className="text-[11.5px] font-bold tracking-wide text-gray-500 uppercase">
          {group.label}
        </Text>
        <Text className={`text-xs font-semibold ${group.isLive ? 'text-green-700' : 'text-[#1b2033]'}`}>
          {group.total}
        </Text>
      </View>

      {/* Timeline card */}
      <View className="mx-3.5 rounded-xl border border-[#e3e6ec] bg-white py-3.5 pl-3 pr-3.5">
        {group.entries.map((entry, ei) => {
          const isLast = ei === group.entries.length - 1;

          if (entry.type === 'pending') {
            return (
              <View key={`p-${ei}`} className="flex-row gap-3">
                <View className="w-[10px] items-center pt-1">
                  <View className="w-[10px] h-[10px] rounded-full border-[1.5px] border-gray-400 bg-transparent shrink-0" />
                </View>
                <View className={`flex-1 ${isLast ? '' : 'pb-4'}`}>
                  <Text className="text-[13.5px] font-medium text-gray-500">
                    Punch out · due {entry.time}
                  </Text>
                </View>
              </View>
            );
          }

          return (
            <View key={`${entry.type}-${ei}`} className="flex-row gap-3">
              {/* Rail */}
              <View className="w-[10px] items-center pt-1">
                <View className={`w-[9px] h-[9px] rounded-full shrink-0 ${entry.type === 'in' ? 'bg-green-600' : 'bg-[#1b2033]'}`} />
                {!isLast && <View className="flex-1 w-[1.5px] bg-[#cfd3db] mt-1" />}
              </View>

              {/* Content */}
              <View className={`flex-1 ${isLast ? '' : 'pb-4'}`}>
                <View className="flex-row justify-between items-center gap-2">
                  <Text className="text-[13.5px] font-bold text-[#1b2033]">
                    {entry.type === 'in' ? 'Punch in' : 'Punch out'} · {entry.time}
                  </Text>
                  {entry.verified !== undefined && (
                    <Text className={`text-[11.5px] font-medium shrink-0 ${entry.verified ? 'text-green-700' : 'text-red-600'}`}>
                      {entry.verified ? 'Face verified' : 'Face not verified'}
                    </Text>
                  )}
                </View>
                {!!entry.area && <Text className="text-[11.5px] text-gray-500 mt-0.5">Area: {entry.area}</Text>}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
