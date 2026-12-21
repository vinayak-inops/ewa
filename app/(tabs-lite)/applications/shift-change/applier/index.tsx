import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { Ionicons } from "@expo/vector-icons"
import { useRouter } from "expo-router"
import React from "react"
import { Pressable, StatusBar, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import ShiftApplication from "./ShiftApplication"

export default function ShiftChangeApplierPage() {
  const router = useRouter()
  const { loading } = useRolePermissions()
  const applierPerms = useScreenPermissions("applicationApplier", "shiftChange")
  const isSelfPermission = loading ? false : !!applierPerms?.self
  const isAllPermission = loading ? false : !!applierPerms?.all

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
              <Text className="text-base font-semibold text-white">Shift Change</Text>
              <Text className="text-xs text-white/80 mt-[2px]">Your shift change applications</Text>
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
        <ShiftApplication
          isSelfPermission={isSelfPermission}
          isAllPermission={isAllPermission}
          onOpenForm={() => router.push("/(tabs-lite)/applications/shift-change/applier/form" as any)}
        />
      </View>
    </>
  )
}
