import { useGetRequest } from '@/hooks/api/useGetRequest'
import { usePostRequest } from '@/hooks/api/usePostRequest'
import { RootState } from '@/store'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import React, {
  ComponentProps,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useSelector } from 'react-redux'

// ── Collections ───────────────────────────────────────────────────────────────

const COLLECTIONS = [
  'editPunchApplication',
  'shiftChangeApplication',
  'outDutyApplication',
  'otApplication',
  'wfhApplication',
  'forgotPunchApplication',
  'leaveEncashmentApplication',
  'leaveApplication',
  'compOffApplication',
]

const COLLECTION_META: Record<string, {
  title: string
  icon: ComponentProps<typeof Ionicons>['name']
  route: string
}> = {
  editPunchApplication:       { title: 'Edit Punch',     icon: 'create-outline',         route: '/(tabs-lite)/applications/edit-punch/approver' },
  shiftChangeApplication:     { title: 'Shift Change',   icon: 'time-outline',           route: '/(tabs-lite)/applications/shift-change/approver' },
  outDutyApplication:         { title: 'Out Duty',       icon: 'navigate-outline',       route: '/(tabs-lite)/applications/out-duty-application/approver' },
  otApplication:              { title: 'OT Apply',       icon: 'briefcase-outline',      route: '/(tabs-lite)/applications/ot-application/approver' },
  wfhApplication:             { title: 'Work From Home', icon: 'home-outline',           route: '/(tabs-lite)/applications/wfh-application/approver' },
  forgotPunchApplication:     { title: 'Punch Apply',    icon: 'finger-print-outline',   route: '/(tabs-lite)/applications/punch-application/approver' },
  leaveEncashmentApplication: { title: 'Encashment',     icon: 'cash-outline',           route: '/(tabs-lite)/applications/encashment-application/approver' },
  leaveApplication:           { title: 'Leave',          icon: 'calendar-outline',       route: '/(tabs-lite)/applications/leave-application/leave-application/approver' },
  compOffApplication:         { title: 'Comp Off',       icon: 'swap-horizontal-outline',route: '/(tabs-lite)/applications/compoff-application/approver' },
}

const REQ_LIMIT = 10

// ── Types ─────────────────────────────────────────────────────────────────────

type ApproverItem = {
  _id: string
  collectionName: string
  rawItem: any
  employeeName: string
  employeeID: string
  initials: string
  timeAgo: string
  title: string
  icon: ComponentProps<typeof Ionicons>['name']
  route: string
  detail: string
  urgencyLabel: string
  urgencyColor: 'red' | 'amber' | 'green' | null
}

export type ApproverRequestsSectionHandle = {
  loadMore: () => void
  refresh: () => void
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function timeAgo(iso: string): string {
  if (!iso) return ''
  try {
    const diff = Date.now() - new Date(iso).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 60) return mins <= 1 ? 'just now' : `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}h ago`
    const days = Math.floor(hrs / 24)
    return days === 1 ? 'Yesterday' : `${days} days ago`
  } catch { return '' }
}

function urgencyFromDate(isoDate: string | undefined): { label: string; color: 'red' | 'amber' | 'green' | null } {
  if (!isoDate) return { label: '', color: null }
  try {
    const target = new Date(isoDate)
    if (isNaN(target.getTime())) return { label: '', color: null }
    const today = new Date(); today.setHours(0, 0, 0, 0)
    const diff = Math.round((target.getTime() - today.getTime()) / 86400000)
    if (diff < 0)  return { label: `${Math.abs(diff)} day${Math.abs(diff) !== 1 ? 's' : ''} old`, color: 'amber' }
    if (diff === 0) return { label: 'Today', color: 'red' }
    if (diff === 1) return { label: 'Tomorrow', color: 'red' }
    return { label: `Starts in ${diff} days`, color: 'amber' }
  } catch { return { label: '', color: null } }
}

function fmtDate(iso: string): string {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    if (isNaN(d.getTime())) return iso
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  } catch { return iso }
}

