import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import { useFocusEffect, useRouter } from "expo-router"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, TextInput, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useSelector } from "react-redux"
import { consumeSpecialLeaveSubmitted } from "./refreshSignal"
import SpecialLeaveRequestsPopupApplier, { mapBackendToSpecialLeaveRequest } from "./special-leave-requests-popup-applier"

type SpecialLeaveTabKey = "all" | "pending" | "approved" | "rejected"

const TABS = [
  { key: "all"      as SpecialLeaveTabKey, label: "All" },
  { key: "pending"  as SpecialLeaveTabKey, label: "Pending" },
  { key: "approved" as SpecialLeaveTabKey, label: "Approved" },
  { key: "rejected" as SpecialLeaveTabKey, label: "Rejected" },
]

const ITEMS_PER_PAGE = 10
const COLLECTION = "specialLeaveApplication"

function statusStyle(state: string) {
  const s = (state || "").toUpperCase()
  if (s === "APPROVED") return { bgClass: "bg-[#e8f5e9]", textClass: "text-[#2e7d32]", label: "Approved" }
  if (s === "REJECTED") return { bgClass: "bg-[#fdecea]", textClass: "text-[#c62828]", label: "Rejected" }
  if (s === "CANCELLED" || s === "CANCEL") return { bgClass: "bg-[#f5f5f5]", textClass: "text-[#616161]", label: "Cancelled" }
  if (s === "FAILED") return { bgClass: "bg-[#fff3e0]", textClass: "text-[#e65100]", label: "Failed" }
  return { bgClass: "bg-[#e3f2fd]", textClass: "text-[#1565c0]", label: "Pending" }
}

function buildTabRequestData(
  tab: SpecialLeaveTabKey,
  tenantCode: string,
  employeeId: string,
  isSelfPermission: boolean,
  isAllPermission: boolean,
  searchTerm: string,
  searchField: string,
) {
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
  if (tab === "pending")       { data.push({ field: "workflowState", value: ["APPROVED", "REJECTED", "CANCELLED", "FAILED"], operator: "nin" }); pushUserScope() }
  else if (tab === "approved") { data.push({ field: "workflowState", value: "APPROVED", operator: "eq" }); pushUserScope() }
  else if (tab === "rejected") { data.push({ field: "workflowState", value: "REJECTED", operator: "eq" }); pushUserScope() }
  else { pushUserScope() }
  return data
}

// ─── Tab Data Fetcher ─────────────────────────────────────────────────────────

interface TabDataProps {
  tab: SpecialLeaveTabKey
  tenantCode: string
  employeeId: string
  isSelfPermission: boolean
  isAllPermission: boolean
  searchTerm: string
  searchField: string
  onPress: (item: any) => void
  isRefreshing: boolean
  onRefresh: () => void
  isActive: boolean
  refreshKey: number
}

