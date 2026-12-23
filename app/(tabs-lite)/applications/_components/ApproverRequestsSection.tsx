import { useGetRequest } from '@/hooks/api/useGetRequest'
import { RootState } from '@/store'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native'
import { useSelector } from 'react-redux'
import {
  ActionModal, ApproverCard, COLLECTIONS, mapApproverItem, renderApproverPopup, useApproverPermsFor,
} from './approverRequestsShared'
import type { ActionTarget, ApproverItem } from './approverRequestsShared'

// Home shows only the first page; the rest lives on the "all approvals" page.
const REQ_LIMIT = 10

export type ApproverRequestsSectionHandle = {
  loadMore: () => void
  refresh: () => void
}

// ── ApproverRequestsSection ───────────────────────────────────────────────────

interface Props {
  onSeeAll?: () => void
}

const ApproverRequestsSection = forwardRef<ApproverRequestsSectionHandle, Props>(
  ({ onSeeAll }, ref) => {
    const router = useRouter()
    const goAll = onSeeAll ?? (() => router.push('/(tabs-lite)/applications/approver-requests' as any))
    const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? ''
    const tenantCode = useSelector((s: RootState) => s.role.org) ?? ''

    const permsFor = useApproverPermsFor()

    const [items,        setItems]        = useState<ApproverItem[]>([])
    const [total,        setTotal]        = useState(0)
    const [offset,       setOffset]       = useState(0)
    const [isFirstLoad,  setIsFirstLoad]  = useState(true)
    const [searchText,   setSearchText]   = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [isSearchLoading, setIsSearchLoading] = useState(false)
    const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null)
    const [detailItem, setDetailItem] = useState<ApproverItem | null>(null)

    const isFetching = useRef(false)
    const hasMoreRef = useRef(false)

    // 400 ms debounce
    useEffect(() => {
      const t = setTimeout(() => setDebouncedSearch(searchText), 400)
      return () => clearTimeout(t)
    }, [searchText])

    // Reset list when search changes
    useEffect(() => {
      setIsSearchLoading(true)
      setItems([])
      setTotal(0)
      setOffset(0)
    }, [debouncedSearch])

    const body = useMemo(() => ({
      tenantCode,
      organizationCode: tenantCode,
      approverEmployeeID: employeeId,
      collections: COLLECTIONS,
      ...(debouncedSearch ? { searchForEmployeeNameOrEmployeeID: debouncedSearch } : {}),
    }), [tenantCode, employeeId, debouncedSearch])

    const headers = useMemo(() => ({
      'X-Tenant':  tenantCode,
      'X-User-Id': employeeId,
    }), [tenantCode, employeeId])

    const { loading, refetch } = useGetRequest<{ data: any[]; totalCount: number }>({
      url: 'applications/approver/forApproval',
      attendance: false,
      method: 'POST',
      data: body,
      headers,
      params: { offset, limit: REQ_LIMIT },
      onSuccess: (res: any) => {
        const fetched: ApproverItem[] = (res?.data ?? [])
          .filter((i: any) => i && Object.keys(i).length > 0)
          .map((i: any) => mapApproverItem(i))
        setItems(prev => offset > 0 ? [...prev, ...fetched] : fetched)
        setTotal(res?.totalCount ?? 0)
        setIsFirstLoad(false)
        setIsSearchLoading(false)
        isFetching.current = false
      },
    })

    const hasMore = items.length < total
    hasMoreRef.current = hasMore

    // Kept for the parent's scroll hook; the home list no longer paginates.
    const loadMore = useCallback(() => {}, [])

    const refresh = useCallback(() => {
      setItems([])
      setTotal(0)
      setIsFirstLoad(true)
      if (offset === 0) refetch()
      else setOffset(0)
    }, [offset, refetch])

    useImperativeHandle(ref, () => ({ loadMore, refresh }), [loadMore, refresh])

    const handleActionSuccess = useCallback((itemId: string) => {
      setItems(prev => prev.filter(i => i._id !== itemId))
      setTotal(t => Math.max(0, t - 1))
    }, [])

    const renderItem = useCallback(
      ({ item }: { item: ApproverItem }) => (
        <ApproverCard
          item={item}
          onPress={() => { if (item.workflowKey) setDetailItem(item); else if (item.route) router.push(item.route as any) }}
          onApprove={() => setActionTarget({ item, action: 'approve' })}
          onReject={() => setActionTarget({ item, action: 'reject' })}
          onCancel={() => setActionTarget({ item, action: 'cancel' })}
          canApprove={!!permsFor(item.workflowKey)?.approve}
          canReject={!!permsFor(item.workflowKey)?.reject}
          canCancel={!!permsFor(item.workflowKey)?.cancel}
        />
      ),
      [router, permsFor],
    )

    const keyExtractor = useCallback(
      (item: ApproverItem, index: number) => item._id || String(index),
      [],
    )

    const showSpinner = (isFirstLoad && loading) || isSearchLoading

    return (
      <View className="mb-4">
        {/* Header */}
        <View className="flex-row justify-between items-center mx-4 mt-5 mb-2.5">
          <View className="flex-row items-center gap-2">
            <Text className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">All requests</Text>
            {total > 0 && (
              <View className="bg-[#fdf3e1] px-2 py-0.5 rounded-full">
                <Text className="text-[11px] font-semibold text-[#b7791f]">{total} pending</Text>
              </View>
            )}
          </View>
          <View className="flex-row items-center gap-2">
            <Text className="text-xs text-slate-400">Most urgent first</Text>
            {(
              <Pressable onPress={goAll}>
                <Text className="text-xs font-semibold text-slate-700">See all ›</Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Search bar */}
        <View className="flex-row items-center bg-white border border-slate-200 rounded-xl mx-4 mb-3 px-3.5 py-2.5 gap-2">
          <Ionicons name="search-outline" size={16} color="#94a3b8" />
          <TextInput
            className="flex-1 text-sm text-slate-700"
            placeholder="Search name or ID"
            placeholderTextColor="#94a3b8"
            value={searchText}
            onChangeText={setSearchText}
          />
          {searchText.length > 0 && (
            <Pressable onPress={() => setSearchText('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color="#94a3b8" />
            </Pressable>
          )}
        </View>

        {/* Body */}
        {showSpinner ? (
          <View className="items-center py-10">
            <ActivityIndicator color="#1f6b3f" />
          </View>
        ) : items.length === 0 ? (
          <View className="mx-4 bg-white rounded-2xl border border-slate-100 py-10 items-center">
            <Ionicons name="checkmark-circle-outline" size={36} color="#c8cdd8" />
            <Text className="text-sm font-semibold text-slate-400 mt-2">No requests waiting</Text>
            <Text className="text-xs text-slate-300 mt-1">You're all caught up 🎉</Text>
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
              ItemSeparatorComponent={() => <View className="h-px bg-[#f1f5f9]" />}
              ListFooterComponent={
                hasMore
                  ? <Pressable
                      onPress={goAll}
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

        {/* Info note */}
        {items.length > 0 && (
          <View className="mx-4 mt-4 bg-[#eef3fd] rounded-xl p-3 flex-row gap-2 items-start">
            <Ionicons name="information-circle-outline" size={16} color="#3b5bdb" style={{ marginTop: 1 }} />
            <Text className="flex-1 text-xs text-[#3a4766] leading-5">
              Your own requests are not shown here. They go to your manager for approval.
            </Text>
          </View>
        )}

        {/* Request details popup */}
        {detailItem && renderApproverPopup(detailItem, () => setDetailItem(null), (id) => { handleActionSuccess(id); setDetailItem(null) })}

        {/* Approve / Reject / Cancel sheet */}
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
    )
  }
)

export default ApproverRequestsSection
