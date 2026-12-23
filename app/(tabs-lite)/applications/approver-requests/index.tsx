import { useGetRequest } from "@/hooks/api/useGetRequest"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import { useRouter } from "expo-router"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StatusBar, Text, TextInput, View } from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import { useSelector } from "react-redux"
import {
  ActionModal, ApproverCard, COLLECTIONS, mapApproverItem, renderApproverPopup, useApproverPermsFor,
} from "../_components/approverRequestsShared"
import type { ActionTarget, ApproverItem } from "../_components/approverRequestsShared"

type TabKey = "pending" | "approved" | "rejected"

const TABS: { key: TabKey; label: string }[] = [
  { key: "pending",  label: "Pending"  },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
]

const TAB_URL: Record<TabKey, string> = {
  pending:  "applications/approver/forApproval",
  approved: "applications/approver/approvedByApprover",
  rejected: "applications/approver/rejectedByApprover",
}

const TRANSACTION_COLLECTIONS = COLLECTIONS.map(c => `${c}Transaction`)
const TAB_COLLECTIONS: Record<TabKey, string[]> = {
  pending:  COLLECTIONS,
  approved: TRANSACTION_COLLECTIONS,
  rejected: TRANSACTION_COLLECTIONS,
}

const LIMIT = 20

interface TabListProps {
  tab: TabKey
  baseBody: any
  headers: any
  search: string
  refreshKey: number
  hiddenIds: string[]
  bottomPad: number
  permsFor: ReturnType<typeof useApproverPermsFor>
  onOpen: (item: ApproverItem) => void
  onAction: (t: ActionTarget) => void
  onTotal: (tab: TabKey, n: number) => void
}

// One instance per tab (keyed by the parent), so every tab loads its own list.
function TabList({ tab, baseBody, headers, search, refreshKey, hiddenIds, bottomPad, permsFor, onOpen, onAction, onTotal }: TabListProps) {
  const [items,   setItems]   = useState<ApproverItem[]>([])
  const [total,   setTotal]   = useState(0)
  const [offset,  setOffset]  = useState(0)
  const [first,   setFirst]   = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const isFetching = useRef(false)

  const body = useMemo(() => ({
    ...baseBody,
    collections: TAB_COLLECTIONS[tab],
    ...(search ? { searchForEmployeeNameOrEmployeeID: search } : {}),
  }), [baseBody, tab, search])

  const { loading, refetch } = useGetRequest<{ data: any[]; totalCount: number }>({
    url: TAB_URL[tab],
    attendance: false,
    method: "POST",
    data: body,
    headers,
    params: { offset, limit: LIMIT },
    onSuccess: (res: any) => {
      const fetched: ApproverItem[] = (res?.data ?? [])
        .filter((i: any) => i && Object.keys(i).length > 0)
        .map((i: any) => mapApproverItem(i))
      setItems(prev => (offset > 0 ? [...prev, ...fetched] : fetched))
      setTotal(res?.totalCount ?? 0)
      onTotal(tab, res?.totalCount ?? 0)
      setFirst(false)
      setRefreshing(false)
      isFetching.current = false
    },
    onError: () => { setFirst(false); setRefreshing(false); isFetching.current = false },
  })

  const reload = useCallback(() => {
    isFetching.current = false
    if (offset === 0) refetch()
    else setOffset(0)
  }, [offset, refetch])

  // Refetch after an approve / reject / cancel
  useEffect(() => { if (refreshKey > 0) reload() }, [refreshKey])

  // Search changes: start from the first page
  const firstRun = useRef(true)
  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return }
    setItems([]); setTotal(0); setFirst(true)
  }, [search])

  const visible = useMemo(
    () => (tab === "pending" ? items.filter(i => !hiddenIds.includes(i._id)) : items),
    [items, hiddenIds, tab],
  )
  const hasMore = items.length < total

  const loadMore = useCallback(() => {
    if (isFetching.current || !hasMore) return
    isFetching.current = true
    setOffset(o => o + LIMIT)
  }, [hasMore])

  const renderItem = useCallback(
    ({ item }: { item: ApproverItem }) => (
      <ApproverCard
        item={item}
        onPress={() => onOpen(item)}
        onApprove={() => onAction({ item, action: "approve" })}
        onReject={() => onAction({ item, action: "reject" })}
        onCancel={() => onAction({ item, action: "cancel" })}
        canApprove={tab === "pending" && !!permsFor(item.workflowKey)?.approve}
        canReject={tab === "pending" && !!permsFor(item.workflowKey)?.reject}
        canCancel={tab === "pending" && !!permsFor(item.workflowKey)?.cancel}
      />
    ),
    [onOpen, onAction, permsFor, tab],
  )

  if (first && loading) {
    return <View className="flex-1 items-center justify-center"><ActivityIndicator size="large" color="#14213a" /></View>
  }

  return (
    <FlatList
      data={visible}
      keyExtractor={(it, i) => it._id || String(i)}
      renderItem={renderItem}
      onEndReached={loadMore}
      onEndReachedThreshold={0.4}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); reload() }} tintColor="#14213a" />}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: bottomPad }}
      className="bg-white border-y border-slate-100"
      style={{ flexGrow: 0, maxHeight: "100%" }}
      ItemSeparatorComponent={() => <View className="h-px bg-[#f1f5f9]" />}
      ListEmptyComponent={
        <View className="bg-white rounded-2xl border border-slate-100 py-10 items-center">
          <Ionicons name="checkmark-circle-outline" size={36} color="#c8cdd8" />
          <Text className="text-sm font-semibold text-slate-400 mt-2">
            {tab === "pending" ? "No requests waiting" : `No ${tab} requests`}
          </Text>
        </View>
      }
      ListFooterComponent={
        loading && hasMore && items.length > 0
          ? <View className="pt-3 items-center"><ActivityIndicator size="small" color="#1f6b3f" /></View>
          : null
      }
    />
  )
}

