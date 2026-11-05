import { Text, TouchableOpacity, View } from 'react-native';

type Props = {
  message: string;
  sub:     string;
  onAct?:  () => void;
};

export function MedicalAlert({ message, sub, onAct }: Props) {
  return (
    <View className="bg-white rounded-[14px] p-4 flex-row items-center justify-between mx-4 mb-5">
      <View className="flex-1 mr-3">
        <View className="flex-row items-center mb-1">
          <View className="w-2 h-2 rounded-full bg-amber-400 mr-[7px]" />
          <Text className="text-[#0f172a] text-[13px] font-bold">{message}</Text>
        </View>
        <Text className="text-slate-500 text-[11.5px] font-normal leading-4">{sub}</Text>
      </View>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onAct}
        className="bg-slate-100 rounded-lg px-3.5 py-2"
      >
        <Text className="text-[#0f172a] text-xs font-bold">Act</Text>
      </TouchableOpacity>
    </View>
  );
}
