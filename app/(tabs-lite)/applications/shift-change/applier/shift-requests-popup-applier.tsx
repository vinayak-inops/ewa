import AutoStatusUpdate from "@/components/ui/auto-status-update"
import ShiftSubmitSuccess from "../_components/shift-submit-success"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { formatDateTimeIST } from "@/utils/time/time-control"
import { Ionicons } from "@expo/vector-icons"
import { Linking } from "react-native"
import React, { useEffect, useMemo, useState } from "react"
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"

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
  approverName?: string
  approverPhone?: string
  updatedBy?: string
  updatedOn?: string
  isContractEmployee?: boolean
  isCompanyEmployee?: boolean
}

export interface ShiftRequestsApplierProps {
  isOpen: boolean
  onClose: () => void
  initialSelectedRequest?: ShiftRequest | null
  selectedRequestId?: string | null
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

export function mapBackendToShiftRequest(item: any): ShiftRequest {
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
    updatedBy: item.updatedBy || "",
    updatedOn: item.updatedOn || "",
    isContractEmployee: item.isContractEmployee,
    isCompanyEmployee: item.isCompanyEmployee,
    approverName: item.approverName || item.managerName || "",
    approverPhone: item.approverMobile || item.approverPhone || item.approverContact || "",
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

function parseAnyDate(value?: string): Date | null {
  if (!value) return null
  if (/^\d{2}-\d{2}-\d{4}$/.test(value)) {
    const [dd, mm, yyyy] = value.split("-").map(Number)
    return new Date(yyyy, mm - 1, dd)
  }
  const d = new Date(value)
  return isNaN(d.getTime()) ? null : d
}

function totalDays(from?: string, to?: string): string {
  const a = parseAnyDate(from)
  const b = parseAnyDate(to || from)
  if (!a || !b) return "—"
  const n = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000) + 1
  return n > 0 ? `${n} day${n !== 1 ? "s" : ""}` : "—"
}

function statusConfig(ws?: string) {
  const s = (ws || "").toUpperCase()
  if (s === "APPROVED") return { bgClass: "bg-[#e8f3ec]", textClass: "text-[#1f6b3f]", label: "Approved" }
  if (s === "REJECTED") return { bgClass: "bg-[#fdecec]", textClass: "text-[#c53030]", label: "Rejected" }
  if (s === "CANCELLED" || s === "CANCEL") return { bgClass: "bg-[#f5f5f5]", textClass: "text-[#616161]", label: "Cancelled" }
  if (s === "FAILED") return { bgClass: "bg-[#fff3e0]", textClass: "text-[#e65100]", label: "Failed" }
  return { bgClass: "bg-[#fdf3e1]", textClass: "text-[#d97706]", label: "Pending" }
}

/* ── Timeline ── */

type StepState = "done" | "current" | "upcoming" | "failed"

function TimelineStep({ state, title, sub, isLast }: { state: StepState; title: string; sub: string; isLast?: boolean }) {
  const dotBg     = state === "done" ? "#1f6b3f" : state === "failed" ? "#c53030" : "#fff"
  const dotBorder = state === "done" ? "#1f6b3f" : state === "failed" ? "#c53030" : state === "current" ? "#d97706" : "#e7eaf0"
  const lineBg    = state === "done" ? "#b9d7c4" : "#e7eaf0"
  const titleColor = state === "upcoming" ? "#7a8499" : "#1b2333"

  return (
    <View className="flex-row gap-3" style={{ paddingBottom: isLast ? 0 : 16 }}>
      <View className="items-center" style={{ width: 20 }}>
        <View className="w-5 h-5 rounded-full items-center justify-center z-10"
          style={{ backgroundColor: dotBg, borderWidth: 2, borderColor: dotBorder }}>
          {state === "done"    && <Ionicons name="checkmark" size={11} color="#fff" />}
          {state === "failed"  && <Ionicons name="close"     size={11} color="#fff" />}
          {state === "current" && <View className="w-2 h-2 rounded-full bg-[#d97706]" />}
        </View>
        {!isLast && <View style={{ flex: 1, width: 2, backgroundColor: lineBg, marginTop: 2 }} />}
      </View>
      <View className="flex-1 pb-0.5">
        <Text className="text-sm font-bold" style={{ color: titleColor }}>{title}</Text>
        <Text className="text-xs text-[#7a8499] mt-0.5">{sub}</Text>
      </View>
    </View>
  )
}

function buildTimeline(r: ShiftRequest): { state: StepState; title: string; sub: string }[] {
  const ws = (r.workflowState || "").toUpperCase()
  const submittedAt = r.createdOn || r.appliedDate
  const submittedSub = submittedAt && !isNaN(new Date(submittedAt).getTime())
    ? new Date(submittedAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
    : "—"

  if (ws === "APPROVED") return [
    { state: "done",     title: "Submitted",        sub: submittedSub },
    { state: "done",     title: "Manager approval", sub: "Approved" },
    { state: "done",     title: "Approved",          sub: "Request is confirmed" },
  ]
  if (ws === "REJECTED") return [
    { state: "done",     title: "Submitted",        sub: submittedSub },
    { state: "failed",   title: "Manager approval", sub: "Rejected" },
    { state: "failed",   title: "Closed",            sub: "Request is closed" },
  ]
  if (ws === "CANCELLED" || ws === "CANCEL") return [
    { state: "done",     title: "Submitted",        sub: submittedSub },
    { state: "failed",   title: "Cancelled",        sub: "You withdrew this request" },
  ]
  if (ws === "FAILED") return [
    { state: "done",     title: "Submitted",        sub: submittedSub },
    { state: "failed",   title: "Failed",            sub: r.comment || "Processing failed" },
  ]
  return [
    { state: "done",     title: "Submitted",        sub: submittedSub },
    { state: "current",  title: "Manager approval", sub: r.approverName || r.approverID ? `Waiting for ${r.approverName || r.approverID}` : "Waiting for approval" },
    { state: "upcoming", title: "Final status",     sub: "You will be notified" },
  ]
}

function fmtMinutes(min?: number): string {
  if (min == null || isNaN(min)) return ""
  const h = Math.floor(min / 60), m = min % 60
  return h ? `${h}h${m ? ` ${m}m` : ""}` : `${m}m`
}

function range(a?: string, b?: string): string {
  return a && b ? `${a} – ${b}` : ""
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

export default function ShiftRequestsPopupApplier({
  isOpen,
  onClose,
  initialSelectedRequest,
  selectedRequestId,
  sourceCollectionName,
  onActionSuccess,
}: ShiftRequestsApplierProps) {
  const insets = useSafeAreaInsets()
  const [fetchedRequest, setSelectedRequest] = useState<ShiftRequest | null>(initialSelectedRequest || null)
  // Always have something to show: the fetched record if it matches, else the card's own data.
  const selectedRequest: ShiftRequest | null =
    fetchedRequest && (!selectedRequestId || fetchedRequest.id === selectedRequestId)
      ? fetchedRequest
      : initialSelectedRequest && (!selectedRequestId || initialSelectedRequest.id === selectedRequestId)
        ? initialSelectedRequest
        : null
  const [punchRequests, setPunchRequests]     = useState<ShiftRequest[]>([])
  const [statusAction, setStatusAction]       = useState<"cancel" | null>(null)
  const [statusComment, setStatusComment]     = useState("")
  const [statusLoading, setStatusLoading]     = useState(false)
  const [statusError, setStatusError]         = useState("")
  const [submitSuccess, setSubmitSuccess]     = useState<"cancel" | null>(null)
  const [cancelSheetVisible, setCancelSheetVisible] = useState(false)
  const [commentError, setCommentError]       = useState(false)
  const [showAllDetails, setShowAllDetails]   = useState(false)

  const { loading: permsLoading } = useRolePermissions()
  const applierPerms = useScreenPermissions("applicationApplier", "shiftChange")
  const canCancel    = !permsLoading && !!applierPerms?.cancel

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

  const collectionName = useMemo(
    () => sourceCollectionName || "shiftChangeApplication",
    [sourceCollectionName]
  )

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
      setSubmitSuccess("cancel")
      setStatusLoading(false)
      setStatusAction(null)
      setStatusComment("")
      setStatusError("")
    },
    onError: () => {
      setStatusLoading(false)
      setStatusError("Failed to cancel request. Please try again.")
    },
  })

