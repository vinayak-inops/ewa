import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { useAppSelector } from "@/hooks/useAppSelector"
import { Ionicons } from "@expo/vector-icons"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Animated,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { EditPunchTabKey } from "./application-table"
import EditPunchRequestsPopup from "./edit-punch-requests-popup"

interface Props {
  isApprovalPermission?: boolean
}

type EditPunchRecord = {
  _id: string
  employeeID: string
  employeeName: string
  punchedTime: string
  transactionTime: string
  inOut: string
  typeOfMovement: string
  attendanceDate: string
  newAttendanceDate: string
  remarks: string
  workflowState: string
  status: string
}

const TABS: { key: EditPunchTabKey; label: string }[] = [
  { key: "all",      label: "All"      },
  { key: "pending",  label: "Pending"  },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
]

function fmtDate(v: string) {
  if (!v) return "—"
  const d = new Date(v)
  return isNaN(d.getTime()) ? v : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
}

function fmtTime(v: string) {
  if (!v) return "—"
  const d = new Date(v)
  return isNaN(d.getTime()) ? v : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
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

function initials(name: string) {
  if (!name) return "?"
  const p = name.trim().split(/\s+/)
  return p.length >= 2 ? (p[0]![0]! + p[p.length - 1]![0]!).toUpperCase() : name.slice(0, 2).toUpperCase()
}

export default function EditPunchApplicationApprover({ isApprovalPermission: _ignored = false }: Props) {
  const [activeTab, setActiveTab]         = useState<EditPunchTabKey>("pending")
  const [records, setRecords]             = useState<EditPunchRecord[]>([])
  const [loading, setLoading]             = useState(false)
  const [refreshing, setRefreshing]       = useState(false)
  const [page, setPage]                   = useState(1)
  const [totalCount, setTotalCount]       = useState(0)
  const [loadingMore, setLoadingMore]     = useState(false)
  const [search, setSearch]               = useState("")

  const [popupOpen, setPopupOpen]         = useState(false)
  const [selectedId, setSelectedId]       = useState<string | null>(null)

  const [selectMode, setSelectMode]       = useState(false)
  const [selected, setSelected]           = useState<Set<string>>(new Set())

  const [rejectSheet, setRejectSheet]     = useState<{ record: EditPunchRecord } | null>(null)
  const [rejectReason, setRejectReason]   = useState("")
  const sheetAnim                         = useRef(new Animated.Value(400)).current

  const [toast, setToast]                 = useState<{ msg: string; type: "success" | "error" } | null>(null)
  const toastAnim                         = useRef(new Animated.Value(0)).current
  const toastTimer                        = useRef<ReturnType<typeof setTimeout> | null>(null)

  const LIMIT      = 20
  const employeeId = useAppSelector(s => s.role.employeeId) ?? ""
  const tenantCode = useAppSelector(s => s.role.org) ?? ""
  const perms      = useScreenPermissions("applicationApprover", "editPunchApplication")
  const canApprove = !!perms?.approve
  const canReject  = !!perms?.reject

  const isPending = activeTab === "pending" || activeTab === "all"

  const collectionName = useMemo(() => {
    if (activeTab === "approved" || activeTab === "rejected" || activeTab === "cancelled")
      return "editPunchApplicationTransaction"
    return "editPunchApplication"
  }, [activeTab])

  function buildData(tab: EditPunchTabKey) {
    const d: any[] = [
      { field: "tenantCode", value: tenantCode, operator: "eq" },
      { field: "createdOn",  value: "",         operator: "desc" },
    ]
    if ((tab === "pending" || tab === "all") && employeeId)
      d.push({ field: "approverID", value: employeeId, operator: "eq" })
    if (tab === "failed" && employeeId) {
      d.push({ field: "workflowState", value: "FAILED", operator: "like" })
      d.push({ field: "approverID", value: employeeId, operator: "eq" })
    }
    if (tab === "approved" && employeeId) {
      d.push({ field: "approvedBy",    value: employeeId,  operator: "eq" })
      d.push({ field: "workflowState", value: "APPROVED",  operator: "eq" })
    }
    if (tab === "rejected" && employeeId) {
      d.push({ field: "rejectedBy",    value: employeeId,  operator: "eq" })
      d.push({ field: "workflowState", value: "REJECTED",  operator: "eq" })
    }
    if (tab === "cancelled" && employeeId) {
      d.push({ field: "cancelledBy",   value: employeeId,              operator: "eq" })
      d.push({ field: "workflowState", value: ["CANCELLED", "CANCEL"], operator: "in" })
    }
    return d
  }

  const { refetch: fetchList } = useGetRequest<any[]>({
    url: `${collectionName}/search?offset=${(page - 1) * LIMIT}&limit=${LIMIT}`,
    method: "POST",
    data: buildData(activeTab),
    onSuccess: (d: any) => {
      const rows: EditPunchRecord[] = (Array.isArray(d) ? d : [])
        .filter((i: any) => i && typeof i === "object" && Object.keys(i).length > 0)
        .map((i: any) => ({
          _id:              i._id              || "",
          employeeID:       i.employeeID       || "",
          employeeName:     i.employeeName     || "",
          punchedTime:      i.punchedTime      || "",
          transactionTime:  i.transactionTime  || "",
          inOut:            i.inOut            || "",
          typeOfMovement:   i.typeOfMovement   || "",
          attendanceDate:   i.attendanceDate   || "",
          newAttendanceDate: i.newAttendanceDate || "",
          remarks:          i.remarks          || "",
          workflowState:    i.workflowState    || "",
          status:           i.status || i.workflowState || "INITIATED",
        }))
      setRecords(prev => page === 1 ? rows : [...prev, ...rows])
      setLoading(false)
      setRefreshing(false)
      setLoadingMore(false)
    },
    onError: () => { setLoading(false); setRefreshing(false); setLoadingMore(false) },
  })

  const { refetch: fetchCount } = useGetRequest<any>({
    url: `${collectionName}/count`,
    method: "POST",
    data: buildData(activeTab),
    onSuccess: (d: any) => setTotalCount(typeof d === "number" ? d : 0),
    onError: () => {},
  })

  const reload = useCallback((resetPage = true) => {
    if (resetPage) { setPage(1); setRecords([]) }
    setLoading(true)
    fetchList()
    fetchCount()
  }, [fetchList, fetchCount])

  useEffect(() => { reload() }, [activeTab, employeeId])
  useEffect(() => { if (page > 1) { setLoadingMore(true); fetchList() } }, [page])

  function showToast(msg: string, type: "success" | "error" = "success") {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ msg, type })
    Animated.timing(toastAnim, { toValue: 1, duration: 250, useNativeDriver: true }).start()
    toastTimer.current = setTimeout(() => {
      Animated.timing(toastAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => setToast(null))
    }, 3000)
  }

  function openRejectSheet(record: EditPunchRecord) {
    setRejectSheet({ record })
    setRejectReason("")
    sheetAnim.setValue(400)
    Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
  }

  function closeRejectSheet() {
    Animated.timing(sheetAnim, { toValue: 400, duration: 250, useNativeDriver: true }).start(() => {
      setRejectSheet(null)
      setRejectReason("")
    })
  }

  function toggleSelect(id: string) {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function exitSelect() {
    setSelectMode(false)
    setSelected(new Set())
  }

  const hasMore = records.length < totalCount

  function renderCard({ item }: { item: EditPunchRecord }) {
    const isSelected = selected.has(item._id)
    const name = item.employeeName || "Unknown"
    const ini  = initials(name)
    const state = item.workflowState?.toLowerCase() || ""
    const isApproved = state.includes("approved")
    const isRejected = state.includes("rejected")
    const inOutLabel = item.inOut === "I" ? "Check In" : item.inOut === "O" ? "Check Out" : item.inOut || null

    return (
      <Pressable
        onPress={() => {
          if (selectMode) { toggleSelect(item._id); return }
          setSelectedId(item._id)
          setPopupOpen(true)
        }}
        onLongPress={() => { if (!selectMode) { setSelectMode(true); setSelected(new Set([item._id])) } }}
        style={({ pressed }) => ({
          marginHorizontal: 16, marginBottom: 10,
          backgroundColor: '#fff',
          borderWidth: isSelected ? 1.5 : 1,
          borderColor: isSelected ? '#1f6b3f' : '#e7eaf0',
          borderRadius: 14,
          shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.06, shadowRadius: 4, elevation: pressed ? 3 : 1,
          opacity: pressed ? 0.97 : 1,
        })}
      >
        {/* top row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, paddingBottom: 12, gap: 10 }}>
          {selectMode && (
            <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: isSelected ? '#1f6b3f' : '#c9d0dc', backgroundColor: isSelected ? '#1f6b3f' : '#fff', alignItems: 'center', justifyContent: 'center' }}>
              {isSelected && <Ionicons name="checkmark" size={12} color="#fff" />}
            </View>
          )}

          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#e8f3ec', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#1f6b3f' }}>{ini}</Text>
          </View>

          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#1b2333' }} numberOfLines={1}>{name}</Text>
            <Text style={{ fontSize: 12, color: '#1f6b3f', marginTop: 1 }} numberOfLines={1}>
              Edit Punch{inOutLabel ? ` · ${inOutLabel}` : ''}{item.employeeID ? ` · ID ${item.employeeID}` : ''}
            </Text>
          </View>

          {!isPending ? (
            <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, backgroundColor: isApproved ? '#e8f3ec' : isRejected ? '#fdecec' : '#f1f5f9' }}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: isApproved ? '#1f6b3f' : isRejected ? '#c53030' : '#64748b' }}>
                {isApproved ? 'Approved' : isRejected ? 'Rejected' : item.workflowState}
              </Text>
            </View>
          ) : (
            <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, backgroundColor: '#fdf3e1' }}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: '#c2600f' }}>Pending</Text>
            </View>
          )}
        </View>

        {/* facts grid */}
        <View style={{ marginHorizontal: 14, marginBottom: 10, flexDirection: 'row', backgroundColor: '#f3f5f9', borderRadius: 10, overflow: 'hidden' }}>
          {[
            { label: 'DATE',     value: fmtShortDate(item.attendanceDate) },
            { label: 'NEW DATE', value: fmtShortDate(item.newAttendanceDate || item.attendanceDate) },
            { label: 'TIME',     value: fmtTime(item.punchedTime || item.transactionTime) },
          ].map((f, i) => (
            <View key={f.label} style={{ flex: 1, paddingVertical: 10, paddingHorizontal: 10, borderRightWidth: i < 2 ? 1 : 0, borderRightColor: '#e7eaf0' }}>
              <Text style={{ fontSize: 10, fontWeight: '600', letterSpacing: 0.6, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 3 }}>{f.label}</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#1b2333' }} numberOfLines={1}>{f.value}</Text>
            </View>
          ))}
        </View>

        {/* remarks + details */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 2, paddingBottom: isPending && !selectMode ? 2 : 14, gap: 6 }}>
          <Text style={{ fontSize: 15, color: '#b3bacb', lineHeight: 17 }}>"</Text>
          <Text style={{ flex: 1, fontSize: 12, color: '#7a8499' }} numberOfLines={2}>
            {item.remarks || '[No remarks]'}
          </Text>
          <Pressable onPress={() => { setSelectedId(item._id); setPopupOpen(true) }} hitSlop={8}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: '#1b2333' }}>Details ›</Text>
          </Pressable>
        </View>

        {/* action buttons */}
        {isPending && !selectMode && (
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingBottom: 14, paddingTop: 8 }}>
            <Pressable
              onPress={() => openRejectSheet(item)}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderColor: '#f1c0c0', borderRadius: 10, paddingVertical: 11, backgroundColor: '#fff' }}
            >
              <Ionicons name="close" size={14} color="#c53030" />
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#c53030' }}>Reject</Text>
            </Pressable>
            <Pressable
              onPress={() => { setSelectedId(item._id); setPopupOpen(true) }}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#1f6b3f', borderRadius: 10, paddingVertical: 11 }}
            >
              <Ionicons name="checkmark" size={14} color="#fff" />
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#fff' }}>Approve</Text>
            </Pressable>
          </View>
        )}
      </Pressable>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#f3f5f9' }}>
      {/* subtitle + select button */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}>
        <Text style={{ flex: 1, fontSize: 13, color: '#7a8499' }}>
          {totalCount > 0 ? `${totalCount} waiting for you` : 'All caught up'}
        </Text>
        {isPending && totalCount > 0 && (
          <Pressable
            onPress={() => { if (selectMode) exitSelect(); else setSelectMode(true) }}
            style={{ paddingHorizontal: 13, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: selectMode ? '#14213a' : '#c9d0dc', backgroundColor: selectMode ? '#14213a' : 'transparent' }}
          >
            <Text style={{ fontSize: 12, fontWeight: '600', color: selectMode ? '#fff' : '#14213a' }}>
              {selectMode ? 'Cancel' : 'Select'}
            </Text>
          </Pressable>
        )}
      </View>

      {/* search */}
      <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e7eaf0', borderRadius: 12, paddingHorizontal: 14, height: 44 }}>
          <Ionicons name="search-outline" size={16} color="#7a8499" />
          <TextInput
            style={{ flex: 1, fontSize: 14, color: '#1b2333', paddingVertical: 0 }}
            placeholder="Search by name or ID…"
            placeholderTextColor="#a3abbb"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            autoCorrect={false}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color="#c9d0dc" />
            </Pressable>
          )}
        </View>
      </View>

      {/* segmented tabs */}
      <View style={{ marginHorizontal: 16, marginBottom: 14, flexDirection: 'row', backgroundColor: '#e9ecf2', borderRadius: 12, padding: 4, gap: 2 }}>
        {TABS.map(t => {
          const active = t.key === activeTab
          return (
            <Pressable
              key={t.key}
              onPress={() => { setActiveTab(t.key); setPage(1); setRecords([]) }}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 4, borderRadius: 9, backgroundColor: active ? '#fff' : 'transparent', shadowColor: active ? '#14213a' : 'transparent', shadowOffset: { width: 0, height: 1 }, shadowOpacity: active ? 0.08 : 0, shadowRadius: 2, elevation: active ? 1 : 0 }}
            >
              <Text style={{ fontSize: 13, fontWeight: active ? '700' : '500', color: active ? '#1b2333' : '#7a8499' }}>{t.label}</Text>
            </Pressable>
          )
        })}
      </View>

      {/* list */}
      <FlatList
        data={records}
        keyExtractor={i => i._id}
        renderItem={renderCard}
        contentContainerStyle={{ paddingBottom: 100, paddingTop: 4 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); reload() }}
            tintColor="#3b82f6"
          />
        }
        onEndReached={() => { if (hasMore && !loadingMore) setPage(p => p + 1) }}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          loading ? null : (
            <View style={{ alignItems: "center", paddingTop: 80 }}>
              <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: "#e9ecf2", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
                <Ionicons name="checkmark-done-outline" size={32} color="#94a3b8" />
              </View>
              <Text style={{ fontSize: 16, fontWeight: "700", color: "#334155" }}>All caught up</Text>
              <Text style={{ fontSize: 13, color: "#94a3b8", marginTop: 6 }}>No edit punch applications here</Text>
            </View>
          )
        }
        ListFooterComponent={loadingMore ? (
          <View style={{ padding: 16, alignItems: "center" }}>
            <Text style={{ fontSize: 12, color: "#94a3b8" }}>Loading more…</Text>
          </View>
        ) : null}
      />

      {/* bulk bar */}
      {selectMode && (
        <SafeAreaView edges={["bottom"]} style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e7eaf0', shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 8 }}>
            <Pressable
              disabled={selected.size === 0}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderColor: '#f1c0c0', borderRadius: 10, paddingVertical: 13, opacity: selected.size === 0 ? 0.45 : 1 }}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#c53030' }}>{selected.size > 0 ? `Reject ${selected.size}` : 'Reject'}</Text>
            </Pressable>
            <Pressable
              disabled={selected.size === 0}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#1f6b3f', borderRadius: 10, paddingVertical: 13, opacity: selected.size === 0 ? 0.45 : 1 }}
            >
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>{selected.size > 0 ? `Approve ${selected.size}` : 'Approve'}</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      )}

      {/* reject sheet */}
      <Modal visible={!!rejectSheet} transparent animationType="none" onRequestClose={closeRejectSheet}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(20,33,58,0.5)' }} onPress={closeRejectSheet}>
            <Animated.View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, transform: [{ translateY: sheetAnim }] }}>
              <Pressable onPress={e => e.stopPropagation()}>
                <View style={{ padding: 20, paddingBottom: Platform.OS === 'ios' ? 32 : 20 }}>
                  <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: '#e2e8f0', alignSelf: 'center', marginBottom: 16 }} />
                  <Text style={{ fontSize: 17, fontWeight: '700', color: '#1b2333', marginBottom: 4 }}>
                    Reject {rejectSheet?.record.employeeName}'s request?
                  </Text>
                  <Text style={{ fontSize: 13, color: '#7a8499', marginBottom: 14 }}>
                    Edit Punch · {fmtDate(rejectSheet?.record.attendanceDate ?? "")} · {fmtTime(rejectSheet?.record.punchedTime ?? "")}
                  </Text>
                  <TextInput
                    value={rejectReason}
                    onChangeText={setRejectReason}
                    placeholder="Reason for rejecting (shared with the employee)"
                    placeholderTextColor="#a3abbb"
                    multiline numberOfLines={4} textAlignVertical="top"
                    style={{ borderWidth: 1, borderColor: '#e7eaf0', borderRadius: 10, padding: 12, fontSize: 13, color: '#1b2333', minHeight: 84, backgroundColor: '#f3f5f9' }}
                  />
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                    <Pressable onPress={closeRejectSheet} style={{ flex: 1, alignItems: 'center', paddingVertical: 13, borderRadius: 10, backgroundColor: '#f3f5f9' }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: '#1b2333' }}>Cancel</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => { if (rejectSheet) { setSelectedId(rejectSheet.record._id); setPopupOpen(true); closeRejectSheet() } }}
                      style={{ flex: 1, alignItems: 'center', paddingVertical: 13, borderRadius: 10, backgroundColor: '#c53030' }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>Reject</Text>
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            </Animated.View>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* toast */}
      {toast && (
        <Animated.View style={{ position: 'absolute', bottom: 96, alignSelf: 'center', backgroundColor: '#14213a', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, opacity: toastAnim, transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }], zIndex: 40 }}>
          <Text style={{ fontSize: 13, color: '#fff' }}>{toast.msg}</Text>
        </Animated.View>
      )}

      {/* detail / approval popup */}
      <EditPunchRequestsPopup
        isOpen={popupOpen}
        onClose={() => { setPopupOpen(false); setSelectedId(null) }}
        selectedRequestId={selectedId}
        userMode="approver"
        sourceCollectionName={collectionName}
        onActionSuccess={() => { reload(); showToast("Action completed successfully") }}
      />
    </View>
  )
}
