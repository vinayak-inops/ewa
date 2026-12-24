import { useGetRequest } from "@/hooks/api/useGetRequest"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import { useRouter } from "expo-router"
import React, { useCallback, useMemo, useRef, useState } from "react"
import { ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StatusBar, Text, View } from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import { useSelector } from "react-redux"
import { COLLECTIONS, mapReqItem, renderPopup, ReqCard } from "../_components/myRequestsShared"
import type { ReqItem } from "../_components/myRequestsShared"

type TabKey = "all" | "pending" | "approved" | "rejected" | "failed"

const TABS: { key: TabKey; label: string }[] = [
  { key: "all",      label: "All"      },
  { key: "pending",  label: "Pending"  },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "failed",   label: "Failed"   },
]

const LIMIT = 20

interface TabListProps {
  tab: TabKey
  body: any
  headers: any
  bottomPad: number
  onOpen: (item: ReqItem) => void
}

// One instance per tab (keyed by the parent), so every tab loads its own list.
function TabList({ tab, body, headers, bottomPad, onOpen }: TabListProps) {
  const [items,   setItems]   = useState<ReqItem[]>([])
  const [total,   setTotal]   = useState(0)
  const [offset,  setOffset]  = useState(0)
  const [first,   setFirst]   = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const isFetching = useRef(false)

  const { loading, refetch } = useGetRequest<{ data: any[]; totalCount: number }>({
    url: `applications/${tab}`,
    attendance: false,
    method: "POST",
    data: body,
    headers,
    params: { offset, limit: LIMIT },
    onSuccess: (res: any) => {
      const fetched: ReqItem[] = (res?.data ?? [])
        .filter((i: any) => i && Object.keys(i).length > 0)
        .map(mapReqItem)
      setItems(prev => (offset > 0 ? [...prev, ...fetched] : fetched))
      setTotal(res?.totalCount ?? 0)
      setFirst(false)
      setRefreshing(false)
      isFetching.current = false
    },
    onError: () => { setFirst(false); setRefreshing(false); isFetching.current = false },
  })

  const hasMore = items.length < total

  const loadMore = useCallback(() => {
    if (isFetching.current || !hasMore) return
    isFetching.current = true
    setOffset(o => o + LIMIT)
  }, [hasMore])

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    isFetching.current = false
    if (offset === 0) refetch()
    else setOffset(0)
  }, [offset, refetch])

  const renderItem = useCallback(
    ({ item, index }: { item: ReqItem; index: number }) => <ReqCard item={item} index={index} onPress={onOpen} />,
    [onOpen],
  )

  if (first && loading) {
    return <View className="flex-1 items-center justify-center"><ActivityIndicator size="large" color="#14213a" /></View>
  }

  if (items.length === 0) {
    return (
      <View className="mx-4 bg-white rounded-2xl border border-slate-100 py-10 items-center">
        <Ionicons name="document-outline" size={32} color="#c8cdd8" />
        <Text className="text-sm text-slate-400 mt-2">{tab === "all" ? "No requests yet" : `No ${tab} requests`}</Text>
      </View>
    )
  }

  return (
    <View className="mx-4 bg-white rounded-2xl border border-slate-100 overflow-hidden" style={{ flexShrink: 1, marginBottom: bottomPad }}>
    <FlatList
      data={items}
      keyExtractor={(it, i) => it._id || String(i)}
      renderItem={renderItem}
      onEndReached={loadMore}
      onEndReachedThreshold={0.4}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#14213a" />}
      showsVerticalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      ListFooterComponent={
        loading && hasMore && items.length > 0
          ? <View className="py-3 items-center"><ActivityIndicator size="small" color="#1f6b3f" /></View>
          : null
      }
    />
    </View>
  )
}

export default function MyRequestsPage() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""

  const [activeTab, setActiveTab] = useState<TabKey>("all")
  const [selected,  setSelected]  = useState<ReqItem | null>(null)
  const [counts, setCounts] = useState<Record<TabKey, number>>({ all: 0, pending: 0, approved: 0, rejected: 0, failed: 0 })

  const body = useMemo(() => ({
    tenantCode, organizationCode: tenantCode, employeeID: employeeId, collections: COLLECTIONS,
  }), [tenantCode, employeeId])
  const headers = useMemo(() => ({ "X-Tenant": tenantCode, "X-User-Id": employeeId }), [tenantCode, employeeId])

  const setCount = (k: TabKey) => (res: any) => setCounts(c => ({ ...c, [k]: res?.totalCount ?? 0 }))
  const countReq = (k: TabKey) => ({ url: `applications/${k}`, attendance: false, method: "POST" as const, data: body, headers, params: { offset: 0, limit: 1 }, onSuccess: setCount(k) })
  useGetRequest(countReq("all"))
  useGetRequest(countReq("pending"))
  useGetRequest(countReq("approved"))
  useGetRequest(countReq("rejected"))
  useGetRequest(countReq("failed"))

  const openItem = useCallback((it: ReqItem) => { if (it.workflowKey) setSelected(it) }, [])
  const closeItem = useCallback(() => setSelected(null), [])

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
              <Text className="text-base font-semibold text-white">My requests</Text>
              <Text className="text-xs text-white/80 mt-[2px]">All your applications</Text>
            </View>
          </View>
        </SafeAreaView>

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
          <TabList key={activeTab} tab={activeTab} body={body} headers={headers} bottomPad={insets.bottom + 16} onOpen={openItem} />
        </View>

        {selected && renderPopup(selected, closeItem)}
      </View>
    </>
  )
}
