import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useByteToBase64 } from "@/hooks/api/file-handle/useByteToBase64"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { formatDateTime } from "@/utils/time/time-control"
import { Ionicons } from "@expo/vector-icons"
import { Image, Linking } from "react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"

// ─── types ────────────────────────────────────────────────────────────────────
interface PunchRequest {
  id: string
  employeeID: string
  uploadedBy: string
  fromDate?: string
  toDate?: string
  lastDayOfWork?: string
  noOfDays?: number | string
  DOBOfChild?: string
  AdoptionPlacementDate?: string
  leaveTitle?: string
  typeOfAbsence?: string
  leaves?: Array<{ date: string; leaveCode: string; duration: string }>
  documents?: Array<{ fileName?: string; fileSize?: number; fileType?: string; filePath?: string }>
  remarks: string
  status: "pending" | "approved" | "rejected" | "validated" | "failed"
  submittedAt?: Date
  uploadTime?: string
  workflowState?: string
  appliedDate?: string
  organizationCode: string
  tenantCode: string
  comment?: string
  createdOn?: string
  workflowName?: string
  stateEvent?: string
  isDeleted?: boolean
  tenantId?: string
  approverID?: string
  leaveCode?: string
}

interface PunchRequestsPopupProps {
  isOpen: boolean
  onClose: () => void
  initialSelectedRequest?: PunchRequest | null
  selectedRequestId?: string | null
  isSelfPermission?: boolean
  isAllPermission?: boolean
  userMode?: "user" | "approver"
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

// ─── colours ──────────────────────────────────────────────────────────────────
const C = {
  navy:      '#14213a',
  navyLight: '#2a3a5c',
  green:     '#1f6b3f',
  greenSoft: '#e8f3ec',
  red:       '#c53030',
  redSoft:   '#fdecec',
  redLine:   '#f1c0c0',
  amber:     '#d97706',
  amberSoft: '#fdf3e1',
  text:      '#1b2333',
  muted:     '#7a8499',
  line:      '#e7eaf0',
  bg:        '#f3f5f9',
  blue:      '#8fb8ff',
}

// ─── helpers ──────────────────────────────────────────────────────────────────
function initials(name: string) {
  if (!name) return '?'
  // numeric-only → it's an employee ID, not a name
  if (/^\d+$/.test(name.trim())) return name.trim().slice(-2)
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

function fmtShortDate(v?: string) {
  if (!v) return '—'
  try {
    if (/^\d{2}-\d{2}-\d{4}$/.test(v)) {
      const [dd, mm, yyyy] = v.split('-').map(Number)
      return new Date(yyyy!, mm! - 1, dd!).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    }
    return new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  } catch { return v }
}

function fmtDate(v?: string) {
  if (!v) return '—'
  try {
    if (/^\d{2}-\d{2}-\d{4}$/.test(v)) {
      const [dd, mm, yyyy] = v.split('-').map(Number)
      return new Date(yyyy!, mm! - 1, dd!).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    }
    return new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  } catch { return v }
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
    return fmtDate(v)
  } catch { return v }
}

function safeParseDate(dateStr?: string): Date | undefined {
  if (!dateStr) return undefined
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return new Date(dateStr + 'T00:00:00Z')
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(dateStr)) return new Date(dateStr + 'Z')
  const d = new Date(dateStr)
  return isNaN(d.getTime()) ? undefined : d
}

