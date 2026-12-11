import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

export function FwSendMoneyCard() {
  return (
    <Pressable
      android_ripple={{ color: '#fff4e0' }}
      className="bg-white border border-[#e6e8ee] rounded-[14px] p-[14px] flex-row items-center gap-3 mb-3"
    >
      <View className="w-9 h-9 rounded-[10px] bg-[#fff4e0] items-center justify-center shrink-0">
        <Ionicons name="home-outline" size={18} color="#b26a00" />
      </View>
      <View className="flex-1">
        <Text className="text-[14px] font-bold text-[#141a2b]">Send money home</Text>
        <Text className="text-[12px] text-[#6b7280] mt-[1px]">To family's bank or UPI</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#6b7280" />
    </Pressable>
  );
}
