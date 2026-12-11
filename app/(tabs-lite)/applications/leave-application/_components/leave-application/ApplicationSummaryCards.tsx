// Path: app/(tabs-lite)/applications/leave-application/components/ApplicationSummaryCards.tsx

import { Ionicons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Text, View } from 'react-native';

interface SummaryCardsProps {
  data: Array<{ status?: string; workflowState?: string }>;
  countsOverride?: {
    total: number;
    approved: number;
    rejected: number;
    cancelled: number;
    pending: number;
  };
}

type CardItemProps = {
  title: string;
  value: number;
  iconName: React.ComponentProps<typeof Ionicons>['name'];
  iconColor: string;
  cardBg: string;
  cardBorder: string;
  accentBg: string;
};

function CardItem({ title, value, iconName, iconColor, cardBg, cardBorder, accentBg }: CardItemProps) {
  return (
    <View className={`rounded-xl border p-[14px] shadow-sm bg-[${cardBg}] border-[${cardBorder}]`}>
      <View className="flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-[11px] text-[#6b7280] font-medium">{title}</Text>
          <Text className="text-2xl font-semibold text-[#111827] mt-[2px]">{value}</Text>
        </View>
        <View className={`w-10 h-10 rounded-[20px] items-center justify-center bg-[${accentBg}]`}>
          <Ionicons name={iconName} size={20} color={iconColor} />
        </View>
      </View>
    </View>
  );
}

export default function ApplicationSummaryCards({ data, countsOverride }: SummaryCardsProps) {
  const counts = useMemo(() => {
    if (countsOverride) return countsOverride;

    const norm = (s?: string) => (s || '').toString().toUpperCase();
    const total = data.length;
    let approved = 0, rejected = 0, cancelled = 0, pending = 0;

    for (const row of data) {
      const s = norm(row.status || row.workflowState);
      if (s === 'APPROVED') approved++;
      else if (s === 'REJECTED') rejected++;
      else if (s === 'CANCELLED' || s === 'CANCEL') cancelled++;
      else pending++;
    }

    return { total, approved, rejected, cancelled, pending };
  }, [data, countsOverride]);

  return (
    <View className="gap-[10px]">
      {/* Row 1: Total (full width) */}
      <CardItem
        title="Total Applications"
        value={counts.total}
        iconName="list-outline"
        iconColor="#374151"
        cardBg="#ffffff"
        cardBorder="#e5e7eb"
        accentBg="#f3f4f6"
      />

      {/* Row 2: Approved + Rejected */}
      <View className="flex-row gap-[10px]">
        <View className="flex-1">
          <CardItem
            title="Approved"
            value={counts.approved}
            iconName="checkmark-circle-outline"
            iconColor="#16a34a"
            cardBg="#f0fdf4"
            cardBorder="#dcfce7"
            accentBg="#dcfce7"
          />
        </View>
        <View className="flex-1">
          <CardItem
            title="Rejected"
            value={counts.rejected}
            iconName="close-circle-outline"
            iconColor="#dc2626"
            cardBg="#fef2f2"
            cardBorder="#fee2e2"
            accentBg="#fee2e2"
          />
        </View>
      </View>

      {/* Row 3: Cancelled + Pending */}
      <View className="flex-row gap-[10px]">
        <View className="flex-1">
          <CardItem
            title="Cancelled"
            value={counts.cancelled}
            iconName="close-circle-outline"
            iconColor="#374151"
            cardBg="#f9fafb"
            cardBorder="#e5e7eb"
            accentBg="#e5e7eb"
          />
        </View>
        <View className="flex-1">
          <CardItem
            title="Pending"
            value={counts.pending}
            iconName="time-outline"
            iconColor="#2563eb"
            cardBg="#eff6ff"
            cardBorder="#dbeafe"
            accentBg="#dbeafe"
          />
        </View>
      </View>
    </View>
  );
}

