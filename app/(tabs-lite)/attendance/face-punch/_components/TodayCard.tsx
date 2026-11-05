import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type FirstPunch = { time: string; location: string; isIn: boolean };

type Props = {
  firstPunch:    FirstPunch | null;
  workedDisplay: string;
  progressPct:   number;
  shiftEnd:      string;
  onFullHistory: () => void;
};

export function TodayCard({ firstPunch, workedDisplay, progressPct, shiftEnd, onFullHistory }: Props) {
  return (
    <>
      {/* Section header */}
      <View className="flex-row justify-between items-center px-4 pt-3.5 pb-2">
        <Text className="text-[11px] font-bold tracking-widest text-gray-500 uppercase">
          Today
        </Text>
        <Pressable onPress={onFullHistory} hitSlop={8}>
          <Text className="text-xs font-semibold text-gray-900 underline">Full history</Text>
        </Pressable>
      </View>

      {/* Card */}
      <View className="mx-3 rounded-xl border border-gray-200 bg-white overflow-hidden">

        {/* Worked + pill */}
        <View className="flex-row justify-between items-start p-3.5 pb-0">
          <View>
            <Text className="text-xs text-gray-500 mb-0.5">Worked so far</Text>
            <Text className="text-[28px] font-extrabold text-gray-900 tracking-tight mt-0.5">
              {workedDisplay}
            </Text>
          </View>
          <View className="bg-green-100 px-2.5 py-1 rounded-full mt-1">
            <Text className="text-xs font-semibold text-green-700">
              {firstPunch ? 'On shift' : 'Not started'}
            </Text>
          </View>
        </View>

        {/* Progress bar */}
        <View className="h-1 bg-gray-200 rounded mx-3.5 mt-3 mb-3.5 overflow-hidden">
          <View
            className="h-full bg-green-700 rounded"
            style={{ width: `${Math.round(progressPct * 100)}%` }}
          />
        </View>

        {/* Timeline */}
        <View className="px-3.5 pb-3.5">

          {/* Punch in row */}
          <View className="flex-row gap-2.5">
            <View className="w-3 items-center">
              <View className={`w-[9px] h-[9px] rounded-full mt-1 shrink-0 ${firstPunch ? 'bg-green-800' : 'border-[1.5px] border-gray-500 bg-white'}`} />
              <View className="flex-1 w-[1.5px] bg-green-800 my-[3px]" style={{ minHeight: 22 }} />
            </View>
            <View className="flex-1 pb-2">
              <View className="flex-row justify-between items-center">
                <Text className="text-[13px] text-gray-900">
                  Punch in · <Text className="font-medium">{firstPunch?.time ?? '--:--'}</Text>
                </Text>
                {firstPunch && (
                  <Text className="text-xs font-medium text-green-700">Face verified</Text>
                )}
              </View>
              {firstPunch && (
                <Text className="text-[11px] text-gray-500 mt-0.5">
                  Area: {firstPunch.location}
                </Text>
              )}
            </View>
          </View>

          {/* Punch out row */}
          <View className="flex-row gap-2.5">
            <View className="w-3 items-center">
              <View className="w-[9px] h-[9px] rounded-full mt-1 shrink-0 border-[1.5px] border-gray-500 bg-white" />
            </View>
            <View className="flex-1">
              <Text className="text-[13px] text-gray-900">
                Punch out · due <Text className="font-medium">{shiftEnd}</Text>
              </Text>
            </View>
          </View>

        </View>
      </View>
    </>
  );
}
