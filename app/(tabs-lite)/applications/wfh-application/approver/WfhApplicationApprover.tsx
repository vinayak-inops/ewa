import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { useAppSelector } from "@/hooks/useAppSelector"
import { Ionicons } from "@expo/vector-icons"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, FlatList, KeyboardAvoidingView,
  Modal, Platform, Pressable, RefreshControl,
  ScrollView, Text, TextInput, View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { mapBackendToWfhRequest } from "../applier/wfh-requests-popup-applier"
import WfhRequestsPopupApprover from "./wfh-requests-popup-approver"

// ─── Types ────────────────────────────────────────────────────────────────────

type TabKey = "all" | "pending" | "approved" | "rejected"
type ActionKey = "approve" | "reject" | "cancel"

type WfhRecord = {
  _id: string
  employeeID: string
  employeeName: string
  appliedDate: string
  fromDate: string
  toDate: string
  fromDuration: string
  toDuration: string
  description: string
  workflowState: string
  raw?: any
}

// ─── Constants ────────────────────────────────────────────────────────────────

const TABS: { key: TabKey; label: string }[] = [
  { key: "all",      label: "All"      },
  { key: "pending",  label: "Pending"  },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
]

const TAB_COLLECTIONS: Record<TabKey, string[]> = {
  all:      ["wfhApplication"],
  pending:  ["wfhApplication"],
  approved: ["wfhApplicationTransaction"],
  rejected: ["wfhApplicationTransaction"],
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

function mapRecord(i: any): WfhRecord {
  return {
    _id:           String(i._id?.$oid ?? i._id ?? i.id ?? i.applicationId ?? ""),
    employeeID:    i.employeeID || "",
    employeeName:  i.employeeName || i.uploadedBy || "",
    appliedDate:   i.appliedDate || i.createdOn || "",
    fromDate:      i.fromDate || "",
    toDate:        i.toDate || "",
    fromDuration:  i.fromDuration || "",
    toDuration:    i.toDuration || "",
    description:   i.description || "",
    workflowState: i.workflowState || "INITIATED",
    raw:           i,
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
  hiddenIds: string[]
  onOpenDetails: (item: WfhRecord, collection: string) => void
  onOpenActionSheet: (item: WfhRecord, action: ActionKey) => void
  canApprove: boolean
  canReject: boolean
  canCancel: boolean
}

const WfhApproverTabData = ({
  tab, baseBody, headers, searchTerm, isActive, loadMoreRef,
  isRefreshing, onRefresh, refreshKey, hiddenIds,
  onOpenDetails, onOpenActionSheet, canApprove, canReject, canCancel,
}: TabDataProps) => {
  const [items,           setItems]           = useState<WfhRecord[]>([])
  const [total,           setTotal]           = useState(0)
  const [offset,          setOffset]          = useState(0)
  const [isFirstLoad,     setIsFirstLoad]     = useState(true)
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
      const fetched: WfhRecord[] = (res?.data ?? [])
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
      refetch()
    } else {
      setOffset(0)
    }
  }, [offset, refetch])

  useEffect(() => {
    isFetching.current = false
    setOffset(0)
    setItems([])
    setTotal(0)
    setIsSearchLoading(true)
  }, [searchTerm])

  useEffect(() => { if (refreshKey > 0) handleRefetch() }, [refreshKey, handleRefetch])

  // acted-on requests disappear from the pending list right away, even if the
  // backend workflow is still processing and the server still returns them
  const visibleItems = useMemo(
    () => (isPending && hiddenIds.length ? items.filter(i => !hiddenIds.includes(i._id)) : items),
    [items, isPending, hiddenIds],
  )

  const keyExtractor = useCallback((item: WfhRecord, index: number) => item._id || String(index), [])

  const renderItem = useCallback(({ item }: { item: WfhRecord }) => {
    const name       = item.employeeName || "Unknown"
    const ini        = initials(name)
    const state      = item.workflowState?.toLowerCase() || ""
    const isApproved = state.includes("approved")
    const isRejected = state.includes("rejected")
    const startLabel = isPending ? startsInLabel(item.fromDate) : null
    // same rule as the popup: buttons only while the request is still open,
    // and each button only if the user has that permission
    const wfs = (item.workflowState || "").toUpperCase()
    const isProcessed = ["APPROVED", "REJECT", "CANCEL", "FAIL"].some(k => wfs.includes(k))
    const showActions = !isProcessed && (canApprove || canReject || canCancel)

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
              WFH{item.employeeID ? ` · ID ${item.employeeID}` : ""}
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

        {/* duration row */}
        {(!!item.fromDuration || !!item.toDuration) && (
          <View className="mx-[14px] mb-[10px] flex-row items-center gap-[5px]">
            <Ionicons name="time-outline" size={13} color="#7a8499" />
            {item.fromDuration ? <Text className="text-xs font-semibold text-[#334155]">{item.fromDuration}</Text> : null}
            {item.fromDuration && item.toDuration ? <Text className="text-xs text-[#7a8499]">→</Text> : null}
            {item.toDuration ? <Text className="text-xs font-semibold text-[#334155]">{item.toDuration}</Text> : null}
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

        {/* description + details link */}
        <View className={`flex-row items-center px-[14px] pt-[10px] gap-[6px] ${showActions ? "pb-0.5" : "pb-[14px]"}`}>
          <Text className="text-[15px] text-[#b3bacb] leading-[17px]">"</Text>
          <Text className="flex-1 text-xs text-[#7a8499]" numberOfLines={2}>
            {item.description || "[No description]"}
          </Text>
          <Pressable onPress={() => onOpenDetails(item, TAB_COLLECTIONS[tab][0]!)} hitSlop={8}>
            <Text className="text-xs font-semibold text-[#1b2333]">Details ›</Text>
          </Pressable>
        </View>

        {/* action buttons — pending only, each opens the confirm sheet */}
        {showActions && (
          <View className="flex-row gap-[8px] px-[14px] pb-[14px] pt-2">
            {canCancel && (
              <Pressable
                onPress={() => onOpenActionSheet(item, "cancel")}
                className="flex-1 flex-row items-center justify-center gap-[5px] border-[1.5px] border-[#d1d5db] rounded-[10px] py-[11px] bg-white"
              >
                <Ionicons name="ban-outline" size={14} color="#1b2333" />
                <Text className="text-sm font-semibold text-[#1b2333]">Cancel</Text>
              </Pressable>
            )}
            {canReject && (
              <Pressable
                onPress={() => onOpenActionSheet(item, "reject")}
                className="flex-1 flex-row items-center justify-center gap-[5px] border-[1.5px] border-[#f1c0c0] rounded-[10px] py-[11px] bg-white"
              >
                <Ionicons name="close" size={14} color="#dc2626" />
                <Text className="text-sm font-semibold text-[#dc2626]">Reject</Text>
              </Pressable>
            )}
            {canApprove && (
              <Pressable
                onPress={() => onOpenActionSheet(item, "approve")}
                className="flex-1 flex-row items-center justify-center gap-[5px] bg-[#1f6b3f] rounded-[10px] py-[11px]"
              >
                <Ionicons name="checkmark" size={14} color="#fff" />
                <Text className="text-sm font-semibold text-white">Approve</Text>
              </Pressable>
            )}
          </View>
        )}
      </Pressable>
    )
  }, [tab, isPending, onOpenDetails, onOpenActionSheet, canApprove, canReject, canCancel])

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
      data={visibleItems}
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
            {isPending ? "No WFH requests waiting for your review" : `No ${tab} WFH requests found`}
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

export default function WfhApplicationApprover({ isApprovalPermission: _p = false }: { isApprovalPermission?: boolean }) {
  const [activeTab,         setActiveTab]         = useState<TabKey>("all")
  const [isPopupOpen,       setIsPopupOpen]       = useState(false)
  const [selectedRequest,   setSelectedRequest]   = useState<WfhRecord | null>(null)
  const [selectedCollection, setSelectedCollection] = useState("wfhApplication")
  const [isRefreshing,      setIsRefreshing]      = useState(false)
  const [searchTerm,        setSearchTerm]        = useState("")
  const [debouncedSearch,   setDebouncedSearch]   = useState("")
  const [refreshKey,        setRefreshKey]        = useState(0)
  const [hiddenIds,         setHiddenIds]         = useState<string[]>([])
  const lastTargetIdRef = useRef("")
  const refreshTimer    = useRef<ReturnType<typeof setTimeout> | null>(null)

  const insets = useSafeAreaInsets()
  const [sheetVisible, setSheetVisible] = useState(false)
  const [sheetAction,  setSheetAction]  = useState<ActionKey>("approve")
  const [sheetTarget,  setSheetTarget]  = useState<WfhRecord | null>(null)
  const [reason,       setReason]       = useState("")
  const [sheetError,   setSheetError]   = useState("")

  const [toastMsg,     setToastMsg]     = useState("")
  const [toastVisible, setToastVisible] = useState(false)
  const toastAnim = useRef(new Animated.Value(0)).current

  const [pendingCount,  setPendingCount]  = useState(0)
  const [approvedCount, setApprovedCount] = useState(0)
  const [rejectedCount, setRejectedCount] = useState(0)

  const loadMoreRef = useRef<(() => void) | null>(null)

  // Debounce search — only fire API after 400ms of inactivity
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 400)
    return () => clearTimeout(t)
  }, [searchTerm])

  const employeeId = useAppSelector(s => s.role.employeeId) ?? ""
  const tenantCode = useAppSelector(s => s.role.org) ?? ""

  const { loading: permsLoading } = useRolePermissions()
  const approverPerms = useScreenPermissions("applicationApprover", "wfh")
  const canApprove = !permsLoading && !!approverPerms?.approve
  const canReject  = !permsLoading && !!approverPerms?.reject
  const canCancel  = !permsLoading && !!approverPerms?.cancel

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
  useGetRequest({ url: "applications/approver/forApproval",        attendance: false, method: "POST", data: { ...baseBody, collections: ["wfhApplication"]            }, headers, params: { offset: 0, limit: 1 }, dependencies: [refreshKey], onSuccess: (res: any) => setPendingCount(res?.totalCount  ?? 0) })
  useGetRequest({ url: "applications/approver/approvedByApprover", attendance: false, method: "POST", data: { ...baseBody, collections: ["wfhApplicationTransaction"] }, headers, params: { offset: 0, limit: 1 }, dependencies: [refreshKey], onSuccess: (res: any) => setApprovedCount(res?.totalCount ?? 0) })
  useGetRequest({ url: "applications/approver/rejectedByApprover", attendance: false, method: "POST", data: { ...baseBody, collections: ["wfhApplicationTransaction"] }, headers, params: { offset: 0, limit: 1 }, dependencies: [refreshKey], onSuccess: (res: any) => setRejectedCount(res?.totalCount  ?? 0) })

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

  // Refetch now, and once more shortly after — the approval workflow runs
  // asynchronously on the server, so the first refetch can still see the old state.
  const refreshAfterAction = useCallback((id?: string) => {
    if (id) setHiddenIds(prev => (prev.includes(id) ? prev : [...prev, id]))
    setRefreshKey(k => k + 1)
    if (refreshTimer.current) clearTimeout(refreshTimer.current)
    refreshTimer.current = setTimeout(() => setRefreshKey(k => k + 1), 2000)
  }, [])
  useEffect(() => () => { if (refreshTimer.current) clearTimeout(refreshTimer.current) }, [])

  // ── Confirm sheet (approve / reject / cancel) ─────────────────────────────
  const lastActionRef = useRef<ActionKey>("approve")

  const closeSheet = useCallback(() => {
    setSheetVisible(false); setReason(""); setSheetError("")
  }, [])

  const { post: postAction, loading: posting } = usePostRequest<any>({
    url: "wfhApplication",
    onSuccess: () => {
      const a = lastActionRef.current
      closeSheet()
      showToast(`Request ${a === "approve" ? "approved" : a === "cancel" ? "cancelled" : "rejected"}`)
      refreshAfterAction(lastTargetIdRef.current)
    },
    onError: () => setSheetError("Action failed. Please try again."),
  })

  const submitAction = useCallback((target: WfhRecord, action: ActionKey, comment: string) => {
    lastActionRef.current = action
    lastTargetIdRef.current = target._id
    const raw = target.raw ?? {}
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOn = `${ist.getFullYear()}-${pad(ist.getMonth() + 1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.000+05:30`
    // same resolution as the popup (mapBackend): approverID, else whoever already acted
    const approverId = raw.approverID || raw.approvedBy || raw.rejectedBy || raw.cancelledBy || ""
    const data: any = {
      _id: target._id,
      tenantCode: raw.tenantCode || "",
      workflowName: raw.workflowName || "wfh Application",
      stateEvent: action === "approve" ? "NEXT" : action === "cancel" ? "CANCEL" : "REJECT",
      organizationCode: raw.organizationCode || "",
      isDeleted: raw.isDeleted || false,
      employeeID: target.employeeID,
      fromDate: target.fromDate,
      toDate: target.toDate,
      fromDuration: target.fromDuration,
      toDuration: target.toDuration,
      description: target.description,
      appliedDate: raw.appliedDate,
      uploadedBy: raw.uploadedBy || "user",
      createdOn: raw.createdOn || createdOn,
      workflowState: target.workflowState,
      action,
      comment,
      approverID: approverId,
    }
    if (action === "approve" && approverId) data.approvedBy = approverId
    else if (action === "reject" && approverId) data.rejectedBy = approverId
    else if (action === "cancel" && approverId) data.cancelledBy = approverId
    postAction({ tenant: data.tenantCode, action: "insert", id: target._id, event: "application", collectionName: "wfhApplication", data })
  }, [postAction])

  // Approve, reject and cancel all open the confirm sheet first.
  const openActionSheet = useCallback((item: WfhRecord, action: ActionKey) => {
    setSheetTarget(item); setSheetAction(action); setReason(""); setSheetError("")
    setSheetVisible(true)
  }, [])

  const handleConfirm = useCallback(() => {
    if (!sheetTarget || posting) return
    if (sheetAction !== "approve" && !reason.trim()) {
      setSheetError(`Please enter a reason to ${sheetAction === "cancel" ? "cancel" : "reject"}.`); return
    }
    setSheetError("")
    submitAction(sheetTarget, sheetAction, reason)
  }, [sheetTarget, sheetAction, reason, posting, submitAction])

  // ── Open details ──────────────────────────────────────────────────────────
  const handleOpenDetails = useCallback((item: WfhRecord, collection: string) => {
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
          <WfhApproverTabData
            tab={t.key}
            baseBody={baseBody}
            headers={headers}
            searchTerm={debouncedSearch}
            isActive={activeTab === t.key}
            loadMoreRef={loadMoreRef}
            isRefreshing={isRefreshing}
            onRefresh={handlePullRefreshDone}
            refreshKey={refreshKey}
            hiddenIds={hiddenIds}
            onOpenDetails={handleOpenDetails}
            onOpenActionSheet={openActionSheet}
            canApprove={canApprove}
            canReject={canReject}
            canCancel={canCancel}
          />
        </View>
      ))}

      {/* Confirm sheet — approve / reject / cancel */}
      <Modal visible={sheetVisible} transparent animationType="fade" onRequestClose={closeSheet}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }} onPress={closeSheet}>
            <Pressable onPress={() => {}}>
              <View className="bg-white rounded-tl-[18px] rounded-tr-[18px] px-4 pt-[22px]" style={{ paddingBottom: insets.bottom + 18 }}>
                <Text className="text-[17px] font-bold text-[#1b2333]">
                  {sheetAction === "approve" ? "Approve this request?" : sheetAction === "cancel" ? "Cancel this request?" : "Reject this request?"}
                </Text>
                <Text className="text-[13px] text-[#7a8499] mt-1.5 mb-5 leading-5">
                  {(() => {
                    const who = `${sheetTarget?.employeeName || "The employee"}'s WFH request for ${fmtDate(sheetTarget?.fromDate)} – ${fmtDate(sheetTarget?.toDate)}`
                    return sheetAction === "approve" ? `${who} will be approved.`
                      : sheetAction === "cancel" ? `${who} will be withdrawn.`
                      : `${who} will be rejected and the employee notified.`
                  })()}
                </Text>
                <TextInput
                  value={reason}
                  onChangeText={v => { setReason(v); if (v.trim()) setSheetError("") }}
                  placeholder={sheetAction === "approve" ? "Comment (optional)" : sheetAction === "cancel" ? "Reason for cancellation" : "Reason for rejection (shared with the employee)"}
                  placeholderTextColor="#7a8499"
                  multiline
                  className="bg-[#f3f5f9] rounded-xl px-[14px] py-3 text-[13px] text-[#1b2333] mb-2"
                  style={{ minHeight: 60, textAlignVertical: "top", borderWidth: sheetError ? 1 : 0, borderColor: "#c53030" }}
                />
                {!!sheetError && <Text className="text-xs text-[#c53030] mb-3">{sheetError}</Text>}
                <View className="flex-row gap-[10px] mt-1">
                  <Pressable onPress={closeSheet} className="flex-1 py-[14px] rounded-xl items-center bg-[#f3f5f9]">
                    <Text className="text-sm font-semibold text-[#1b2333]">
                      {sheetAction === "cancel" ? "Keep it" : sheetAction === "approve" ? "Not now" : "Go back"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleConfirm}
                    disabled={posting}
                    className={`flex-1 py-[14px] rounded-xl items-center ${sheetAction === "approve" ? "bg-[#1f6b3f]" : "bg-[#c53030]"}`}
                    style={{ opacity: posting ? 0.5 : 1 }}
                  >
                    {posting
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <Text className="text-sm font-semibold text-white">
                          {sheetAction === "approve" ? "Yes, approve" : sheetAction === "cancel" ? "Yes, cancel" : "Yes, reject"}
                        </Text>}
                  </Pressable>
                </View>
              </View>
            </Pressable>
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
      <WfhRequestsPopupApprover
        isOpen={isPopupOpen}
        onClose={() => { setIsPopupOpen(false); setSelectedRequest(null) }}
        selectedRequestId={selectedRequest?._id ?? null}
        initialSelectedRequest={selectedRequest?.raw ? (mapBackendToWfhRequest(selectedRequest.raw) as any) : null}
        sourceCollectionName={selectedCollection}
        onActionSuccess={() => { refreshAfterAction(selectedRequest?._id); showToast("Action completed") }}
      />
    </View>
  )
}
