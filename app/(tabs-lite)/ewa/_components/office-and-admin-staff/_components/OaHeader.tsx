import { Text, View } from 'react-native';

type Props = {
  employeeName: string;
  paddingTop: number;
};

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function getInitials(name: string): string {
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function OaHeader({ employeeName, paddingTop }: Props) {
  return (
    <View className={`flex-row justify-between items-center mb-1 mt-[${paddingTop}px]`}>
      <View>
        <Text className="text-[12px] text-[#6b7280]">{getGreeting()}</Text>
        <Text className="text-[20px] font-bold text-[#12172b] mt-[2px]">{employeeName || '[Name]'}</Text>
      </View>
      <View className="w-[38px] h-[38px] rounded-full bg-[#eef0f8] items-center justify-center">
        <Text className="text-[13px] font-bold text-[#1b2559]">{getInitials(employeeName || 'U')}</Text>
      </View>
    </View>
  );
}
