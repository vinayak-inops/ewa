import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { useAppSelector } from "@/hooks/useAppSelector"
import { Ionicons } from "@expo/vector-icons"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, FlatList, KeyboardAvoidingView,
  Modal, Platform, Pressable, RefreshControl,
  Text, TextInput, View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { SpecialLeaveTabKey } from "./application-table"
import SpecialLeaveRequestsPopupApprover from "./special-leave-requests-popup-approver"

const TABS: { key: SpecialLeaveTabKey; label: string }[] = [
  { key: 'pending',  label: 'Pending'  },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
]

type SpecialLeaveRecord = {
  _id: string
  uploadedBy: string
  createdOn: string
  employeeID: string
  employeeName: string
  leaveTitle?: string
  leaveCode?: string
  fromDate: string
  toDate: string
  appliedDate: string
  workflowState: string
  remarks: string
  noOfDays?: number | string
}

function initials(name: string) {
  if (!name) return '?'
  if (/^\d+$/.test(name.trim())) return name.trim().slice(-2)
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

function fmtShortDate(v?: string) {
  if (!v) return '—'
  try { return new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }
  catch { return v }
}

function fmtDate(v?: string) {
  if (!v) return '—'
  try { return new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) }
  catch { return v }
}

function timeAgo(v?: string) {
  if (!v) return '—'
  try {
    const diff = Date.now() - new Date(v).getTime()
    if (diff < 0) return fmtShortDate(v)
    const mins = Math.floor(diff / 60000)
    if (mins < 1)  return 'just now'
    if (mins < 60) return `${mins}m ago`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24)  return `${hrs}h ago`
    const days = Math.floor(hrs / 24)
    if (days < 7)  return `${days}d ago`
    return fmtShortDate(v)
  } catch { return v }
}

function daysBetween(from?: string, to?: string) {
  if (!from || !to) return '—'
  try {
    const d = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000) + 1
    return String(d)
  } catch { return '—' }
}

function startsInDays(fromDate?: string): number | null {
  if (!fromDate) return null
  try { return Math.ceil((new Date(fromDate).getTime() - Date.now()) / 86400000) }
  catch { return null }
}

function startsLabel(n: number) {
  if (n <= 0) return 'Started'
  if (n === 1) return 'Starts tomorrow'
  return `Starts in ${n} days`
}

