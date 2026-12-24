import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  employeeName: string;
  paddingTop: number;
};

export function SgHeader({ employeeName, paddingTop }: Props) {
  return (
    <View className="flex-row justify-between items-center mb-1" style={{ paddingTop: paddingTop }}>
      <View>
        <Text className="text-[12px] text-[#8C93B8]">Salary++</Text>
        <Text className="text-[20px] font-bold text-white mt-[2px]">{employeeName || '[Name]'}</Text>
      </View>
      <Pressable
        hitSlop={6}
        className="flex-row items-center gap-[6px] border border-[#232B55] rounded-[10px] px-3 py-2"
      >
        <Ionicons name="call-outline" size={15} color="#fff" />
        <Text className="text-white text-[13px] font-semibold">Help</Text>
      </Pressable>
    </View>
  );
}
