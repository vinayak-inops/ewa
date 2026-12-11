import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { formatDateTimeIST } from "@/utils/time/time-control"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

/* ── Types ── */

interface ShiftRequest {
  id: string
  employeeID: string
  employeeName?: string
  uploadedBy?: string
  fromDate: string
  toDate: string
  appliedDate?: string
  shiftGroupCode?: string
  isAutomatic?: boolean
  shiftName?: string
  shiftStart?: string
  shiftEnd?: string
  lunchStart?: string
  lunchEnd?: string
  remarks?: string
  additionalRemarks?: string
  shift?: {
    shiftCode?: string; shiftName?: string; shiftStart?: string; shiftEnd?: string
    firstHalfStart?: string; firstHalfEnd?: string; secondHalfStart?: string; secondHalfEnd?: string
    lunchStart?: string; lunchEnd?: string; duration?: number; crossDay?: boolean; flexible?: boolean
    flexiFullDayDuration?: number; flexiHalfDayDuration?: number
    minimumDurationForFullDay?: number; minimumDurationForHalfDay?: number
  }
  status: "pending" | "approved" | "rejected" | "validated" | "failed"
  submittedAt?: Date
  uploadTime?: string
  workflowState?: string
  organizationCode?: string
  tenantCode?: string
  comment?: string
  createdOn?: string
  workflowName?: string
  stateEvent?: string
  isDeleted?: boolean
  tenantId?: string
  approverID?: string
}

interface ShiftRequestsPopupProps {
  isOpen: boolean
  onClose: () => void
  initialSelectedRequest?: ShiftRequest | null
  selectedRequestId?: string | null
  isSelfPermission?: boolean
  isAllPermission?: boolean
  userMode?: "user" | "approver"
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

/* ── Helpers ── */

function safeParseDate(dateStr?: string): Date | undefined {
  if (!dateStr) return undefined
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return new Date(dateStr + "T00:00:00Z")
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(dateStr)) return new Date(dateStr + "Z")
  const d = new Date(dateStr)
  return isNaN(d.getTime()) ? undefined : d
}

function mapBackendToShiftRequest(item: any): ShiftRequest {
  const shiftSrc = item.shiftList || item.shift
  return {
    id: item._id,
    uploadedBy: item.createdBy || item.uploadedBy || "",
    employeeID: item.employeeID || "",
    employeeName: item.employeeName || "",
    fromDate: item.fromDate || "",
    toDate: item.toDate || "",
    appliedDate: item.appliedDate || "",
    shiftGroupCode: item.shiftGroupCode || "",
    isAutomatic: typeof item.isAutomatic === "boolean" ? item.isAutomatic : undefined,
    shiftName: shiftSrc?.shiftName || item.shiftName || "",
    shiftStart: shiftSrc?.shiftStart || item.shiftStart || "",
    shiftEnd: shiftSrc?.shiftEnd || item.shiftEnd || "",
    lunchStart: shiftSrc?.lunchStart || item.lunchStart || "",
    lunchEnd: shiftSrc?.lunchEnd || item.lunchEnd || "",
    shift: shiftSrc ? {
      shiftCode: shiftSrc.shiftCode, shiftName: shiftSrc.shiftName,
      shiftStart: shiftSrc.shiftStart, shiftEnd: shiftSrc.shiftEnd,
      firstHalfStart: shiftSrc.firstHalfStart, firstHalfEnd: shiftSrc.firstHalfEnd,
      secondHalfStart: shiftSrc.secondHalfStart, secondHalfEnd: shiftSrc.secondHalfEnd,
      lunchStart: shiftSrc.lunchStart, lunchEnd: shiftSrc.lunchEnd,
      duration: shiftSrc.duration, crossDay: shiftSrc.crossDay, flexible: shiftSrc.flexible,
      flexiFullDayDuration: shiftSrc.flexiFullDayDuration, flexiHalfDayDuration: shiftSrc.flexiHalfDayDuration,
      minimumDurationForFullDay: shiftSrc.minimumDurationForFullDay,
      minimumDurationForHalfDay: shiftSrc.minimumDurationForHalfDay,
    } : undefined,
    remarks: item.Remarks || "",
    additionalRemarks: item.remarks || "",
    status: item.workflowState?.toLowerCase() === "approved" ? "approved"
      : item.workflowState?.toLowerCase() === "rejected" ? "rejected"
      : item.workflowState?.toLowerCase() === "validated" ? "validated"
      : item.workflowState?.toLowerCase() === "failed" ? "failed"
      : "pending",
    submittedAt: safeParseDate(item.createdOn),
    uploadTime: item.uploadTime,
    workflowState: item.workflowState,
    organizationCode: item.organizationCode || "",
    tenantCode: item.tenantCode || "",
    comment: item.comment || "",
    createdOn: item.createdOn,
    workflowName: item.workflowName || "shiftChange Application",
    stateEvent: item.stateEvent,
    isDeleted: item.isDeleted,
    tenantId: item.tenantId,
    approverID: item.approverID || item.approvedBy || item.rejectedBy || item.cancelledBy || "",
  }
}

