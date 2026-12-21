import { useGetRequest } from '@/hooks/api/useGetRequest'
import { RootState } from '@/store'
import { Ionicons } from '@expo/vector-icons'
import React, { forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native'
import { useSelector } from 'react-redux'
import { COLLECTIONS, mapReqItem, renderPopup, ReqCard } from './myRequestsShared'
import type { ReqItem } from './myRequestsShared'

// Home shows only the first page of requests; the rest lives on the "all requests" page.
const REQ_LIMIT = 10

export type MyRequestsSectionHandle = {
  loadMore: () => void
}

// ── MyRequestsSection ─────────────────────────────────────────────────────────

interface Props {
  onSeeAll: () => void
}

const MyRequestsSection = forwardRef<MyRequestsSectionHandle, Props>(
  ({ onSeeAll }, ref) => {
    const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? ''
    const tenantCode = useSelector((s: RootState) => s.role.org) ?? ''

    const [items,        setItems]        = useState<ReqItem[]>([])
    const [pendingCount, setPendingCount] = useState(0)
    const [offset,       setOffset]       = useState(0)
    const [total,        setTotal]        = useState(0)

    const [selected, setSelected] = useState<ReqItem | null>(null)
    const closePopup = useCallback(() => setSelected(null), [])
    const openItem = useCallback((it: ReqItem) => { if (it.workflowKey) setSelected(it) }, [])

    const isFetching = useRef(false)
    const hasMoreRef = useRef(false)

    const body = useMemo(() => ({
      tenantCode,
      organizationCode: tenantCode,
      employeeID: employeeId,
      collections: COLLECTIONS,
    }), [tenantCode, employeeId])

    const headers = useMemo(() => ({
      'X-Tenant':  tenantCode,
      'X-User-Id': employeeId,
    }), [tenantCode, employeeId])

    const { loading } = useGetRequest<{ data: any[]; totalCount: number }>({
      url: 'applications/all',
      attendance: false,
      method: 'POST',
      data: body,
      headers,
      params: { offset, limit: REQ_LIMIT },
      onSuccess: (res: any) => {
        const fetched: ReqItem[] = (res?.data ?? [])
          .filter((i: any) => i && Object.keys(i).length > 0)
          .map((i: any) => mapReqItem(i))
        setItems(prev => offset > 0 ? [...prev, ...fetched] : fetched)
        setTotal(res?.totalCount ?? 0)
        isFetching.current = false
      },
    })

    useGetRequest<{ data: any[]; totalCount: number }>({
      url: 'applications/pending',
      attendance: false,
      method: 'POST',
      data: body,
      headers,
      params: { offset: 0, limit: 1 },
      onSuccess: (res: any) => { setPendingCount(res?.totalCount ?? 0) },
    })

    const hasMore = items.length < total
    hasMoreRef.current = hasMore

    // Kept for the parent's scroll hook; the home list no longer paginates.
    const loadMore = useCallback(() => {}, [])

    // Expose loadMore to parent via ref
    useImperativeHandle(ref, () => ({ loadMore }), [loadMore])

    const renderItem = useCallback(
      ({ item, index }: { item: ReqItem; index: number }) => <ReqCard item={item} index={index} onPress={openItem} />,
      [openItem],
    )

    const keyExtractor = useCallback((item: ReqItem) => item._id, [])

    return (
      <View className="mb-4">
        {/* Header row */}
        <View className="flex-row justify-between items-center mx-4 mt-5 mb-2.5">
          <View className="flex-row items-center gap-2">
            <Text className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">My requests</Text>
            {pendingCount > 0 && (
              <View className="bg-[#fdf3e1] px-2 py-0.5 rounded-full">
                <Text className="text-[11px] font-semibold text-[#b7791f]">{pendingCount} pending</Text>
              </View>
            )}
          </View>
          <Pressable onPress={onSeeAll}>
            <Text className="text-xs font-semibold text-slate-700">See all</Text>
          </Pressable>
        </View>

        {/* Body */}
        {loading && items.length === 0 ? (
          <View className="items-center py-8">
            <ActivityIndicator color="#1f6b3f" />
          </View>
        ) : items.length === 0 ? (
          <View className="mx-4 bg-white rounded-2xl border border-slate-100 py-8 items-center">
            <Ionicons name="document-outline" size={32} color="#c8cdd8" />
            <Text className="text-sm text-slate-400 mt-2">No requests yet</Text>
          </View>
        ) : (
          <View className="mx-4 bg-white rounded-2xl border border-slate-100 overflow-hidden">
            <FlatList
              data={items}
              keyExtractor={keyExtractor}
              renderItem={renderItem}
              scrollEnabled={false}
              windowSize={5}
              maxToRenderPerBatch={10}
              initialNumToRender={10}
              ListFooterComponent={
                hasMore
                  ? <Pressable
                      onPress={onSeeAll}
                      className="flex-row items-center justify-center gap-1 py-3.5 border-t border-[#f1f5f9] active:bg-[#f8fafc]"
                    >
                      <Text className="text-[13px] font-semibold text-[#1f6b3f]">Know more</Text>
                      <Ionicons name="chevron-forward" size={14} color="#1f6b3f" />
                    </Pressable>
                  : null
              }
            />
          </View>
        )}

        {selected && renderPopup(selected, closePopup)}
      </View>
    )
  }
)

export default MyRequestsSection
