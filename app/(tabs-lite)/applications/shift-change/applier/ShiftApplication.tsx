import { useGetRequest } from "@/hooks/api/useGetRequest"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import { useFocusEffect } from "expo-router"
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react"
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import { useSelector } from "react-redux"
import ShiftChangeFormPopup from "./form/ShiftChangeFormPopup"
import { consumeShiftSubmitted } from "./refreshSignal"
import ShiftRequestsPopupApplier, { mapBackendToShiftRequest } from "./shift-requests-popup-applier"

// ─── Types ────────────────────────────────────────────────────────────────────

type TabKey = "all" | "pending" | "approved" | "rejected" | "failed"

export type ShiftApplicationHandle = { loadMore: () => void }

interface Props { onOpenForm?: () => void; isSelfPermission?: boolean; isAllPermission?: boolean }

export interface ShiftItem {
  _id: string
  appliedDate: string
  fromDate: string
  toDate: string
  shiftName: string
  shiftStart: string
  shiftEnd: string
  workflowState: string
  raw?: any
}

// ─── Constants ────────────────────────────────────────────────────────────────

const LIMIT = 20
const PREFETCH_AT = 0.8

const TABS: { key: TabKey; label: string }[] = [
  { key: "all",      label: "All" },
  { key: "pending",  label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "failed",   label: "Failed" },
]