  useEffect(() => { if (selectedRequestId) fetchAttendance() }, [selectedRequestId])

  const { data: attendanceResponse } = useGetRequest<any>({
    url: `${collectionName}/search`,
    method: "POST",
    data: buildRequestData,
    enabled: Boolean(selectedRequestId),
    onSuccess: (data: any) => {
      const list = Array.isArray(data) ? data : data?.data
      if (Array.isArray(list)) {
        const mapped = list.map(mapBackendToShiftRequest)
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
    const list = Array.isArray(attendanceResponse) ? attendanceResponse : attendanceResponse?.data
    if (Array.isArray(list)) {
      const mapped = list.map(mapBackendToShiftRequest)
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

  // Seed from the card only when a different request is opened. Depending on the object
  // itself would overwrite the record fetched by _id on every parent re-render.
  useEffect(() => {
    setSelectedRequest((prev) => (prev && prev.id === initialSelectedRequest?.id ? prev : initialSelectedRequest || null))
  }, [initialSelectedRequest?.id])

  const ws = (selectedRequest?.workflowState || "").toUpperCase()
  const isProcessed = ws === "APPROVED" || ws === "REJECTED" || ws === "CANCELLED" || ws === "FAILED"
  const isPending   = !isProcessed

  const handleCancel = () => {
    if (!statusComment.trim()) { setCommentError(true); return }
    setStatusLoading(true)
    setStatusError("")
    setCommentError(false)

    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOn = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.000+05:30`

    setStatusAction("cancel")
    postShiftZone({
      tenant: selectedRequest?.tenantCode || "",
      action: "insert",
      id: selectedRequest?.id,
      event: "application",
      collectionName,
      data: {
        _id: selectedRequest?.id,
        tenantCode: selectedRequest?.tenantCode || "",
        workflowName: selectedRequest?.workflowName || "shiftChange Application",
        stateEvent: "CANCEL",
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
        action: "cancel",
        comment: statusComment,
        approverID: selectedRequest?.approverID || "",
        cancelledBy: selectedRequest?.approverID || "",
      },
    })
  }

  /* ── Success screen ── */

  if (submitSuccess) {
    const successRows = [
      { label: "Request ID", value: selectedRequest?.id || "—" },
      { label: "Type",       value: "Shift Change" },
      { label: "Dates",      value: selectedRequest ? `${formatShortDate(selectedRequest.fromDate)} – ${formatShortDate(selectedRequest.toDate)}` : "—" },
    ]
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <ShiftSubmitSuccess
          variant="cancel"
          rows={successRows}
          showSecondary
          onDone={onClose}
          onTrack={onClose}
        />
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

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1 bg-[#f3f5f9]">

        {/* Navy header */}
        <SafeAreaView edges={["top"]} className="bg-[#14213a]">
          <View className="flex-row items-center gap-3 px-4 pt-3 pb-2">
            <Pressable onPress={onClose} hitSlop={8} className="w-7 h-7 items-center justify-center">
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </Pressable>
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-white">Request details</Text>
              {!!(selectedRequest?.id || selectedRequestId) && (
                <Text className="text-[11px] text-[#7fa6ff] mt-0.5" numberOfLines={1}>
                  {selectedRequest?.id || selectedRequestId}
                </Text>
              )}
              {!!selectedRequest && (
                <Text className="text-[11px] text-[#aab4c8] mt-0.5" numberOfLines={1}>
                  {["Shift change", selectedRequest.employeeID, (selectedRequest.createdOn || selectedRequest.appliedDate) ? `Applied ${formatShortDate(selectedRequest.createdOn || selectedRequest.appliedDate)}` : ""].filter(Boolean).join(" · ")}
                </Text>
              )}
            </View>
          </View>
          <View className="pb-14" />
        </SafeAreaView>

        <ScrollView
          className="flex-1 -mt-10"
          contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}
          showsVerticalScrollIndicator={false}
        >
          {selectedRequest ? (
            <View className="px-4">

              {/* Summary card (overlaps the navy header) */}
              <View className="bg-white rounded-[14px] border border-[#e7eaf0] mb-5"
                style={{ shadowColor: "#14213a", shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}>
                <View className="flex-row items-start gap-3 p-4">
                  <View className="w-10 h-10 rounded-[10px] bg-[#e8f3ec] items-center justify-center flex-shrink-0">
                    <Ionicons name="calendar-outline" size={19} color="#1f6b3f" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">Shift change</Text>
                    <Text className="text-xs text-[#7a8499] mt-0.5">{[selectedRequest.shiftName, shiftTiming].filter(Boolean).join(" · ") || period}</Text>
                  </View>
                  {sc && (
                    <View className={`rounded-[20px] px-[10px] py-1 flex-shrink-0 ${sc.bgClass}`}>
                      <Text className={`text-[11px] font-semibold ${sc.textClass}`}>{sc.label}</Text>
                    </View>
                  )}
                </View>
                <View className="flex-row border-t border-[#e7eaf0] px-4 py-3">
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">From</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{formatShortDate(selectedRequest.fromDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">To</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{formatShortDate(selectedRequest.toDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">Total</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{totalDays(selectedRequest.fromDate, selectedRequest.toDate)}</Text>
                  </View>
                </View>
              </View>

              {/* Status timeline (live, from AutoStatusUpdate) */}
              <View className="bg-white rounded-[14px] border border-[#e7eaf0] px-4 py-2 mb-5">
                <AutoStatusUpdate
                  fileId={selectedRequest.id}
                  onContinue={() => { onActionSuccess?.(); onClose() }}
                  onClose={onClose}
                />
              </View>

              {/* Details section */}
              {(() => {
                const r = selectedRequest
                const sh = r.shift
                const yn = (v?: boolean) => (v === undefined ? "" : v ? "Yes" : "No")
                const section = (title: string, rows: [string, string | undefined][]) => {
                  const shown = rows.filter(([, v]) => !!v) as [string, string][]
                  if (!shown.length) return null
                  return (
                    <>
                      <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-[10px]">{title}</Text>
                      <View className="bg-white rounded-[14px] border border-[#e7eaf0] px-4 mb-5">
                        {shown.map(([l, v]) => <DetailRow key={l} label={l} value={v} />)}
                      </View>
                    </>
                  )
                }
                return (
                  <>
                    {section("Details", [
                      ["Reason", r.remarks || r.additionalRemarks],
                      ["Applied on", r.createdOn ? formatDateTimeIST(r.createdOn) : formatDDMMYYYY(r.appliedDate)],
                      ["Shift", sh?.shiftName ? `${sh.shiftName}${sh.shiftCode ? ` (${sh.shiftCode})` : ""}` : r.shiftName],
                      ["Timing", range(sh?.shiftStart || r.shiftStart, sh?.shiftEnd || r.shiftEnd)],
                      ["Lunch break", range(sh?.lunchStart || r.lunchStart, sh?.lunchEnd || r.lunchEnd)],
                      ["Duration", fmtMinutes(sh?.duration)],
                      ["Employee ID", r.employeeID],
                      ["Approver", r.approverName || r.approverID],
                      ["Comment", r.comment],
                    ])}
                  </>
                )
              })()}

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

        {/* Footer actions */}
        {selectedRequest && isPending && (
          <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0] flex-row gap-3"
            style={{ paddingBottom: insets.bottom + 12, paddingTop: 12, paddingHorizontal: 16 }}>
            {canCancel && (
              <Pressable
                onPress={() => setCancelSheetVisible(true)}
                className="flex-1 py-[14px] rounded-xl items-center border"
                style={{ borderColor: "#f1c0c0" }}
              >
                <Text className="text-sm font-semibold text-[#c53030]">Cancel request</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => { if (selectedRequest.approverPhone) Linking.openURL(`tel:${selectedRequest.approverPhone}`) }}
              disabled={!selectedRequest.approverPhone}
              className="flex-1 py-[14px] rounded-xl items-center bg-[#1f6b3f]"
              style={{ opacity: selectedRequest.approverPhone ? 1 : 0.5 }}
            >
              <Text className="text-sm font-semibold text-white">Call approver</Text>
            </Pressable>
          </View>
        )}

        {/* Cancel confirm bottom sheet */}
        {cancelSheetVisible && (
          <Pressable className="absolute inset-0 bg-black/40" onPress={() => setCancelSheetVisible(false)}>
            <View className="flex-1" />
            <Pressable onPress={() => {}}>
              <View className="bg-white rounded-tl-[18px] rounded-tr-[18px] px-4 pt-[22px]"
                style={{ paddingBottom: insets.bottom + 18 }}>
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
                {commentError  && <Text className="text-xs text-[#c53030] mb-3">Please add a reason.</Text>}
                {!!statusError && <Text className="text-xs text-[#c53030] mb-3">{statusError}</Text>}
                <View className="flex-row gap-[10px] mt-1">
                  <Pressable
                    onPress={() => { setCancelSheetVisible(false); setStatusComment(""); setCommentError(false) }}
                    className="flex-1 py-[14px] rounded-xl items-center bg-[#f3f5f9]"
                  >
                    <Text className="text-sm font-semibold text-[#1b2333]">Keep it</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => { setCancelSheetVisible(false); handleCancel() }}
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
