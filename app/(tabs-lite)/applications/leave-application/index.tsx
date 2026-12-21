import { useRolePermissions } from '@/hooks/api/useRolePermissions'
import { useScreenPermissions } from '@/hooks/auth/useScreenPermissions'
import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams, useRouter } from 'expo-router'
import React, { useState } from 'react'
import { Pressable, StatusBar, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import LeaveApplication from './leave-application/applier/LeaveApplication'
import LeaveApplicationApprover from './leave-application/approver/LeaveApplicationApprover'
import NewSpecialLeaveRequestModal from './special-leave-application/NewSpecialLeaveRequestModal'
import SpecialLeaveApplication from './special-leave-application/applier/SpecialLeaveApplication'
import SpecialLeaveApplicationApprover from './special-leave-application/approver/SpecialLeaveApplicationApprover'

export default function LeaveApplicationPage() {
  const { mode, application } = useLocalSearchParams<{ mode?: string; application?: string }>()
  const router = useRouter()

  const [showSpecialRequest, setShowSpecialRequest] = useState(false)
  const [leaveRefresh, setLeaveRefresh]   = useState(0)
  const [specialRefresh, setSpecialRefresh] = useState(0)

  const { loading } = useRolePermissions()

  const leaveApplierPerms   = useScreenPermissions('applicationApplier',  'leave')
  const leaveApproverPerms  = useScreenPermissions('applicationApprover', 'leave')
  const specialApplierPerms = useScreenPermissions('applicationApplier',  'specialLeave')
  const specialApproverPerms= useScreenPermissions('applicationApprover', 'specialLeave')

  const applicationType = application || 'leave'

  const isLeaveSelfPermission    = loading ? false : !!(leaveApplierPerms?.self)
  const isLeaveAllPermission     = loading ? false : !!(leaveApplierPerms?.all)
  const isLeaveApprovalPermission= loading ? false : !!(leaveApproverPerms?.approve || leaveApproverPerms?.reject || leaveApproverPerms?.cancel)

  const isSpecialSelfPermission    = loading ? false : !!(specialApplierPerms?.self)
  const isSpecialAllPermission     = loading ? false : !!(specialApplierPerms?.all)
  const isSpecialApprovalPermission= loading ? false : !!(specialApproverPerms?.approve || specialApproverPerms?.reject || specialApproverPerms?.cancel)

  const canViewLeaveApps   = mode !== 'approver' && (loading ? false : !!(isLeaveSelfPermission || isLeaveAllPermission))
  const isLeaveApprover    = mode !== 'applier'  && (loading ? false : isLeaveApprovalPermission)
  const canViewSpecialApps = mode !== 'approver' && (loading ? false : !!(isSpecialSelfPermission || isSpecialAllPermission))
  const isSpecialApprover  = mode !== 'applier'  && (loading ? false : isSpecialApprovalPermission)

  const headerTitle    = applicationType === 'special' ? 'Short Day Leave' : 'Leave Application'
  const headerSubtitle = mode === 'approver'
    ? 'Team leave approvals'
    : applicationType === 'special' ? 'Your short day leave applications' : 'Your leave applications'

  const renderBody = () => {
    if (applicationType === 'special') {
      if (mode === 'applier') {
        if (!canViewSpecialApps) return <AccessDenied message="You do not have permission to view Special Leave Applications." />
        return <SpecialLeaveApplication isSelfPermission={isSpecialSelfPermission} isAllPermission={isSpecialAllPermission} refreshTrigger={specialRefresh} />
      }
      if (mode === 'approver') {
        if (!isSpecialApprover) return <AccessDenied message="You do not have permission to approve Special Leave Applications." />
        return <SpecialLeaveApplicationApprover isApprovalPermission={isSpecialApprovalPermission} />
      }
    }

    if (mode === 'applier') {
      if (!canViewLeaveApps) return <AccessDenied message="You do not have permission to view Leave Applications. Please contact your administrator." />
      return <LeaveApplication isSelfPermission={isLeaveSelfPermission} isAllPermission={isLeaveAllPermission} refreshTrigger={leaveRefresh} />
    }
    if (mode === 'approver') {
      if (!isLeaveApprover) return <AccessDenied message="You do not have permission to approve Leave Applications." />
      return <LeaveApplicationApprover />
    }

    return <AccessDenied message="Please specify a valid mode (applier or approver) in the URL." />
  }

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#14213a" />

      <View className="flex-1 bg-[#f3f5f9]">

        {/* -- Header -- */}
        <SafeAreaView edges={['top']} className="bg-[#14213a]">
          <View className="flex-row items-center px-4 pt-[14px] pb-[18px]">
            <Pressable hitSlop={10} onPress={() => router.navigate("/(tabs-lite)/applications" as any)} className="mr-3">
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </Pressable>

            <View className="flex-1">
              <Text className="text-base font-semibold text-white">{headerTitle}</Text>
              <Text className="text-xs text-white/80 mt-[2px]">{headerSubtitle}</Text>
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

        {/* -- Body -- */}
        <View style={{ flex: 1 }}>
          {renderBody()}
        </View>

      </View>

      {applicationType === 'special' && mode === 'applier' && (
        <NewSpecialLeaveRequestModal
          isOpen={showSpecialRequest}
          onClose={() => setShowSpecialRequest(false)}
          onSuccess={() => setSpecialRefresh(n => n + 1)}
        />
      )}
    </>
  )
}

function AccessDenied({ message }: { message: string }) {
  return (
    <View className="px-5 py-10 items-center">
      <Text className="text-sm font-semibold text-[#1b2333] text-center">Access Restricted</Text>
      <Text className="text-xs text-[#7a8499] mt-1 text-center leading-relaxed">{message}</Text>
    </View>
  )
}