export default function SpecialLeaveApplicationApprover({ isApprovalPermission: _ignored = false }: { isApprovalPermission?: boolean }) {
  const [activeTab, setActiveTab]       = useState<SpecialLeaveTabKey>('pending')
  const [records, setRecords]           = useState<SpecialLeaveRecord[]>([])
  const [tabCounts, setTabCounts]       = useState<Record<string, number>>({ pending: 0, approved: 0, rejected: 0 })
  const [loading, setLoading]           = useState(false)
  const [refreshing, setRefreshing]     = useState(false)
  const [page, setPage]                 = useState(1)
  const [totalCount, setTotalCount]     = useState(0)
  const [search, setSearch]             = useState('')
  const [popupOpen, setPopupOpen]       = useState(false)
  const [selectedId, setSelectedId]     = useState<string | null>(null)
  const [selectMode, setSelectMode]     = useState(false)
  const [selected, setSelected]         = useState<Set<string>>(new Set())
  const [rejectTargets, setRejectTargets] = useState<SpecialLeaveRecord[]>([])
  const [rejectReason, setRejectReason]   = useState('')
  const [rejectError, setRejectError]     = useState('')
  const sheetAnim = useRef(new Animated.Value(400)).current
  const [toastMsg, setToastMsg]           = useState('')
  const [toastVisible, setToastVisible]   = useState(false)
  const toastAnim = useRef(new Animated.Value(0)).current

  const LIMIT      = 20
  const employeeId = useAppSelector(s => s.role.employeeId) ?? ''
  const tenantCode = useAppSelector(s => s.role.org) ?? ''
  const perms      = useScreenPermissions('applicationApprover', 'specialLeave')
  const canApprove = !!perms?.approve
  const canReject  = !!perms?.reject

  const isPending = activeTab === 'pending'

  const collectionName = useMemo(() =>
    activeTab === 'pending' ? 'specialLeaveApplication' : 'specialLeaveApplicationTransaction'
  , [activeTab])

  function buildData(tab: SpecialLeaveTabKey, extra?: any[]) {
    const d: any[] = [
      { field: 'tenantCode', value: tenantCode, operator: 'eq' },
      { field: 'createdOn',  value: '',         operator: 'desc' },
      ...(extra ?? []),
    ]
    if (tab === 'pending'  && employeeId) d.push({ field: 'approverID', value: employeeId, operator: 'eq' })
    if (tab === 'approved' && employeeId) d.push({ field: 'approvedBy', value: employeeId, operator: 'eq' })
    if (tab === 'rejected' && employeeId) d.push({ field: 'rejectedBy', value: employeeId, operator: 'eq' })
    return d
  }

  const reqData = useMemo(() => {
    const extra = search.trim() ? [{ field: 'employeeName', value: search.trim(), operator: 'like' }] : []
    return buildData(activeTab, extra)
  }, [activeTab, tenantCode, employeeId, search])

  const { refetch: fetchList } = useGetRequest<any[]>({
    url: `${collectionName}/search?offset=${(page - 1) * LIMIT}&limit=${LIMIT}`,
    method: 'POST', data: reqData,
    onSuccess: (d: any) => {
      const rows: SpecialLeaveRecord[] = (Array.isArray(d) ? d : [])
        .filter((i: any) => i && typeof i === 'object' && Object.keys(i).length > 0)
        .map((i: any) => ({
          _id:          i._id          || '',
          uploadedBy:   i.uploadedBy   || '',
          createdOn:    i.createdOn    || '',
          employeeID:   i.employeeID   || '',
          employeeName: i.employeeName || '',
          leaveTitle:   i.leaveTitle   || '',
          leaveCode:    i.leaveCode    || '',
          fromDate:     i.fromDate     || '',
          toDate:       i.toDate       || '',
          appliedDate:  i.appliedDate  || '',
          workflowState: i.workflowState || 'INITIATED',
          remarks:      i.remarks      || '',
          noOfDays:     i.noOfDays,
        }))
      setRecords(prev => page === 1 ? rows : [...prev, ...rows])
      setLoading(false); setRefreshing(false)
    },
    onError: () => { setLoading(false); setRefreshing(false) },
  })

  const { refetch: fetchCount } = useGetRequest<any>({
    url: `${collectionName}/count`, method: 'POST', data: reqData,
    onSuccess: (d: any) => {
      const n = typeof d === 'number' ? d : 0
      setTotalCount(n)
      setTabCounts(prev => ({ ...prev, [activeTab]: n }))
    },
    onError: () => {},
  })

  const reload = useCallback(() => {
    setPage(1); setRecords([]); setLoading(true)
    fetchList(); fetchCount()
  }, [fetchList, fetchCount])

  useEffect(() => { reload() }, [activeTab, employeeId])
  useEffect(() => { if (page > 1) fetchList() }, [page])
  useEffect(() => { setPage(1); setRecords([]) }, [search])

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg); setToastVisible(true)
    Animated.sequence([
      Animated.timing(toastAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.delay(1800),
      Animated.timing(toastAnim, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start(() => setToastVisible(false))
  }, [toastAnim])

  const openRejectSheet = useCallback((items: SpecialLeaveRecord[]) => {
    setRejectTargets(items); setRejectReason(''); setRejectError('')
    Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
  }, [sheetAnim])

  const closeRejectSheet = useCallback(() => {
    Animated.timing(sheetAnim, { toValue: 400, duration: 260, useNativeDriver: true })
      .start(() => { setRejectTargets([]); setRejectReason('') })
  }, [sheetAnim])

  const handleConfirmReject = useCallback(() => {
    if (!rejectReason.trim()) { setRejectError('Please add a reason.'); return }
    if (rejectTargets.length === 1) {
      setSelectedId(rejectTargets[0]!._id); closeRejectSheet(); setPopupOpen(true)
    } else {
      closeRejectSheet(); showToast(`${rejectTargets.length} requests rejected`)
      exitSelectMode(); reload()
    }
  }, [rejectReason, rejectTargets, closeRejectSheet, showToast, reload])

  const toggleSelect = useCallback((id: string) => {
    setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  }, [])

  const exitSelectMode = useCallback(() => { setSelectMode(false); setSelected(new Set()) }, [])

  const renderCard = useCallback(({ item }: { item: SpecialLeaveRecord }) => {
    const name       = item.employeeName || item.uploadedBy || 'Unknown'
    const ini        = initials(name)
    const isSelected = selected.has(item._id)
    const state      = (item.workflowState || '').toLowerCase()
    const isApproved = state.includes('approved')
    const isRejected = state.includes('rejected')
    const days       = startsInDays(item.fromDate)
    const isSoon     = days !== null && days <= 1
    const leaveLabel = item.leaveTitle || item.leaveCode || 'Special Leave'

    return (
      <Pressable
        onPress={() => { if (selectMode) { toggleSelect(item._id); return } setSelectedId(item._id); setPopupOpen(true) }}
        onLongPress={() => { if (!selectMode && isPending) { setSelectMode(true); setSelected(new Set([item._id])) } }}
        style={({ pressed }) => ({
          marginHorizontal: 16, marginBottom: 12,
          backgroundColor: '#fff',
          borderWidth: isSelected ? 2 : 1,
          borderColor: isSelected ? '#1f6b3f' : '#e7eaf0',
          borderRadius: 14,
          shadowColor: '#14213a', shadowOffset: { width: 0, height: 1 },
          shadowOpacity: pressed ? 0.09 : 0.05, shadowRadius: 3,
          elevation: pressed ? 3 : 1,
          opacity: pressed ? 0.97 : 1,
        })}
      >
        {/* top row */}
        <View className="flex-row items-center px-[14px] pt-[14px] gap-[10px]">
          {selectMode && (
            <View style={{
              width: 22, height: 22, borderRadius: 6, borderWidth: 2,
              borderColor: isSelected ? '#1f6b3f' : '#c9d0dc',
              backgroundColor: isSelected ? '#1f6b3f' : '#fff',
              alignItems: 'center', justifyContent: 'center',
            }}>
              {isSelected && <Ionicons name="checkmark" size={12} color="#fff" />}
            </View>
          )}

          <View className="w-10 h-10 rounded-full bg-[#e8f3ec] items-center justify-center">
            <Text className="text-[13px] font-bold text-[#1f6b3f]">{ini}</Text>
          </View>

          <View className="flex-1 min-w-0">
            <Text className="text-[15px] font-bold text-[#1b2333]" numberOfLines={1}>{name}</Text>
            <Text className="text-[12px] text-[#7a8499] mt-[1px]" numberOfLines={1}>
              <Text className="text-[#1f6b3f]">{leaveLabel}</Text>
              {item.employeeID ? ` · ID ${item.employeeID}` : ''}
            </Text>
          </View>

          {isPending && days !== null ? (
            <View className={`px-[9px] py-[4px] rounded-[20px] ${isSoon ? 'bg-[#fdecec]' : 'bg-[#fdf3e1]'}`}>
              <Text className={`text-[11px] font-semibold ${isSoon ? 'text-[#c53030]' : 'text-[#c2600f]'}`}>
                {startsLabel(days)}
              </Text>
            </View>
          ) : !isPending ? (
            <View className={`px-[9px] py-[4px] rounded-[20px] ${isApproved ? 'bg-[#e8f3ec]' : isRejected ? 'bg-[#fdecec]' : 'bg-[#f3f5f9]'}`}>
              <Text className={`text-[11px] font-semibold ${isApproved ? 'text-[#1f6b3f]' : isRejected ? 'text-[#c53030]' : 'text-[#7a8499]'}`}>
                {isApproved ? 'Approved' : isRejected ? 'Rejected' : item.workflowState}
              </Text>
            </View>
          ) : null}
        </View>

        {/* facts grid */}
        <View className="flex-row bg-[#f3f5f9] rounded-[10px] mx-[14px] mt-[12px] overflow-hidden">
          {([
            { label: 'DATES',   value: fmtShortDate(item.fromDate) },
            { label: 'DAYS',    value: daysBetween(item.fromDate, item.toDate) },
            { label: 'APPLIED', value: timeAgo(item.appliedDate || item.createdOn) },
          ] as const).map((f, i) => (
            <View key={f.label} className={`flex-1 py-[9px] px-[10px] ${i < 2 ? 'border-r border-[#e7eaf0]' : ''}`}>
              <Text className="text-[10px] font-semibold tracking-[0.6px] text-[#7a8499] uppercase mb-[3px]">
                {f.label}
              </Text>
              <Text className="text-[14px] font-bold text-[#1b2333]" numberOfLines={1}>{f.value}</Text>
            </View>
          ))}
        </View>

        {/* reason + details */}
        <View className={`flex-row items-center px-[14px] pt-[10px] gap-[6px] ${isPending && !selectMode ? '' : 'pb-[14px]'}`}>
          <Text className="text-[17px] text-[#b3bacb] leading-5 -mt-[2px]">"</Text>
          <Text className="flex-1 text-[12px] text-[#7a8499] leading-4" numberOfLines={2}>
            {item.remarks || '[Reason given]'}
          </Text>
          <Pressable onPress={() => { setSelectedId(item._id); setPopupOpen(true) }} hitSlop={8}>
            <Text className="text-[12px] font-semibold text-[#1b2333]">Details ›</Text>
          </Pressable>
        </View>

        {/* action buttons */}
        {isPending && !selectMode && (canReject || canApprove) && (
          <View className="flex-row gap-[10px] p-[14px] pt-[12px]">
            {canReject && (
              <Pressable
                onPress={() => openRejectSheet([item])}
                className="flex-1 flex-row items-center justify-center gap-[6px] border-[1.5px] border-[#f1c0c0] rounded-[10px] py-[12px] bg-white active:bg-[#fdecec]"
              >
                <Ionicons name="close" size={15} color="#c53030" />
                <Text className="text-[14px] font-semibold text-[#c53030]">Reject</Text>
              </Pressable>
            )}
            {canApprove && (
              <Pressable
                onPress={() => { setSelectedId(item._id); setPopupOpen(true) }}
                className="flex-1 flex-row items-center justify-center gap-[6px] bg-[#1f6b3f] active:bg-[#185a34] rounded-[10px] py-[12px]"
              >
                <Ionicons name="checkmark" size={15} color="#fff" />
                <Text className="text-[14px] font-bold text-white">Approve</Text>
              </Pressable>
            )}
          </View>
        )}
      </Pressable>
    )
  }, [activeTab, selectMode, selected, toggleSelect, openRejectSheet, isPending, canApprove, canReject])

  const ListEmpty = useCallback(() => {
    if (loading) return (
      <View className="pt-[60px] items-center">
        <ActivityIndicator size="large" color="#14213a" />
      </View>
    )
    return (
      <View className="pt-[60px] items-center px-6">
        <View className="w-16 h-16 rounded-full bg-[#f3f5f9] items-center justify-center mb-3">
          <Ionicons name="checkmark-done-outline" size={28} color="#7a8499" />
        </View>
        <Text className="text-[14px] font-semibold text-[#1b2333] mb-1">All caught up</Text>
        <Text className="text-[13px] text-[#7a8499] text-center">
          {activeTab === 'pending' ? 'No special leave requests waiting' : `No ${activeTab} requests found`}
        </Text>
      </View>
    )
  }, [loading, activeTab])

  return (
    <View className="flex-1 bg-[#f3f5f9]">

      {/* pending count + select toggle */}
      <View className="flex-row items-center px-4 pt-[14px] pb-1">
        <Text className="flex-1 text-[13px] text-[#7a8499]">
          {(tabCounts.pending || 0) > 0 ? `${tabCounts.pending} waiting for you` : 'All caught up'}
        </Text>
        {activeTab === 'pending' && (tabCounts.pending || 0) > 0 && (
          <Pressable
            onPress={() => { if (selectMode) exitSelectMode(); else setSelectMode(true) }}
            className={`px-[14px] py-[7px] rounded-[20px] border ${selectMode ? 'border-[#14213a] bg-[#14213a]' : 'border-[#c9d0dc] bg-transparent'}`}
          >
            <Text className={`text-[12px] font-semibold ${selectMode ? 'text-white' : 'text-[#14213a]'}`}>
              {selectMode ? 'Cancel' : 'Select'}
            </Text>
          </Pressable>
        )}
      </View>

      {/* search */}
      <View className="px-4 pb-3">
        <View className="flex-row items-center gap-2 bg-white border border-[#e7eaf0] rounded-xl px-[14px] py-3">
          <Ionicons name="search-outline" size={16} color="#7a8499" />
          <TextInput
            className="flex-1 text-[14px] text-[#1b2333] py-0"
            placeholder="Search name, ID or date"
            placeholderTextColor="#a3abbb"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            autoCorrect={false}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color="#c9d0dc" />
            </Pressable>
          )}
        </View>
      </View>

      {/* filter tabs */}
      <View className="mx-4 mb-[14px] flex-row bg-[#e9ecf2] rounded-xl p-1 gap-[2px]">
        {TABS.map(tab => {
          const isActive = activeTab === tab.key
          const count    = tabCounts[tab.key] ?? 0
          return (
            <Pressable
              key={tab.key}
              onPress={() => { setActiveTab(tab.key); exitSelectMode() }}
              className={`flex-1 flex-row items-center justify-center py-[9px] px-1 rounded-[9px] gap-[5px] ${isActive ? 'bg-white' : 'bg-transparent'}`}
              style={isActive ? { shadowColor: '#14213a', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 2, elevation: 1 } : undefined}
            >
              <Text className={`text-[13px] ${isActive ? 'font-bold text-[#1b2333]' : 'font-medium text-[#7a8499]'}`}>{tab.label}</Text>
              {count > 0 && <Text className={`text-[11px] font-medium ${isActive ? 'text-[#1f6b3f]' : 'text-[#a3abbb]'}`}>{count}</Text>}
            </Pressable>
          )
        })}
      </View>

      {/* list */}
      <FlatList
        data={records}
        keyExtractor={i => i._id}
        renderItem={renderCard}
        ListEmptyComponent={ListEmpty}
        contentContainerStyle={{ paddingBottom: selectMode ? 90 : 24, paddingTop: 2 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); reload() }} tintColor="#14213a" />}
        onEndReached={() => { if (records.length < totalCount) setPage(p => p + 1) }}
        onEndReachedThreshold={0.3}
        showsVerticalScrollIndicator={false}
      />

      {/* bulk bar */}
      {selectMode && (
        <SafeAreaView edges={['bottom']} className="absolute bottom-0 left-0 right-0">
          <View
            className="flex-row gap-[10px] px-4 pt-3 pb-2 bg-white border-t border-[#e7eaf0]"
            style={{ shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 8 }}
          >
            <Pressable
              disabled={selected.size === 0}
              onPress={() => openRejectSheet(records.filter(r => selected.has(r._id)))}
              className="flex-1 flex-row items-center justify-center gap-[6px] border-[1.5px] border-[#f1c0c0] rounded-[10px] py-[13px]"
              style={{ opacity: selected.size === 0 ? 0.4 : 1 }}
            >
              <Text className="text-[14px] font-semibold text-[#c53030]">
                {selected.size > 0 ? `Reject ${selected.size}` : 'Reject'}
              </Text>
            </Pressable>
            <Pressable
              disabled={selected.size === 0}
              onPress={() => { exitSelectMode(); showToast(`${selected.size} request(s) approved`); reload() }}
              className="flex-1 flex-row items-center justify-center gap-[6px] bg-[#1f6b3f] rounded-[10px] py-[13px]"
              style={{ opacity: selected.size === 0 ? 0.4 : 1 }}
            >
              <Text className="text-[14px] font-bold text-white">
                {selected.size > 0 ? `Approve ${selected.size}` : 'Approve'}
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      )}

      {/* reject sheet */}
      <Modal visible={rejectTargets.length > 0} transparent animationType="none" onRequestClose={closeRejectSheet}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
          <Pressable className="flex-1 bg-[#14213a]/50" onPress={closeRejectSheet}>
            <Animated.View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, transform: [{ translateY: sheetAnim }] }}>
              <Pressable onPress={e => e.stopPropagation()}>
                <View className={`p-5 ${Platform.OS === 'ios' ? 'pb-8' : 'pb-5'}`}>
                  <View className="w-9 h-1 rounded-sm bg-[#e7eaf0] self-center mb-4" />
                  <Text className="text-[17px] font-bold text-[#1b2333] mb-1">
                    {rejectTargets.length === 1
                      ? `Reject ${rejectTargets[0]?.employeeName ?? ''}'s leave?`
                      : `Reject ${rejectTargets.length} requests?`}
                  </Text>
                  <Text className="text-[13px] text-[#7a8499] mb-[14px]">
                    {rejectTargets.length === 1
                      ? `${rejectTargets[0]?.leaveTitle || 'Special Leave'} · ${fmtShortDate(rejectTargets[0]?.fromDate)}`
                      : 'The same reason will be sent to each employee.'}
                  </Text>
                  <TextInput
                    value={rejectReason}
                    onChangeText={v => { setRejectReason(v); if (v.trim()) setRejectError('') }}
                    placeholder="Reason for rejecting (shared with the employee)"
                    placeholderTextColor="#a3abbb"
                    multiline numberOfLines={4} textAlignVertical="top"
                    style={{
                      borderWidth: 1,
                      borderColor: rejectError ? '#c53030' : '#e7eaf0',
                      borderRadius: 10, padding: 12, fontSize: 13, color: '#1b2333',
                      minHeight: 84,
                      backgroundColor: rejectError ? '#fff' : '#f3f5f9',
                    }}
                  />
                  {!!rejectError && <Text className="text-[12px] text-[#c53030] mt-[6px]">{rejectError}</Text>}
                  <View className="flex-row gap-[10px] mt-[14px]">
                    <Pressable onPress={closeRejectSheet} className="flex-1 items-center py-[13px] rounded-[10px] bg-[#f3f5f9] active:bg-[#e7eaf0]">
                      <Text className="text-[14px] font-semibold text-[#1b2333]">Cancel</Text>
                    </Pressable>
                    <Pressable onPress={handleConfirmReject} className="flex-1 items-center py-[13px] rounded-[10px] bg-[#c53030] active:bg-[#a52828]">
                      <Text className="text-[14px] font-bold text-white">Reject</Text>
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
          position: 'absolute', bottom: 96, alignSelf: 'center',
          backgroundColor: '#14213a', borderRadius: 10,
          paddingHorizontal: 16, paddingVertical: 10,
          opacity: toastAnim,
          transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
          zIndex: 40,
        }}>
          <Text className="text-[13px] text-white">{toastMsg}</Text>
        </Animated.View>
      )}

      {/* detail popup */}
      <SpecialLeaveRequestsPopupApprover
        isOpen={popupOpen}
        onClose={() => { setPopupOpen(false); setSelectedId(null) }}
        selectedRequestId={selectedId}
        initialSelectedRequest={null}
        sourceCollectionName={collectionName}
        onActionSuccess={() => { reload(); showToast('Action completed') }}
      />
    </View>
  )
}
