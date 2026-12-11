import { Pressable, Text, View } from 'react-native';

type Props = {
  availableBalance: string;
  dutiesCount: number;
  includesOvertime: boolean;
  onWithdraw: () => void;
};

export function SgHero({ availableBalance, dutiesCount, includesOvertime, onWithdraw }: Props) {
  return (
    <View className="bg-[#1A2558] border border-[#2B3878] rounded-2xl p-[18px] pb-4">
      <Text className="text-[13px] text-[#B8C0E6]">Available to withdraw</Text>
      <Text className="text-[40px] font-extrabold text-white tracking-[-0.5px] mt-1 mb-1">{availableBalance}</Text>
      <Text className="text-[12px] text-[#B8C0E6]">
        {dutiesCount} {dutiesCount === 1 ? 'duty' : 'duties'} counted
        {includesOvertime ? ' · includes overtime' : ''}
      </Text>
      <Pressable
        onPress={onWithdraw}
        android_ripple={{ color: '#d4960e' }}
        className="mt-[14px] w-full bg-[#F7B544] rounded-xl py-[14px] items-center"
      >
        <Text className="text-[#1A1405] text-[16px] font-bold">Withdraw now</Text>
      </Pressable>
    </View>
  );
}