function formatDDMMYYYY(value?: string): string {
  if (!value) return "—"
  try {
    if (/^\d{2}-\d{2}-\d{4}$/.test(value)) {
      const [dd, mm, yyyy] = value.split("-").map(Number)
      return new Date(yyyy, mm - 1, dd).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    }
    return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  } catch { return value }
}

function formatShortDate(value?: string): string {
  if (!value) return "—"
  try {
    if (/^\d{2}-\d{2}-\d{4}$/.test(value)) {
      const [dd, mm, yyyy] = value.split("-").map(Number)
      return new Date(yyyy, mm - 1, dd).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
    }
    return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
  } catch { return value }
}

function formatMinutes(m?: number): string {
  if (m == null) return "—"
  const h = Math.floor(m / 60), min = m % 60
  return h > 0 ? `${h}h ${min}m` : `${min}m`
}

function statusConfig(ws?: string) {
  const s = (ws || "").toUpperCase()
  if (s === "APPROVED") return { bg: "#e8f3ec", text: "#1f6b3f", label: "Approved" }
  if (s === "REJECTED") return { bg: "#fdecec", text: "#c53030", label: "Rejected" }
  if (s === "CANCELLED" || s === "CANCEL") return { bg: "#f5f5f5", text: "#616161", label: "Cancelled" }
  if (s === "FAILED") return { bg: "#fff3e0", text: "#e65100", label: "Failed" }
  return { bg: "#fdf3e1", text: "#d97706", label: "Pending" }
}

/* ── Timeline step ── */

type StepState = "done" | "current" | "upcoming" | "failed"

function TimelineStep({ state, title, sub, isLast }: { state: StepState; title: string; sub: string; isLast?: boolean }) {
  const dotBg   = state === "done" ? "#1f6b3f" : state === "failed" ? "#c53030" : "#fff"
  const dotBorder = state === "done" ? "#1f6b3f" : state === "failed" ? "#c53030" : state === "current" ? "#d97706" : "#e7eaf0"
  const lineBg  = state === "done" ? "#b9d7c4" : "#e7eaf0"
  const titleColor = state === "upcoming" ? "#7a8499" : "#1b2333"

  return (
    <View className="flex-row gap-3" style={{ paddingBottom: isLast ? 0 : 16 }}>
      {/* Dot + connector */}
      <View className="items-center" style={{ width: 20 }}>
        <View className="w-5 h-5 rounded-full items-center justify-center z-10"
          style={{ backgroundColor: dotBg, borderWidth: 2, borderColor: dotBorder }}>
          {state === "done" && <Ionicons name="checkmark" size={11} color="#fff" />}
          {state === "failed" && <Ionicons name="close" size={11} color="#fff" />}
          {state === "current" && <View className="w-2 h-2 rounded-full bg-[#d97706]" />}
        </View>
        {!isLast && (
          <View style={{ flex: 1, width: 2, backgroundColor: lineBg, marginTop: 2 }} />
        )}
      </View>
      {/* Content */}
      <View className="flex-1 pb-0.5">
        <Text className="text-sm font-bold" style={{ color: titleColor }}>{title}</Text>
        <Text className="text-xs text-[#7a8499] mt-0.5">{sub}</Text>
      </View>
    </View>
  )
}

