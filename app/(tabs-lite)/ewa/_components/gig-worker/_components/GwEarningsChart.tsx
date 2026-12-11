import { Text, View } from 'react-native';

export type DailyEarning = {
  label: string;
  amount: number;
  isToday?: boolean;
};

type Props = {
  earnings: DailyEarning[];
  rangeLabel: string;
  axisStart: string;
  axisMid: string;
};

export function GwEarningsChart({ earnings, rangeLabel, axisStart, axisMid }: Props) {
  const max = Math.max(...earnings.map((e) => e.amount), 1);

  return (
    <View className="bg-white border border-[#e7e7e7] rounded-[14px] p-[14px] elevation-1">
      {/* Header */}
      <View className="flex-row justify-between items-center mb-[14px]">
        <Text className="text-[14px] font-bold text-[#1a1a1a]">Daily earnings</Text>
        <Text className="text-[11px] text-[#7a7a7a]">{rangeLabel}</Text>
      </View>

      {/* Bar chart */}
      <View className="flex-row items-end gap-1 h-[110px]">
        {earnings.map((item, i) => {
          const heightPct = Math.max((item.amount / max) * 100, 6);
          return (
            <View key={i} className="flex-1 h-full justify-end">
              <View className={`w-full rounded-[3px] h-[${heightPct}%] ${item.isToday ? 'bg-[#0f3d2e]' : 'bg-[#8fd4b5]'}`} />
            </View>
          );
        })}
      </View>

      {/* Axis */}
      <View className="flex-row justify-between border-t border-[#e7e7e7] pt-[6px] mt-[6px]">
        <Text className="text-[10.5px] text-[#7a7a7a]">{axisStart}</Text>
        <Text className="text-[10.5px] text-[#7a7a7a]">{axisMid}</Text>
        <Text className="text-[10.5px] text-[#7a7a7a]">Today</Text>
      </View>
    </View>
  );
}
