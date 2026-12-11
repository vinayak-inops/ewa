import { Pressable, Text, View } from 'react-native';

type Props = {
  pfBalance: string;
  uanLinked: boolean;
  esiActive: boolean;
};

export function FwBenefitsRow({ pfBalance, uanLinked, esiActive }: Props) {
  return (
    <View className="flex-row gap-[10px] mb-3">
      {/* PF card — green tint */}
      <Pressable className="flex-1 bg-[#e9f7ef] rounded-[14px] p-3 gap-[2px]">
        <Text className="text-[12px] text-[#6b7280] font-medium">PF balance</Text>
        <Text className="text-[20px] font-extrabold text-[#141a2b] mt-[2px]">{pfBalance}</Text>
        <Text className="text-[11px] text-[#6b7280] mt-[2px]">{uanLinked ? 'UAN linked' : 'UAN not linked'}</Text>
      </Pressable>

      {/* ESI card — blue tint */}
      <Pressable className="flex-1 bg-[#eaf0fd] rounded-[14px] p-3 gap-[2px]">
        <Text className="text-[12px] text-[#6b7280] font-medium">ESI card</Text>
        <Text className="text-[20px] font-extrabold text-[#141a2b] mt-[2px]">{esiActive ? 'Active' : 'Inactive'}</Text>
        <Text className="text-[11px] text-[#6b7280] mt-[2px]">Family covered · show at clinic</Text>
      </Pressable>
    </View>
  );
}