function mapApproverItem(item: any): ApproverItem {
  const col  = item.collectionName || item.sourceCollection || ''
  const meta = COLLECTION_META[col] ?? { title: col || 'Application', icon: 'document-outline' as const }

  const name  = item.employeeName || item.name || 'Employee'
  const empId = item.employeeID || item.empId || item.employeeId || ''
  const inits = name.split(' ').map((w: string) => w[0] ?? '').join('').slice(0, 2).toUpperCase()

  let detail = ''
  let urgencyDate = ''
  if (item.fromDate) {
    detail = fmtDate(item.fromDate)
    if (item.toDate && item.toDate !== item.fromDate) detail += ` → ${fmtDate(item.toDate)}`
    urgencyDate = item.fromDate
  } else if (item.attendanceDate) {
    detail = fmtDate(item.attendanceDate)
    if (item.punchedTime) detail += ` · ${item.punchedTime}`
    urgencyDate = item.attendanceDate
  } else if (item.date) {
    detail = fmtDate(item.date)
    if (item.calculatedOT) detail += ` · ${item.calculatedOT} hrs`
    urgencyDate = item.date
  }

  const { label: urgencyLabel, color: urgencyColor } = urgencyFromDate(urgencyDate)

  return {
    _id:          item._id || item.applicationId || '',
    collectionName: col,
    rawItem:      item,
    employeeName: name,
    employeeID:   empId,
    initials:     inits,
    timeAgo:      timeAgo(item.createdOn),
    title:        meta.title,
    icon:         meta.icon,
    route:        meta.route ?? '',
    detail:       detail || '—',
    urgencyLabel,
    urgencyColor,
  }
}

