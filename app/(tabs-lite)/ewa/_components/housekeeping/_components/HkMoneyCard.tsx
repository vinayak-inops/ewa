import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  availableBalance: string;
  onTakeMoney: () => void;
};

function CashIllustration() {
  return (
    <View className="w-14 h-[42px] mb-2 relative items-center justify-end">
      {/* Back note */}
      <View className="absolute w-11 h-7 rounded-[5px] bg-[#7fcf9f] top-0 left-[6px] -rotate-[4deg]" />
      {/* Front note */}
      <View className="absolute w-11 h-7 rounded-[5px] bg-[#a6e3c0] border-[1.5px] border-[#4a2a9a] bottom-0 left-0 items-center justify-center">
        <View className="w-3 h-3 rounded-full bg-[#4a2a9a]/35" />
      </View>
    </View>
  );
}

export function HkMoneyCard({ availableBalance, onTakeMoney }: Props) {
  return (
    <View className="bg-[#4a2a9a] rounded-[18px] p-[22px] pb-4 items-center">
      <CashIllustration />
      <Text className="text-[13px] text-[#c9bdf0] mb-[2px]">You can take</Text>
      <Text className="text-[34px] font-extrabold text-white tracking-[-0.5px] mb-[14px]">{availableBalance}</Text>
      <Pressable
        onPress={onTakeMoney}
        android_ripple={{ color: '#ebe5fb' }}
        className="w-full flex-row items-center justify-center gap-2 bg-white rounded-xl py-[14px]"
      >
        <Ionicons name="arrow-down" size={18} color="#4a2a9a" />
        <Text className="text-[#4a2a9a] text-[15px] font-bold">Take money</Text>
      </Pressable>
    </View>
  );
}