const SpecialLeaveTabData = ({
  tab, tenantCode, employeeId, isSelfPermission, isAllPermission,
  searchTerm, searchField, onPress, isRefreshing, onRefresh, isActive, refreshKey,
}: TabDataProps) => {
  const [applications, setApplications] = useState<any[]>([])
  const [totalCount,   setTotalCount]   = useState(0)
  const [currentPage,  setCurrentPage]  = useState(1)
  const [isFirstLoad,  setIsFirstLoad]  = useState(true)

  const offset = (currentPage - 1) * ITEMS_PER_PAGE

  const requestData = useMemo(() =>
    buildTabRequestData(tab, tenantCode, employeeId, isSelfPermission, isAllPermission, searchTerm, searchField),
    [tab, tenantCode, employeeId, isSelfPermission, isAllPermission, searchTerm, searchField]
  )

  const { refetch: refetchCount } = useGetRequest<any>({
    url: `${COLLECTION}/count`, method: "POST", data: requestData,
    onSuccess: (d: any) => { if (d !== null && d !== undefined) setTotalCount(d || 0) },
    onError: () => {},
  })

  const { loading, refetch } = useGetRequest<any[]>({
    url: `${COLLECTION}/search?offset=${offset}&limit=${ITEMS_PER_PAGE}`,
    method: "POST", data: requestData,
    onSuccess: (d: any) => {
      if (!d || !Array.isArray(d)) { setApplications([]); setIsFirstLoad(false); return }
      setApplications(
        d.filter((i: any) => i && typeof i === "object" && Object.keys(i).length > 0)
         .map((i: any) => ({
           _id: String(i._id?.$oid ?? i._id ?? i.id ?? ""), raw: i, uploadedBy: i.uploadedBy || "", createdOn: i.createdOn || "",
           employeeID: i.employeeID || "", employeeName: i.employeeName || "",
           fromDate: i.fromDate || "", toDate: i.toDate || "",
           appliedDate: i.appliedDate || "", workflowState: i.workflowState || "INITIATED",
           remarks: i.remarks || "", leaveTitle: i.leaveTitle || "",
           typeOfAbsence: i.typeOfAbsence || "",
           noOfDays: i.noOfDays != null ? String(i.noOfDays) : "",
         }))
      )
      setIsFirstLoad(false)
    },
    onError: () => { setIsFirstLoad(false) },
  })

  const handleRefetch = useCallback(() => {
    setCurrentPage(1)
    setIsFirstLoad(true)
    refetch()
    refetchCount()
  }, [refetch, refetchCount])

  useEffect(() => { setCurrentPage(1) }, [searchTerm])
  useEffect(() => { if (refreshKey) handleRefetch() }, [refreshKey])

  const keyExtractor = useCallback((item: any, index: number) => item._id || String(index), [])

  const renderCard = useCallback(({ item }: { item: any }) => {
    const st = statusStyle(item.workflowState)
    const fmt = (v?: string) => {
      if (!v) return ""
      const m = /^(\d{2})-(\d{2})-(\d{4})/.exec(v)
      const d = m ? new Date(+m[3], +m[2] - 1, +m[1]) : new Date(v)
      return isNaN(d.getTime()) ? v : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    }
    const dateRange = item.fromDate && item.toDate && item.fromDate !== item.toDate
      ? `${fmt(item.fromDate)} → ${fmt(item.toDate)}`
      : fmt(item.fromDate) || "—"
    return (
      <Pressable
        onPress={() => onPress(item)}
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
  }, [onPress, isSelfPermission])

  if (isFirstLoad && loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#7c3aed" />
      </View>
    )
  }

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE)

  return (
    <FlatList
      data={applications}
      keyExtractor={keyExtractor}
      renderItem={renderCard}
      contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => { handleRefetch(); onRefresh() }} />}
      ListEmptyComponent={
        <View style={{ alignItems: 'center', paddingTop: 48 }}>
          <Ionicons name="document-outline" size={40} color="#c8cdd8" />
          <Text style={{ fontSize: 14, color: '#7a8499', marginTop: 12 }}>No special leave applications found</Text>
        </View>
      }
      ListFooterComponent={
        loading && applications.length > 0
          ? <View style={{ paddingVertical: 16, alignItems: 'center' }}><ActivityIndicator color="#7c3aed" /></View>
          : totalPages > 1
            ? (
              <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, paddingVertical: 16 }}>
                <Pressable onPress={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}
                  style={{ opacity: currentPage === 1 ? 0.4 : 1, padding: 8 }}>
                  <Ionicons name="chevron-back" size={18} color="#1b2333" />
                </Pressable>
                <Text style={{ fontSize: 13, color: '#7a8499' }}>{currentPage} / {totalPages}</Text>
                <Pressable onPress={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}
                  style={{ opacity: currentPage === totalPages ? 0.4 : 1, padding: 8 }}>
                  <Ionicons name="chevron-forward" size={18} color="#1b2333" />
                </Pressable>
              </View>
            )
            : null
      }
    />
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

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
  const router = useRouter()

  const [activeTab,         setActiveTab]        = useState<SpecialLeaveTabKey>("all")
  const [isPopupOpen,       setIsPopupOpen]       = useState(false)
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)
  const [selectedItem,      setSelectedItem]      = useState<any | null>(null)
  const [isRefreshing,      setIsRefreshing]      = useState(false)
  const [searchTerm,        setSearchTerm]        = useState("")
  const [refreshKey,        setRefreshKey]        = useState(0)

  const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""
  const searchField = isSelfPermission ? "leaveTitle" : "employeeName"

  const applierPerms = useScreenPermissions('applicationApplier', 'specialLeave')
  const canCancel = !!applierPerms?.cancel

  const bumpRefreshKey = useCallback(() => setRefreshKey(k => k + 1), [])

  // Refetch only when returning from a successful submit (now, and once more
  // shortly after since the workflow is processed asynchronously).
  const submitTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useFocusEffect(useCallback(() => {
    if (!consumeSpecialLeaveSubmitted()) return
    bumpRefreshKey()
    if (submitTimer.current) clearTimeout(submitTimer.current)
    submitTimer.current = setTimeout(bumpRefreshKey, 2000)
  }, [bumpRefreshKey]))
  useEffect(() => () => { if (submitTimer.current) clearTimeout(submitTimer.current) }, [])
  useEffect(() => { if (refreshTrigger) bumpRefreshKey() }, [refreshTrigger])

  const handleCardPress  = useCallback((item: any) => { setSelectedRequestId(item._id); setSelectedItem(item); setIsPopupOpen(true) }, [])
  const handleClosePopup = useCallback(() => { setIsPopupOpen(false); setSelectedRequestId(null); setSelectedItem(null) }, [])
  const handlePullRefreshDone = useCallback(() => setIsRefreshing(false), [])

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
                onPress={() => setActiveTab(t.key)}
                className={`flex-1 py-[7px] rounded-[9px] flex-row items-center justify-center gap-[5px] ${active ? "bg-[#f3f5f9]" : "bg-transparent"}`}
              >
                <Text className={`text-[13px] ${active ? "font-bold text-[#1b2333]" : "font-medium text-[#7a8499]"}`}>{t.label}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      {/* All tabs stay mounted — only the active one is visible */}
      {TABS.map(t => (
        <View key={t.key} style={{ display: activeTab === t.key ? 'flex' : 'none', flex: 1 }}>
          <SpecialLeaveTabData
            tab={t.key}
            tenantCode={tenantCode}
            employeeId={employeeId}
            isSelfPermission={isSelfPermission}
            isAllPermission={isAllPermission}
            searchTerm={searchTerm}
            searchField={searchField}
            onPress={handleCardPress}
            isRefreshing={isRefreshing}
            onRefresh={handlePullRefreshDone}
            isActive={activeTab === t.key}
            refreshKey={refreshKey}
          />
        </View>
      ))}

      <SafeAreaView edges={["bottom"]} className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0]">
        <Pressable
          onPress={() => router.push("/(tabs-lite)/applications/leave-application/special-leave-application/applier/form" as any)}
          className="flex-row items-center justify-center gap-2 bg-[#1f6b3f] active:bg-[#185a34] rounded-[14px] py-[15px] mx-4 mt-3 mb-3"
          style={{ shadowColor: '#1f6b3f', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 }}
        >
          <View className="w-[22px] h-[22px] rounded-full bg-white/20 items-center justify-center">
            <Ionicons name="add" size={16} color="#fff" />
          </View>
          <Text className="text-[15px] font-bold text-white tracking-[0.2px]">New special leave application</Text>
        </Pressable>
      </SafeAreaView>

      <SpecialLeaveRequestsPopupApplier
        isOpen={isPopupOpen}
        onClose={handleClosePopup}
        selectedRequestId={selectedRequestId}
        initialSelectedRequest={selectedItem?.raw ? mapBackendToSpecialLeaveRequest(selectedItem.raw) : null}
        isSelfPermission={isSelfPermission}
        isAllPermission={isAllPermission}
        sourceCollectionName={COLLECTION}
        onActionSuccess={bumpRefreshKey}
      />
    </View>
  )
}
