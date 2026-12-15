import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import React, { useCallback, useEffect, useMemo, useState } from "react"
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, TextInput, View } from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import { useSelector } from "react-redux"
import SpecialLeaveFormPopup from "./SpecialLeaveFormPopup"
import SpecialLeaveRequestsPopup from "./special-leave-requests-popup"

type SpecialLeaveTabKey = "all" | "pending" | "approved" | "rejected" | "cancelled" | "failed"

const TABS = [
  { key: "all" as SpecialLeaveTabKey, label: "All" },
  { key: "pending" as SpecialLeaveTabKey, label: "Pending" },
  { key: "approved" as SpecialLeaveTabKey, label: "Approved" },
  { key: "rejected" as SpecialLeaveTabKey, label: "Rejected" },
]

function statusStyle(state: string) {
  const s = (state || "").toUpperCase()
  if (s === "APPROVED") return { bgClass: "bg-[#e8f5e9]", textClass: "text-[#2e7d32]", label: "Approved" }
  if (s === "REJECTED") return { bgClass: "bg-[#fdecea]", textClass: "text-[#c62828]", label: "Rejected" }
  if (s === "CANCELLED" || s === "CANCEL") return { bgClass: "bg-[#f5f5f5]", textClass: "text-[#616161]", label: "Cancelled" }
  if (s === "FAILED") return { bgClass: "bg-[#fff3e0]", textClass: "text-[#e65100]", label: "Failed" }
  return { bgClass: "bg-[#e3f2fd]", textClass: "text-[#1565c0]", label: "Pending" }
}

interface SpecialLeaveApplicationProps {
  isSelfPermission?: boolean
  isAllPermission?: boolean
  isApprovalPermission?: boolean
  refreshTrigger?: number
}

