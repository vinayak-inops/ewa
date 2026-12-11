import { Pressable, Text, View } from 'react-native';

type Props = {
  leaveDays: number;
  onApply?: () => void;
};

export function OaLeaveCard({ leaveDays, onApply }: Props) {
  return (
    <View className="border border-[#e6e8ef] rounded-[14px] bg-white p-4 flex-row justify-between items-center">
      <View>
        <Text className="text-[12px] text-[#6b7280]">Leave balance</Text>
        <Text className="text-[18px] font-bold text-[#12172b] mt-[2px]">{leaveDays} days</Text>
      </View>
      <Pressable
        onPress={onApply}
        android_ripple={{ color: '#eef0f8' }}
        className="border border-[#e6e8ef] rounded-[10px] py-2 px-4 bg-white"
      >
        <Text className="text-[13px] font-semibold text-[#1b2559]">Apply</Text>
      </Pressable>
    </View>
  );
}
