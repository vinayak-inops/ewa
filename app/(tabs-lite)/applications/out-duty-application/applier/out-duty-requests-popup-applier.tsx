import OutDutySubmitSuccess from "../_components/out-duty-submit-success"
import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { formatDateTimeIST } from "@/utils/time/time-control"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useState } from "react"
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"

/* ── Types ── */

export interface OutDutyRequest {
  _id: string
  employeeID: string
  uploadedBy?: string
  outDutyType?: string
  fromDate?: string
  toDate?: string
  fromDuration?: string
  toDuration?: string
  noOfDays?: number
  noOfHours?: number
  Reason?: string
  OutDutyAddress?: string
  remarks?: string
  workflowState?: string
  appliedDate?: string
  organizationCode: string
  tenantCode: string
  comment?: string
  createdOn?: string
  workflowName?: string
  stateEvent?: string
  isDeleted?: boolean
  approverID?: string
  approverName?: string
  approverPhone?: string
}

export interface OutDutyRequestsApplierProps {
  isOpen: boolean
  onClose: () => void
  initialSelectedRequest?: OutDutyRequest | null
  selectedRequestId?: string | null
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

/* ── Helpers ── */

export function mapBackendToOutDutyRequest(item: any): OutDutyRequest {
  return {
    _id: String(item._id?.$oid ?? item._id ?? item.id ?? item.applicationId ?? ""),
    uploadedBy: item.uploadedBy || "",
    employeeID: item.employeeID || "",
    outDutyType: item.outDutyType || "",
    fromDate: item.fromDate || "",
    toDate: item.toDate || "",
    fromDuration: item.fromDuration || "",
    toDuration: item.toDuration || "",
    noOfDays: item.duration?.noOfDays,
    noOfHours: item.duration?.noOfHours,
    Reason: item.Reason || item.reason || "",
    OutDutyAddress: item.OutDutyAddress || item.outDutyAddress || "",
    remarks: item.remarks || "",
    workflowState: item.workflowState,
    appliedDate: item.appliedDate,
    organizationCode: item.organizationCode || "",
    tenantCode: item.tenantCode || "",
    comment: item.comment || "",
    createdOn: item.createdOn,
    workflowName: item.workflowName,
    stateEvent: item.stateEvent,
    isDeleted: item.isDeleted,
    approverID: item.approverID || item.approvedBy || item.rejectedBy || item.cancelledBy || "",
    approverName: item.approverName || item.managerName || "",
    approverPhone: item.approverMobile || item.approverPhone || item.approverContact || "",
  }
}

/** Accepts DD-MM-YYYY and ISO strings. */
function parseDate(v?: string): Date | null {
  if (!v) return null
  if (/^\d{2}-\d{2}-\d{4}$/.test(v)) {
    const [dd, mm, yyyy] = v.split("-").map(Number)
    return new Date(yyyy!, mm! - 1, dd)
  }
  const d = new Date(v)
  return isNaN(d.getTime()) ? null : d
}

function formatDate(v?: string) {
  const d = parseDate(v)
  if (!d) return v || "—"
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
}

function formatShortDate(v?: string) {
  const d = parseDate(v)
  if (!d) return v || "—"
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
}

function durationLabel(r: OutDutyRequest): string {
  const parts: string[] = []
  if (r.noOfDays) parts.push(`${r.noOfDays} day${r.noOfDays !== 1 ? "s" : ""}`)
  if (r.noOfHours) parts.push(`${r.noOfHours} hr${r.noOfHours !== 1 ? "s" : ""}`)
  if (parts.length) return parts.join(" ")

  // No duration object: work it out from the dates and half-day markers.
  const a = parseDate(r.fromDate)
  const b = parseDate(r.toDate || r.fromDate)
  if (a && b) {
    const n = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000) + 1
    const half = (v?: string) => (v || "").toLowerCase().includes("half")
    if (n === 1 && half(r.fromDuration) && r.fromDuration === r.toDuration) return "0.5 day"
    if (n > 0) return `${n} day${n !== 1 ? "s" : ""}`
  }
  return "—"
}

/** "First-Half" when both ends match, otherwise "First-Half – Second-Half". */
function halfLabel(r: OutDutyRequest): string {
  if (r.fromDuration && r.toDuration && r.fromDuration !== r.toDuration) return `${r.fromDuration} – ${r.toDuration}`
  return r.fromDuration || r.toDuration || ""
}

