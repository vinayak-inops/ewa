import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { Ionicons } from "@expo/vector-icons"
import { useRouter } from "expo-router"
import React, { useState } from "react"
import { Pressable, StatusBar, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import OutDutyApplication from "./OutDutyApplication"

export default function OutDutyApplierPage() {
  const router = useRouter()
  const { loading } = useRolePermissions()
  const applierPerms = useScreenPermissions("applicationApplier", "outDuty")
  const isSelfPermission = loading ? false : !!(applierPerms?.self)
  const isAllPermission = loading ? false : !!(applierPerms?.all)
  const [refreshTrigger] = useState(0)

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#14213a" />
      <View className="flex-1 bg-[#f3f5f9]">
        <SafeAreaView edges={["top"]} className="bg-[#14213a]">
          <View className="flex-row items-center px-4 pt-[14px] pb-[18px]">
            <Pressable hitSlop={10} onPress={() => router.navigate("/(tabs-lite)/applications" as any)} className="mr-3">
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </Pressable>
            <View className="flex-1">
              <Text className="text-base font-semibold text-white">Out Duty</Text>
              <Text className="text-xs text-white/80 mt-[2px]">Your out duty applications</Text>
            </View>
            <View className="flex-row gap-[6px] items-center">
              <Pressable hitSlop={8} onPress={() => router.push("/(tabs-lite)/notifications" as any)} className="p-1">
                <Ionicons name="notifications-outline" size={18} color="#fff" />
              </Pressable>
              <Pressable hitSlop={8} onPress={() => router.push("/(tabs-lite)/settings" as any)} className="p-1">
                <Ionicons name="settings-outline" size={18} color="#fff" />
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
        <OutDutyApplication
          isSelfPermission={isSelfPermission}
          isAllPermission={isAllPermission}
          refreshTrigger={refreshTrigger}
        />
      </View>
    </>
  )
}
