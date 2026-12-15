import { Ionicons } from "@expo/vector-icons"
import React, { useMemo } from "react"
import { Text, View } from "react-native"

interface SummaryCardsProps {
  data: Array<{ status?: string; workflowState?: string }>
  countsOverride?: {
    total: number
    approved: number
    rejected: number
    cancelled: number
    pending: number
  }
}

type CardItemProps = {
  title: string
  value: number
  iconName: React.ComponentProps<typeof Ionicons>["name"]
  iconColor: string
  cardClass: string
  accentClass: string
}

function CardItem({ title, value, iconName, iconColor, cardClass, accentClass }: CardItemProps) {
  return (
    <View
      className={`rounded-xl border p-3.5 ${cardClass}`}
      style={{ shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-[11px] text-gray-500 font-medium">{title}</Text>
          <Text className="text-2xl font-semibold text-gray-900 mt-0.5">{value}</Text>
        </View>
        <View className={`w-10 h-10 rounded-full items-center justify-center ${accentClass}`}>
          <Ionicons name={iconName} size={20} color={iconColor} />
        </View>
      </View>
    </View>
  )
}

export default function ApplicationSummaryCards({ data, countsOverride }: SummaryCardsProps) {
  const counts = useMemo(() => {
    if (countsOverride) return countsOverride
    const norm = (s?: string) => (s || "").toString().toUpperCase()
    const total = data.length
    let approved = 0, rejected = 0, cancelled = 0, pending = 0
    for (const row of data) {
      const s = norm(row.status || row.workflowState)
      if (s === "APPROVED") approved++
      else if (s === "REJECTED") rejected++
      else if (s === "CANCELLED" || s === "CANCEL") cancelled++
      else pending++
    }
    return { total, approved, rejected, cancelled, pending }
  }, [data, countsOverride])

  return (
    <View className="gap-2.5">
      <CardItem
        title="Total Applications"
        value={counts.total}
        iconName="list-outline"
        iconColor="#374151"
        cardClass="bg-white border-gray-200"
        accentClass="bg-gray-100"
      />
      <View className="flex-row gap-2.5">
        <View className="flex-1">
          <CardItem
            title="Pending"
            value={counts.pending}
            iconName="time-outline"
            iconColor="#b45309"
            cardClass="bg-amber-50 border-amber-200"
            accentClass="bg-amber-100"
          />
        </View>
        <View className="flex-1">
          <CardItem
            title="Approved"
            value={counts.approved}
            iconName="checkmark-circle-outline"
            iconColor="#1d4ed8"
            cardClass="bg-blue-50 border-blue-200"
            accentClass="bg-blue-100"
          />
        </View>
      </View>
      <View className="flex-row gap-2.5">
        <View className="flex-1">
          <CardItem
            title="Cancelled"
            value={counts.cancelled}
            iconName="close-circle-outline"
            iconColor="#dc2626"
            cardClass="bg-red-50 border-red-200"
            accentClass="bg-red-100"
          />
        </View>
        <View className="flex-1">
          <CardItem
            title="Rejected"
            value={counts.rejected}
            iconName="close-circle-outline"
            iconColor="#991b1b"
            cardClass="bg-red-50 border-red-300"
            accentClass="bg-red-300"
          />
        </View>
      </View>
    </View>
  )
}