export default function SpecialLeaveApplication({
  isSelfPermission = false,
  isAllPermission = false,
  refreshTrigger,
}: SpecialLeaveApplicationProps) {
  const [applications, setApplications] = useState<any[]>([])
  const [activeTab, setActiveTab] = useState<SpecialLeaveTabKey>("all")
  const [isPopupOpen, setIsPopupOpen] = useState(false)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const itemsPerPage = 10
  const collectionName = "specialLeaveApplication"
  const insets = useSafeAreaInsets()

  const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""
  const searchField = isSelfPermission ? "leaveTitle" : "employeeName"

  const applierPerms = useScreenPermissions('applicationApplier', 'specialLeave')
  const canCancel = !!applierPerms?.cancel
  const offset = useMemo(() => (currentPage - 1) * itemsPerPage, [currentPage])
  useEffect(() => { setCurrentPage(1) }, [searchTerm])

  const buildRequestData = useMemo(() => {
    const data: any[] = [
      { field: "tenantCode", value: tenantCode, operator: "eq" },
      { field: "createdOn",  value: "",         operator: "desc" },
    ]
    if (searchTerm.trim()) data.push({ field: searchField, value: searchTerm.trim(), operator: "like" })
    const pushUserScope = () => {
      if (!employeeId) return
      if (isSelfPermission) data.push({ field: "employeeID", value: employeeId, operator: "eq" })
      else if (isAllPermission) data.push({ field: "createdBy", value: employeeId, operator: "eq" })
    }
    if (activeTab === "all")       { pushUserScope() }
    if (activeTab === "pending")   { data.push({ field: "workflowState", value: ["APPROVED", "REJECTED", "CANCELLED", "FAILED"], operator: "nin" }); pushUserScope() }
    if (activeTab === "failed")    { data.push({ field: "workflowState", value: "FAILED", operator: "like" }); pushUserScope() }
    if (activeTab === "approved")  { data.push({ field: "workflowState", value: "APPROVED", operator: "eq" }); pushUserScope() }
    if (activeTab === "rejected")  { data.push({ field: "workflowState", value: "REJECTED", operator: "eq" }); pushUserScope() }
    if (activeTab === "cancelled") { data.push({ field: "workflowState", value: ["CANCELLED", "CANCEL"], operator: "in" }); pushUserScope() }
    return data
  }, [activeTab, tenantCode, employeeId, isSelfPermission, isAllPermission, searchTerm, searchField])

  const { refetch: refetchCount } = useGetRequest<any>({
    url: `${collectionName}/count`, method: "POST", data: buildRequestData,
    onSuccess: (d: any) => { if (d !== null && d !== undefined) setTotalCount(d || 0) },
    onError: () => {},
  })

  const { loading, refetch } = useGetRequest<any[]>({
    url: `${collectionName}/search?offset=${offset}&limit=${itemsPerPage}`,
    method: "POST", data: buildRequestData,
    onSuccess: (d: any) => {
      if (!d || !Array.isArray(d)) { setApplications([]); return }
      setApplications(
        d.filter((i: any) => i && typeof i === "object" && Object.keys(i).length > 0)
         .map((i: any) => ({
           _id: i._id || "", uploadedBy: i.uploadedBy || "", createdOn: i.createdOn || "",
           employeeID: i.employeeID || "", employeeName: i.employeeName || "",
           fromDate: i.fromDate || "", toDate: i.toDate || "",
           appliedDate: i.appliedDate || "", workflowState: i.workflowState || "INITIATED",
           remarks: i.remarks || "", leaveTitle: i.leaveTitle || "",
           typeOfAbsence: i.typeOfAbsence || "",
           noOfDays: i.noOfDays != null ? String(i.noOfDays) : "",
         }))
      )
    },
    onError: () => {},
  })

  const refreshAll = useCallback(() => {
    const shouldFetch = activeTab === "all" || activeTab === "pending" || activeTab === "failed" ||
      activeTab === "approved" || activeTab === "rejected" || (activeTab === "cancelled" && canCancel)
    if (shouldFetch) { refetch(); refetchCount() }
  }, [refetch, refetchCount, activeTab, canCancel])

  const handlePullRefresh = useCallback(() => { setIsRefreshing(true); refreshAll(); setIsRefreshing(false) }, [refreshAll])
  useEffect(() => { refreshAll() }, [activeTab, employeeId, currentPage, refreshTrigger, canCancel])

  const renderCard = ({ item }: { item: any }) => {
    const st = statusStyle(item.workflowState)
    const dateRange = item.fromDate && item.toDate ? `${item.fromDate} → ${item.toDate}` : item.fromDate || "—"
    return (
      <Pressable
        onPress={() => { setSelectedRequestId(item._id); setIsPopupOpen(true) }}
        className="bg-white rounded-2xl p-4 mb-2.5 border border-[#e7eaf0] active:opacity-90"
      >
        <View className="flex-row items-start gap-3">
          <View className="w-11 h-11 rounded-xl bg-[#f3e8ff] items-center justify-center">
            <Ionicons name="document-text-outline" size={22} color="#7c3aed" />
          </View>
          <View className="flex-1">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-bold text-[#1b2333] flex-1 mr-2" numberOfLines={1}>
                {item.leaveTitle || dateRange}
              </Text>
              <View className={`rounded-[20px] px-[10px] py-[3px] ${st.bgClass}`}>
                <Text className={`text-[11px] font-semibold ${st.textClass}`}>{st.label}</Text>
              </View>
            </View>
            <Text className="text-xs text-[#7a8499] mt-[3px]">{dateRange}</Text>
            {item.typeOfAbsence ? (
              <Text className="text-xs text-[#7a8499] mt-0.5">{item.typeOfAbsence}{item.noOfDays ? ` · ${item.noOfDays} days` : ""}</Text>
            ) : null}
            {!isSelfPermission && item.employeeName ? <Text className="text-xs text-[#7a8499] mt-0.5">{item.employeeName}</Text> : null}
          </View>
        </View>
        <View className="flex-row items-center justify-between mt-3 pt-[10px] border-t border-[#f0f2f5]">
          <Text className="text-[11px] text-[#7a8499]">Applied {item.createdOn ? new Date(item.createdOn).toLocaleDateString() : "—"}</Text>
          <Text className={`text-[11px] font-semibold ${st.textClass}`}>{st.label}</Text>
        </View>
      </Pressable>
    )
  }

  return (
    <View className="flex-1 bg-[#f3f5f9]">
      <View className="px-4 pt-4">
        <View className="flex-row items-center gap-2 bg-white rounded-xl px-3 h-11 border border-[#e7eaf0]">
          <Ionicons name="search-outline" size={18} color="#7a8499" />
          <TextInput
            className="flex-1 text-sm text-[#1b2333]"
            placeholder="Search special leave applications…"
            placeholderTextColor="#7a8499"
            value={searchTerm}
            onChangeText={setSearchTerm}
            returnKeyType="search"
            autoCorrect={false}
          />
          {searchTerm.length > 0 && (
            <Pressable onPress={() => setSearchTerm("")} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color="#c8cdd8" />
            </Pressable>
          )}
        </View>
        <View className="flex-row bg-white border border-[#e7eaf0] rounded-xl p-1 mt-3 gap-0.5">
          {TABS.map(t => {
            const active = activeTab === t.key
            return (
              <Pressable
                key={t.key}
                onPress={() => { setActiveTab(t.key); setCurrentPage(1) }}
                className={`flex-1 py-[7px] rounded-[9px] flex-row items-center justify-center gap-[5px] ${active ? "bg-[#f3f5f9]" : "bg-transparent"}`}
              >
                <Text className={`text-[13px] ${active ? "font-bold text-[#1b2333]" : "font-medium text-[#7a8499]"}`}>{t.label}</Text>
                {totalCount > 0 && active && (
                  <View className="bg-[#e7eaf0] rounded-[10px] px-[6px] py-[1px]">
                    <Text className="text-[11px] font-semibold text-[#7a8499]">{totalCount}</Text>
                  </View>
                )}
              </Pressable>
            )
          })}
        </View>
      </View>

      <FlatList
        data={applications}
        keyExtractor={item => item._id}
        renderItem={renderCard}
        contentContainerStyle={{ padding: 16, paddingBottom: 100 + insets.bottom }}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handlePullRefresh} />}
        ListEmptyComponent={
          loading
            ? <View className="items-center pt-12"><ActivityIndicator color="#7c3aed" /></View>
            : <View className="items-center pt-12">
                <Ionicons name="document-outline" size={40} color="#c8cdd8" />
                <Text className="text-sm text-[#7a8499] mt-3">No special leave applications found</Text>
              </View>
        }
      />

      <SafeAreaView edges={["bottom"]} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, backgroundColor: '#f3f5f9', borderTopWidth: 1, borderTopColor: '#e7eaf0' }}>
        <Pressable
          onPress={() => setIsFormOpen(true)}
          style={({ pressed }) => ({
            flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
            backgroundColor: pressed ? '#185a34' : '#1f6b3f',
            borderRadius: 14, paddingVertical: 15,
            shadowColor: '#1f6b3f', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6,
          })}
        >
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="add" size={16} color="#fff" />
          </View>
          <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff', letterSpacing: 0.2 }}>New special leave application</Text>
        </Pressable>
      </SafeAreaView>

      <SpecialLeaveRequestsPopup
        isOpen={isPopupOpen}
        onClose={() => { setIsPopupOpen(false); setSelectedRequestId(null) }}
        selectedRequestId={selectedRequestId}
        initialSelectedRequest={null}
        isSelfPermission={isSelfPermission}
        isAllPermission={isAllPermission}
        userMode="user"
        sourceCollectionName={collectionName}
        onActionSuccess={refreshAll}
      />

      <SpecialLeaveFormPopup
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSuccess={() => { setIsFormOpen(false); refreshAll() }}
      />
    </View>
  )
}
