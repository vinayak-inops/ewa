import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

const GRID_ITEMS = [
  {
    id: 'bike-loan',
    label: 'Bike loan',
    sublabel: 'New two-wheeler, EMI\ncut from salary',
    icon: 'bicycle-outline' as const,
    iconColor: '#ea580c',
    bgClass: 'bg-[#fff7ed]',
    iconBgClass: 'bg-[#ea580c22]',
  },
  {
    id: 'personal-loan',
    label: 'Personal loan',
    sublabel: 'For bigger needs, repay\nin easy EMIs',
    icon: 'card-outline' as const,
    iconColor: '#2563eb',
    bgClass: 'bg-[#eff6ff]',
    iconBgClass: 'bg-[#2563eb22]',
  },
  {
    id: 'accident-cover',
    label: 'Accident cover',
    sublabel: 'Protection on and off\nthe job',
    icon: 'shield-outline' as const,
    iconColor: '#7c3aed',
    bgClass: 'bg-[#f5f3ff]',
    iconBgClass: 'bg-[#7c3aed22]',
  },
  {
    id: 'life-cover',
    label: 'Life cover',
    sublabel: "Secure your family's\nfuture.",
    icon: 'heart-outline' as const,
    iconColor: '#e11d48',
    bgClass: 'bg-[#fff1f2]',
    iconBgClass: 'bg-[#e11d4822]',
  },
];

export function EwaMoreForYou() {
  return (
    <View className="bg-white rounded-2xl p-4 mt-3">
      {/* Header */}
      <View className="flex-row justify-between items-center mb-[14px]">
        <Text className="text-[15px] font-bold text-[#0f172a]">More for you</Text>
        <Pressable hitSlop={8}>
          <Text className="text-[13px] font-semibold text-[#2563eb]">See all</Text>
        </Pressable>
      </View>

      {/* Featured — Medical insurance */}
      <Pressable className="flex-row items-center bg-[#f0fdf4] rounded-xl p-3 mb-3 gap-3">
        <View className="w-11 h-11 rounded-[10px] bg-[#ccfbf1] items-center justify-center">
          <Ionicons name="shield-checkmark-outline" size={22} color="#0d9488" />
        </View>
        <View className="flex-1">
          <Text className="text-[10px] font-bold text-[#0d9488] tracking-[0.5px] mb-[2px]">FAMILY COVER</Text>
          <Text className="text-[14px] font-bold text-[#0f172a] mb-[2px]">Medical insurance</Text>
          <Text className="text-[12px] text-[#64748b] leading-4">Hospital bills covered for you and family. From ₹{'{premium}'}/month.</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#64748b" />
      </Pressable>

      {/* 2×2 grid */}
      <View className="flex-row flex-wrap gap-[10px] mb-[14px]">
        {GRID_ITEMS.map((item) => (
          <Pressable key={item.id} className={`w-[47.5%] rounded-xl p-3 gap-2 ${item.bgClass}`}>
            <View className={`w-9 h-9 rounded-lg items-center justify-center ${item.iconBgClass}`}>
              <Ionicons name={item.icon} size={20} color={item.iconColor} />
            </View>
            <Text className="text-[13px] font-bold text-[#0f172a]">{item.label}</Text>
            <Text className="text-[11px] text-[#64748b] leading-[15px]">{item.sublabel}</Text>
          </Pressable>
        ))}
      </View>

      {/* Footer */}
      <Text className="text-[11px] text-[#94a3b8] leading-4 text-center">
        Advances provided by Emerald (NBFC), our lending partner.{'\n'}
        Fees are shown before you confirm.{' '}
        <Text className="text-[#2563eb] font-semibold">Terms &amp; rules</Text>
      </Text>
    </View>
  );
}
