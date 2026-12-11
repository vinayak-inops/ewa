import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  premium: string;
  onPress?: () => void;
};

export function SgInsuranceCard({ premium, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: '#1B2350' }}
      className="bg-[#12183A] border border-[#232B55] rounded-[14px] p-[14px] flex-row items-center gap-3"
    >
      <View className="w-[38px] h-[38px] rounded-[10px] bg-[#1B2350] items-center justify-center shrink-0">
        <Ionicons name="shield-outline" size={18} color="#F7B544" />
      </View>
      <View className="flex-1">
        <Text className="text-[15px] font-bold text-white">Accident cover on duty</Text>
        <Text className="text-[12px] text-[#8C93B8] mt-[3px]">From {premium}/month, cut from salary</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#8C93B8" />
    </Pressable>
  );
}