function buildActionPayload(item: ApproverItem, action: 'approve' | 'reject', comment: string, approverId: string) {
  const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
  const createdOn = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.000+05:30`

  const data: any = {
    ...item.rawItem,
    _id: item._id,
    stateEvent: action === 'reject' ? 'REJECT' : 'NEXT',
    action,
    comment,
    approverID: approverId,
    createdOn: item.rawItem?.createdOn || createdOn,
  }
  if (action === 'approve') data.approvedBy = approverId
  if (action === 'reject')  data.rejectedBy = approverId

  return {
    tenant: item.rawItem?.tenantCode || '',
    action: 'insert',
    id: item._id,
    event: 'application',
    collectionName: item.collectionName,
    data,
  }
}

// ── Action Modal ──────────────────────────────────────────────────────────────

type ActionTarget = { item: ApproverItem; action: 'approve' | 'reject' }

function ActionModal({ target, approverId, tenantCode, employeeId, onClose, onSuccess }: {
  target: ActionTarget | null
  approverId: string
  tenantCode: string
  employeeId: string
  onClose: () => void
  onSuccess: (itemId: string) => void
}) {
  const insets = useSafeAreaInsets()
  const [comment, setComment]       = useState('')
  const [commentError, setCommentError] = useState(false)
  const [done, setDone]             = useState(false)

  const isReject = target?.action === 'reject'

  useEffect(() => {
    if (target) { setComment(''); setCommentError(false); setDone(false) }
  }, [target])

  const { post, loading } = usePostRequest<any>({
    url: target?.item.collectionName ?? 'noop',
    headers: { 'X-Tenant': tenantCode, 'X-User-Id': employeeId },
    onSuccess: () => {
      setDone(true)
      if (target) onSuccess(target.item._id)
    },
    onError: () => {},
  })

  function handleSubmit() {
    if (!target) return
    if (isReject && !comment.trim()) { setCommentError(true); return }
    post(buildActionPayload(target.item, target.action, comment.trim(), approverId))
  }

  if (!target) return null

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1 bg-[#f3f5f9]">
        {/* Header */}
        <View className="bg-[#14213a] px-4 pt-12 pb-6">
          <Pressable onPress={onClose} hitSlop={12} className="mb-3">
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </Pressable>
          <Text className="text-[17px] font-bold text-white">
            {isReject ? 'Reject request' : 'Approve request'}
          </Text>
          <Text className="text-[11px] text-[#aab4c8] mt-1">
            {target.item.title} · {target.item.employeeName}
          </Text>
        </View>

        <View className="flex-1 px-4 pt-5" style={{ paddingBottom: insets.bottom + 16 }}>
          {/* Summary card */}
          <View className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-4">
            <View className="flex-row items-center gap-3">
              <View className="w-10 h-10 rounded-full bg-[#e8f3ec] items-center justify-center">
                <Text className="text-sm font-bold text-[#1f6b3f]">{target.item.initials}</Text>
              </View>
              <View className="flex-1">
                <Text className="text-sm font-bold text-[#1b2333]">{target.item.employeeName}</Text>
                <Text className="text-xs text-[#7a8499]">
                  {target.item.employeeID ? `ID ${target.item.employeeID}` : ''} · {target.item.detail}
                </Text>
              </View>
              <View className="flex-row items-center gap-1 bg-[#e8f3ec] rounded-full px-2.5 py-1">
                <Ionicons name={target.item.icon} size={12} color="#1f6b3f" />
                <Text className="text-[11px] font-semibold text-[#1f6b3f]">{target.item.title}</Text>
              </View>
            </View>
            {target.item.urgencyLabel && target.item.urgencyColor && (
              <View className={`self-start mt-3 px-2 py-0.5 rounded ${target.item.urgencyColor === 'red' ? 'bg-[#fdecec]' : 'bg-[#fdf3e1]'}`}>
                <Text className={`text-[11px] font-semibold ${target.item.urgencyColor === 'red' ? 'text-[#d64545]' : 'text-[#b7791f]'}`}>
                  {target.item.urgencyLabel}
                </Text>
              </View>
            )}
          </View>

          {/* Comment field */}
          <Text className="text-[11px] font-bold tracking-widest text-slate-400 uppercase mb-2">
            {isReject ? 'Reason for rejection *' : 'Comment (optional)'}
          </Text>
          <TextInput
            value={comment}
            onChangeText={(t) => { setComment(t); if (t.trim()) setCommentError(false) }}
            placeholder={isReject ? 'Enter reason for rejection…' : 'Add a comment…'}
            placeholderTextColor="#b0b8c8"
            multiline
            textAlignVertical="top"
            className={`bg-white rounded-xl border p-4 text-[13px] text-[#1b2333] min-h-[90px] mb-2 ${commentError ? 'border-[#c53030]' : 'border-[#e7eaf0]'}`}
          />
          {commentError && (
            <Text className="text-xs text-[#c53030] mb-3">Please enter a reason before rejecting.</Text>
          )}

          {/* Done banner */}
          {done && (
            <View className={`flex-row items-center gap-2 rounded-xl p-4 mt-2 ${isReject ? 'bg-[#fdecec]' : 'bg-[#e8f3ec]'}`}>
              <Ionicons
                name={isReject ? 'close-circle' : 'checkmark-circle'}
                size={22}
                color={isReject ? '#c53030' : '#1f6b3f'}
              />
              <Text className={`text-[13px] font-semibold flex-1 ${isReject ? 'text-[#c53030]' : 'text-[#1f6b3f]'}`}>
                {isReject
                  ? `${target.item.employeeName}'s ${target.item.title.toLowerCase()} has been rejected.`
                  : `${target.item.employeeName}'s ${target.item.title.toLowerCase()} has been approved.`}
              </Text>
            </View>
          )}
        </View>

        {/* Footer */}
        <View className="bg-white border-t border-[#e7eaf0] px-4 py-3 flex-row gap-3" style={{ paddingBottom: insets.bottom + 12 }}>
          {done ? (
            <Pressable onPress={onClose} className="flex-1 py-4 rounded-xl bg-[#14213a] items-center">
              <Text className="text-sm font-semibold text-white">Done</Text>
            </Pressable>
          ) : (
            <>
              <Pressable onPress={onClose} className="flex-1 py-4 rounded-xl border border-[#e7eaf0] items-center">
                <Text className="text-sm font-semibold text-slate-500">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleSubmit}
                disabled={loading}
                className={`flex-1 py-4 rounded-xl items-center ${isReject ? 'border border-[#f1c0c0]' : 'bg-[#1f6b3f]'}`}
                style={{ opacity: loading ? 0.6 : 1 }}
              >
                {loading
                  ? <ActivityIndicator size="small" color={isReject ? '#c53030' : '#fff'} />
                  : <Text className={`text-sm font-semibold ${isReject ? 'text-[#c53030]' : 'text-white'}`}>
                      {isReject ? 'Reject' : 'Approve'}
                    </Text>
                }
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  )
}

// ── Card (memoised) ───────────────────────────────────────────────────────────

const urgencyBg:   Record<string, string> = { red: 'bg-[#fdecec]', amber: 'bg-[#fdf3e1]', green: 'bg-[#e8f3ec]' }
const urgencyText: Record<string, string> = { red: 'text-[#d64545]', amber: 'text-[#b7791f]', green: 'text-[#1f6b3f]' }

const ApproverCard = React.memo(({ item, onPress, onApprove, onReject }: {
  item: ApproverItem
  onPress: () => void
  onApprove: () => void
  onReject: () => void
}) => (
  <Pressable onPress={onPress} className="bg-white rounded-2xl border border-slate-100 p-3.5 active:opacity-90">
    {/* Top row: avatar + name + type badge */}
    <View className="flex-row items-center gap-2.5">
      <View className="w-9 h-9 rounded-full bg-[#e8f3ec] items-center justify-center">
        <Text className="text-[13px] font-bold text-[#1f6b3f]">{item.initials}</Text>
      </View>
      <View className="flex-1 min-w-0">
        <Text className="text-sm font-bold text-slate-800">{item.employeeName}</Text>
        <Text className="text-[11px] text-slate-400">
          {item.employeeID ? `ID ${item.employeeID}` : ''}{item.employeeID && item.timeAgo ? ' · ' : ''}{item.timeAgo}
        </Text>
      </View>
      <View className="flex-row items-center gap-1 border border-[#cfe3d6] bg-[#e8f3ec] rounded-full px-2.5 py-1">
        <Ionicons name={item.icon} size={12} color="#1f6b3f" />
        <Text className="text-[11px] font-semibold text-[#1f6b3f]">{item.title}</Text>
      </View>
    </View>

    {/* Bottom row: detail + urgency badge + action buttons */}
    <View className="flex-row items-center gap-2.5 mt-3 pt-3 border-t border-[#f1f5f9]">
      <View className="flex-1">
        <Text className="text-[13px] text-slate-700">{item.detail}</Text>
        {item.urgencyLabel && item.urgencyColor ? (
          <View className={`self-start mt-1 px-1.5 py-0.5 rounded ${urgencyBg[item.urgencyColor]}`}>
            <Text className={`text-[11px] font-semibold ${urgencyText[item.urgencyColor]}`}>{item.urgencyLabel}</Text>
          </View>
        ) : null}
      </View>
      <Pressable
        className="w-10 h-10 rounded-full bg-[#fdecec] items-center justify-center active:opacity-70"
        onPress={onReject}
        hitSlop={4}
      >
        <Ionicons name="close" size={18} color="#d64545" />
      </Pressable>
      <Pressable
        className="w-10 h-10 rounded-full bg-[#1f6b3f] items-center justify-center active:opacity-70"
        onPress={onApprove}
        hitSlop={4}
      >
        <Ionicons name="checkmark" size={18} color="#fff" />
      </Pressable>
    </View>
  </Pressable>
))

// ── ApproverRequestsSection ───────────────────────────────────────────────────

interface Props {
  onSeeAll?: () => void
}

const ApproverRequestsSection = forwardRef<ApproverRequestsSectionHandle, Props>(
  ({ onSeeAll }, ref) => {
    const router = useRouter()
    const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? ''
    const tenantCode = useSelector((s: RootState) => s.role.org) ?? ''

    const [items,        setItems]        = useState<ApproverItem[]>([])
    const [total,        setTotal]        = useState(0)
    const [offset,       setOffset]       = useState(0)
    const [isFirstLoad,  setIsFirstLoad]  = useState(true)
    const [searchText,   setSearchText]   = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [isSearchLoading, setIsSearchLoading] = useState(false)
    const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null)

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

    const loadMore = useCallback(() => {
      if (isFetching.current || !hasMoreRef.current) return
      isFetching.current = true
      setOffset(o => o + REQ_LIMIT)
    }, [])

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
          onPress={() => { if (item.route) router.push(item.route as any) }}
          onApprove={() => setActionTarget({ item, action: 'approve' })}
          onReject={() => setActionTarget({ item, action: 'reject' })}
        />
      ),
      [router],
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
            {onSeeAll && (
              <Pressable onPress={onSeeAll}>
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
          <View className="mx-4">
            <FlatList
              data={items}
              keyExtractor={keyExtractor}
              renderItem={renderItem}
              scrollEnabled={false}
              windowSize={5}
              maxToRenderPerBatch={10}
              initialNumToRender={10}
              ItemSeparatorComponent={() => <View className="h-3" />}
              ListFooterComponent={
                loading && hasMore
                  ? <View className="pt-3 items-center">
                      <ActivityIndicator size="small" color="#1f6b3f" />
                    </View>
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

        {/* Approve / Reject modal */}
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
