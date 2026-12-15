import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { useAppSelector } from "@/hooks/useAppSelector"
import { Ionicons } from "@expo/vector-icons"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, FlatList, KeyboardAvoidingView,
  Modal, Platform, Pressable, RefreshControl,
  Text, TextInput, TouchableOpacity, View
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { PunchRecord, PunchTabKey } from "./application-table"
import PunchRequestsPopupApprover from "./punch-requests-popup-approver"

const TABS: { key: PunchTabKey | "all"; label: string }[] = [
  { key: "all",      label: "All"      },
  { key: "pending",  label: "Pending"  },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
]

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

function fmtDate(v?: string) {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) }
  catch { return v }
}

function fmtTime(v?: string) {
  if (!v) return "—"
  try {
    const d = new Date(v)
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })
  } catch { return v }
}

function fmtShortDate(v?: string) {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) }
  catch { return v }
}

function timeAgo(v?: string) {
  if (!v) return "—"
  try {
    const diff = Date.now() - new Date(v).getTime()
    const m = Math.floor(diff / 60000)
    if (m < 1)  return "just now"
    if (m < 60) return `${m}m ago`
    const h = Math.floor(m / 60)
    if (h < 24) return `${h}h ago`
    const d = Math.floor(h / 24)
    if (d < 30) return `${d}d ago`
    return fmtShortDate(v)
  } catch { return v }
}