function statusConfig(ws?: string) {
  const s = (ws || "").toUpperCase()
  if (s === "APPROVED") return { bgClass: "bg-[#e8f3ec]", textClass: "text-[#1f6b3f]", label: "Approved" }
  if (s === "REJECTED") return { bgClass: "bg-[#fdecec]", textClass: "text-[#c53030]", label: "Rejected" }
  if (s === "CANCELLED" || s === "CANCEL") return { bgClass: "bg-[#f5f5f5]", textClass: "text-[#616161]", label: "Cancelled" }
  if (s === "FAILED") return { bgClass: "bg-[#fff3e0]", textClass: "text-[#e65100]", label: "Failed" }
  return { bgClass: "bg-[#fdf3e1]", textClass: "text-[#d97706]", label: "Pending" }
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-4 py-[13px] border-b border-[#e7eaf0]">
      <Text className="text-[13px] text-[#7a8499]">{label}</Text>
      <Text className="text-[13px] font-semibold text-[#1b2333] text-right flex-1">{value}</Text>
    </View>
  )
}

/* ── Main component ── */

export default function OutDutyRequestsPopupApplier({
  isOpen,
  onClose,
  initialSelectedRequest,
  selectedRequestId,
  sourceCollectionName,
  onActionSuccess,
}: OutDutyRequestsApplierProps) {
  const insets = useSafeAreaInsets()
  const [fetchedRequest, setFetchedRequest] = useState<OutDutyRequest | null>(initialSelectedRequest || null)
  // Always have something to show: the record fetched by _id if it matches, else the card's own data.
  const selectedRequest: OutDutyRequest | null =
    fetchedRequest && (!selectedRequestId || fetchedRequest._id === selectedRequestId)
      ? fetchedRequest
      : initialSelectedRequest && (!selectedRequestId || initialSelectedRequest._id === selectedRequestId)
        ? initialSelectedRequest
        : null

  const [statusComment, setStatusComment] = useState("")
  const [statusLoading, setStatusLoading] = useState(false)
  const [statusError, setStatusError]     = useState("")
  const [submitSuccess, setSubmitSuccess] = useState(false)
  const [cancelSheetVisible, setCancelSheetVisible] = useState(false)
  const [commentError, setCommentError]   = useState(false)

  const { loading: permsLoading } = useRolePermissions()
  const applierPerms = useScreenPermissions("applicationApplier", "outDuty")
  const canCancel    = !permsLoading && !!applierPerms?.cancel

  const resetPopupState = () => {
    setFetchedRequest(initialSelectedRequest || null)
    setStatusComment("")
    setStatusLoading(false)
    setStatusError("")
    setSubmitSuccess(false)
    setCancelSheetVisible(false)
    setCommentError(false)
  }
  useEffect(() => { if (!isOpen) resetPopupState() }, [isOpen])

  // Seed from the card only when a different request is opened; depending on the object itself
  // would overwrite the record fetched by _id on every parent re-render.
  useEffect(() => {
    setFetchedRequest((prev) => (prev && prev._id === initialSelectedRequest?._id ? prev : initialSelectedRequest || null))
  }, [initialSelectedRequest?._id])

  const collectionName = useMemo(() => sourceCollectionName || "outDutyApplication", [sourceCollectionName])

  const buildRequestData = useMemo(() => {
    const d: any[] = []
    if (selectedRequestId) d.push({ field: "_id", operator: "eq", value: selectedRequestId })
    return d
  }, [selectedRequestId])

  const { data: res, loading: isLoading, refetch } = useGetRequest<any>({
    url: `${collectionName}/search`,
    method: "POST",
    data: buildRequestData,
    enabled: Boolean(selectedRequestId),
    onError: () => {},
  })

  useEffect(() => { if (selectedRequestId) refetch() }, [selectedRequestId])

  useEffect(() => {
    const list = Array.isArray(res) ? res : res?.data
    if (Array.isArray(list) && selectedRequestId) {
      const found = list.map(mapBackendToOutDutyRequest).find((r) => r._id === selectedRequestId)
      if (found) setFetchedRequest(found)
    }
  }, [res, selectedRequestId])

  const { post: postAction } = usePostRequest<any>({
    url: collectionName,
    onSuccess: () => {
      refetch()
      onActionSuccess?.()
      setSubmitSuccess(true)
      setStatusLoading(false)
      setStatusComment("")
      setStatusError("")
    },
    onError: () => {
      setStatusLoading(false)
      setStatusError("Failed to cancel request. Please try again.")
    },
  })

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

    postAction({
      tenant: selectedRequest?.tenantCode || "",
      action: "insert",
      id: selectedRequest?._id,
      event: "application",
      collectionName,
      data: {
        _id: selectedRequest?._id,
        tenantCode: selectedRequest?.tenantCode || "",
        workflowName: selectedRequest?.workflowName || "outDuty Application",
        stateEvent: "CANCEL",
        organizationCode: selectedRequest?.organizationCode || "",
        isDeleted: selectedRequest?.isDeleted || false,
        employeeID: selectedRequest?.employeeID,
        outDutyType: selectedRequest?.outDutyType,
        fromDate: selectedRequest?.fromDate,
        toDate: selectedRequest?.toDate,
        fromDuration: selectedRequest?.fromDuration,
        toDuration: selectedRequest?.toDuration,
        duration: { noOfDays: selectedRequest?.noOfDays ?? 0, noOfHours: selectedRequest?.noOfHours ?? 0 },
        Reason: selectedRequest?.Reason,
        OutDutyAddress: selectedRequest?.OutDutyAddress,
        remarks: selectedRequest?.remarks,
        appliedDate: selectedRequest?.appliedDate,
        uploadedBy: selectedRequest?.uploadedBy || "user",
        createdOn: selectedRequest?.createdOn || createdOn,
        workflowState: selectedRequest?.workflowState,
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
      { label: "Request ID", value: selectedRequest?._id || "—" },
      { label: "Type",       value: "Out Duty" },
      { label: "Dates",      value: `${formatShortDate(selectedRequest?.fromDate)} – ${formatShortDate(selectedRequest?.toDate)}` },
    ]
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <OutDutySubmitSuccess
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
  const period = selectedRequest?.fromDate && selectedRequest?.toDate
    ? `${formatShortDate(selectedRequest.fromDate)} – ${formatShortDate(selectedRequest.toDate)}`
    : selectedRequest?.fromDate ? formatDate(selectedRequest.fromDate) : "—"
  const headerDate = selectedRequest?.createdOn || selectedRequest?.appliedDate

  const detailRows: [string, string | undefined][] = selectedRequest ? [
    ["Reason", selectedRequest.Reason],
    ["Address", selectedRequest.OutDutyAddress],
    ["Applied on", selectedRequest.createdOn
      ? formatDateTimeIST(selectedRequest.createdOn)
      : selectedRequest.appliedDate ? formatDate(selectedRequest.appliedDate) : ""],
    ["Duration", halfLabel(selectedRequest)],
    ["Type", selectedRequest.outDutyType ? selectedRequest.outDutyType.charAt(0).toUpperCase() + selectedRequest.outDutyType.slice(1) : ""],
    ["Employee ID", selectedRequest.employeeID],
    ["Approver", selectedRequest.approverName || selectedRequest.approverID],
    ["Remarks", selectedRequest.remarks],
    ["Comment", selectedRequest.comment],
  ] : []
  const shownRows = detailRows.filter(([, v]) => !!v) as [string, string][]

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
              {!!(selectedRequest?._id || selectedRequestId) && (
                <Text className="text-[11px] text-[#7fa6ff] mt-0.5" numberOfLines={1}>
                  {selectedRequest?._id || selectedRequestId}
                </Text>
              )}
              {!!selectedRequest && (
                <Text className="text-[11px] text-[#aab4c8] mt-0.5" numberOfLines={1}>
                  {["Out duty", selectedRequest.employeeID, headerDate ? `Applied ${formatShortDate(headerDate)}` : ""].filter(Boolean).join(" · ")}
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
                  <View className="w-10 h-10 rounded-[10px] bg-[#e8edf8] items-center justify-center flex-shrink-0">
                    <Ionicons name="briefcase-outline" size={19} color="#1a3a8f" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">Out duty</Text>
                    <Text className="text-xs text-[#7a8499] mt-0.5" numberOfLines={1}>
                      {[selectedRequest.OutDutyAddress, halfLabel(selectedRequest)].filter(Boolean).join(" · ") || period}
                    </Text>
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
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{durationLabel(selectedRequest)}</Text>
                  </View>
                </View>
              </View>

              {/* Status timeline (live, from AutoStatusUpdate) */}
              <View className="bg-white rounded-[14px] border border-[#e7eaf0] px-4 py-2 mb-5">
                <AutoStatusUpdate
                  fileId={selectedRequest._id}
                  onContinue={() => { onActionSuccess?.(); onClose() }}
                  onClose={onClose}
                />
              </View>

              {/* Details */}
              {shownRows.length > 0 && (
                <>
                  <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-[10px]">Details</Text>
                  <View className="bg-white rounded-[14px] border border-[#e7eaf0] px-4 mb-5">
                    {shownRows.map(([l, v]) => <DetailRow key={l} label={l} value={v} />)}
                  </View>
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
                  Your out duty request for {period} will be withdrawn. You can apply again later.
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
