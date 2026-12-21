import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useRef } from "react"
import { Animated, Pressable, ScrollView, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

interface SuccessRow { label: string; value: string }

interface Props {
  variant: "success" | "cancel" | "reject"
  title?: string
  subtitle?: string
  rows?: SuccessRow[]
  primaryLabel?: string
  showSecondary?: boolean
  onDone: () => void
  onTrack?: () => void
}

function todayDisplay() {
  return new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
}

export default function LeaveSubmitSuccess({
  variant,
  title,
  subtitle,
  rows,
  primaryLabel,
  showSecondary = false,
  onDone,
  onTrack,
}: Props) {
  const isSuccess = variant === "success"
  const isCancel  = variant === "cancel"
  const isReject  = variant === "reject"
  const isNeg     = isCancel || isReject

  const tickBg = isNeg ? "#c62828" : "#1f6b3f"

  const defaultTitle = isSuccess ? "Application Submitted" : isCancel ? "Application Cancelled" : "Application Rejected"
  const defaultSub   = isSuccess
    ? "Your leave application has been submitted successfully and is now pending approval."
    : isCancel
    ? "Your leave application has been cancelled."
    : "This leave application has been rejected."

  const defaultRows: SuccessRow[] = [
    { label: "Type",       value: "Leave Application" },
    { label: "Applied on", value: todayDisplay() },
    { label: "Status",     value: isSuccess ? "Pending" : isCancel ? "Cancelled" : "Rejected" },
  ]

  const displayRows = rows ?? defaultRows

  const scale       = useRef(new Animated.Value(0)).current
  const opacity     = useRef(new Animated.Value(0)).current
  const haloScale   = useRef(new Animated.Value(0.6)).current
  const haloOpacity = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale,   { toValue: 1, useNativeDriver: true, tension: 60, friction: 7 }),
      Animated.timing(opacity, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.spring(haloScale,   { toValue: 1, useNativeDriver: true, tension: 40, friction: 8 }),
      Animated.timing(haloOpacity, { toValue: 0.18, duration: 500, useNativeDriver: true }),
    ]).start()
  }, [])

  return (
    <View className="flex-1 bg-[#1b2333]">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>

        {/* hero */}
        <View className="items-center pt-16 pb-64 px-6">
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute", width: 220, height: 220, borderRadius: 110,
              backgroundColor: tickBg, top: 40, alignSelf: "center",
              opacity: haloOpacity, transform: [{ scale: haloScale }],
            }}
          />
          <Animated.View style={{ transform: [{ scale }], opacity }}>
            <View
              style={{
                width: 100, height: 100, borderRadius: 50,
                backgroundColor: tickBg,
                alignItems: "center", justifyContent: "center",
                shadowColor: tickBg, shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.4, shadowRadius: 16, elevation: 8,
              }}
            >
              <Ionicons name={isNeg ? "close" : "checkmark"} size={48} color="#fff" />
            </View>
          </Animated.View>

          <Text className="text-2xl font-extrabold text-white text-center mt-6 mb-2">
            {title ?? defaultTitle}
          </Text>
          <Text className="text-sm text-white/60 text-center leading-5 px-4">
            {subtitle ?? defaultSub}
          </Text>
        </View>

        {/* summary card */}
        <View
          className="-mt-56 mx-4 bg-white rounded-3xl px-5 pt-6 pb-4"
          style={{ shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 16, elevation: 6 }}
        >
          <View className="flex-row items-center gap-3 pb-4 mb-4 border-b border-[#f0f2f5]">
            <View className="w-10 h-10 rounded-xl bg-[#e0f7f0] items-center justify-center">
              <Ionicons name="calendar-outline" size={20} color="#00897b" />
            </View>
            <View>
              <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-widest">Leave Application</Text>
              <Text className="text-[13px] font-bold text-[#1b2333] mt-0.5">Time Away Request</Text>
            </View>
          </View>

          {displayRows.map((row, i) => (
            <View key={i} className="flex-row items-center justify-between py-[10px] border-b border-[#f0f2f5]">
              <Text className="text-[13px] text-[#7a8499]">{row.label}</Text>
              <Text className="text-[13px] font-semibold text-[#1b2333]">{row.value}</Text>
            </View>
          ))}

          <SafeAreaView edges={["bottom"]} className="mt-4">
            <Pressable
              onPress={onDone}
              className="rounded-2xl py-4 items-center justify-center active:opacity-80"
              style={{ backgroundColor: tickBg, shadowColor: tickBg, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}
            >
              <Text className="text-[15px] font-bold text-white">{primaryLabel ?? "Done"}</Text>
            </Pressable>

            {showSecondary && onTrack && (
              <Pressable onPress={onTrack} className="mt-3 items-center py-2 active:opacity-70">
                <Text className="text-[13px] font-semibold text-[#1b2333]">Track Application</Text>
              </Pressable>
            )}
          </SafeAreaView>
        </View>
      </ScrollView>
    </View>
  )
}
