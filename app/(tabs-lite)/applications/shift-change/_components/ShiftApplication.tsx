import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import React, { useCallback, useEffect, useMemo, useState } from "react"
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, TextInput, View } from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import { useSelector } from "react-redux"
import ShiftChangeFormPopup from "./ShiftChangeFormPopup"
import ShiftRequestsPopup from "./shift-requests-popup"

type TabKey = "all" | "pending" | "approved" | "rejected"

const TABS: { key: TabKey; label: string }[] = [
  { key: "all",      label: "All" },
  { key: "pending",  label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
]

interface Props {
  isSelfPermission?: boolean
  isAllPermission?: boolean
  isApprovalPermission?: boolean
  onOpenForm?: () => void
}

function statusStyle(state: string) {
  const s = (state || "").toUpperCase()
  if (s === "APPROVED")  return { bgClass: "bg-[#e8f3ec]", textClass: "text-[#1f6b3f]", label: "Approved" }
  if (s === "REJECTED")  return { bgClass: "bg-[#fdecec]", textClass: "text-[#d64545]", label: "Rejected" }
  if (s === "CANCELLED") return { bgClass: "bg-[#f1f5f9]", textClass: "text-[#7a8499]", label: "Cancelled" }
  if (s === "FAILED")    return { bgClass: "bg-[#fdecec]", textClass: "text-[#d64545]", label: "Failed" }
  return { bgClass: "bg-[#fdf3e1]", textClass: "text-[#c2600f]", label: "Pending" }
}

function formatDate(iso: string): string {
  if (!iso) return "—"
  try {
    const d = new Date(iso)
    if (isNaN(d.getTime())) return iso
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
  } catch { return iso }
}

function formatShortDate(iso: string): string {
  if (!iso) return "—"
  try {
    const d = new Date(iso)
    if (isNaN(d.getTime())) return iso
    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
  } catch { return iso }
}

export default function ShiftApplication({ isSelfPermission = false, isAllPermission = false, onOpenForm }: Props) {
  const insets = useSafeAreaInsets()

  const [applications, setApplications] = useState<any[]>([])
  const [activeTab, setActiveTab]        = useState<TabKey>("all")
  const [isPopupOpen, setIsPopupOpen]    = useState(false)
  const [isFormOpen, setIsFormOpen]      = useState(false)
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)
  const [currentPage, setCurrentPage]    = useState(1)
  const [totalCount, setTotalCount]      = useState(0)
  const [isRefreshing, setIsRefreshing]  = useState(false)
  const [searchTerm, setSearchTerm]      = useState("")

  const itemsPerPage   = 10
  const collectionName = "shiftChangeApplication"

  const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""

  const applierPerms = useScreenPermissions("applicationApplier", "shiftChange")
  const canCancel    = !!applierPerms?.cancel
  const offset = useMemo(() => (currentPage - 1) * itemsPerPage, [currentPage])
  useEffect(() => { setCurrentPage(1) }, [searchTerm])

  const buildRequestData = useMemo(() => {
    const data: any[] = [
      { field: "tenantCode", value: tenantCode, operator: "eq" },
      { field: "createdOn",  value: "",         operator: "desc" },
    ]
    if (searchTerm.trim()) data.push({ field: "shiftName", value: searchTerm.trim(), operator: "like" })
    const addEmployee = () => {
      if (!employeeId) return
      if (isSelfPermission) data.push({ field: "employeeID", value: employeeId, operator: "eq" })
      else if (isAllPermission) data.push({ field: "createdBy", value: employeeId, operator: "eq" })
    }
    if (activeTab === "all")      { addEmployee() }
    if (activeTab === "pending")  { data.push({ field: "workflowState", value: ["APPROVED","REJECTED","CANCELLED","FAILED"], operator: "nin" }); addEmployee() }
    if (activeTab === "approved") { data.push({ field: "workflowState", value: "APPROVED", operator: "eq" }); addEmployee() }
    if (activeTab === "rejected") { data.push({ field: "workflowState", value: "REJECTED", operator: "like" }); addEmployee() }
    return data
  }, [activeTab, tenantCode, employeeId, isSelfPermission, isAllPermission, searchTerm])

  const { refetch: refetchCount } = useGetRequest<any>({
    url: `${collectionName}/count`, method: "POST", data: buildRequestData,
    onSuccess: (data: any) => { if (data != null) setTotalCount(data || 0) },
    onError: () => {},
  })

  const { loading, refetch } = useGetRequest<any[]>({
    url: `${collectionName}/search?offset=${offset}&limit=${itemsPerPage}`,
    method: "POST", data: buildRequestData,
    onSuccess: (data: any) => {
      if (!data || !Array.isArray(data)) { setApplications([]); return }
      setApplications(
        data.filter((item: any) => item && typeof item === "object" && Object.keys(item).length > 0)
            .map((item: any) => ({
              _id: item._id || "", employeeID: item.employeeID || "", employeeName: item.employeeName || "",
              appliedDate: item.appliedDate || item.createdOn || "",
              fromDate: item.fromDate || "", toDate: item.toDate || "",
              shiftName: item.shift?.shiftName || item.shiftName || "",
              shiftStart: item.shift?.shiftStart || item.shiftStart || "",
              shiftEnd: item.shift?.shiftEnd || item.shiftEnd || "",
              remarks: item.remarks || "", workflowState: item.workflowState || "",
            }))
      )
    },
    onError: () => {},
  })

  const refreshAll = useCallback(() => { refetch(); refetchCount() }, [refetch, refetchCount])
  const handlePullRefresh = useCallback(() => { setIsRefreshing(true); refreshAll(); setIsRefreshing(false) }, [refreshAll])
  useEffect(() => { refreshAll() }, [activeTab, employeeId, currentPage, canCancel, searchTerm])

  const renderCard = ({ item }: { item: any }) => {
    const ss = statusStyle(item.workflowState)
    const title     = item.shiftName || "Shift Change"
    const dateRange = (item.fromDate && item.toDate)
      ? `${formatShortDate(item.fromDate)} – ${formatShortDate(item.toDate)}`
      : item.fromDate ? formatDate(item.fromDate) : "—"
    const shiftTime = (item.shiftStart && item.shiftEnd) ? `${item.shiftStart} – ${item.shiftEnd}` : null
    const appliedLabel = formatDate(item.appliedDate)
    const st = (item.workflowState || "").toUpperCase()
    const footRight =
      st === "APPROVED"  ? { text: "Approved",     textClass: "text-[#1f6b3f]" } :
      st === "REJECTED"  ? { text: "Rejected",     textClass: "text-[#d64545]" } :
      st === "CANCELLED" ? { text: "Cancelled",    textClass: "text-[#7a8499]" } :
                           { text: "With approver",textClass: "text-[#7a8499]" }

    return (
      <Pressable
        onPress={() => { if (!item._id) return; setSelectedRequestId(item._id); setIsPopupOpen(true) }}
        className="mb-3 active:opacity-90"
      >
        <View className="bg-white border border-[#e7eaf0] rounded-[14px]">
          <View className="flex-row items-start gap-3 p-[14px]">
            <View className="w-[38px] h-[38px] rounded-[10px] bg-[#e8f3ec] items-center justify-center">
              <Ionicons name="time-outline" size={18} color="#1f6b3f" />
            </View>
            <View className="flex-1 min-w-0">
              <Text className="text-[15px] font-bold text-[#1b2333]">{title}</Text>
              <Text className="text-xs text-[#7a8499] mt-0.5">
                {dateRange}{shiftTime ? ` · ${shiftTime}` : ""}
              </Text>
            </View>
            <View className={`rounded-[20px] px-[10px] py-1 ${ss.bgClass}`}>
              <Text className={`text-[11px] font-semibold ${ss.textClass}`}>{ss.label}</Text>
            </View>
          </View>
          <View className="flex-row justify-between border-t border-[#e7eaf0] px-[14px] py-[10px]">
            <Text className="text-xs text-[#7a8499]">Applied {appliedLabel}</Text>
            <Text className={`text-xs font-semibold ${footRight.textClass}`}>{footRight.text}</Text>
          </View>
        </View>
      </Pressable>
    )
  }

  return (
    <View className="flex-1 bg-[#f3f5f9]">
      <View className="px-4 pt-[14px] pb-[10px]">
        <View className="flex-row items-center gap-2 bg-white border border-[#e7eaf0] rounded-xl px-[14px] py-3">
          <Ionicons name="search-outline" size={16} color="#7a8499" />
          <TextInput
            className="flex-1 text-sm text-[#1b2333]"
            placeholder="Search by shift name, date or status"
            placeholderTextColor="#7a8499"
            value={searchTerm}
            onChangeText={setSearchTerm}
            returnKeyType="search"
            autoCorrect={false}
          />
          {searchTerm.length > 0 && (
            <Pressable onPress={() => setSearchTerm("")} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color="#cbd5e1" />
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
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 2, paddingBottom: insets.bottom + 100 }}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handlePullRefresh} tintColor="#1f6b3f" />}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View className="pt-[60px] items-center gap-2">
            {loading
              ? <ActivityIndicator size="large" color="#1f6b3f" />
              : <Text className="text-[13px] text-[#7a8499]">No shift change applications found</Text>
            }
          </View>
        }
      />

      <SafeAreaView edges={["bottom"]} style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, backgroundColor: '#f3f5f9', borderTopWidth: 1, borderTopColor: '#e7eaf0' }}>
        <Pressable
          onPress={() => onOpenForm ? onOpenForm() : setIsFormOpen(true)}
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
          <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff', letterSpacing: 0.2 }}>New shift change</Text>
        </Pressable>
      </SafeAreaView>

      <ShiftRequestsPopup
        isOpen={isPopupOpen}
        onClose={() => { setIsPopupOpen(false); setSelectedRequestId(null) }}
        selectedRequestId={selectedRequestId}
        initialSelectedRequest={null}
        isSelfPermission={isSelfPermission}
        isAllPermission={isAllPermission}
        userMode="user"
        onActionSuccess={refreshAll}
      />

      <ShiftChangeFormPopup
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={() => { setIsFormOpen(false); refreshAll() }}
      />
    </View>
  )
}
