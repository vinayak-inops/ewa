import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { useAppSelector } from "@/hooks/useAppSelector"
import { Ionicons } from "@expo/vector-icons"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, FlatList, KeyboardAvoidingView,
  Modal, Platform, Pressable, RefreshControl,
  ScrollView, Text, TextInput, View,
} from "react-native"
import ShiftRequestsPopupApprover from "./shift-requests-popup-approver"

// ─── Types ────────────────────────────────────────────────────────────────────

type TabKey = "all" | "pending" | "approved" | "rejected"

type ShiftRecord = {
  _id: string
  employeeID: string
  employeeName: string
  appliedDate: string
  fromDate: string
  toDate: string
  shiftName: string
  shiftStart: string
  shiftEnd: string
  remarks: string
  workflowState: string
}

// ─── Constants ────────────────────────────────────────────────────────────────

const TABS: { key: TabKey; label: string }[] = [
  { key: "all",      label: "All"      },
  { key: "pending",  label: "Pending"  },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
]

const TAB_COLLECTIONS: Record<TabKey, string[]> = {
  all:      ["shiftChangeApplication"],
  pending:  ["shiftChangeApplication"],
  approved: ["shiftChangeApplicationTransaction"],
  rejected: ["shiftChangeApplicationTransaction"],
}

const TAB_URL: Record<TabKey, string> = {
  all:      "applications/approver/forApproval",
  pending:  "applications/approver/forApproval",
  approved: "applications/approver/approvedByApprover",
  rejected: "applications/approver/rejectedByApprover",
}

const LIMIT = 20
const PREFETCH_AT = 0.8

// ─── Helpers ──────────────────────────────────────────────────────────────────

function mapRecord(i: any): ShiftRecord {
  return {
    _id:           i._id || "",
    employeeID:    i.employeeID || "",
    employeeName:  i.employeeName || "",
    appliedDate:   i.appliedDate || i.createdOn || "",
    fromDate:      i.fromDate || "",
    toDate:        i.toDate || "",
    shiftName:     i.shift?.shiftName || i.shiftName || "",
    shiftStart:    i.shift?.shiftStart || i.shiftStart || i.startTime || "",
    shiftEnd:      i.shift?.shiftEnd || i.shiftEnd || i.endTime || "",
    remarks:       i.remarks || i.Remarks || "",
    workflowState: i.workflowState || "INITIATED",
  }
}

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

function daysBetween(from?: string, to?: string) {
  if (!from || !to) return "—"
  try {
    const d = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000) + 1
    return String(d)
  } catch { return "—" }
}

function startsInLabel(fromDate?: string): string | null {
  if (!fromDate) return null
  try {
    const from = new Date(fromDate); from.setHours(0, 0, 0, 0)
    const now  = new Date(); now.setHours(0, 0, 0, 0)
    const diff = Math.round((from.getTime() - now.getTime()) / 86400000)
    if (diff <= 0) return "Started"
    if (diff === 1) return "Starts tomorrow"
    return `Starts in ${diff} days`
  } catch { return null }
}

// ─── Tab Data + Card ──────────────────────────────────────────────────────────

interface TabDataProps {
  tab: TabKey
  baseBody: any
  headers: any
  searchTerm: string
  isActive: boolean
  loadMoreRef: React.MutableRefObject<(() => void) | null>
  isRefreshing: boolean
  onRefresh: () => void
  refreshKey: number
  onOpenDetails: (item: ShiftRecord, collection: string) => void
  onOpenRejectSheet: (items: ShiftRecord[]) => void
}

