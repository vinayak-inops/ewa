import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  welfareRegistered: boolean;
  accidentPremium: string;
  onWelfarePress?: () => void;
  onCoverPress?: () => void;
};

export function CwLinkCards({
  welfareRegistered,
  accidentPremium,
  onWelfarePress,
  onCoverPress,
}: Props) {
  return (
    <View className="gap-[10px]">
      {/* Construction welfare card */}
      <Pressable
        onPress={onWelfarePress}
        android_ripple={{ color: '#f6e1a8' }}
        className="bg-[#fff6e0] border border-[#f6e1a8] rounded-[14px] p-[14px] flex-row items-center gap-3"
      >
        <View className="w-10 h-10 rounded-[10px] bg-white border border-[#f6e1a8] items-center justify-center shrink-0">
          <Ionicons name="id-card-outline" size={20} color="#b7791f" />
        </View>
        <View className="flex-1">
          <Text className="text-[14px] font-bold text-[#1f1a16]">Construction welfare card</Text>
          <Text className="text-[12px] text-[#8a8079] mt-[2px]">
            {welfareRegistered
              ? "Registered · view your card"
              : "Not registered · we'll help you apply"}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#8a8079" />
      </Pressable>

      {/* Accident cover */}
      <Pressable
        onPress={onCoverPress}
        android_ripple={{ color: '#efecfb' }}
        className="bg-white border border-[#ebe5dd] rounded-[14px] p-[14px] flex-row items-center gap-3"
      >
        <View className="w-10 h-10 rounded-[10px] bg-[#efecfb] items-center justify-center shrink-0">
          <Ionicons name="shield-checkmark-outline" size={20} color="#6d5bd0" />
        </View>
        <View className="flex-1">
          <Text className="text-[14px] font-bold text-[#1f1a16]">Accident cover at site</Text>
          <Text className="text-[12px] text-[#8a8079] mt-[2px]">
            <Text className="text-[#6d5bd0] font-semibold">{accidentPremium}</Text>/week, cut from payout
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#8a8079" />
      </Pressable>
    </View>
  );
}
