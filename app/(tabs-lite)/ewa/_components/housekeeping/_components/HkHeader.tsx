import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

type Props = {
  employeeName: string;
  languageLabel?: string;
};

function getInitials(name: string): string {
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function HkHeader({ employeeName, languageLabel = 'ಕನ್ನಡ · Kannada' }: Props) {
  const initials = getInitials(employeeName || 'U');

  return (
    <View className="flex-row items-center gap-3 mb-[14px]">
      <View className="w-11 h-11 rounded-full bg-[#ebe5fb] items-center justify-center">
        <Text className="text-[15px] font-bold text-[#4a2a9a]">{initials}</Text>
      </View>

      <View className="flex-1">
        <Text className="text-[17px] font-bold text-[#1d1b2e]">{employeeName || '[Name]'}</Text>
        <Text className="text-[12px] text-[#6f6a7d] mt-[1px]">{languageLabel}</Text>
      </View>

      <Pressable hitSlop={8} className="w-11 h-11 rounded-full bg-[#4a2a9a] items-center justify-center">
        <Ionicons name="volume-high-outline" size={20} color="#fff" />
      </Pressable>
    </View>
  );
}
