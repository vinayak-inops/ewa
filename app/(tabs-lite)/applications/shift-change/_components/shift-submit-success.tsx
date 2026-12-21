import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import {
  Animated, Easing, StatusBar,
  Text, TouchableOpacity, View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Row { label: string; value: string; kind?: "text" | "status" }

interface Props {
  variant?: "success" | "cancel" | "reject"
  title?: string
  subtitle?: string
  rows?: Row[]
  primaryLabel?: string
  showSecondary?: boolean
  fromDate?: string
  toDate?: string
  shiftName?: string
  onDone: () => void
  onTrack?: () => void
}

function appliedOnNow() {
  const d = new Date()
  return (
    d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) +
    ", " +
    d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
  )
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function ShiftSubmitSuccess({
  variant = "success",
  title,
  subtitle,
  rows: rowsProp,
  primaryLabel,
  showSecondary = true,
  fromDate = "—",
  toDate = "—",
  shiftName = "—",
  onDone,
  onTrack,
}: Props) {
  const insets    = useSafeAreaInsets()
  const haloAnim  = useRef(new Animated.Value(0)).current
  const tickAnim  = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.sequence([
      Animated.timing(haloAnim, { toValue: 1, duration: 450, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }),
      Animated.timing(tickAnim, { toValue: 1, duration: 320, easing: Easing.out(Easing.ease), useNativeDriver: true }),
    ]).start()
  }, [])

  const haloScale = haloAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] })
  const tickScale = tickAnim.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] })

  const isCancel = variant === "cancel"
  const isReject = variant === "reject"
  const isNeg    = isCancel || isReject

  const haloBg   = isNeg ? "rgba(198,40,40,0.25)" : "rgba(31,107,63,0.25)"
  const tickBg   = isNeg ? "#c62828" : "#1f6b3f"
  const iconName = isNeg ? "close" : "checkmark"

  const resolvedTitle    = title    ?? (isReject ? "Request Rejected" : isCancel ? "Request Cancelled" : "Request Submitted")
  const resolvedSubtitle = subtitle ?? (
    isReject ? "The shift change request has been rejected." :
    isCancel ? "Your shift change request has been cancelled." :
    "Your shift change request has been submitted and is pending approval."
  )
  const resolvedPrimaryLabel = primaryLabel ?? (isNeg ? "Done" : "Track request")

  const defaultRows: Row[] = isNeg ? [] : [
    { label: "Type",       value: "Shift Change",   kind: "text"   },
    { label: "From date",  value: fromDate,          kind: "text"   },
    { label: "To date",    value: toDate,            kind: "text"   },
    { label: "Shift",      value: shiftName,         kind: "text"   },
    { label: "Applied on", value: appliedOnNow(),    kind: "text"   },
    { label: "Status",     value: "Pending",         kind: "status" },
  ]
  const rows = rowsProp ?? defaultRows

  return (
    <View className="flex-1 bg-[#f3f5f9]">
      <StatusBar barStyle="light-content" backgroundColor="#1b2333" />

      {/* Hero */}
      <View className="bg-[#1b2333]">
        <SafeAreaView edges={["top"]} className="bg-[#1b2333]">
          <View className="pt-11 pb-[84px] px-6 items-center">
            {/* Halo + icon */}
            <Animated.View style={{
              width: 76, height: 76, borderRadius: 38,
              backgroundColor: haloBg,
              alignItems: "center", justifyContent: "center",
              marginBottom: 18,
              opacity: haloAnim, transform: [{ scale: haloScale }],
            }}>
              <Animated.View style={{
                width: 54, height: 54, borderRadius: 27,
                backgroundColor: tickBg,
                alignItems: "center", justifyContent: "center",
                opacity: tickAnim, transform: [{ scale: tickScale }],
              }}>
                <Ionicons name={iconName as any} size={24} color="#fff" />
              </Animated.View>
            </Animated.View>

            <Text className="text-xl font-bold text-white text-center">{resolvedTitle}</Text>
            <Text className="text-[13px] text-[#b7c0d1] mt-2 leading-5 text-center max-w-[280px]">
              {resolvedSubtitle}
            </Text>
          </View>
        </SafeAreaView>
      </View>

      {/* Content — overlaps hero by 56px */}
      <View className="flex-1 -mt-14">

        {/* Card */}
        <View className="flex-1 px-4">
          <View
            className="bg-white border border-[#e7eaf0] rounded-2xl overflow-hidden"
            style={{ shadowColor: "#14213a", shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}
          >
            {rows.map((row, i) => (
              <View
                key={row.label}
                className={`flex-row justify-between items-center px-4 py-[13px] gap-4 ${i < rows.length - 1 ? "border-b border-[#e7eaf0]" : ""}`}
              >
                <Text className="text-[13px] text-[#7a8499]">{row.label}</Text>
                {row.kind === "status" ? (
                  <View className="bg-[#fdf3e1] px-2.5 py-1 rounded-2xl">
                    <Text className="text-[11px] font-semibold text-[#d97706]">{row.value}</Text>
                  </View>
                ) : (
                  <Text className="text-[13px] font-semibold text-[#1b2333] text-right shrink">{row.value}</Text>
                )}
              </View>
            ))}
          </View>

          <Text className="text-center text-xs text-[#7a8499] leading-[18px] mt-4 mx-5">
            {isNeg
              ? "The employee will be notified of this decision."
              : "You'll get a notification when your manager approves or rejects it."}
          </Text>
        </View>

        {/* Actions */}
        <View
          className="px-4 pt-6 gap-1.5"
          style={{ paddingBottom: insets.bottom > 0 ? insets.bottom + 8 : 20 }}
        >
          <TouchableOpacity
            onPress={onTrack ?? onDone}
            className="bg-[#1f6b3f] rounded-xl py-[15px] items-center"
          >
            <Text className="text-[15px] font-semibold text-white">{resolvedPrimaryLabel}</Text>
          </TouchableOpacity>
          {showSecondary && (
            <TouchableOpacity onPress={onDone} className="items-center py-3">
              <Text className="text-sm text-[#1b2333]">Back to applications</Text>
            </TouchableOpacity>
          )}
        </View>

      </View>
    </View>
  )
}