const ShiftApproverTabData = ({
  tab, baseBody, headers, searchTerm, isActive, loadMoreRef,
  isRefreshing, onRefresh, refreshKey,
  onOpenDetails, onOpenRejectSheet,
}: TabDataProps) => {
  const [items,          setItems]          = useState<ShiftRecord[]>([])
  const [total,          setTotal]          = useState(0)
  const [offset,         setOffset]         = useState(0)
  const [isFirstLoad,    setIsFirstLoad]    = useState(true)
  const [isSearchLoading, setIsSearchLoading] = useState(false)

  const isFetching = useRef(false)
  const hasMoreRef = useRef(false)
  const appLenRef  = useRef(0)

  const isPending = tab === "pending" || tab === "all"

  const url  = TAB_URL[tab]
  const body = useMemo(() => ({
    ...baseBody,
    collections: TAB_COLLECTIONS[tab],
    ...(searchTerm ? { searchForEmployeeNameOrEmployeeID: searchTerm } : {}),
  }), [baseBody, tab, searchTerm])

  const { loading, refetch } = useGetRequest<{ data: any[]; totalCount: number }>({
    url,
    attendance: false,
    method: "POST",
    data: body,
    headers,
    params: { offset, limit: LIMIT },
    onSuccess: (res: any) => {
      const fetched: ShiftRecord[] = (res?.data ?? [])
        .filter((i: any) => i && Object.keys(i).length > 0)
        .map(mapRecord)
      setItems(prev => offset > 0 ? [...prev, ...fetched] : fetched)
      setTotal(res?.totalCount ?? 0)
      setIsFirstLoad(false)
      setIsSearchLoading(false)
      isFetching.current = false
    },
  })

  const hasMore = items.length < total
  hasMoreRef.current = hasMore
  appLenRef.current  = items.length

  const loadMore = useCallback(() => {
    if (isFetching.current || !hasMoreRef.current) return
    isFetching.current = true
    setOffset(o => o + LIMIT)
  }, [])

  if (isActive) loadMoreRef.current = loadMore

  const handleRefetch = useCallback(() => {
    isFetching.current = false
    setItems([])
    setTotal(0)
    setIsFirstLoad(true)
    if (offset === 0) {
      refetch() // params won't change, need explicit trigger
    } else {
      setOffset(0) // params change triggers auto-fetch
    }
  }, [offset, refetch])

  // Reset state when search term changes so results aren't appended to stale data
  useEffect(() => {
    isFetching.current = false
    setOffset(0)
    setItems([])
    setTotal(0)
    setIsSearchLoading(true)
  }, [searchTerm])

  useEffect(() => { if (refreshKey > 0) handleRefetch() }, [refreshKey, handleRefetch])

  const keyExtractor = useCallback((item: ShiftRecord, index: number) => item._id || String(index), [])

  const renderItem = useCallback(({ item }: { item: ShiftRecord }) => {
    const name       = item.employeeName || "Unknown"
    const ini        = initials(name)
    const state      = item.workflowState?.toLowerCase() || ""
    const isApproved = state.includes("approved")
    const isRejected = state.includes("rejected")
    const startLabel = isPending ? startsInLabel(item.fromDate) : null

    return (
      <Pressable
        onPress={() => onOpenDetails(item, TAB_COLLECTIONS[tab][0]!)}
        className="mx-4 mb-[10px] bg-white rounded-[14px] border border-[#e7eaf0]"
        style={({ pressed }) => ({
          shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
          shadowOpacity: pressed ? 0.09 : 0.06, shadowRadius: 4, elevation: pressed ? 3 : 1,
          opacity: pressed ? 0.97 : 1,
        })}
      >
        {/* top row */}
        <View className="flex-row items-center p-[14px] pb-3 gap-[10px]">
          <View className="w-10 h-10 rounded-full bg-[#e8f3ec] items-center justify-center">
            <Text className="text-[13px] font-bold text-[#1f6b3f]">{ini}</Text>
          </View>

          <View className="flex-1 min-w-0">
            <Text className="text-[15px] font-bold text-[#1b2333]" numberOfLines={1}>{name}</Text>
            <Text className="text-xs text-[#1f6b3f] mt-px" numberOfLines={1}>
              Shift Change{item.employeeID ? ` · ID ${item.employeeID}` : ""}
            </Text>
          </View>

          {isPending && startLabel ? (
            <View className={`px-[9px] py-1 rounded-[20px] ${startLabel === "Started" ? "bg-[#fdecec]" : "bg-[#fdf3e1]"}`}>
              <Text className={`text-[11px] font-semibold ${startLabel === "Started" ? "text-[#c53030]" : "text-[#c2600f]"}`}>{startLabel}</Text>
            </View>
          ) : !isPending ? (
            <View className={`px-[9px] py-1 rounded-[20px] ${isApproved ? "bg-[#e8f3ec]" : isRejected ? "bg-[#fdecec]" : "bg-[#f1f5f9]"}`}>
              <Text className={`text-[11px] font-semibold ${isApproved ? "text-[#1f6b3f]" : isRejected ? "text-[#c53030]" : "text-[#64748b]"}`}>
                {isApproved ? "Approved" : isRejected ? "Rejected" : item.workflowState}
              </Text>
            </View>
          ) : null}
        </View>

        {/* shift name row */}
        {!!item.shiftName && (
          <View className="mx-[14px] mb-[10px] flex-row items-center gap-[5px]">
            <Ionicons name="time-outline" size={13} color="#7a8499" />
            <Text className="text-xs font-semibold text-[#334155]">{item.shiftName}</Text>
            {item.shiftStart && item.shiftEnd && (
              <Text className="text-xs text-[#7a8499]">· {item.shiftStart} – {item.shiftEnd}</Text>
            )}
          </View>
        )}

        {/* facts grid */}
        <View className="mx-[14px] mb-[10px] flex-row bg-[#f3f5f9] rounded-[10px] overflow-hidden">
          {[
            { label: "DATES",   value: fmtShortDate(item.fromDate) },
            { label: "DAYS",    value: daysBetween(item.fromDate, item.toDate) },
            { label: "APPLIED", value: timeAgo(item.appliedDate) },
          ].map((f, i) => (
            <View key={f.label} className={`flex-1 py-[10px] px-3 ${i < 2 ? "border-r border-[#e7eaf0]" : ""}`}>
              <Text className="text-[10px] font-semibold tracking-[0.6px] text-[#94a3b8] uppercase mb-[3px]">{f.label}</Text>
              <Text className="text-[13px] font-bold text-[#1b2333]" numberOfLines={1}>{f.value}</Text>
            </View>
          ))}
        </View>

        {/* remarks + details link */}
        <View className={`flex-row items-center px-[14px] pt-[10px] gap-[6px] ${isPending ? "pb-0.5" : "pb-[14px]"}`}>
          <Text className="text-[15px] text-[#b3bacb] leading-[17px]">"</Text>
          <Text className="flex-1 text-xs text-[#7a8499]" numberOfLines={2}>
            {item.remarks || "[No remarks]"}
          </Text>
          <Pressable onPress={() => onOpenDetails(item, TAB_COLLECTIONS[tab][0]!)} hitSlop={8}>
            <Text className="text-xs font-semibold text-[#1b2333]">Details ›</Text>
          </Pressable>
        </View>

        {/* action buttons — pending only */}
        {isPending && (
          <View className="flex-row gap-[10px] px-[14px] pb-[14px] pt-2">
            <Pressable
              onPress={() => onOpenRejectSheet([item])}
              className="flex-1 flex-row items-center justify-center gap-[6px] border-[1.5px] border-[#f1c0c0] rounded-[10px] py-[11px] bg-white"
            >
              <Ionicons name="close" size={14} color="#dc2626" />
              <Text className="text-sm font-semibold text-[#dc2626]">Reject</Text>
            </Pressable>
            <Pressable
              onPress={() => onOpenDetails(item, TAB_COLLECTIONS[tab][0]!)}
              className="flex-1 flex-row items-center justify-center gap-[6px] bg-[#1f6b3f] rounded-[10px] py-[11px]"
            >
              <Ionicons name="checkmark" size={14} color="#fff" />
              <Text className="text-sm font-semibold text-white">Approve</Text>
            </Pressable>
          </View>
        )}
      </Pressable>
    )
  }, [tab, isPending, onOpenDetails, onOpenRejectSheet])

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (!viewableItems.length) return
    const lastIdx = Math.max(...viewableItems.map((v: any) => v.index ?? 0))
    if (lastIdx >= appLenRef.current * PREFETCH_AT) loadMore()
  }).current

  const viewabilityConfig = useRef({ viewAreaCoveragePercentThreshold: 10 }).current

  if ((isFirstLoad && loading) || isSearchLoading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color="#14213a" />
      </View>
    )
  }

  return (
    <FlatList
      data={items}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      contentContainerStyle={{ paddingBottom: 24, paddingTop: 2 }}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => { handleRefetch(); onRefresh() }} tintColor="#14213a" />}
      showsVerticalScrollIndicator={false}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={viewabilityConfig}
      windowSize={5}
      maxToRenderPerBatch={10}
      initialNumToRender={10}
      removeClippedSubviews
      ListEmptyComponent={
        <View className="pt-[60px] items-center px-6">
          <View className="w-16 h-16 rounded-full bg-[#f1f5f9] items-center justify-center mb-3">
            <Ionicons name="checkmark-done-outline" size={28} color="#94a3b8" />
          </View>
          <Text className="text-sm font-semibold text-[#334155] mb-1">All caught up</Text>
          <Text className="text-[13px] text-[#94a3b8] text-center">
            {isPending ? "No shift change requests waiting for your review" : `No ${tab} shift change requests found`}
          </Text>
        </View>
      }
      ListFooterComponent={
        loading && hasMore && items.length > 0
          ? <View className="py-4 items-center"><ActivityIndicator size="small" color="#14213a" /></View>
          : null
      }
    />
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function ShiftApplicationApprover({ isApprovalPermission: _p = false }: { isApprovalPermission?: boolean }) {
  const [activeTab,    setActiveTab]    = useState<TabKey>("all")
  const [isPopupOpen,  setIsPopupOpen]  = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<ShiftRecord | null>(null)
  const [selectedCollection, setSelectedCollection] = useState("shiftChangeApplication")
  const [isRefreshing,      setIsRefreshing]      = useState(false)
  const [searchTerm,        setSearchTerm]        = useState("")
  const [debouncedSearch,   setDebouncedSearch]   = useState("")
  const [refreshKey,        setRefreshKey]        = useState(0)

  const [rejectSheetVisible, setRejectSheetVisible] = useState(false)
  const [rejectTargets,      setRejectTargets]      = useState<ShiftRecord[]>([])
  const [rejectReason,       setRejectReason]       = useState("")
  const [rejectError,        setRejectError]        = useState("")
  const sheetAnim = useRef(new Animated.Value(400)).current

  const [toastMsg,     setToastMsg]     = useState("")
  const [toastVisible, setToastVisible] = useState(false)
  const toastAnim = useRef(new Animated.Value(0)).current

  const [pendingCount,  setPendingCount]  = useState(0)
  const [approvedCount, setApprovedCount] = useState(0)
  const [rejectedCount, setRejectedCount] = useState(0)

  const loadMoreRef = useRef<(() => void) | null>(null)

  // Debounce search input — only fire API after 400ms of inactivity
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 400)
    return () => clearTimeout(t)
  }, [searchTerm])

  const employeeId = useAppSelector(s => s.role.employeeId) ?? ""
  const tenantCode = useAppSelector(s => s.role.org) ?? ""

  useScreenPermissions("applicationApprover", "shiftChange")

  const baseBody = useMemo(() => ({
    tenantCode,
    organizationCode: tenantCode,
    approverEmployeeID: employeeId,
  }), [tenantCode, employeeId])

  const headers = useMemo(() => ({
    "X-Tenant":  tenantCode,
    "X-User-Id": employeeId,
  }), [tenantCode, employeeId])

  // Tab counts
  useGetRequest({ url: "applications/approver/forApproval",        attendance: false, method: "POST", data: { ...baseBody, collections: ["shiftChangeApplication"]            }, headers, params: { offset: 0, limit: 1 }, onSuccess: (res: any) => setPendingCount(res?.totalCount  ?? 0) })
  useGetRequest({ url: "applications/approver/approvedByApprover", attendance: false, method: "POST", data: { ...baseBody, collections: ["shiftChangeApplicationTransaction"] }, headers, params: { offset: 0, limit: 1 }, onSuccess: (res: any) => setApprovedCount(res?.totalCount ?? 0) })
  useGetRequest({ url: "applications/approver/rejectedByApprover", attendance: false, method: "POST", data: { ...baseBody, collections: ["shiftChangeApplicationTransaction"] }, headers, params: { offset: 0, limit: 1 }, onSuccess: (res: any) => setRejectedCount(res?.totalCount  ?? 0) })

  const tabCounts = useMemo<Record<TabKey, number>>(() => ({
    all:      pendingCount,
    pending:  pendingCount,
    approved: approvedCount,
    rejected: rejectedCount,
  }), [pendingCount, approvedCount, rejectedCount])

  // ── Toast ──────────────────────────────────────────────────────────────────
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg); setToastVisible(true)
    Animated.sequence([
      Animated.timing(toastAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.delay(1800),
      Animated.timing(toastAnim, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start(() => setToastVisible(false))
  }, [toastAnim])

  // ── Reject sheet ──────────────────────────────────────────────────────────
  const openRejectSheet = useCallback((items: ShiftRecord[]) => {
    setRejectTargets(items); setRejectReason(""); setRejectError("")
    setRejectSheetVisible(true)
    Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
  }, [sheetAnim])

  const closeRejectSheet = useCallback(() => {
    Animated.timing(sheetAnim, { toValue: 400, duration: 260, useNativeDriver: true }).start(() => setRejectSheetVisible(false))
  }, [sheetAnim])

  const handleConfirmReject = useCallback(() => {
    if (!rejectReason.trim()) { setRejectError("Please add a reason."); return }
    if (rejectTargets.length === 1) {
      setSelectedRequest(rejectTargets[0]!)
      setSelectedCollection(TAB_COLLECTIONS.pending[0]!)
      closeRejectSheet()
      setIsPopupOpen(true)
    } else {
      closeRejectSheet()
      showToast(`${rejectTargets.length} requests rejected`)
      setRefreshKey(k => k + 1)
    }
  }, [rejectReason, rejectTargets, closeRejectSheet, showToast])

  // ── Open details ──────────────────────────────────────────────────────────
  const handleOpenDetails = useCallback((item: ShiftRecord, collection: string) => {
    setSelectedRequest(item)
    setSelectedCollection(collection)
    setIsPopupOpen(true)
  }, [])

  const handlePullRefreshDone = useCallback(() => setIsRefreshing(false), [])

  return (
    <View className="flex-1 bg-[#f3f5f9]">

      {/* search */}
      <View className="px-4 pt-[14px] pb-3">
        <View className="flex-row items-center gap-2 bg-white border border-[#e7eaf0] rounded-xl px-[14px] h-11">
          <Ionicons name="search-outline" size={16} color="#7a8499" />
          <TextInput
            className="flex-1 text-sm text-[#1b2333]"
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

      {/* scrollable tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="bg-white border border-[#e7eaf0] rounded-xl mx-4 mb-[14px]"
        contentContainerStyle={{ padding: 4, gap: 2 }}
        style={{ flexGrow: 0 }}
      >
        {TABS.map(t => {
          const active = activeTab === t.key
          return (
            <Pressable
              key={t.key}
              onPress={() => setActiveTab(t.key)}
              className={`py-[7px] px-4 rounded-[9px] flex-row items-center justify-center gap-[5px] ${active ? "bg-[#f3f5f9]" : "bg-transparent"}`}
            >
              <Text className={`text-[13px] ${active ? "font-bold text-[#1b2333]" : "font-medium text-[#7a8499]"}`}>
                {t.label}
              </Text>
              <View className={`rounded-[10px] px-[6px] py-[1px] ${active ? "bg-[#1f6b3f]" : "bg-[#e7eaf0]"}`}>
                <Text className={`text-[11px] font-semibold ${active ? "text-white" : "text-[#7a8499]"}`}>
                  {tabCounts[t.key]}
                </Text>
              </View>
            </Pressable>
          )
        })}
      </ScrollView>

      {/* All tabs stay mounted — only active is visible */}
      {TABS.map(t => (
        <View key={t.key} style={{ display: activeTab === t.key ? "flex" : "none", flex: 1 }}>
          <ShiftApproverTabData
            tab={t.key}
            baseBody={baseBody}
            headers={headers}
            searchTerm={debouncedSearch}
            isActive={activeTab === t.key}
            loadMoreRef={loadMoreRef}
            isRefreshing={isRefreshing}
            onRefresh={handlePullRefreshDone}
            refreshKey={refreshKey}
            onOpenDetails={handleOpenDetails}
            onOpenRejectSheet={openRejectSheet}
          />
        </View>
      ))}

      {/* reject sheet */}
      <Modal visible={rejectSheetVisible} transparent animationType="none" onRequestClose={closeRejectSheet}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
          <Pressable className="flex-1 bg-[#14213a]/50" onPress={closeRejectSheet}>
            <Animated.View style={{
              position: "absolute", bottom: 0, left: 0, right: 0,
              backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20,
              transform: [{ translateY: sheetAnim }],
            }}>
              <Pressable onPress={e => e.stopPropagation()}>
                <View className={`p-5 ${Platform.OS === "ios" ? "pb-8" : "pb-5"}`}>
                  <View className="w-9 h-1 rounded-sm bg-[#e2e8f0] self-center mb-4" />
                  <Text className="text-[17px] font-bold text-[#1b2333] mb-1">
                    {rejectTargets.length === 1
                      ? `Reject ${rejectTargets[0]?.employeeName || "this"}'s request?`
                      : `Reject ${rejectTargets.length} requests?`}
                  </Text>
                  <Text className="text-[13px] text-[#7a8499] mb-[14px]">
                    {rejectTargets.length === 1
                      ? `Shift Change · ${fmtDate(rejectTargets[0]?.fromDate)} – ${fmtDate(rejectTargets[0]?.toDate)}`
                      : "The same reason will be sent to each employee."}
                  </Text>
                  <TextInput
                    value={rejectReason}
                    onChangeText={v => { setRejectReason(v); if (v.trim()) setRejectError("") }}
                    placeholder="Reason for rejecting (shared with the employee)"
                    placeholderTextColor="#a3abbb"
                    multiline numberOfLines={4} textAlignVertical="top"
                    className={`border rounded-[10px] p-3 text-[13px] text-[#1b2333] min-h-[84px] ${rejectError ? "border-[#c53030] bg-white" : "border-[#e7eaf0] bg-[#f3f5f9]"}`}
                  />
                  {!!rejectError && <Text className="text-xs text-[#c53030] mt-[6px]">{rejectError}</Text>}
                  <View className="flex-row gap-[10px] mt-[14px]">
                    <Pressable onPress={closeRejectSheet} className="flex-1 items-center py-[13px] rounded-[10px] bg-[#f3f5f9]">
                      <Text className="text-sm font-semibold text-[#1b2333]">Cancel</Text>
                    </Pressable>
                    <Pressable onPress={handleConfirmReject} className="flex-1 items-center py-[13px] rounded-[10px] bg-[#c53030]">
                      <Text className="text-sm font-bold text-white">Reject</Text>
                    </Pressable>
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
          position: "absolute", bottom: 96, alignSelf: "center",
          backgroundColor: "#14213a", borderRadius: 10,
          paddingHorizontal: 16, paddingVertical: 10, zIndex: 40,
          opacity: toastAnim,
          transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
        }}>
          <Text className="text-[13px] text-white">{toastMsg}</Text>
        </Animated.View>
      )}

      {/* details popup */}
      <ShiftRequestsPopupApprover
        isOpen={isPopupOpen}
        onClose={() => { setIsPopupOpen(false); setSelectedRequest(null) }}
        selectedRequestId={selectedRequest?._id ?? null}
        initialSelectedRequest={selectedRequest as any}
        sourceCollectionName={selectedCollection}
        onActionSuccess={() => { setRefreshKey(k => k + 1); showToast("Action completed") }}
      />
    </View>
  )
}