function mapBackendToPunchRequest(item: any): PunchRequest {
  return {
    id: item._id,
    uploadedBy: item.uploadedBy || '',
    employeeID: item.employeeID || '',
    fromDate: item.fromDate || '',
    toDate: item.toDate || '',
    lastDayOfWork: item.lastDayOfWork || '',
    noOfDays: item.noOfDays,
    DOBOfChild: item.DOBOfChild || '',
    AdoptionPlacementDate: item.AdoptionPlacementDate || '',
    leaveTitle: item.leaveTitle || '',
    typeOfAbsence: item.typeOfAbsence || '',
    leaves: Array.isArray(item.leaves) ? item.leaves : [],
    documents: Array.isArray(item.documents) ? item.documents : [],
    remarks: item.remarks || '',
    status: item.workflowState?.toLowerCase().includes('approved') ? 'approved'
      : item.workflowState?.toLowerCase().includes('rejected') ? 'rejected'
      : item.workflowState?.toLowerCase().includes('validated') ? 'validated'
      : item.workflowState?.toLowerCase().includes('failed') ? 'failed'
      : 'pending',
    submittedAt: safeParseDate(item.createdOn),
    uploadTime: item.uploadTime,
    workflowState: item.workflowState,
    appliedDate: item.appliedDate,
    organizationCode: item.organizationCode || '',
    tenantCode: item.tenantCode || '',
    comment: item.comment || '',
    createdOn: item.createdOn,
    workflowName: item.workflowName,
    stateEvent: item.stateEvent,
    isDeleted: item.isDeleted,
    tenantId: item.tenantId,
    approverID: item.approverID || item.approvedBy || item.rejectedBy || item.cancelledBy || '',
    leaveCode: item.leaveCode || '',
  }
}

function guessMime(nameOrPath?: string, fallback?: string) {
  const lower = (nameOrPath || '').toLowerCase()
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.pdf')) return 'application/pdf'
  return fallback || 'application/octet-stream'
}

// ─── status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ state }: { state?: string }) {
  const s = (state || '').toLowerCase()
  const isApproved = s.includes('approved')
  const isRejected = s.includes('rejected') || s.includes('failed')
  const bg    = isApproved ? C.greenSoft : isRejected ? C.redSoft : C.amberSoft
  const color = isApproved ? C.green     : isRejected ? C.red     : C.amber
  const label = isApproved ? 'Approved'  : isRejected ? 'Rejected' : 'Pending'
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: bg }}>
      <Text style={{ fontSize: 11, fontWeight: '600', color }}>{label}</Text>
    </View>
  )
}

