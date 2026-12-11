import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  premiumPerDay: string;
};

export function GwOfferCards({ premiumPerDay }: Props) {
  return (
    <View className="gap-[10px]">
      {/* Accident cover — purple */}
      <Pressable
        android_ripple={{ color: '#e5defa' }}
        className="flex-row items-center gap-3 rounded-[14px] p-[14px] bg-[#f1edfc]"
      >
        <View className="w-[38px] h-[38px] rounded-[10px] bg-white items-center justify-center shrink-0">
          <Ionicons name="shield-checkmark-outline" size={20} color="#6a4fd6" />
        </View>
        <View className="flex-1">
          <Text className="text-[13.5px] font-bold text-[#1a1a1a]">Accident cover on the road</Text>
          <Text className="text-[11.5px] text-[#6a4fd6] mt-[2px]">
            Pay per day you work · {premiumPerDay}/day
          </Text>
        </View>
      </Pressable>

      {/* EV / bike on EMI — orange */}
      <Pressable
        android_ripple={{ color: '#fde8cc' }}
        className="flex-row items-center gap-3 rounded-[14px] p-[14px] bg-[#fff3e6]"
      >
        <View className="w-[38px] h-[38px] rounded-[10px] bg-white items-center justify-center shrink-0">
          <Ionicons name="bicycle-outline" size={20} color="#e07b1f" />
        </View>
        <View className="flex-1">
          <Text className="text-[13.5px] font-bold text-[#1a1a1a]">EV / bike on EMI</Text>
          <Text className="text-[11.5px] text-[#e07b1f] mt-[2px]">EMI paid from each payout</Text>
        </View>
      </Pressable>
    </View>
  );
}