function buildTimeline(r: ShiftRequest): { state: StepState; title: string; sub: string }[] {
  const ws = (r.workflowState || "").toUpperCase()
  const submittedSub = r.createdOn
    ? new Date(r.createdOn).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
    : "—"

  if (ws === "APPROVED") return [
    { state: "done",    title: "Submitted",        sub: submittedSub },
    { state: "done",    title: "Manager approval", sub: "Approved" },
    { state: "done",    title: "Approved",          sub: "Request is confirmed" },
  ]
  if (ws === "REJECTED") return [
    { state: "done",    title: "Submitted",        sub: submittedSub },
    { state: "failed",  title: "Manager approval", sub: "Rejected" },
    { state: "failed",  title: "Closed",            sub: "Request is closed" },
  ]
  if (ws === "CANCELLED" || ws === "CANCEL") return [
    { state: "done",    title: "Submitted",        sub: submittedSub },
    { state: "failed",  title: "Cancelled",        sub: "You withdrew this request" },
  ]
  if (ws === "FAILED") return [
    { state: "done",    title: "Submitted",        sub: submittedSub },
    { state: "failed",  title: "Failed",            sub: "Processing failed" },
  ]
  return [
    { state: "done",    title: "Submitted",        sub: submittedSub },
    { state: "current", title: "Manager approval", sub: "Waiting for approval" },
    { state: "upcoming",title: "Final status",     sub: "You will be notified" },
  ]
}

/* ── Detail row ── */

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-4 py-[13px] border-b border-[#e7eaf0]">
      <Text className="text-[13px] text-[#7a8499]">{label}</Text>
      <Text className="text-[13px] font-semibold text-[#1b2333] text-right flex-1">{value}</Text>
    </View>
  )
}

/* ── Main component ── */

