import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useRef } from "react"
import { Animated, Pressable, ScrollView, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

interface SuccessRow { label: string; value: string }

interface SpecialLeaveSubmitSuccessProps {
  variant?: "success" | "cancel" | "reject"
  title?: string
  subtitle?: string
  rows?: SuccessRow[]
  primaryLabel?: string
  showSecondary?: boolean
  onDone: () => void
  onTrack?: () => void
}

export default function SpecialLeaveSubmitSuccess({
  variant = "success",
  title,
  subtitle,
  rows,
  primaryLabel,
  showSecondary = false,
  onDone,
  onTrack,
}: SpecialLeaveSubmitSuccessProps) {
  const isCancel = variant === "cancel"
  const isReject = variant === "reject"
  const isNeg    = isCancel || isReject

  const tickBg   = isNeg ? "#c62828" : "#1f6b3f"
  const haloBg   = isNeg ? "#fdecea" : "#e8f3ec"

  const haloAnim = useRef(new Animated.Value(0)).current
  const tickAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.sequence([
      Animated.spring(haloAnim, { toValue: 1, useNativeDriver: true, damping: 14, stiffness: 120 }),
      Animated.spring(tickAnim, { toValue: 1, useNativeDriver: true, damping: 10, stiffness: 180 }),
    ]).start()
  }, [])

  const haloScale  = haloAnim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] })
  const haloOpac   = haloAnim.interpolate({ inputRange: [0, 1], outputRange: [0,   1] })
  const tickScale  = tickAnim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] })

  const defaultTitle    = isReject ? "Request Rejected" : isCancel ? "Request Cancelled" : "Request Submitted"
  const defaultSubtitle = isReject
    ? "The special leave request has been rejected."
    : isCancel
    ? "Your special leave request has been cancelled."
    : "Your special leave request has been submitted and is pending approval."
  const defaultPrimary = isReject ? "Close" : isCancel ? "Done" : "Back to Applications"

  const today = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  const defaultRows: SuccessRow[] = [
    { label: "Type",       value: "Special Leave" },
    { label: "Applied on", value: today },
    { label: "Status",     value: isReject ? "Rejected" : isCancel ? "Cancelled" : "Pending" },
  ]

  const displayRows = rows && rows.length > 0 ? rows : defaultRows

  return (
    <View className="flex-1 bg-[#1b2333]">
      <SafeAreaView edges={["top"]} className="bg-[#1b2333]" />

      {/* hero */}
      <View className="bg-[#1b2333] items-center justify-center pt-10 pb-16 px-6">
        <Animated.View
          style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: haloBg, transform: [{ scale: haloScale }], opacity: haloOpac }}
          className="items-center justify-center mb-6"
        >
          <Animated.View style={{ transform: [{ scale: tickScale }] }}>
            <View
              className="w-16 h-16 rounded-full items-center justify-center"
              style={{ backgroundColor: tickBg, shadowColor: tickBg, shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 }}
            >
              <Ionicons name={isNeg ? "close" : "checkmark"} size={32} color="#fff" />
            </View>
          </Animated.View>
        </Animated.View>

        <Text className="text-[22px] font-extrabold text-white text-center mb-2">
          {title ?? defaultTitle}
        </Text>
        <Text className="text-[13px] text-white/60 text-center leading-5 px-4">
          {subtitle ?? defaultSubtitle}
        </Text>
      </View>

      {/* card */}
      <View
        className="flex-1 bg-[#f3f5f9] rounded-t-3xl -mt-10 px-4 pt-6"
        style={{ shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: -4 }, elevation: 10 }}
      >
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>

          {/* icon chip */}
          <View className="items-center mb-5">
            <View className="w-12 h-12 rounded-2xl bg-[#f3e8ff] items-center justify-center">
              <Ionicons name="document-text-outline" size={24} color="#7c3aed" />
            </View>
          </View>

          {/* rows */}
          <View
            className="bg-white rounded-2xl overflow-hidden mb-5"
            style={{ shadowColor: "#14213a", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }}
          >
            {displayRows.map((row, i) => (
              <View
                key={row.label}
                className={`flex-row items-center justify-between px-4 py-[13px] ${i < displayRows.length - 1 ? "border-b border-[#f0f2f5]" : ""}`}
              >
                <Text className="text-[13px] text-[#7a8499]">{row.label}</Text>
                <Text className="text-[13px] font-semibold text-[#1b2333] flex-1 text-right ml-4" numberOfLines={2}>{row.value}</Text>
              </View>
            ))}
          </View>

          {/* actions */}
          <Pressable
            onPress={onDone}
            className="items-center justify-center py-[15px] rounded-2xl bg-[#1f6b3f] active:bg-[#185a34] mb-3"
            style={{ shadowColor: "#1f6b3f", shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 5 }}
          >
            <Text className="text-[15px] font-bold text-white">{primaryLabel ?? defaultPrimary}</Text>
          </Pressable>

          {showSecondary && onTrack && (
            <Pressable onPress={onTrack} className="items-center justify-center py-[13px] rounded-2xl bg-white border border-[#e7eaf0] active:opacity-80">
              <Text className="text-[14px] font-semibold text-[#1b2333]">Track request</Text>
            </Pressable>
          )}
        </ScrollView>
      </View>
    </View>
  )
}