const TAB_URL: Record<TabKey, string> = {
  all:      "applications/all",
  pending:  "applications/pending",
  approved: "applications/approved",
  rejected: "applications/rejected",
  failed:   "applications/failed",
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function mapItem(raw: any): ShiftItem {
  const ws = (raw.workflowState || raw.status || raw.approvalStatus || "").toUpperCase()
  return {
    _id:          String(raw._id?.$oid ?? raw._id ?? raw.id ?? raw.applicationId ?? ""),
    appliedDate:  raw.appliedDate || raw.createdOn || "",
    fromDate:     raw.fromDate || "",
    toDate:       raw.toDate || "",
    shiftName:    raw.shift?.shiftName || raw.shiftName || "",
    shiftStart:   raw.shift?.shiftStart || raw.shiftStart || "",
    shiftEnd:     raw.shift?.shiftEnd || raw.shiftEnd || "",
    workflowState: ws || "PENDING",
    raw,
  }
}

function fmtDate(iso: string): string {
  if (!iso) return "—"
  try {
    const d = new Date(iso)
    return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
  } catch { return iso }
}

function fmtShort(iso: string): string {
  if (!iso) return "—"
  try {
    const d = new Date(iso)
    return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
  } catch { return iso }
}

function statusBadge(ws: string) {
  switch (ws) {
    case "APPROVED":  return { bg: "bg-[#e8f3ec]", text: "text-[#1f6b3f]", label: "Approved" }
    case "REJECTED":  return { bg: "bg-[#fdecec]", text: "text-[#d64545]", label: "Rejected" }
    case "CANCELLED": return { bg: "bg-[#f1f5f9]", text: "text-[#7a8499]", label: "Cancelled" }
    case "FAILED":    return { bg: "bg-[#fdecec]", text: "text-[#d64545]", label: "Failed" }
    default:          return { bg: "bg-[#fdf3e1]", text: "text-[#c2600f]", label: "Pending" }
  }
}

function footerInfo(ws: string) {
  switch (ws) {
    case "APPROVED":  return { icon: "checkmark-circle" as const, label: "Approved",      color: "#1f6b3f", textCls: "text-[#1f6b3f]" }
    case "REJECTED":  return { icon: "close-circle"     as const, label: "Rejected",      color: "#d64545", textCls: "text-[#d64545]" }
    case "CANCELLED": return { icon: "ban"              as const, label: "Cancelled",     color: "#7a8499", textCls: "text-[#7a8499]" }
    case "FAILED":    return { icon: "alert-circle"     as const, label: "Failed",        color: "#d64545", textCls: "text-[#d64545]" }
    default:          return { icon: "time-outline"     as const, label: "With approver", color: "#7a8499", textCls: "text-[#7a8499]" }
  }
}

// ─── Card ─────────────────────────────────────────────────────────────────────

const ShiftCard = React.memo(({ item, onPress }: { item: ShiftItem; onPress: (item: ShiftItem) => void }) => {
  const badge = statusBadge(item.workflowState)
  const foot  = footerInfo(item.workflowState)
  const title = item.shiftName || "Shift Change"
  const hasDate = !!(item.fromDate || item.toDate)
  const hasTime = !!(item.shiftStart && item.shiftEnd)
  const range = item.fromDate && item.toDate
    ? `${fmtShort(item.fromDate)} – ${fmtShort(item.toDate)}`
    : item.fromDate ? fmtDate(item.fromDate) : fmtDate(item.toDate)

  return (
    <Pressable onPress={() => onPress(item)} className="mb-3 active:opacity-90">
      <View className="bg-white border border-[#e7eaf0] rounded-[14px]">
        <View className="flex-row items-center gap-3 px-[14px] pt-[14px] pb-[10px]">
          <View className="w-[38px] h-[38px] rounded-[10px] bg-[#e8f3ec] items-center justify-center">
            <Ionicons name="swap-horizontal-outline" size={18} color="#1f6b3f" />
          </View>
          <Text className="flex-1 text-[15px] font-bold text-[#1b2333]">{title}</Text>
          <View className={`rounded-[20px] px-[10px] py-1 ${badge.bg}`}>
            <Text className={`text-[11px] font-semibold ${badge.text}`}>{badge.label}</Text>
          </View>
        </View>

        {(hasDate || hasTime) && (
          <View className="flex-row gap-4 px-[14px] pb-[12px]">
            {hasDate && (
              <View className="flex-row items-center gap-1">
                <Ionicons name="calendar-outline" size={13} color="#7a8499" />
                <Text className="text-xs text-[#7a8499]">{range}</Text>
              </View>
            )}
            {hasTime && (
              <View className="flex-row items-center gap-1">
                <Ionicons name="time-outline" size={13} color="#7a8499" />
                <Text className="text-xs text-[#7a8499]">{item.shiftStart} – {item.shiftEnd}</Text>
              </View>
            )}
          </View>
        )}

        <View className="flex-row justify-between items-center border-t border-[#e7eaf0] px-[14px] py-[10px]">
          <View className="flex-row items-center gap-1">
            <Ionicons name="calendar-outline" size={12} color="#7a8499" />
            <Text className="text-xs text-[#7a8499]">Applied {fmtDate(item.appliedDate)}</Text>
          </View>
          <View className="flex-row items-center gap-1">
            <Ionicons name={foot.icon} size={12} color={foot.color} />
            <Text className={`text-xs font-semibold ${foot.textCls}`}>{foot.label}</Text>
          </View>
        </View>
      </View>
    </Pressable>
  )
})

// ─── Tab Data Fetcher ─────────────────────────────────────────────────────────
// Keyed by activeTab in parent — remounts on every tab change.
// When old instance unmounts, its in-flight onSuccess becomes a no-op in React 18.
// This guarantees each tab only ever shows its own fresh data.

interface TabDataProps {
  tab: TabKey
  body: any
  headers: any
  searchTerm: string
  onPress: (item: ShiftItem) => void
  loadMoreRef: React.MutableRefObject<(() => void) | null>
  insets: { bottom: number }
  isRefreshing: boolean
  onRefresh: () => void
  initialTotal: number
  isActive: boolean
  refreshKey: number
}

const ShiftTabData = ({
  tab, body, headers, searchTerm, onPress, loadMoreRef, insets, isRefreshing, onRefresh,
  initialTotal, isActive, refreshKey,
}: TabDataProps) => {
  const [items,       setItems]       = useState<ShiftItem[]>([])
  const [total,       setTotal]       = useState(initialTotal)
  const [offset,      setOffset]      = useState(0)
  const [isFirstLoad, setIsFirstLoad] = useState(true)   // true until first onSuccess

  const isFetching = useRef(false)
  const hasMoreRef = useRef(false)
  const appLenRef  = useRef(0)

  const { loading, refetch } = useGetRequest<{ data: any[]; totalCount: number }>({
    url: TAB_URL[tab],
    attendance: false,
    method: "POST",
    data: body,
    headers,
    params: { offset, limit: LIMIT },
    onSuccess: (res: any) => {
      const fetched: ShiftItem[] = (res?.data ?? [])
        .filter((i: any) => i && Object.keys(i).length > 0)
        .map(mapItem)
      setItems(prev => offset > 0 ? [...prev, ...fetched] : fetched)
      setTotal(res?.totalCount ?? 0)
      setIsFirstLoad(false)
      isFetching.current = false
    },
  })

  const hasMore = items.length < total
  hasMoreRef.current = hasMore

  const displayItems = useMemo(() => {
    if (!searchTerm.trim()) return items
    const q = searchTerm.trim().toLowerCase()
    return items.filter(i => (i.shiftName || "").toLowerCase().includes(q))
  }, [items, searchTerm])

  appLenRef.current = displayItems.length

  const loadMore = useCallback(() => {
    if (isFetching.current || !hasMoreRef.current) return
    isFetching.current = true
    setOffset(o => o + LIMIT)
  }, [])

  // Only the active tab exposes its loadMore to the parent
  if (isActive) loadMoreRef.current = loadMore

  const handleRefetch = useCallback(() => {
    setOffset(0)
    setItems([])
    setTotal(0)
    setIsFirstLoad(true)
    isFetching.current = false
    refetch()
  }, [refetch])

  useEffect(() => { if (refreshKey > 0) handleRefetch() }, [refreshKey])

  const renderItem   = useCallback(({ item }: { item: ShiftItem }) => <ShiftCard item={item} onPress={onPress} />, [onPress])
  const keyExtractor = useCallback((item: ShiftItem, index: number) => item._id || String(index), [])

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (!viewableItems.length) return
    const lastIdx = Math.max(...viewableItems.map((v: any) => v.index ?? 0))
    if (lastIdx >= appLenRef.current * PREFETCH_AT) loadMore()
  }).current

  const viewabilityConfig = useRef({ viewAreaCoveragePercentThreshold: 10 }).current

  // Initial load: no data yet, spinner fills the screen
  if (isFirstLoad && loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color="#1f6b3f" />
      </View>
    )
  }

  return (
    <FlatList
      data={displayItems}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 2, paddingBottom: insets.bottom + 100 }}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => { handleRefetch(); onRefresh() }} tintColor="#1f6b3f" />}
      showsVerticalScrollIndicator={false}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={viewabilityConfig}
      windowSize={5}
      maxToRenderPerBatch={10}
      initialNumToRender={10}
      removeClippedSubviews
      ListEmptyComponent={
        // Only reached after first load completes and list is genuinely empty
        <View className="pt-[60px] items-center gap-2">
          <Ionicons name="document-outline" size={40} color="#c8cdd8" />
          <Text className="text-[13px] text-[#7a8499]">No shift change applications found</Text>
        </View>
      }
      ListFooterComponent={
        // Paginating — has items, loading next page
        loading && hasMore && items.length > 0
          ? <View className="py-4 items-center"><ActivityIndicator size="small" color="#1f6b3f" /></View>
          : null
      }
    />
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