// ─── success screen ───────────────────────────────────────────────────────────
function SuccessScreen({ action, request, onClose, pulseAnim }: {
  action: 'approve' | 'reject' | 'cancel'
  request: PunchRequest | null
  onClose: () => void
  pulseAnim: Animated.Value
}) {
  const isApprove = action === 'approve'
  const isReject  = action === 'reject'
  const iconBg    = isApprove ? '#16a34a' : isReject ? '#dc2626' : '#475569'
  const orbBg     = isApprove ? '#bbf7d0'  : isReject ? '#fecaca' : '#e2e8f0'
  const title     = isApprove ? 'Request Approved' : isReject ? 'Request Rejected' : 'Request Cancelled'
  const subtitle  = isApprove
    ? 'The special leave request has been approved successfully.'
    : isReject
    ? 'The special leave request has been rejected.'
    : 'The special leave request has been cancelled.'
  const rippleScale   = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.28] })
  const rippleOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.03] })

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#f8fafc' }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingHorizontal: 24, paddingVertical: 48, alignItems: 'center' }}>
            <Animated.View pointerEvents="none" style={{
              position: 'absolute', width: 220, height: 220, borderRadius: 110,
              backgroundColor: orbBg, top: '18%', alignSelf: 'center',
              opacity: rippleOpacity, transform: [{ scale: rippleScale }],
            }} />
            <View style={{
              width: 110, height: 110, borderRadius: 55, backgroundColor: iconBg,
              alignItems: 'center', justifyContent: 'center', marginBottom: 24,
              shadowColor: iconBg, shadowOpacity: 0.25, shadowRadius: 18,
              shadowOffset: { width: 0, height: 10 }, elevation: 6,
            }}>
              <Animated.View pointerEvents="none" style={{
                position: 'absolute', width: 152, height: 152, borderRadius: 76,
                backgroundColor: orbBg, opacity: rippleOpacity, transform: [{ scale: rippleScale }],
              }} />
              <Ionicons name={isApprove ? 'checkmark' : 'close'} size={44} color="#fff" />
            </View>
            <Text style={{ fontSize: 24, fontWeight: '800', color: '#0f172a', textAlign: 'center', marginBottom: 10 }}>{title}</Text>
            <Text style={{ fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 20, paddingHorizontal: 16, marginBottom: 28 }}>{subtitle}</Text>
            {request && (
              <View style={{
                width: '100%', borderRadius: 20, borderWidth: 1, borderColor: '#dbeafe',
                backgroundColor: '#fff', padding: 16,
                shadowColor: '#0f172a', shadowOpacity: 0.05, shadowRadius: 10,
                shadowOffset: { width: 0, height: 6 }, elevation: 2, marginBottom: 28,
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' }}>
                  <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#dbeafe', alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
                    <Ionicons name="document-text-outline" size={16} color="#2563eb" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.4 }}>Employee ID</Text>
                    <Text style={{ marginTop: 2, fontSize: 14, fontWeight: '800', color: '#0f172a' }}>{request.employeeID || '—'}</Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, gap: 14 }}>
                  {[
                    { label: 'Leave Title', value: request.leaveTitle || '—' },
                    { label: 'From Date',   value: fmtDate(request.fromDate) },
                    { label: 'To Date',     value: fmtDate(request.toDate) },
                    { label: 'Status',      value: isApprove ? 'Approved' : isReject ? 'Rejected' : 'Cancelled' },
                  ].map(({ label, value }) => (
                    <View key={label} style={{ width: '45%' }}>
                      <Text style={{ fontSize: 11, color: '#94a3b8', marginBottom: 4 }}>{label}</Text>
                      <Text style={{
                        fontSize: 13, fontWeight: '700',
                        color: label === 'Status'
                          ? (isApprove ? '#16a34a' : isReject ? '#dc2626' : '#475569')
                          : '#0f172a',
                      }}>{value}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
            <TouchableOpacity
              onPress={onClose}
              style={{ height: 48, borderRadius: 12, backgroundColor: C.navy, width: '100%', alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>Close</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </Modal>
  )
}

// ─── main component ───────────────────────────────────────────────────────────
export default function SpecialLeaveRequestsPopup({
  isOpen,
  onClose,
  initialSelectedRequest,
  selectedRequestId,
  isSelfPermission = false,
  isAllPermission = false,
  userMode = 'user',
  sourceCollectionName,
  onActionSuccess,
}: PunchRequestsPopupProps) {
  const [selectedRequest, setSelectedRequest] = useState<PunchRequest | null>(initialSelectedRequest || null)
  const [punchRequests, setPunchRequests]     = useState<PunchRequest[]>([])
  const [comment, setComment]                 = useState('')
  const [commentError, setCommentError]       = useState('')
  const [submitLoading, setSubmitLoading]     = useState(false)
  const [submitError, setSubmitError]         = useState('')
  const [submitSuccess, setSubmitSuccess]     = useState<'approve' | 'reject' | 'cancel' | null>(null)
  const pendingActionRef = useRef<'approve' | 'reject' | null>(null)
  const [docPreviewIdx, setDocPreviewIdx]     = useState<number | null>(null)
  const [docPreviewUrl, setDocPreviewUrl]     = useState('')
  const pulseAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (!submitSuccess) return
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]))
    loop.start()
    return () => loop.stop()
  }, [submitSuccess])

  const { fetchByteArray, loading: docLoading, error: docError } = useByteToBase64()
  const { loading: permsLoading } = useRolePermissions()
  const applierPerms  = useScreenPermissions('applicationApplier', 'specialLeave')
  const approverPerms = useScreenPermissions('applicationApprover', 'specialLeave')
  const activePerms   = userMode === 'approver' ? approverPerms : applierPerms
  const canApprove    = !permsLoading && !!activePerms?.approve
  const canReject     = !permsLoading && !!activePerms?.reject
  const canCancel     = !permsLoading && !!activePerms?.cancel

  const resetPopupState = () => {
    setSelectedRequest(initialSelectedRequest || null)
    setPunchRequests([])
    setComment('')
    setCommentError('')
    setSubmitLoading(false)
    setSubmitError('')
    setSubmitSuccess(null)
    setDocPreviewIdx(null)
    setDocPreviewUrl('')
  }

  useEffect(() => { if (!isOpen) resetPopupState() }, [isOpen])

  const collectionName = useMemo(() => {
    if (sourceCollectionName) return sourceCollectionName
    const wf = selectedRequest?.workflowState?.toUpperCase()
    if (userMode === 'approver' && (wf?.includes('APPROVED') || wf?.includes('REJECTED') || wf?.includes('CANCELLED')))
      return 'specialLeaveApplicationTransaction'
    return 'specialLeaveApplication'
  }, [selectedRequest?.workflowState, userMode, sourceCollectionName])

  const buildRequestData = useMemo(() => {
    const d: any[] = []
    if (selectedRequestId) d.push({ field: '_id', operator: 'eq', value: selectedRequestId })
    return d
  }, [selectedRequestId])

  const { data: attendanceResponse, loading: isLoading, refetch: fetchAttendance } = useGetRequest<any>({
    url: `${collectionName}/search`,
    method: 'POST',
    data: buildRequestData,
    enabled: Boolean(selectedRequestId),
    onSuccess: () => {},
    onError: () => {},
  })

  const { post: postAction } = usePostRequest<any>({
    url: collectionName,
    onSuccess: () => {
      fetchAttendance()
      onActionSuccess?.()
      setSubmitSuccess(pendingActionRef.current ?? 'approve')
      setSubmitLoading(false)
      setComment('')
      setCommentError('')
      setSubmitError('')
    },
    onError: () => {
      setSubmitLoading(false)
      setSubmitError('Failed to update request. Please try again.')
    },
  })

  useEffect(() => { if (selectedRequestId) fetchAttendance() }, [selectedRequestId])

  useEffect(() => {
    if (attendanceResponse && Array.isArray(attendanceResponse)) {
      const mapped = attendanceResponse.map(mapBackendToPunchRequest)
      setPunchRequests(mapped)
      if (selectedRequestId) {
        const found = mapped.find((r: PunchRequest) => r.id === selectedRequestId)
        if (found) setSelectedRequest(found)
      } else if (initialSelectedRequest) {
        setSelectedRequest(initialSelectedRequest)
      }
    }
  }, [attendanceResponse, selectedRequestId, initialSelectedRequest])

  useEffect(() => {
    if (selectedRequestId && punchRequests.length > 0) {
      const found = punchRequests.find(r => r.id === selectedRequestId)
      if (found) setSelectedRequest(found)
    }
  }, [selectedRequestId, punchRequests])

  useEffect(() => { setSelectedRequest(initialSelectedRequest || null) }, [initialSelectedRequest])

  const wfState     = selectedRequest?.workflowState?.toUpperCase() || ''
  const isProcessed = ['APPROVED', 'REJECTED', 'CANCELLED', 'FAILED'].some(s => wfState.includes(s))
  const showActions = collectionName !== 'specialLeaveApplicationTransaction'
    && !isProcessed && (canApprove || canReject || canCancel)

  const handleDecide = (action: 'approve' | 'reject') => {
    if (action === 'reject' && !comment.trim()) {
      setCommentError('Please add a comment before rejecting.')
      return
    }
    if (!selectedRequest) return
    pendingActionRef.current = action
    setSubmitLoading(true)
    setSubmitError('')

    const stateEvent = action === 'reject' ? 'REJECT' : 'NEXT'
    const pad  = (n: number) => (n < 10 ? `0${n}` : `${n}`)
    const ist  = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
    const now  = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.${pad(ist.getMilliseconds())}+05:30`
    const time = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}`

    const data: any = {
      _id: selectedRequest.id,
      tenantCode: selectedRequest.tenantCode || '',
      workflowName: selectedRequest.workflowName || 'Special Leave Application',
      stateEvent,
      leaveCode: selectedRequest.leaveCode,
      leaveTitle: selectedRequest.leaveTitle,
      typeOfAbsence: selectedRequest.typeOfAbsence,
      organizationCode: selectedRequest.organizationCode || '',
      isDeleted: selectedRequest.isDeleted || false,
      employeeID: selectedRequest.employeeID,
      fromDate: selectedRequest.fromDate,
      toDate: selectedRequest.toDate,
      lastDayOfWork: selectedRequest.lastDayOfWork,
      noOfDays: selectedRequest.noOfDays,
      DOBOfChild: selectedRequest.DOBOfChild,
      AdoptionPlacementDate: selectedRequest.AdoptionPlacementDate,
      leaves: selectedRequest.leaves,
      appliedDate: selectedRequest.appliedDate,
      uploadTime: selectedRequest.uploadTime || time,
      uploadedBy: selectedRequest.uploadedBy || 'user',
      createdOn: selectedRequest.createdOn || now,
      workflowState: selectedRequest.workflowState,
      remarks: selectedRequest.remarks,
      action,
      comment: comment.trim(),
      approverID: selectedRequest.approverID || '',
    }
    const appId = selectedRequest.approverID || ''
    if (action === 'approve' && appId) data.approvedBy = appId
    if (action === 'reject'  && appId) data.rejectedBy = appId

    postAction({ tenant: selectedRequest.tenantCode || '', action: 'insert', id: selectedRequest.id, event: 'application', collectionName, data })
  }

  // ── success screen ──────────────────────────────────────────────────────────
  if (submitSuccess) {
    return (
      <SuccessScreen
        action={submitSuccess}
        request={selectedRequest}
        onClose={onClose}
        pulseAnim={pulseAnim}
      />
    )
  }

  // ── derive display values ───────────────────────────────────────────────────
  const req   = selectedRequest
  const name  = req?.uploadedBy || req?.employeeID || 'Employee'
  const ini   = initials(name)
  const title = req?.leaveTitle || req?.leaveCode || 'Special Leave'
  const sub   = req?.typeOfAbsence || req?.leaveCode || ''
  const days  = req?.noOfDays != null ? String(req.noOfDays) : '—'
  const from  = fmtShortDate(req?.fromDate)
  const to    = fmtShortDate(req?.toDate)
  const applied = timeAgo(req?.appliedDate || req?.createdOn)

  // context rows — existing fields mapped to "Before you decide" layout
  const contextRows = [
    req?.fromDate && req?.toDate && { label: 'Period',          value: `${fmtDate(req.fromDate)} – ${fmtDate(req.toDate)}` },
    req?.noOfDays != null        && { label: 'No. of days',     value: days },
    req?.appliedDate             && { label: 'Applied',         value: fmtDate(req.appliedDate) },
    req?.uploadTime              && { label: 'Upload time',     value: formatDateTime(req.uploadTime) },
    req?.lastDayOfWork           && { label: 'Last day of work',value: fmtDate(req.lastDayOfWork) },
    req?.DOBOfChild              && { label: 'DOB of child',    value: fmtDate(req.DOBOfChild) },
    req?.AdoptionPlacementDate   && { label: 'Adoption date',   value: fmtDate(req.AdoptionPlacementDate) },
    req?.comment                 && { label: 'Comment',         value: req.comment },
  ].filter(Boolean) as { label: string; value: string }[]

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>

        {/* ── navy header ── */}
        <View style={{ backgroundColor: C.navy, paddingHorizontal: 16, paddingTop: Platform.OS === 'ios' ? 54 : 20, paddingBottom: 48 }}>
          {/* top bar */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 17, fontWeight: '700', color: '#fff' }}>Review request</Text>
              {req && (
                <Text style={{ fontSize: 11, color: '#aab4c8', marginTop: 1 }} numberOfLines={1}>
                  {req.id ? `#${req.id.slice(0, 8)} · ` : ''}Applied {applied}
                </Text>
              )}
            </View>
          </View>

          {/* employee info */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 }}>
            <View style={{
              width: 42, height: 42, borderRadius: 21,
              backgroundColor: C.greenSoft,
              borderWidth: 2, borderColor: 'rgba(255,255,255,0.15)',
              alignItems: 'center', justifyContent: 'center',
            }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: C.green }}>{ini}</Text>
            </View>
            <View>
              <Text style={{ fontSize: 16, fontWeight: '700', color: '#fff' }}>{name}</Text>
              <Text style={{ fontSize: 11, color: '#aab4c8', marginTop: 1 }}>
                ID {req?.employeeID || '—'}
              </Text>
              {!!sub && (
                <Text style={{ fontSize: 11, color: C.blue, marginTop: 2 }}>{sub}</Text>
              )}
            </View>
          </View>
        </View>

        {/* ── scrollable content (overlaps header by 40 px) ── */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: showActions ? 100 : 32 }}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ paddingHorizontal: 16, marginTop: -38 }}>

            {isLoading && !req ? (
              <View style={{ paddingTop: 60, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={C.navy} />
                <Text style={{ marginTop: 10, fontSize: 13, color: C.muted }}>Loading request…</Text>
              </View>
            ) : req ? (
              <>
                {/* ── summary card ── */}
                <View style={{
                  backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line,
                  shadowColor: C.navy, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 1,
                  padding: 16, marginBottom: 20,
                }}>
                  {/* title row */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: C.greenSoft, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Ionicons name="calendar-outline" size={19} color={C.green} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: C.text }} numberOfLines={1}>{title}</Text>
                      {!!sub && <Text style={{ fontSize: 12, color: C.muted, marginTop: 2 }} numberOfLines={1}>{sub}</Text>}
                    </View>
                    <StatusBadge state={req.workflowState} />
                  </View>

                  {/* from / to / total */}
                  <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.line, marginTop: 14, paddingTop: 12 }}>
                    {[
                      { label: 'From',  value: from },
                      { label: 'To',    value: to   },
                      { label: 'Total', value: days !== '—' ? `${days} day${days === '1' ? '' : 's'}` : '—' },
                    ].map((f, i) => (
                      <View key={f.label} style={{ flex: 1, paddingRight: i < 2 ? 12 : 0 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: C.text }}>{f.value}</Text>
                        <Text style={{ fontSize: 11, color: '#3b5bdb', fontWeight: '600', marginTop: 2 }}>{f.label}</Text>
                      </View>
                    ))}
                  </View>

                  {/* reason */}
                  {!!req.remarks && (
                    <View style={{ backgroundColor: C.bg, borderRadius: 10, padding: 10, marginTop: 12 }}>
                      <Text style={{ fontSize: 11, color: C.muted, marginBottom: 3 }}>Reason</Text>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: C.text }}>{req.remarks}</Text>
                    </View>
                  )}
                </View>

                {/* ── before you decide ── */}
                {contextRows.length > 0 && (
                  <>
                    <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, color: C.muted, textTransform: 'uppercase', marginBottom: 10, marginLeft: 2 }}>
                      Before you decide
                    </Text>
                    <View style={{
                      backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line,
                      shadowColor: C.navy, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 1,
                      marginBottom: 20, overflow: 'hidden',
                    }}>
                      {contextRows.map((row, i) => (
                        <View key={row.label} style={{
                          flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                          paddingHorizontal: 16, paddingVertical: 13,
                          borderBottomWidth: i < contextRows.length - 1 ? 1 : 0,
                          borderBottomColor: C.line,
                        }}>
                          <Text style={{ fontSize: 13, color: C.muted }}>{row.label}</Text>
                          <Text style={{ fontSize: 13, fontWeight: '600', color: C.text, textAlign: 'right', maxWidth: '55%' }}>
                            {row.value}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </>
                )}

                {/* ── leaves table ── */}
                {Array.isArray(req.leaves) && req.leaves.length > 0 && (
                  <>
                    <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, color: C.muted, textTransform: 'uppercase', marginBottom: 10, marginLeft: 2 }}>
                      Leave breakdown
                    </Text>
                    <View style={{
                      backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line,
                      marginBottom: 20, overflow: 'hidden',
                    }}>
                      <View style={{ flexDirection: 'row', backgroundColor: C.bg, paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>
                        {['Date', 'Leave Code', 'Duration'].map(h => (
                          <Text key={h} style={{ flex: 1, fontSize: 11, fontWeight: '600', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.4 }}>{h}</Text>
                        ))}
                      </View>
                      {req.leaves.map((l, idx) => (
                        <View key={idx} style={{
                          flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 10,
                          borderBottomWidth: idx < req.leaves!.length - 1 ? 1 : 0, borderBottomColor: C.line,
                        }}>
                          <Text style={{ flex: 1, fontSize: 13, color: C.text }}>{fmtDate(l.date)}</Text>
                          <Text style={{ flex: 1, fontSize: 13, color: C.text }}>{l.leaveCode}</Text>
                          <Text style={{ flex: 1, fontSize: 13, color: C.green, fontWeight: '600' }}>{l.duration}</Text>
                        </View>
                      ))}
                    </View>
                  </>
                )}

                {/* ── documents ── */}
                {Array.isArray(req.documents) && req.documents.length > 0 && (
                  <>
                    <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, color: C.muted, textTransform: 'uppercase', marginBottom: 10, marginLeft: 2 }}>
                      Documents
                    </Text>
                    <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, marginBottom: 20, overflow: 'hidden' }}>
                      {req.documents.map((d, idx) => {
                        const serverPath = d.filePath || ''
                        const mime       = d.fileType || guessMime(d.fileName || d.filePath)
                        const isImage    = (mime || '').startsWith('image/')
                        return (
                          <View key={idx} style={{ borderBottomWidth: idx < req.documents!.length - 1 ? 1 : 0, borderBottomColor: C.line }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 }}>
                              <View style={{ flex: 1, marginRight: 10 }}>
                                <Text style={{ fontSize: 13, fontWeight: '600', color: C.text }} numberOfLines={1}>
                                  {d.fileName || 'Document'}
                                </Text>
                                {!!d.fileSize && (
                                  <Text style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                                    {Math.round((d.fileSize || 0) / 1024)} KB
                                  </Text>
                                )}
                              </View>
                              <View style={{ flexDirection: 'row', gap: 8 }}>
                                {serverPath && (
                                  <TouchableOpacity
                                    onPress={async () => {
                                      if (docPreviewIdx === idx) { setDocPreviewIdx(null); setDocPreviewUrl(''); return }
                                      setDocPreviewIdx(idx); setDocPreviewUrl('')
                                      const res: any = await fetchByteArray(serverPath, mime || 'application/octet-stream')
                                      if (res?.success && res.objectUrl) setDocPreviewUrl(res.objectUrl)
                                    }}
                                    style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#bfdbfe', backgroundColor: '#eff6ff' }}
                                  >
                                    <Text style={{ fontSize: 12, fontWeight: '500', color: '#2563eb' }}>
                                      {docPreviewIdx === idx ? 'Hide' : 'Preview'}
                                    </Text>
                                  </TouchableOpacity>
                                )}
                                {serverPath && (
                                  <TouchableOpacity
                                    onPress={() => Linking.openURL(serverPath)}
                                    style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: C.line, backgroundColor: '#fff' }}
                                  >
                                    <Text style={{ fontSize: 12, fontWeight: '500', color: C.text }}>Download</Text>
                                  </TouchableOpacity>
                                )}
                              </View>
                            </View>
                            {docPreviewIdx === idx && (
                              <View style={{ marginHorizontal: 14, marginBottom: 12, borderRadius: 10, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg, overflow: 'hidden', minHeight: 80 }}>
                                {docLoading ? (
                                  <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 24 }}>
                                    <ActivityIndicator size="small" color={C.muted} />
                                    <Text style={{ marginTop: 8, fontSize: 12, color: C.muted }}>Loading preview…</Text>
                                  </View>
                                ) : docPreviewUrl && isImage ? (
                                  <Image source={{ uri: docPreviewUrl }} style={{ width: '100%', height: 200 }} resizeMode="contain" />
                                ) : docPreviewUrl ? (
                                  <View style={{ alignItems: 'center', paddingVertical: 24, paddingHorizontal: 16 }}>
                                    <Text style={{ fontSize: 13, color: C.muted, textAlign: 'center', marginBottom: 12 }}>Preview not available for this file type.</Text>
                                    <TouchableOpacity onPress={() => Linking.openURL(docPreviewUrl)} style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, backgroundColor: '#2563eb' }}>
                                      <Text style={{ color: '#fff', fontSize: 13, fontWeight: '600' }}>Open File</Text>
                                    </TouchableOpacity>
                                  </View>
                                ) : (
                                  <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 24 }}>
                                    <Text style={{ fontSize: 13, color: C.muted }}>No preview available</Text>
                                  </View>
                                )}
                              </View>
                            )}
                          </View>
                        )
                      })}
                    </View>
                  </>
                )}

                {/* ── auto status ── */}
                {collectionName === 'specialLeaveApplication' && (
                  <View style={{ backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 16, marginBottom: 20 }}>
                    <AutoStatusUpdate
                      fileId={req.id || ''}
                      onContinue={() => { onActionSuccess?.(); onClose() }}
                      onClose={onClose}
                    />
                  </View>
                )}

                {/* ── comment ── */}
                {showActions && (
                  <>
                    <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, color: C.muted, textTransform: 'uppercase', marginBottom: 10, marginLeft: 2 }}>
                      Comment
                    </Text>
                    <TextInput
                      value={comment}
                      onChangeText={v => { setComment(v); if (v.trim()) setCommentError('') }}
                      placeholder="Add a comment (required to reject)"
                      placeholderTextColor="#a3abbb"
                      multiline numberOfLines={4}
                      textAlignVertical="top"
                      style={{
                        borderWidth: 1,
                        borderColor: commentError ? C.red : C.line,
                        borderRadius: 12,
                        padding: 14,
                        fontSize: 13,
                        color: C.text,
                        minHeight: 76,
                        backgroundColor: commentError ? '#fffafa' : '#fff',
                        marginBottom: commentError ? 6 : 0,
                      }}
                    />
                    {!!commentError && (
                      <Text style={{ fontSize: 12, color: C.red, marginTop: 6 }}>{commentError}</Text>
                    )}
                    {!!submitError && (
                      <Text style={{ fontSize: 12, color: C.red, marginTop: 8, textAlign: 'center' }}>{submitError}</Text>
                    )}
                  </>
                )}
              </>
            ) : (
              <View style={{ paddingTop: 80, alignItems: 'center' }}>
                <Ionicons name="document-outline" size={48} color={C.line} />
                <Text style={{ marginTop: 12, fontSize: 14, fontWeight: '600', color: C.muted }}>No request selected</Text>
              </View>
            )}
          </View>
        </ScrollView>

        {/* ── fixed action bar ── */}
        {showActions && (
          <View style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            flexDirection: 'row', gap: 10,
            paddingHorizontal: 16, paddingTop: 12,
            paddingBottom: Platform.OS === 'ios' ? 28 : 16,
            backgroundColor: '#fff',
            borderTopWidth: 1, borderTopColor: C.line,
            shadowColor: '#000', shadowOffset: { width: 0, height: -2 },
            shadowOpacity: 0.07, shadowRadius: 6, elevation: 8,
          }}>
            {canReject && (
              <TouchableOpacity
                onPress={() => handleDecide('reject')}
                disabled={submitLoading}
                activeOpacity={0.75}
                style={{
                  flex: 1, alignItems: 'center', justifyContent: 'center',
                  paddingVertical: 14, borderRadius: 12,
                  borderWidth: 1.5, borderColor: C.redLine,
                  backgroundColor: '#fff',
                  opacity: submitLoading ? 0.5 : 1,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '600', color: C.red }}>Reject</Text>
              </TouchableOpacity>
            )}
            {canApprove && (
              <TouchableOpacity
                onPress={() => handleDecide('approve')}
                disabled={submitLoading}
                activeOpacity={0.75}
                style={{
                  flex: 1, alignItems: 'center', justifyContent: 'center',
                  paddingVertical: 14, borderRadius: 12,
                  backgroundColor: C.green,
                  opacity: submitLoading ? 0.5 : 1,
                }}
              >
                {submitLoading
                  ? <ActivityIndicator size="small" color="#fff" />
                  : <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>Approve</Text>
                }
              </TouchableOpacity>
            )}
          </View>
        )}

      </View>
    </Modal>
  )
}