export default function ApproverRequestsPage() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""
  const permsFor = useApproverPermsFor()

  const [activeTab, setActiveTab] = useState<TabKey>("pending")
  const [searchText, setSearchText] = useState("")
  const [search, setSearch] = useState("")
  const [counts, setCounts] = useState<Record<TabKey, number>>({ pending: 0, approved: 0, rejected: 0 })
  const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null)
  const [detailItem, setDetailItem] = useState<ApproverItem | null>(null)
  const [hiddenIds, setHiddenIds] = useState<string[]>([])
  const [refreshKey, setRefreshKey] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchText.trim()), 400)
    return () => clearTimeout(t)
  }, [searchText])
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const baseBody = useMemo(() => ({
    tenantCode, organizationCode: tenantCode, approverEmployeeID: employeeId,
  }), [tenantCode, employeeId])
  const headers = useMemo(() => ({ "X-Tenant": tenantCode, "X-User-Id": employeeId }), [tenantCode, employeeId])

  const onTotal = useCallback((tab: TabKey, n: number) => setCounts(c => (c[tab] === n ? c : { ...c, [tab]: n })), [])

  // Hide the acted request now; refetch now and once more shortly after
  // (the approval workflow runs asynchronously on the server).
  const handleActionSuccess = useCallback((id: string) => {
    setHiddenIds(prev => (prev.includes(id) ? prev : [...prev, id]))
    setCounts(c => ({ ...c, pending: Math.max(0, c.pending - 1) }))
    setRefreshKey(k => k + 1)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setRefreshKey(k => k + 1), 2000)
  }, [])

  const openItem = useCallback((it: ApproverItem) => { if (it.workflowKey) setDetailItem(it) }, [])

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
              <Text className="text-base font-semibold text-white">Approvals</Text>
              <Text className="text-xs text-white/80 mt-[2px]">All requests for your approval</Text>
            </View>
          </View>
        </SafeAreaView>

        <View className="px-4 pt-3">
          <View className="flex-row items-center gap-2 bg-white border border-[#e7eaf0] rounded-xl px-[14px] h-11">
            <Ionicons name="search-outline" size={16} color="#7a8499" />
            <TextInput
              className="flex-1 text-sm text-[#1b2333]"
              placeholder="Search name or ID"
              placeholderTextColor="#a3abbb"
              value={searchText}
              onChangeText={setSearchText}
              returnKeyType="search"
              autoCorrect={false}
            />
            {searchText.length > 0 && (
              <Pressable onPress={() => setSearchText("")} hitSlop={8}>
                <Ionicons name="close-circle" size={16} color="#c9d0dc" />
              </Pressable>
            )}
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="bg-white border border-[#e7eaf0] rounded-xl mx-4 mt-3 mb-3"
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
                <Text className={`text-[13px] ${active ? "font-bold text-[#1b2333]" : "font-medium text-[#7a8499]"}`}>{t.label}</Text>
                <View className={`rounded-[10px] px-[6px] py-[1px] ${active ? "bg-[#1f6b3f]" : "bg-[#e7eaf0]"}`}>
                  <Text className={`text-[11px] font-semibold ${active ? "text-white" : "text-[#7a8499]"}`}>{counts[t.key]}</Text>
                </View>
              </Pressable>
            )
          })}
        </ScrollView>

        <View className="flex-1">
          <TabList
            key={activeTab}
            tab={activeTab}
            baseBody={baseBody}
            headers={headers}
            search={search}
            refreshKey={refreshKey}
            hiddenIds={hiddenIds}
            bottomPad={insets.bottom + 16}
            permsFor={permsFor}
            onOpen={openItem}
            onAction={setActionTarget}
            onTotal={onTotal}
          />
        </View>

        {detailItem && renderApproverPopup(detailItem, () => setDetailItem(null), (id) => { handleActionSuccess(id); setDetailItem(null) })}

        {actionTarget && (
          <ActionModal
            target={actionTarget}
            approverId={employeeId}
            tenantCode={tenantCode}
            employeeId={employeeId}
            onClose={() => setActionTarget(null)}
            onSuccess={handleActionSuccess}
          />
        )}
      </View>
    </>
  )
}
