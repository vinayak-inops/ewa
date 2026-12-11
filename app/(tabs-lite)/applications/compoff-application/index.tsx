import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { Ionicons } from "@expo/vector-icons"
import { useLocalSearchParams, useRouter } from "expo-router"
import React, { useState } from "react"
import { Pressable, StatusBar, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import CompoffApplication from "./_components/CompoffApplication"
import CompoffApplicationApprover from "./_components/CompoffApplicationApprover"

export default function CompoffApplicationPage() {
  const { mode } = useLocalSearchParams<{ mode?: string }>()
  const router = useRouter()

  const { loading } = useRolePermissions()

  const applierPerms  = useScreenPermissions("applicationApplier",  "compOff")
  const approverPerms = useScreenPermissions("applicationApprover", "compOff")

  const isSelfPermission = loading ? false : !!(applierPerms?.self)
  const isAllPermission  = loading ? false : !!(applierPerms?.all)

  const canViewApps = mode !== "approver" && (loading ? false : !!(isSelfPermission || isAllPermission))
  const isApprover  = mode !== "applier"  && (loading ? false : !!(approverPerms?.approve || approverPerms?.reject || approverPerms?.cancel))

  const [refreshTrigger] = useState(0)

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#14213a" />

      <View className="flex-1 bg-[#f3f5f9]">

        {/* ── Header ── */}
        <SafeAreaView edges={['top']} className="bg-[#14213a]">
          <View className="flex-row items-center px-4 pt-[14px] pb-[18px]">
            <Pressable hitSlop={10} onPress={() => router.back()} className="mr-3">
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </Pressable>

            <View className="flex-1">
              <Text className="text-base font-semibold text-white">Comp Off</Text>
              <Text className="text-xs text-white/80 mt-[2px]">
                {mode === "approver" ? "Team comp off approvals" : "Your comp off applications"}
              </Text>
            </View>

            <View className="flex-row gap-[6px] items-center">
              <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/notifications' as any)} className="p-1">
                <Ionicons name="notifications-outline" size={18} color="#fff" />
              </Pressable>
              <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/settings' as any)} className="p-1">
                <Ionicons name="settings-outline" size={18} color="#fff" />
              </Pressable>
            </View>
          </View>
        </SafeAreaView>

        {/* ── Body ── */}
        {canViewApps && (
          <CompoffApplication
            isSelfPermission={isSelfPermission}
            isAllPermission={isAllPermission}
            refreshTrigger={refreshTrigger}
          />
        )}

        {isApprover && (
          <CompoffApplicationApprover />
        )}

        {!canViewApps && !isApprover && (
          <View className="px-5 py-10 items-center">
            <Text className="text-sm font-semibold text-[#1b2333] text-center">Access Restricted</Text>
            <Text className="text-xs text-[#7a8499] mt-1 text-center leading-relaxed">
              You do not have permission to view Comp Off Applications.
            </Text>
          </View>
        )}

      </View>
    </>
  )
}