export default function ShiftRequestsPopup({
  isOpen,
  onClose,
  initialSelectedRequest,
  selectedRequestId,
  userMode = "user",
  sourceCollectionName,
  onActionSuccess,
}: ShiftRequestsPopupProps) {
  const insets = useSafeAreaInsets()
  const [selectedRequest, setSelectedRequest] = useState<ShiftRequest | null>(initialSelectedRequest || null)
  const [punchRequests, setPunchRequests]     = useState<ShiftRequest[]>([])
  const [statusAction, setStatusAction]       = useState<"cancel" | "reject" | "approve" | null>(null)
  const [statusComment, setStatusComment]     = useState("")
  const [statusLoading, setStatusLoading]     = useState(false)
  const [statusError, setStatusError]         = useState("")
  const [submitSuccess, setSubmitSuccess]     = useState<"cancel" | "reject" | "approve" | null>(null)
  const [cancelSheetVisible, setCancelSheetVisible] = useState(false)
  const [commentError, setCommentError]       = useState(false)
  const [showAllDetails, setShowAllDetails]   = useState(false)
  const pulseAnim = useRef(new Animated.Value(0)).current
  const entryAnim = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (!submitSuccess) return
    entryAnim.setValue(0)
    Animated.spring(entryAnim, { toValue: 1, useNativeDriver: true, tension: 60, friction: 7 }).start()
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]))
    loop.start()
    return () => loop.stop()
  }, [submitSuccess])

  const { loading: permsLoading } = useRolePermissions()
  const applierPerms  = useScreenPermissions("applicationApplier", "shiftChange")
  const approverPerms = useScreenPermissions("applicationApprover", "shiftChange")
  const activePerms   = userMode === "approver" ? approverPerms : applierPerms
  const canApprove    = !permsLoading && !!activePerms?.approve
  const canReject     = !permsLoading && !!activePerms?.reject
  const canCancel     = !permsLoading && !!activePerms?.cancel

  const resetPopupState = () => {
    setSelectedRequest(initialSelectedRequest || null)
    setPunchRequests([])
    setStatusAction(null)
    setStatusComment("")
    setStatusLoading(false)
    setStatusError("")
    setSubmitSuccess(null)
    setCancelSheetVisible(false)
    setCommentError(false)
    setShowAllDetails(false)
  }

  useEffect(() => { if (!isOpen) resetPopupState() }, [isOpen])

  const collectionName = useMemo(() => {
    if (sourceCollectionName) return sourceCollectionName
    const ws = selectedRequest?.workflowState?.toUpperCase()
    if (userMode === "approver") {
      if (ws === "APPROVED" || ws === "REJECTED" || ws === "CANCELLED") return "shiftChangeApplicationTransaction"
      return "shiftChangeApplication"
    }
    return "shiftChangeApplication"
  }, [selectedRequest?.workflowState, userMode, sourceCollectionName])

  const buildRequestData = useMemo(() => {
    const d: any[] = []
    if (selectedRequestId) d.push({ field: "_id", operator: "eq", value: selectedRequestId })
    return d
  }, [selectedRequestId])

  const { loading: isLoading, refetch: fetchAttendance } = useGetRequest<any>({
    url: `${collectionName}/search`,
    method: "POST",
    data: buildRequestData,
    enabled: Boolean(selectedRequestId),
    onError: () => {},
  })

  const { post: postShiftZone } = usePostRequest<any>({
    url: collectionName,
    onSuccess: () => {
      fetchAttendance()
      if (onActionSuccess) onActionSuccess()
      setSubmitSuccess(statusAction)
      setStatusLoading(false)
      setStatusAction(null)
      setStatusComment("")
      setStatusError("")
    },
    onError: () => {
      setStatusLoading(false)
      setStatusError("Failed to update request. Please try again.")
    },
  })

  useEffect(() => { if (selectedRequestId) fetchAttendance() }, [selectedRequestId])

  const { data: attendanceResponse } = useGetRequest<any>({
    url: `${collectionName}/search`,
    method: "POST",
    data: buildRequestData,
    enabled: Boolean(selectedRequestId),
    onSuccess: (data: any) => {
      if (data && Array.isArray(data)) {
        const mapped = data.map(mapBackendToShiftRequest)
        setPunchRequests(mapped)
        if (selectedRequestId) {
          const found = mapped.find((r) => r.id === selectedRequestId)
          if (found) setSelectedRequest(found)
        }
      }
    },
    onError: () => {},
  })

  useEffect(() => {
    if (attendanceResponse && Array.isArray(attendanceResponse)) {
      const mapped = attendanceResponse.map(mapBackendToShiftRequest)
      setPunchRequests(mapped)
      if (selectedRequestId) {
        const found = mapped.find((r) => r.id === selectedRequestId)
        if (found) setSelectedRequest(found)
      } else if (initialSelectedRequest) {
        setSelectedRequest(initialSelectedRequest)
      }
    }
  }, [attendanceResponse, selectedRequestId, initialSelectedRequest])

  useEffect(() => {
    if (selectedRequestId && punchRequests.length > 0) {
      const found = punchRequests.find((r) => r.id === selectedRequestId)
      if (found) setSelectedRequest(found)
    }
  }, [selectedRequestId, punchRequests])

  useEffect(() => { setSelectedRequest(initialSelectedRequest || null) }, [initialSelectedRequest])

  const ws = (selectedRequest?.workflowState || "").toUpperCase()
  const isProcessed = ws === "APPROVED" || ws === "REJECTED" || ws === "CANCELLED" || ws === "FAILED"
  const isPending   = !isProcessed

  const handleAction = (action: "approve" | "reject" | "cancel") => {
    if (action === "reject" && !statusComment.trim()) { setCommentError(true); return }
    if (action === "cancel" && !statusComment.trim()) { setCommentError(true); return }

    setStatusLoading(true)
    setStatusError("")
    setCommentError(false)

    const stateEvent = action === "reject" ? "REJECT" : action === "approve" ? "NEXT" : "CANCEL"
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOn = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.000+05:30`

    const data: any = {
      _id: selectedRequest?.id,
      tenantCode: selectedRequest?.tenantCode || "",
      workflowName: selectedRequest?.workflowName || "shiftChange Application",
      stateEvent,
      organizationCode: selectedRequest?.organizationCode || "",
      isDeleted: selectedRequest?.isDeleted || false,
      employeeID: selectedRequest?.employeeID,
      fromDate: selectedRequest?.fromDate,
      toDate: selectedRequest?.toDate,
      appliedDate: selectedRequest?.appliedDate,
      shiftGroupCode: selectedRequest?.shiftGroupCode,
      isAutomatic: selectedRequest?.isAutomatic,
      shift: selectedRequest?.shift,
      uploadedBy: selectedRequest?.uploadedBy || "user",
      createdOn: selectedRequest?.createdOn || createdOn,
      workflowState: selectedRequest?.workflowState,
      remarks: selectedRequest?.remarks,
      Remarks: selectedRequest?.remarks,
      action,
      comment: statusComment,
      approverID: selectedRequest?.approverID || "",
    }

    const approverId = selectedRequest?.approverID || ""
    if (action === "approve" && approverId) data.approvedBy = approverId
    else if (action === "reject"  && approverId) data.rejectedBy  = approverId
    else if (action === "cancel"  && approverId) data.cancelledBy = approverId

    setStatusAction(action)
    postShiftZone({ tenant: selectedRequest?.tenantCode || "", action: "insert", id: selectedRequest?.id, event: "application", collectionName, data })
  }

  /* ── Success screen ── */

  if (submitSuccess) {
    const isApprove = submitSuccess === "approve"
    const isReject  = submitSuccess === "reject"
    const title   = isApprove ? "Request Approved" : isReject ? "Request Rejected" : "Request Cancelled"
    const message = isApprove
      ? "Your shift change request has been approved successfully."
      : isReject
      ? "Your shift change request has been rejected."
      : "Your shift change request has been cancelled."
    const haloScale   = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] })
    const haloOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.08] })
    const popScale    = entryAnim.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] })
    const sc = statusConfig(isApprove ? "APPROVED" : isReject ? "REJECTED" : "CANCELLED")
    const rows = [
      { label: "Request ID", value: selectedRequest?.id || "—" },
      { label: "Type",       value: "Shift Change" },
      { label: "Dates",      value: selectedRequest ? `${formatShortDate(selectedRequest.fromDate)} – ${formatShortDate(selectedRequest.toDate)}` : "—" },
    ]

    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <View className="flex-1 bg-[#f3f5f9]">

          {/* Navy hero */}
          <View className="bg-[#14213a] items-center px-6 pb-[84px] pt-11">
            <Animated.View
              pointerEvents="none"
              style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: "rgba(31,107,63,0.25)", alignItems: "center", justifyContent: "center", marginBottom: 18, opacity: haloOpacity, transform: [{ scale: haloScale }], position: "absolute", top: 44 }}
            />
            <Animated.View style={{ transform: [{ scale: popScale }], marginBottom: 18 }}>
              <View className="w-[76px] h-[76px] rounded-full items-center justify-center" style={{ backgroundColor: "rgba(31,107,63,0.25)" }}>
                <View className="w-[54px] h-[54px] rounded-full bg-[#1f6b3f] items-center justify-center">
                  <Ionicons name={isApprove ? "checkmark" : isReject ? "close" : "close"} size={24} color="#fff" />
                </View>
              </View>
            </Animated.View>
            <Text className="text-xl font-bold text-white text-center">{title}</Text>
            <Text className="text-[13px] text-[#b7c0d1] mt-2 text-center leading-5" style={{ maxWidth: 280 }}>{message}</Text>
          </View>

          {/* Summary card overlapping hero */}
          <View className="px-4" style={{ marginTop: -56 }}>
            <View className="bg-white rounded-[14px] border border-[#e7eaf0]" style={{ shadowColor: "#14213a", shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 3 }}>
              {rows.map(({ label, value }, i) => (
                <View key={label} className={`flex-row justify-between items-center gap-4 px-4 py-[13px] ${i < rows.length - 1 ? "border-b border-[#e7eaf0]" : ""}`}>
                  <Text className="text-[13px] text-[#7a8499]">{label}</Text>
                  <Text className="text-[13px] font-semibold text-[#1b2333] text-right flex-1">{value}</Text>
                </View>
              ))}
              {/* Status row */}
              <View className="flex-row justify-between items-center gap-4 px-4 py-[13px]">
                <Text className="text-[13px] text-[#7a8499]">Status</Text>
                <View className="rounded-[20px] px-[10px] py-1" style={{ backgroundColor: sc.bg }}>
                  <Text className="text-[11px] font-semibold" style={{ color: sc.text }}>{sc.label}</Text>
                </View>
              </View>
            </View>
            <Text className="text-xs text-[#7a8499] text-center mt-4 leading-5 mx-5">
              You'll get a notification when your manager approves or rejects it.
            </Text>
          </View>

          <View className="flex-1" />

          {/* Bottom actions */}
          <View className="px-4 pt-6 gap-1.5" style={{ paddingBottom: insets.bottom + 20 }}>
            <Pressable onPress={onClose} className="bg-[#1f6b3f] rounded-xl py-[15px] items-center">
              <Text className="text-[15px] font-semibold text-white">Track request</Text>
            </Pressable>
            <Pressable onPress={onClose} className="py-3 items-center">
              <Text className="text-sm text-[#1b2333]">Back to applications</Text>
            </Pressable>
          </View>

        </View>
      </Modal>
    )
  }

  /* ── Main render ── */

  const sc = selectedRequest ? statusConfig(selectedRequest.workflowState) : null
  const timeline = selectedRequest ? buildTimeline(selectedRequest) : []
  const shiftTitle = selectedRequest?.shiftName || "Shift Change"
  const period = selectedRequest?.fromDate && selectedRequest?.toDate
    ? `${formatShortDate(selectedRequest.fromDate)} – ${formatShortDate(selectedRequest.toDate)}`
    : selectedRequest?.fromDate ? formatDDMMYYYY(selectedRequest.fromDate) : "—"
  const shiftTiming = selectedRequest?.shiftStart && selectedRequest?.shiftEnd
    ? `${selectedRequest.shiftStart} – ${selectedRequest.shiftEnd}` : null
  const initials = selectedRequest?.employeeName
    ? selectedRequest.employeeName.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()
    : selectedRequest?.employeeID?.slice(0, 2).toUpperCase() || "—"

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1">

        {/* Navy header */}
        <View className="bg-[#14213a]" style={{ paddingTop: insets.top }}>
          <View className="flex-row items-center gap-3 px-4 pt-3 pb-2">
            <Pressable
              onPress={onClose}
              hitSlop={8}
              className="w-7 h-7 items-center justify-center"
            >
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </Pressable>
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-white">
                {userMode === "approver" ? "Review request" : "Request details"}
              </Text>
              {selectedRequest?.id && (
                <Text className="text-[11px] text-[#aab4c8] mt-0.5">
                  {selectedRequest.id}{selectedRequest.createdOn ? ` · Applied ${new Date(selectedRequest.createdOn).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}` : ""}
                </Text>
              )}
            </View>
          </View>

          {/* Person row (approver mode) */}
          {userMode === "approver" && selectedRequest && (
            <View className="flex-row items-center gap-3 px-4 pb-5 mt-1">
              <View className="w-[42px] h-[42px] rounded-full bg-[#e8f3ec] items-center justify-center border-2 border-white/20">
                <Text className="text-sm font-bold text-[#1f6b3f]">{initials}</Text>
              </View>
              <View>
                <Text className="text-base font-bold text-white">{selectedRequest.employeeName || selectedRequest.employeeID}</Text>
                <Text className="text-[11px] text-[#aab4c8]">ID {selectedRequest.employeeID}</Text>
              </View>
            </View>
          )}

          {!selectedRequest || userMode !== "approver" ? <View className="pb-14" /> : null}
        </View>

        <ScrollView
          className="flex-1 bg-[#f3f5f9]"
          style={{ marginTop: -40 }}
          contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}
          showsVerticalScrollIndicator={false}
        >
          {selectedRequest ? (
            <View className="px-4 pt-4">

              {/* Summary card */}
              <View className="bg-white rounded-[14px] border border-[#e7eaf0] mb-5" style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
                <View className="flex-row items-start gap-3 p-4">
                  <View className="w-10 h-10 rounded-[10px] bg-[#e8f3ec] items-center justify-center flex-shrink-0">
                    <Ionicons name="time-outline" size={19} color="#1f6b3f" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">{shiftTitle}</Text>
                    <Text className="text-xs text-[#7a8499] mt-0.5">{period}{shiftTiming ? ` · ${shiftTiming}` : ""}</Text>
                  </View>
                  {sc && (
                    <View className="rounded-[20px] px-[10px] py-1 flex-shrink-0" style={{ backgroundColor: sc.bg }}>
                      <Text className="text-[11px] font-semibold" style={{ color: sc.text }}>{sc.label}</Text>
                    </View>
                  )}
                </View>

                {/* Dates grid */}
                <View className="flex-row border-t border-[#e7eaf0] px-4 py-3">
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">From</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{formatDDMMYYYY(selectedRequest.fromDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">To</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{formatDDMMYYYY(selectedRequest.toDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">Shift time</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{shiftTiming || "—"}</Text>
                  </View>
                </View>

              </View>

              {/* Status timeline (user) / Before you decide (approver) */}
              <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-[10px]">
                {userMode === "approver" ? "Before you decide" : "Status"}
              </Text>

              <View className="bg-white rounded-[14px] border border-[#e7eaf0] p-4 mb-5">
                {userMode === "approver" ? (
                  /* Approver context — auto status update */
                  collectionName === "shiftChangeApplication" ? (
                    <AutoStatusUpdate fileId={selectedRequest.id || ""} onContinue={() => {}} onClose={onClose} />
                  ) : (
                    <View className="items-center py-4">
                      <Text className="text-sm text-[#7a8499]">This application has already been processed.</Text>
                    </View>
                  )
                ) : (
                  /* Timeline */
                  <View>
                    {timeline.map((step, i) => (
                      <TimelineStep key={i} state={step.state} title={step.title} sub={step.sub} isLast={i === timeline.length - 1} />
                    ))}
                  </View>
                )}
              </View>

              {/* Details section */}
              <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-[10px]">Details</Text>
              <View className="bg-white rounded-[14px] border border-[#e7eaf0] px-4 mb-5">
                {/* Always visible rows */}
                {!!(selectedRequest.remarks || selectedRequest.additionalRemarks) && (
                  <DetailRow label="Reason" value={selectedRequest.remarks || selectedRequest.additionalRemarks || ""} />
                )}
                {!!selectedRequest.appliedDate && <DetailRow label="Applied on" value={formatDDMMYYYY(selectedRequest.appliedDate)} />}
                {!!selectedRequest.createdOn && <DetailRow label="Submitted" value={formatDateTimeIST(selectedRequest.createdOn)} />}

                {/* Expanded rows */}
                {showAllDetails && (
                  <>
                    {!!selectedRequest.employeeID && <DetailRow label="Employee ID" value={selectedRequest.employeeID} />}
                    {!!selectedRequest.shiftGroupCode && <DetailRow label="Shift group" value={selectedRequest.shiftGroupCode} />}
                    {!!selectedRequest.lunchStart && !!selectedRequest.lunchEnd && (
                      <DetailRow label="Lunch break" value={`${selectedRequest.lunchStart} – ${selectedRequest.lunchEnd}`} />
                    )}
                    {!!selectedRequest.comment && <DetailRow label="Comment" value={selectedRequest.comment} />}
                  </>
                )}

                {/* View more / less toggle */}
                <Pressable
                  onPress={() => setShowAllDetails(v => !v)}
                  className="flex-row items-center gap-1 py-3"
                >
                  <Text className="text-[13px] font-semibold text-[#1f6b3f]">
                    {showAllDetails ? "View less" : "View more"}
                  </Text>
                  <Ionicons name={showAllDetails ? "chevron-up" : "chevron-down"} size={14} color="#1f6b3f" />
                </Pressable>
              </View>

              {/* Approver comment */}
              {userMode === "approver" && !isProcessed && (
                <>
                  <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-[10px]">Comment</Text>
                  <TextInput
                    value={statusComment}
                    onChangeText={(t) => { setStatusComment(t); setCommentError(false) }}
                    placeholder="Add a comment (needed to reject)"
                    placeholderTextColor="#7a8499"
                    multiline
                    className="bg-white rounded-[14px] border px-[14px] py-3 text-[13px] text-[#1b2333] mb-2"
                    style={{ minHeight: 76, textAlignVertical: "top", borderColor: commentError ? "#c53030" : "#e7eaf0" }}
                  />
                  {commentError && (
                    <Text className="text-xs text-[#c53030] mb-5">Please add a comment before rejecting.</Text>
                  )}
                  {!!statusError && (
                    <Text className="text-xs text-[#c53030] mb-5">{statusError}</Text>
                  )}
                </>
              )}

            </View>
          ) : (
            <View className="items-center justify-center pt-24 px-8">
              {isLoading ? (
                <ActivityIndicator size="large" color="#1f6b3f" />
              ) : (
                <>
                  <Ionicons name="document-outline" size={48} color="#c8cdd8" />
                  <Text className="text-sm text-[#7a8499] mt-3">No request selected</Text>
                </>
              )}
            </View>
          )}
        </ScrollView>

        {/* Fixed bottom action bar */}
        {selectedRequest && (
          <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0]" style={{ paddingBottom: insets.bottom + 12, paddingTop: 12, paddingHorizontal: 16 }}>
            {userMode === "approver" && !isProcessed ? (
              <View className="flex-row gap-[10px]">
                {canReject && (
                  <Pressable
                    onPress={() => handleAction("reject")}
                    disabled={statusLoading}
                    className="flex-1 py-[14px] rounded-xl items-center border"
                    style={{ borderColor: "#f1c0c0", opacity: statusLoading ? 0.5 : 1 }}
                  >
                    {statusLoading && statusAction === "reject"
                      ? <ActivityIndicator size="small" color="#c53030" />
                      : <Text className="text-sm font-semibold text-[#c53030]">Reject</Text>
                    }
                  </Pressable>
                )}
                {canApprove && (
                  <Pressable
                    onPress={() => handleAction("approve")}
                    disabled={statusLoading}
                    className="flex-1 py-[14px] rounded-xl items-center bg-[#1f6b3f]"
                    style={{ opacity: statusLoading ? 0.5 : 1 }}
                  >
                    {statusLoading && statusAction === "approve"
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <Text className="text-sm font-semibold text-white">Approve</Text>
                    }
                  </Pressable>
                )}
              </View>
            ) : userMode === "user" && canCancel && isPending ? (
              <Pressable
                onPress={() => setCancelSheetVisible(true)}
                className="py-[14px] rounded-xl items-center border"
                style={{ borderColor: "#f1c0c0" }}
              >
                <Text className="text-sm font-semibold text-[#c53030]">Cancel request</Text>
              </Pressable>
            ) : null}
          </View>
        )}

        {/* Cancel confirm bottom sheet */}
        {cancelSheetVisible && (
          <Pressable
            className="absolute inset-0 bg-black/40"
            onPress={() => setCancelSheetVisible(false)}
          >
            <View className="flex-1" />
            <Pressable onPress={() => {}}>
              <View className="bg-white rounded-tl-[18px] rounded-tr-[18px] px-4 pt-[22px]" style={{ paddingBottom: insets.bottom + 18 }}>
                <Text className="text-[17px] font-bold text-[#1b2333]">Cancel this request?</Text>
                <Text className="text-[13px] text-[#7a8499] mt-1.5 mb-5 leading-5">
                  Your shift change request for {period} will be withdrawn. You can apply again later.
                </Text>
                <TextInput
                  value={statusComment}
                  onChangeText={(t) => { setStatusComment(t); setCommentError(false) }}
                  placeholder="Reason for cancellation"
                  placeholderTextColor="#7a8499"
                  multiline
                  className="bg-[#f3f5f9] rounded-xl px-[14px] py-3 text-[13px] text-[#1b2333] mb-2"
                  style={{ minHeight: 60, textAlignVertical: "top", borderWidth: commentError ? 1 : 0, borderColor: "#c53030" }}
                />
                {commentError && <Text className="text-xs text-[#c53030] mb-3">Please add a reason.</Text>}
                {!!statusError && <Text className="text-xs text-[#c53030] mb-3">{statusError}</Text>}
                <View className="flex-row gap-[10px] mt-1">
                  <Pressable
                    onPress={() => { setCancelSheetVisible(false); setStatusComment(""); setCommentError(false) }}
                    className="flex-1 py-[14px] rounded-xl items-center bg-[#f3f5f9]"
                  >
                    <Text className="text-sm font-semibold text-[#1b2333]">Keep it</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      if (!statusComment.trim()) { setCommentError(true); return }
                      setCancelSheetVisible(false)
                      handleAction("cancel")
                    }}
                    disabled={statusLoading}
                    className="flex-1 py-[14px] rounded-xl items-center bg-[#c53030]"
                    style={{ opacity: statusLoading ? 0.5 : 1 }}
                  >
                    {statusLoading
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <Text className="text-sm font-semibold text-white">Yes, cancel</Text>
                    }
                  </Pressable>
                </View>
              </View>
            </Pressable>
          </Pressable>
        )}

      </View>
    </Modal>
  )
}