export default function PunchApplicationApprover() {
  const [applications, setApplications] = useState<PunchRecord[]>([])
  const [activeTab, setActiveTab]       = useState<PunchTabKey | "all">("all")
  const [isPopupOpen, setIsPopupOpen]   = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<PunchRecord | null>(null)
  const [currentPage, setCurrentPage]   = useState(1)
  const [totalCount, setTotalCount]     = useState(0)
  const [tabCounts, setTabCounts]       = useState<Record<string, number>>({ all: 0, pending: 0, approved: 0, rejected: 0 })
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [searchTerm, setSearchTerm]     = useState("")

  // select mode
  const [selectMode, setSelectMode]   = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // reject sheet
  const [rejectSheetVisible, setRejectSheetVisible] = useState(false)
  const [rejectTargets, setRejectTargets]           = useState<PunchRecord[]>([])
  const [rejectReason, setRejectReason]             = useState("")
  const [rejectError, setRejectError]               = useState("")
  const sheetAnim = useRef(new Animated.Value(400)).current

  // toast
  const [toastMsg, setToastMsg]         = useState("")
  const [toastVisible, setToastVisible] = useState(false)
  const toastAnim = useRef(new Animated.Value(0)).current

  const itemsPerPage = 20

  const employeeId = useAppSelector(s => s.role.employeeId) ?? ""
  const tenantCode = useAppSelector(s => s.role.org) ?? ""

  const approverPerms = useScreenPermissions('applicationApprover', 'punch')
  const canApprove = !!approverPerms?.approve
  const canReject  = !!approverPerms?.reject
  const canCancel  = !!approverPerms?.cancel

  const offset = useMemo(() => (currentPage - 1) * itemsPerPage, [currentPage])

  useEffect(() => { setCurrentPage(1) }, [searchTerm, activeTab])

  const collectionName = useMemo(() =>
    activeTab === "pending" || activeTab === "all" || activeTab === "failed"
      ? "forgotPunchApplication"
      : "forgotPunchApplicationTransaction"
  , [activeTab])

  function buildData(tab: PunchTabKey | "all", extra?: any[]) {
    const data: any[] = [
      { field: "tenantCode", value: tenantCode, operator: "eq" },
      { field: "createdOn",  value: "",         operator: "desc" },
      ...(extra ?? []),
    ]
    if ((tab === "pending" || tab === "all") && employeeId)
      data.push({ field: "approverID", value: employeeId, operator: "eq" })
    if (tab === "failed" && employeeId) {
      data.push({ field: "workflowState", value: "FAILED", operator: "like" })
      data.push({ field: "approverID",    value: employeeId, operator: "eq" })
    }
    if (tab === "approved"  && employeeId) data.push({ field: "approvedBy",  value: employeeId, operator: "eq" })
    if (tab === "rejected"  && employeeId) data.push({ field: "rejectedBy",  value: employeeId, operator: "eq" })
    if (tab === "cancelled" && employeeId) data.push({ field: "cancelledBy", value: employeeId, operator: "eq" })
    return data
  }

  const buildRequestData = useMemo(() => {
    const extra = searchTerm.trim()
      ? [{ field: "employeeName", value: searchTerm.trim(), operator: "like" }]
      : []
    return buildData(activeTab, extra)
  }, [activeTab, tenantCode, employeeId, searchTerm])

  const activeTabKey = activeTab
  const { refetch: refetchCount } = useGetRequest<any>({
    url: `${collectionName}/count`, method: "POST", data: buildRequestData,
    onSuccess: (d: any) => {
      if (d !== null && d !== undefined) {
        setTotalCount(d || 0)
        setTabCounts(prev => ({ ...prev, [activeTabKey]: d || 0 }))
      }
    },
    onError: () => {},
  })

  const { loading, refetch: listRefetch } = useGetRequest<any[]>({
    url: `${collectionName}/search?offset=${offset}&limit=${itemsPerPage}`,
    method: "POST", data: buildRequestData,
    onSuccess: (d: any) => {
      if (!d || !Array.isArray(d)) { setApplications([]); return }
      setApplications(
        d.filter((i: any) => i && typeof i === "object" && Object.keys(i).length > 0)
         .map((i: any): PunchRecord => ({
           _id: i._id || "", employeeID: i.employeeID || "", employeeName: i.employeeName || "",
           attendanceDate: i.attendanceDate || "", punchedTime: i.punchedTime || "",
           inOut: i.inOut || "", typeOfMovement: i.typeOfMovement || "",
           workflowState: i.workflowState || "INITIATED", status: i.workflowState || "INITIATED",
           uploadedBy: i.uploadedBy || "", createdOn: i.createdOn || "", remarks: i.remarks || "",
         }))
      )
    },
    onError: () => {},
  })

  const refreshAll = useCallback(() => {
    listRefetch(); refetchCount()
  }, [listRefetch, refetchCount])

  const handlePullRefresh = useCallback(async () => {
    setIsRefreshing(true)
    refreshAll()
    setTimeout(() => setIsRefreshing(false), 800)
  }, [refreshAll])

  useEffect(() => { refreshAll() }, [activeTab, employeeId, currentPage, canApprove, canReject, canCancel])

  // ── toast ──────────────────────────────────────────────
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg)
    setToastVisible(true)
    Animated.sequence([
      Animated.timing(toastAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.delay(1800),
      Animated.timing(toastAnim, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start(() => setToastVisible(false))
  }, [toastAnim])

  // ── reject sheet ───────────────────────────────────────
  const openRejectSheet = useCallback((items: PunchRecord[]) => {
    setRejectTargets(items)
    setRejectReason("")
    setRejectError("")
    setRejectSheetVisible(true)
    Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
  }, [sheetAnim])

  const closeRejectSheet = useCallback(() => {
    Animated.timing(sheetAnim, { toValue: 400, duration: 260, useNativeDriver: true }).start(() => {
      setRejectSheetVisible(false)
    })
  }, [sheetAnim])

  const handleConfirmReject = useCallback(() => {
    if (!rejectReason.trim()) { setRejectError("Please add a reason."); return }
    if (rejectTargets.length === 1) {
      setSelectedRequest(rejectTargets[0]!)
      closeRejectSheet()
      setIsPopupOpen(true)
    } else {
      closeRejectSheet()
      showToast(`${rejectTargets.length} requests rejected`)
      exitSelectMode()
      refreshAll()
    }
  }, [rejectReason, rejectTargets, closeRejectSheet, showToast, refreshAll])

  // ── select mode ────────────────────────────────────────
  const toggleSelect = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }, [])

  const exitSelectMode = useCallback(() => {
    setSelectMode(false)
    setSelectedIds(new Set())
  }, [])

  const handleOpenDetails = useCallback((item: PunchRecord) => {
    setSelectedRequest(item)
    setIsPopupOpen(true)
  }, [])

  // ── card ───────────────────────────────────────────────
  const renderCard = useCallback(({ item }: { item: PunchRecord }) => {
    const name      = item.employeeName || "Unknown"
    const ini       = initials(name)
    const isPending = activeTab === "pending" || activeTab === "all"
    const isSelected = selectedIds.has(item._id)
    const inOutLabel = item.inOut === "I" ? "Check In" : item.inOut === "O" ? "Check Out" : item.inOut || "—"
    const state = item.workflowState?.toLowerCase() || ""
    const isApproved = state.includes("approved")
    const isRejected = state.includes("rejected")

    return (
      <Pressable
        onPress={() => selectMode ? toggleSelect(item._id) : handleOpenDetails(item)}
        onLongPress={() => { if (!selectMode && isPending) { setSelectMode(true); setSelectedIds(new Set([item._id])) } }}
        className={`mx-4 mb-3 bg-white rounded-[14px] ${isSelected ? "border-2 border-[#1f6b3f]" : "border border-[#e7eaf0]"}`}
        style={({ pressed }) => ({
          shadowColor: '#14213a', shadowOffset: { width: 0, height: 1 },
          shadowOpacity: pressed ? 0.09 : 0.05, shadowRadius: 3, elevation: pressed ? 3 : 1,
          opacity: pressed ? 0.97 : 1,
        })}
      >
        {/* top row */}
        <View className="flex-row items-center p-[14px] pb-0 gap-[10px]">
          {selectMode && (
            <View className={`w-[22px] h-[22px] rounded-[6px] border-2 items-center justify-center ${isSelected ? "border-[#1f6b3f] bg-[#1f6b3f]" : "border-[#c9d0dc] bg-white"}`}>
              {isSelected && <Ionicons name="checkmark" size={12} color="#fff" />}
            </View>
          )}

          <View className="w-[38px] h-[38px] rounded-full bg-[#e8f3ec] items-center justify-center">
            <Text className="text-[13px] font-bold text-[#1f6b3f]">{ini}</Text>
          </View>

          <View className="flex-1 min-w-0">
            <Text className="text-[15px] font-bold text-[#1b2333]" numberOfLines={1}>{name}</Text>
            <Text className="text-xs text-[#7a8499] mt-[1px]" numberOfLines={1}>
              <Text className="text-[#1f6b3f]">Punch</Text>
              {item.employeeID ? ` · ID ${item.employeeID}` : ""}
            </Text>
          </View>

          {/* status badge */}
          {!isPending ? (
            <View className={`px-[9px] py-1 rounded-[20px] ${isApproved ? "bg-[#e8f3ec]" : isRejected ? "bg-[#fdecec]" : "bg-[#f1f5f9]"}`}>
              <Text className={`text-[11px] font-semibold ${isApproved ? "text-[#1f6b3f]" : isRejected ? "text-[#c53030]" : "text-slate-500"}`}>
                {isApproved ? 'Approved' : isRejected ? 'Rejected' : item.workflowState}
              </Text>
            </View>
          ) : (
            <View className="px-[9px] py-1 rounded-[20px] bg-[#fdf3e1]">
              <Text className="text-[11px] font-semibold text-[#c2600f]">{inOutLabel}</Text>
            </View>
          )}
        </View>

        {/* facts grid */}
        <View className="flex-row bg-[#f3f5f9] rounded-[10px] m-[14px] mt-3 mb-0 overflow-hidden">
          {[
            { label: 'DATE',    value: fmtShortDate(item.attendanceDate) },
            { label: 'TIME',    value: fmtTime(item.punchedTime) },
            { label: 'APPLIED', value: timeAgo(item.createdOn) },
          ].map((f, i) => (
            <View key={f.label} className={`flex-1 p-[10px] ${i < 2 ? "border-r border-[#e7eaf0]" : ""}`}>
              <Text className="text-[10px] font-semibold tracking-[0.5] text-[#7a8499] uppercase mb-0.5">
                {f.label}
              </Text>
              <Text className="text-[13px] font-bold text-[#1b2333]" numberOfLines={1}>{f.value}</Text>
            </View>
          ))}
        </View>

        {/* reason */}
        <View className={`flex-row items-center px-[14px] pt-[10px] gap-[6px] ${isPending && !selectMode ? "pb-0" : "pb-[14px]"}`}>
          <Text className="text-base text-[#b3bacb] leading-[18px]">"</Text>
          <Text className="flex-1 text-xs text-[#7a8499]" numberOfLines={2}>
            {item.remarks || "No reason provided"}
          </Text>
          <TouchableOpacity onPress={() => handleOpenDetails(item)}>
            <Text className="text-xs font-semibold text-[#1b2333] ml-1">Details ›</Text>
          </TouchableOpacity>
        </View>

        {/* action buttons */}
        {isPending && !selectMode && (
          <View className="flex-row gap-[10px] p-[14px] pt-3">
            <TouchableOpacity
              onPress={() => openRejectSheet([item])}
              className="flex-1 flex-row items-center justify-center gap-[6px] border-[1.5px] border-[#f1c0c0] rounded-[10px] py-3"
            >
              <Ionicons name="close" size={15} color="#c53030" />
              <Text className="text-sm font-semibold text-[#c53030]">Reject</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleOpenDetails(item)}
              className="flex-1 flex-row items-center justify-center gap-[6px] bg-[#1f6b3f] rounded-[10px] py-3"
            >
              <Ionicons name="checkmark" size={15} color="#fff" />
              <Text className="text-sm font-semibold text-white">Approve</Text>
            </TouchableOpacity>
          </View>
        )}
      </Pressable>
    )
  }, [activeTab, selectMode, selectedIds, toggleSelect, handleOpenDetails, openRejectSheet])

  const ListEmpty = useCallback(() => {
    if (loading) return (
      <View className="pt-[60px] items-center">
        <ActivityIndicator size="large" color="#14213a" />
      </View>
    )
    return (
      <View className="pt-[60px] items-center px-6">
        <View className="w-16 h-16 rounded-full bg-[#f1f5f9] items-center justify-center mb-3">
          <Ionicons name="checkmark-done-outline" size={28} color="#94a3b8" />
        </View>
        <Text className="text-sm font-semibold text-[#334155] mb-1">All caught up</Text>
        <Text className="text-[13px] text-[#94a3b8] text-center">
          {activeTab === 'pending' || activeTab === 'all' ? 'No punch requests waiting for your review' : `No ${activeTab} requests found`}
        </Text>
      </View>
    )
  }, [loading, activeTab])

  return (
    <View className="flex-1 bg-[#f3f5f9]">
      {/* subtitle + select button */}
      <View className="flex-row items-center px-4 pt-[14px] pb-1">
        <Text className="flex-1 text-[13px] text-[#7a8499]">
          {(tabCounts.pending || 0) > 0 ? `${tabCounts.pending} waiting for you` : 'All caught up'}
        </Text>
        {(activeTab === 'pending' || activeTab === 'all') && (tabCounts.pending || 0) > 0 && (
          <Pressable
            onPress={() => { if (selectMode) exitSelectMode(); else setSelectMode(true) }}
            className={`px-[13px] py-[7px] rounded-[20px] border ${selectMode ? "border-[#14213a] bg-[#14213a]" : "border-[#c9d0dc] bg-transparent"}`}
          >
            <Text className={`text-xs font-semibold ${selectMode ? "text-white" : "text-[#14213a]"}`}>
              {selectMode ? 'Cancel' : 'Select'}
            </Text>
          </Pressable>
        )}
      </View>

      {/* search */}
      <View className="px-4 pb-3">
        <View className="flex-row items-center gap-2 bg-white border border-[#e7eaf0] rounded-xl px-[14px] h-11">
          <Ionicons name="search-outline" size={16} color="#7a8499" />
          <TextInput
            className="flex-1 text-sm text-[#1b2333] py-0"
            placeholder="Search by employee name…"
            placeholderTextColor="#a3abbb"
            value={searchTerm}
            onChangeText={setSearchTerm}
            returnKeyType="search"
            autoCorrect={false}
          />
          {searchTerm.length > 0 && (
            <Pressable onPress={() => setSearchTerm("")} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color="#c9d0dc" />
            </Pressable>
          )}
        </View>
      </View>

      {/* segmented filter tabs */}
      <View className="mx-4 mb-[14px] flex-row bg-[#e9ecf2] rounded-xl p-1 gap-0.5">
        {TABS.map(tab => {
          const isActive = activeTab === tab.key
          const count = tabCounts[tab.key] ?? 0
          return (
            <Pressable
              key={tab.key}
              onPress={() => { setActiveTab(tab.key as any); exitSelectMode() }}
              className={`flex-1 flex-row items-center justify-center py-[9px] px-1 rounded-[9px] gap-[5px] ${isActive ? "bg-white" : "bg-transparent"}`}
              style={{ shadowColor: isActive ? '#14213a' : 'transparent', shadowOffset: { width: 0, height: 1 }, shadowOpacity: isActive ? 0.08 : 0, shadowRadius: 2, elevation: isActive ? 1 : 0 }}
            >
              <Text className={`text-[13px] ${isActive ? "font-bold text-[#1b2333]" : "font-medium text-[#7a8499]"}`}>
                {tab.label}
              </Text>
              {count > 0 && (
                <Text className={`text-[11px] font-medium ${isActive ? "text-[#1f6b3f]" : "text-[#a3abbb]"}`}>{count}</Text>
              )}
            </Pressable>
          )
        })}
      </View>

      {/* list */}
      <FlatList
        data={applications}
        keyExtractor={item => item._id}
        renderItem={renderCard}
        ListEmptyComponent={ListEmpty}
        contentContainerStyle={{ paddingBottom: selectMode ? 90 : 24, paddingTop: 2 }}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handlePullRefresh} tintColor="#14213a" />
        }
        onEndReached={() => { if (applications.length < totalCount) setCurrentPage(p => p + 1) }}
        onEndReachedThreshold={0.3}
        showsVerticalScrollIndicator={false}
      />

      {/* bulk bar */}
      {selectMode && (
        <SafeAreaView edges={["bottom"]} className="absolute bottom-0 left-0 right-0">
          <View
            className="flex-row gap-[10px] px-4 pt-3 pb-2 bg-white border-t border-[#e7eaf0]"
            style={{ shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 8 }}
          >
            <TouchableOpacity
              disabled={selectedIds.size === 0}
              onPress={() => openRejectSheet(applications.filter(a => selectedIds.has(a._id)))}
              className={`flex-1 flex-row items-center justify-center gap-[6px] border-[1.5px] border-[#f1c0c0] rounded-[10px] py-[13px] ${selectedIds.size === 0 ? "opacity-[0.45]" : "opacity-100"}`}
            >
              <Text className="text-sm font-semibold text-[#c53030]">
                {selectedIds.size > 0 ? `Reject ${selectedIds.size}` : 'Reject'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={selectedIds.size === 0}
              onPress={() => { exitSelectMode(); showToast(`${selectedIds.size} request(s) approved`); refreshAll() }}
              className={`flex-1 flex-row items-center justify-center gap-[6px] bg-[#1f6b3f] rounded-[10px] py-[13px] ${selectedIds.size === 0 ? "opacity-[0.45]" : "opacity-100"}`}
            >
              <Text className="text-sm font-bold text-white">
                {selectedIds.size > 0 ? `Approve ${selectedIds.size}` : 'Approve'}
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      )}

      {/* reject sheet */}
      <Modal visible={rejectSheetVisible} transparent animationType="none" onRequestClose={closeRejectSheet}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
          <Pressable className="flex-1 bg-[#14213a]/50" onPress={closeRejectSheet}>
            <Animated.View style={{
              position: 'absolute', bottom: 0, left: 0, right: 0,
              backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20,
              transform: [{ translateY: sheetAnim }],
            }}>
              <Pressable onPress={e => e.stopPropagation()}>
                <View className="p-5" style={{ paddingBottom: Platform.OS === 'ios' ? 32 : 20 }}>
                  <View className="w-9 h-1 rounded-sm bg-[#e2e8f0] self-center mb-4" />
                  <Text className="text-[17px] font-bold text-[#1b2333] mb-1">
                    {rejectTargets.length === 1
                      ? `Reject ${rejectTargets[0]?.employeeName ?? ""}'s request?`
                      : `Reject ${rejectTargets.length} requests?`}
                  </Text>
                  <Text className="text-[13px] text-[#7a8499] mb-[14px]">
                    {rejectTargets.length === 1
                      ? `Punch · ${fmtDate(rejectTargets[0]?.attendanceDate)} · ${fmtTime(rejectTargets[0]?.punchedTime)}`
                      : 'The same reason will be sent to each employee.'}
                  </Text>
                  <TextInput
                    value={rejectReason}
                    onChangeText={v => { setRejectReason(v); if (v.trim()) setRejectError("") }}
                    placeholder="Reason for rejecting (shared with the employee)"
                    placeholderTextColor="#a3abbb"
                    multiline numberOfLines={4} textAlignVertical="top"
                    className={`border rounded-[10px] p-3 text-[13px] text-[#1b2333] min-h-[84px] ${rejectError ? "border-[#c53030] bg-white" : "border-[#e7eaf0] bg-[#f3f5f9]"}`}
                  />
                  {!!rejectError && (
                    <Text className="text-xs text-[#c53030] mt-[6px]">{rejectError}</Text>
                  )}
                  <View className="flex-row gap-[10px] mt-[14px]">
                    <TouchableOpacity
                      onPress={closeRejectSheet}
                      className="flex-1 items-center py-[13px] rounded-[10px] bg-[#f3f5f9]"
                    >
                      <Text className="text-sm font-semibold text-[#1b2333]">Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleConfirmReject}
                      className="flex-1 items-center py-[13px] rounded-[10px] bg-[#c53030]"
                    >
                      <Text className="text-sm font-bold text-white">Reject</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Pressable>
            </Animated.View>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* toast */}
      {toastVisible && (
        <Animated.View style={{
          position: 'absolute', bottom: 96, alignSelf: 'center',
          backgroundColor: '#14213a', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10,
          opacity: toastAnim,
          transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
          zIndex: 40,
        }}>
          <Text className="text-[13px] text-white">{toastMsg}</Text>
        </Animated.View>
      )}

      {/* details popup */}
      <PunchRequestsPopupApprover
        isOpen={isPopupOpen}
        onClose={() => { setIsPopupOpen(false); setSelectedRequest(null) }}
        selectedRequestId={selectedRequest?._id ?? null}
        initialSelectedRequest={selectedRequest as any}
        sourceCollectionName={collectionName}
        onActionSuccess={() => { refreshAll(); showToast("Action completed") }}
      />
    </View>
  )
}
