import { Ionicons } from '@expo/vector-icons';
import { Linking, Pressable, Text, View } from 'react-native';

type Props = {
  contractorName: string;
  contractorPhone?: string;
};

function getInitials(name: string): string {
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function CwContractorCard({ contractorName, contractorPhone }: Props) {
  const initials = getInitials(contractorName || 'K');

  const handleCall = () => {
    if (contractorPhone) {
      void Linking.openURL(`tel:${contractorPhone}`);
    }
  };

  return (
    <View className="bg-white border border-[#ebe5dd] rounded-[14px] p-[14px]">
      <View className="flex-row items-center gap-3">
        <View className="w-10 h-10 rounded-full bg-[#f1e7da] items-center justify-center shrink-0">
          <Text className="text-[13px] font-bold text-[#3b2a1e]">{initials}</Text>
        </View>

        <View className="flex-1 min-w-0">
          <Text className="text-[11px] text-[#8a8079]">My contractor</Text>
          <Text className="text-[15px] font-bold text-[#1f1a16]">{contractorName || '[Contractor name]'}</Text>
        </View>

        <Pressable onPress={handleCall} hitSlop={8} className="w-10 h-10 rounded-full bg-[#3b2a1e] items-center justify-center shrink-0">
          <Ionicons name="call-outline" size={18} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}
