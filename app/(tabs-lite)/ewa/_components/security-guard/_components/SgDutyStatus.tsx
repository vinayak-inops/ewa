import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

type Props = {
  dutyType: string;
  shiftTime: string;
  clientSite: string;
  postLabel: string;
};

export function SgDutyStatus({ dutyType, shiftTime, clientSite, postLabel }: Props) {
  const isNight = dutyType.toLowerCase().includes('night');

  return (
    <View className="bg-[#12183A] border border-[#232B55] rounded-[14px] p-[14px] flex-row items-center gap-3">
      <View className="w-[38px] h-[38px] rounded-[10px] bg-[#1B2350] items-center justify-center shrink-0">
        <Ionicons
          name={isNight ? 'moon-outline' : 'sunny-outline'}
          size={18}
          color="#F7B544"
        />
      </View>
      <View className="flex-1">
        <Text className="text-[15px] font-bold text-white">
          {dutyType} · {shiftTime}
        </Text>
        <Text className="text-[12px] text-[#8C93B8] mt-[3px]">
          {clientSite}, {postLabel} · duty counted
        </Text>
      </View>
    </View>
  );
}
