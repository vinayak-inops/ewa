import PunchSubmitSuccess from "../_components/punch-submit-success"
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

export interface PunchRequest {
  id: string
  employeeID: string
  uploadedBy: string
  attendanceDate?: string
  punchedTime?: string
  transactionTime?: string
  inOut?: string
  typeOfMovement?: string
  remarks: string
  workflowState?: string
  appliedDate?: string
  uploadTime?: string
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

interface Props {
  isOpen: boolean
  onClose: () => void
  initialSelectedRequest?: PunchRequest | null
  selectedRequestId?: string | null
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

/* ── Helpers ── */

export function mapBackendToPunchRequest(item: any): PunchRequest {
  return {
    id: String(item._id?.$oid ?? item._id ?? item.id ?? item.applicationId ?? ""),
    uploadedBy: item.uploadedBy || "",
    employeeID: item.employeeID || "",
    attendanceDate: item.attendanceDate || "",
    punchedTime: item.punchedTime || "",
    transactionTime: item.transactionTime || "",
    inOut: item.inOut || "",
    typeOfMovement: item.typeOfMovement || "",
    remarks: item.remarks || item.Remarks || "",
    workflowState: item.workflowState,
    appliedDate: item.appliedDate,
    uploadTime: item.uploadTime,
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

function fmtDate(v?: string) {
  if (!v) return "—"
  try {
    const d = new Date(v)
    return isNaN(d.getTime()) ? v : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  } catch { return v }
}

function fmtShort(v?: string) {
  if (!v) return "—"
  try {
    const d = new Date(v)
    return isNaN(d.getTime()) ? v : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
  } catch { return v }
}

function fmtTime(v?: string) {
  if (!v) return "—"
  if (v.includes("T")) {
    const timePart = v.split("T")[1]?.split("+")[0]?.split(".")[0] || ""
    const parts = timePart.split(":")
    if (parts.length >= 2) {
      const h = parseInt(parts[0]!, 10)
      const m = parts[1]!.padStart(2, "0")
      const ampm = h >= 12 ? "PM" : "AM"
      const h12 = h % 12 || 12
      return `${String(h12).padStart(2, "0")}:${m} ${ampm}`
    }
  }
  const d = new Date(v)
  if (!isNaN(d.getTime())) return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
  return /^\d{1,2}:\d{2}/.test(v) ? v.slice(0, 5) : v
}

/** inOut may arrive as "I"/"O" or "In"/"Out". */
function inOutKind(v?: string): "in" | "out" | null {
  const s = (v || "").trim().toLowerCase()
  if (s === "i" || s === "in") return "in"
  if (s === "o" || s === "out") return "out"
  return null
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

export default function PunchRequestsPopupApplier({
  isOpen, onClose, initialSelectedRequest, selectedRequestId,
  sourceCollectionName, onActionSuccess,
}: Props) {
  const insets = useSafeAreaInsets()
  console.log("[punch popup] render", { isOpen, selectedRequestId, hasInitial: !!initialSelectedRequest })
  const [fetchedRequest, setFetchedRequest] = useState<PunchRequest | null>(initialSelectedRequest || null)
  // Always have something to show: the record fetched by _id if it matches, else the card's own data.
  const selectedRequest: PunchRequest | null =
    fetchedRequest && (!selectedRequestId || fetchedRequest.id === selectedRequestId)
      ? fetchedRequest
      : initialSelectedRequest && (!selectedRequestId || initialSelectedRequest.id === selectedRequestId)
        ? initialSelectedRequest
        : null

  const [statusComment, setStatusComment]   = useState("")
  const [statusLoading, setStatusLoading]   = useState(false)
  const [statusError, setStatusError]       = useState("")
  const [submitSuccess, setSubmitSuccess]   = useState(false)
  const [cancelSheetVisible, setCancelSheetVisible] = useState(false)
  const [commentError, setCommentError]     = useState(false)

  const { loading: permsLoading } = useRolePermissions()
  const applierPerms = useScreenPermissions("applicationApplier", "punch")
  const canCancel = !permsLoading && !!applierPerms?.cancel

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
    setFetchedRequest((prev) => (prev && prev.id === initialSelectedRequest?.id ? prev : initialSelectedRequest || null))
  }, [initialSelectedRequest?.id])

  const collectionName = useMemo(() => sourceCollectionName || "forgotPunchApplication", [sourceCollectionName])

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
      const found = list.map(mapBackendToPunchRequest).find((r) => r.id === selectedRequestId)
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
  const isPending = !isProcessed

  const handleCancel = () => {
    if (!statusComment.trim()) { setCommentError(true); return }
    setStatusLoading(true)
    setStatusError("")
    setCommentError(false)

    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOnIST = `${ist.getFullYear()}-${pad(ist.getMonth() + 1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.${String(ist.getMilliseconds()).padStart(3, "0")}+05:30`
    const approverId = selectedRequest?.approverID || ""

    postAction({
      tenant: selectedRequest?.tenantCode || "",
      action: "insert",
      id: selectedRequest?.id,
      event: "application",
      collectionName,
      data: {
        _id: selectedRequest?.id,
        tenantCode: selectedRequest?.tenantCode || "",
        workflowName: selectedRequest?.workflowName || "forgotPunch Application",
        stateEvent: "CANCEL",
        organizationCode: selectedRequest?.organizationCode || "",
        isDeleted: selectedRequest?.isDeleted || false,
        employeeID: selectedRequest?.employeeID,
        attendanceDate: selectedRequest?.attendanceDate,
        appliedDate: selectedRequest?.appliedDate,
        punchedTime: selectedRequest?.punchedTime,
        transactionTime: selectedRequest?.transactionTime,
        uploadTime: selectedRequest?.uploadTime,
        inOut: selectedRequest?.inOut,
        typeOfMovement: selectedRequest?.typeOfMovement,
        uploadedBy: selectedRequest?.uploadedBy || "user",
        createdOn: selectedRequest?.createdOn || createdOnIST,
        workflowState: selectedRequest?.workflowState,
        remarks: selectedRequest?.remarks,
        action: "cancel",
        comment: statusComment,
        approverID: approverId,
        cancelledBy: approverId,
      },
    })
  }

  /* ── Cancel success screen ── */

  if (submitSuccess) {
    const kind = inOutKind(selectedRequest?.inOut)
    const inOutLabel = kind === "in" ? "In" : kind === "out" ? "Out" : "—"
    const cancelRows = [
      { label: "Type",       value: `Punch · ${inOutLabel}`,                   kind: "text"   as const },
      { label: "Date",       value: fmtDate(selectedRequest?.attendanceDate), kind: "text"   as const },
      { label: "Punch time", value: fmtTime(selectedRequest?.punchedTime),    kind: "text"   as const },
      { label: "In / Out",   value: inOutLabel,                               kind: "text"   as const },
      { label: "Status",     value: "Cancelled",                              kind: "status" as const },
    ]
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <PunchSubmitSuccess variant="cancel" rows={cancelRows} showSecondary={false} onDone={onClose} />
      </Modal>
    )
  }

  /* ── Main render ── */

  const sc = selectedRequest ? statusConfig(selectedRequest.workflowState) : null
  const kind = inOutKind(selectedRequest?.inOut)
  const punchLabel = kind === "in" ? "In punch" : kind === "out" ? "Out punch" : "Punch request"
  const inOutText = kind === "in" ? "In" : kind === "out" ? "Out" : "—"
  const dateForHeader = selectedRequest?.createdOn || selectedRequest?.appliedDate

  const detailRows: [string, string | undefined][] = selectedRequest ? [
    ["Reason", selectedRequest.remarks],
    ["Applied on", selectedRequest.createdOn
      ? formatDateTimeIST(selectedRequest.createdOn)
      : selectedRequest.appliedDate ? fmtDate(selectedRequest.appliedDate) : ""],
    ["Movement type", selectedRequest.typeOfMovement],
    ["Employee ID", selectedRequest.employeeID],
    ["Approver", selectedRequest.approverName || selectedRequest.approverID],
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
              {!!(selectedRequest?.id || selectedRequestId) && (
                <Text className="text-[11px] text-[#7fa6ff] mt-0.5" numberOfLines={1}>
                  {selectedRequest?.id || selectedRequestId}
                </Text>
              )}
              {!!selectedRequest && (
                <Text className="text-[11px] text-[#aab4c8] mt-0.5" numberOfLines={1}>
                  {["Punch application", selectedRequest.employeeID, dateForHeader ? `Applied ${fmtShort(dateForHeader)}` : ""].filter(Boolean).join(" · ")}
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
                    <Ionicons name="finger-print-outline" size={19} color="#1f6b3f" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">Punch application</Text>
                    <Text className="text-xs text-[#7a8499] mt-0.5">{punchLabel}</Text>
                  </View>
                  {sc && (
                    <View className={`rounded-[20px] px-[10px] py-1 flex-shrink-0 ${sc.bgClass}`}>
                      <Text className={`text-[11px] font-semibold ${sc.textClass}`}>{sc.label}</Text>
                    </View>
                  )}
                </View>
                <View className="flex-row border-t border-[#e7eaf0] px-4 py-3">
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">Date</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{fmtShort(selectedRequest.attendanceDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">Punch time</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{fmtTime(selectedRequest.punchedTime)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">In / Out</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{inOutText}</Text>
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
                  Your {punchLabel.toLowerCase()} request for {fmtDate(selectedRequest?.attendanceDate)} will be withdrawn. You can apply again later.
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
