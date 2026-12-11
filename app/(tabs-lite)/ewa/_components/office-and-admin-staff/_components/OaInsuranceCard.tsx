import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  onPress?: () => void;
};

export function OaInsuranceCard({ onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: '#c6eade' }}
      className="bg-[#e3f4ef] rounded-[14px] p-4 flex-row items-center gap-[14px]"
    >
      <View className="w-9 h-9 rounded-[10px] bg-white/70 items-center justify-center shrink-0">
        <Ionicons name="shield-checkmark-outline" size={18} color="#2e7d6b" />
      </View>
      <View className="flex-1">
        <Text className="text-[14px] font-semibold text-[#12172b]">Family health insurance</Text>
        <Text className="text-[12px] text-[#6b7280] mt-[2px]">Top up your company cover</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color="#6b7280" />
    </Pressable>
  );
}