const ShiftApplication = forwardRef<ShiftApplicationHandle, Props>(({ onOpenForm }, ref) => {
  const insets = useSafeAreaInsets()

  const [activeTab,    setActiveTab]    = useState<TabKey>("all")
  const [searchTerm,   setSearchTerm]   = useState("")
  const [isPopupOpen,  setIsPopupOpen]  = useState(false)
  const [isFormOpen,   setIsFormOpen]   = useState(false)
  const [submitKey,    setSubmitKey]    = useState(0)
  const submitTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Refetch only after a successful submit (now, and once more shortly after
  // since the workflow is processed asynchronously).
  const refreshAfterSubmit = useCallback(() => {
    setSubmitKey(k => k + 1)
    if (submitTimer.current) clearTimeout(submitTimer.current)
    submitTimer.current = setTimeout(() => setSubmitKey(k => k + 1), 2000)
  }, [])
  useFocusEffect(useCallback(() => {
    if (consumeShiftSubmitted()) refreshAfterSubmit()
  }, [refreshAfterSubmit]))
  useEffect(() => () => { if (submitTimer.current) clearTimeout(submitTimer.current) }, [])
  const [selectedId,   setSelectedId]   = useState<string | null>(null)
  const [selectedItem, setSelectedItem] = useState<ShiftItem | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [pendingCount,  setPendingCount]  = useState(0)
  const [approvedCount, setApprovedCount] = useState(0)
  const [rejectedCount, setRejectedCount] = useState(0)
  const [failedCount,   setFailedCount]   = useState(0)
  const [allCount,      setAllCount]      = useState(0)

  const [allData,      setAllData]      = useState<any[]>([])
  const [pendingData,  setPendingData]  = useState<any[]>([])
  const [approvedData, setApprovedData] = useState<any[]>([])
  const [rejectedData, setRejectedData] = useState<any[]>([])
  const [failedData,   setFailedData]   = useState<any[]>([])


  // loadMore is provided by the active ShiftTabData instance via this ref
  const loadMoreRef = useRef<(() => void) | null>(null)

  const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""

  const body = useMemo(() => ({
    tenantCode,
    organizationCode: tenantCode,
    employeeID: employeeId,
    collections: ["shiftChangeApplication"],
  }), [tenantCode, employeeId])

  const headers = useMemo(() => ({
    "X-Tenant":  tenantCode,
    "X-User-Id": employeeId,
  }), [tenantCode, employeeId])

  // Tab counts
  useGetRequest({ url: "applications/all",      attendance: false, method: "POST", data: body, headers, params: { offset: 0, limit: 1 }, dependencies: [submitKey], onSuccess: (res: any) => { setAllCount(res?.totalCount ?? 0); setAllData(res?.data ?? []) } })
  useGetRequest({ url: "applications/pending",  attendance: false, method: "POST", data: body, headers, params: { offset: 0, limit: 1 }, dependencies: [submitKey], onSuccess: (res: any) => { setPendingCount(res?.totalCount ?? 0); setPendingData(res?.data ?? []) } })
  useGetRequest({ url: "applications/approved", attendance: false, method: "POST", data: body, headers, params: { offset: 0, limit: 1 }, dependencies: [submitKey], onSuccess: (res: any) => { setApprovedCount(res?.totalCount ?? 0); setApprovedData(res?.data ?? []) } })
  useGetRequest({ url: "applications/rejected", attendance: false, method: "POST", data: body, headers, params: { offset: 0, limit: 1 }, dependencies: [submitKey], onSuccess: (res: any) => { setRejectedCount(res?.totalCount ?? 0); setRejectedData(res?.data ?? []) } })
  useGetRequest({ url: "applications/failed",   attendance: false, method: "POST", data: body, headers, params: { offset: 0, limit: 1 }, dependencies: [submitKey], onSuccess: (res: any) => { setFailedCount(res?.totalCount ?? 0); setFailedData(res?.data ?? []) } })

  const tabCounts = useMemo<Record<TabKey, number>>(() => ({
    all:      allCount,
    pending:  pendingCount,
    approved: approvedCount,
    rejected: rejectedCount,
    failed:   failedCount,
  }), [allCount, pendingCount, approvedCount, rejectedCount, failedCount])

  const loadMore = useCallback(() => { loadMoreRef.current?.() }, [])
  useImperativeHandle(ref, () => ({ loadMore }), [loadMore])

  const handleCardPress = useCallback((item: ShiftItem) => {
    setSelectedId(item._id)
    setSelectedItem(item)
    setIsPopupOpen(true)
  }, [])
  const handleClosePopup = useCallback(() => { setIsPopupOpen(false); setSelectedId(null); setSelectedItem(null) }, [])
  const handlePullRefreshDone = useCallback(() => setIsRefreshing(false), [])

  return (
    <View className="flex-1 bg-[#f3f5f9]">

      {/* Search + Tabs */}
      <View className="px-4 pt-[14px] pb-[10px]">
        <View className="flex-row items-center gap-2 bg-white border border-[#e7eaf0] rounded-xl px-[14px] py-3">
          <Ionicons name="search-outline" size={16} color="#7a8499" />
          <TextInput
            className="flex-1 text-sm text-[#1b2333]"
            placeholder="Search by shift name…"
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

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="bg-white border border-[#e7eaf0] rounded-xl mt-3"
          contentContainerStyle={{ padding: 4, gap: 2 }}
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
      </View>

      {/* All 5 tabs stay mounted — only the active one is visible.
          State is preserved per tab; no re-fetches on tab switch. */}
      {TABS.map(t => (
        <View key={t.key} style={{ display: activeTab === t.key ? "flex" : "none", flex: 1 }}>
          <ShiftTabData
            tab={t.key as TabKey}
            body={body}
            headers={headers}
            searchTerm={searchTerm}
            onPress={handleCardPress}
            loadMoreRef={loadMoreRef}
            insets={insets}
            isRefreshing={isRefreshing}
            onRefresh={handlePullRefreshDone}
            initialTotal={tabCounts[t.key as TabKey]}
            isActive={activeTab === t.key}
            refreshKey={submitKey}
          />
        </View>
      ))}

      {/* New application button */}
      <SafeAreaView edges={["bottom"]} className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0]">
        <Pressable
          onPress={() => onOpenForm ? onOpenForm() : setIsFormOpen(true)}
          className="flex-row items-center justify-center gap-2 bg-[#1f6b3f] active:bg-[#185a34] rounded-[14px] py-[15px] mx-4 mt-3 mb-3"
          style={{ shadowColor: "#1f6b3f", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6 }}
        >
          <View className="w-[22px] h-[22px] rounded-full bg-white/20 items-center justify-center">
            <Ionicons name="add" size={16} color="#fff" />
          </View>
          <Text className="text-[15px] font-bold text-white tracking-[0.2px]">New shift change</Text>
        </Pressable>
      </SafeAreaView>

      <ShiftRequestsPopupApplier
        isOpen={isPopupOpen}
        onClose={handleClosePopup}
        selectedRequestId={selectedId}
        initialSelectedRequest={selectedItem ? (selectedItem.raw ? mapBackendToShiftRequest(selectedItem.raw) : null) : null}
        onActionSuccess={() => {}}
      />

      <ShiftChangeFormPopup
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={() => { setIsFormOpen(false); refreshAfterSubmit() }}
      />

    </View>
  )
})

export default ShiftApplication
