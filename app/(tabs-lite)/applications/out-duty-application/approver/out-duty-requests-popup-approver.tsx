import AutoStatusUpdate from "@/components/ui/auto-status-update"
import OutDutySubmitSuccess from "../_components/out-duty-submit-success"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useAppSelector } from "@/hooks/useAppSelector"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useState } from "react"
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"

/* ── Types ── */

interface OutDutyRequest {
  _id: string
  employeeID: string
  employeeName?: string
  uploadedBy?: string
  fromDate?: string
  toDate?: string
  fromDuration?: string
  toDuration?: string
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
}

export interface OutDutyRequestsApproverProps {
  isOpen: boolean
  onClose: () => void
  initialSelectedRequest?: OutDutyRequest | null
  selectedRequestId?: string | null
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

/* ── Helpers ── */

function mapBackend(item: any): OutDutyRequest {
  return {
    _id: String(item._id?.$oid ?? item._id ?? item.id ?? item.applicationId ?? ""),
    uploadedBy: item.uploadedBy || "",
    employeeID: item.employeeID || "",
    employeeName: item.employeeName || "",
    fromDate: item.fromDate || "",
    toDate: item.toDate || "",
    fromDuration: item.fromDuration || "",
    toDuration: item.toDuration || "",
    Reason: item.Reason || "",
    OutDutyAddress: item.OutDutyAddress || "",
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
  }
}

function formatDate(v?: string) {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) }
  catch { return v }
}

function formatShortDate(v?: string) {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) }
  catch { return v }
}

function statusConfig(ws?: string) {
  const s = (ws || "").toUpperCase()
  if (s === "APPROVED") return { bgClass: "bg-[#e8f3ec]", textClass: "text-[#1f6b3f]", label: "Approved" }
  if (s === "REJECTED") return { bgClass: "bg-[#fdecec]", textClass: "text-[#c53030]", label: "Rejected" }
  if (s === "CANCELLED" || s === "CANCEL") return { bgClass: "bg-[#f5f5f5]", textClass: "text-[#616161]", label: "Cancelled" }
  if (s === "FAILED") return { bgClass: "bg-[#fff3e0]", textClass: "text-[#e65100]", label: "Failed" }
  return { bgClass: "bg-[#fdf3e1]", textClass: "text-[#d97706]", label: "Pending" }
}

function appliedLabel(v?: string): string {
  if (!v) return "Applied —"
  const t = String(v).trim()
  const dmy = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})(?:[ T](\d{1,2}):(\d{2}))?/)
  const d = dmy ? new Date(+dmy[3], +dmy[2] - 1, +dmy[1], +(dmy[4] ?? 0), +(dmy[5] ?? 0)) : new Date(t)
  if (isNaN(d.getTime())) return "Applied —"
  const days = Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000))
  const when = days === 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`
  return `Applied ${d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} · ${when}`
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

export default function OutDutyRequestsPopupApprover({
  isOpen,
  onClose,
  initialSelectedRequest,
  selectedRequestId,
  sourceCollectionName,
  onActionSuccess,
}: OutDutyRequestsApproverProps) {
  const insets = useSafeAreaInsets()
  const [selectedRequest, setSelectedRequest] = useState<OutDutyRequest | null>(initialSelectedRequest || null)
  const [statusAction, setStatusAction]       = useState<"approve" | "reject" | "cancel" | null>(null)
  const [statusComment, setStatusComment]     = useState("")
  const [statusLoading, setStatusLoading]     = useState(false)
  const [statusError, setStatusError]         = useState("")
  const [submitSuccess, setSubmitSuccess]     = useState<"approve" | "reject" | "cancel" | null>(null)
  const [commentError, setCommentError]       = useState(false)
  const [showAllDetails, setShowAllDetails]   = useState(false)
  const [sheetOpen, setSheetOpen]             = useState(false)
  const [sheetAction, setSheetAction]         = useState<"approve" | "reject" | "cancel">("approve")

  const { loading: permsLoading } = useRolePermissions()
  const approverPerms = useScreenPermissions("applicationApprover", "outDuty")
  const canApprove    = !permsLoading && !!approverPerms?.approve
  const canReject     = !permsLoading && !!approverPerms?.reject
  const canCancel     = !permsLoading && !!approverPerms?.cancel

  const resetPopupState = () => {
    setSelectedRequest(initialSelectedRequest || null)
    setStatusAction(null)
    setStatusComment("")
    setStatusLoading(false)
    setStatusError("")
    setSubmitSuccess(null)
    setCommentError(false)
    setShowAllDetails(false)
    setSheetOpen(false)
  }

  useEffect(() => { if (!isOpen) resetPopupState() }, [isOpen])
  useEffect(() => { setSelectedRequest(initialSelectedRequest || null) }, [initialSelectedRequest])

  const collectionName = useMemo(() => {
    if (sourceCollectionName) return sourceCollectionName
    const wf = (selectedRequest?.workflowState || "").toUpperCase()
    if (wf === "APPROVED" || wf === "REJECTED" || wf === "CANCELLED") return "outDutyApplicationTransaction"
    return "outDutyApplication"
  }, [selectedRequest?.workflowState, sourceCollectionName])

  const buildRequestData = useMemo(() => {
    const d: any[] = []
    if (selectedRequestId) d.push({ field: "_id", operator: "eq", value: selectedRequestId })
    return d
  }, [selectedRequestId])

  const { loading: isLoading, refetch } = useGetRequest<any>({
    url: `${collectionName}/search`,
    method: "POST",
    data: buildRequestData,
    enabled: Boolean(selectedRequestId),
    onSuccess: (data: any) => {
      if (data && Array.isArray(data)) {
        const mapped = data.map(mapBackend)
        const found = mapped.find((r) => r._id === selectedRequestId)
        if (found) setSelectedRequest(found)
      }
    },
    onError: () => {},
  })

  const { post: postAction } = usePostRequest<any>({
    url: collectionName,
    onSuccess: () => {
      refetch()
      onActionSuccess?.()
      setSubmitSuccess(statusAction)
      setStatusLoading(false)
      setStatusAction(null)
      setStatusComment("")
      setStatusError("")
      setSheetOpen(false)
    },
    onError: () => {
      setStatusLoading(false)
      setStatusError("Failed to update request. Please try again.")
    },
  })

  const sessionTenant = useAppSelector(st => st.role.org) ?? ""
  const { data: profile } = useGetRequest<any>({
    url: "employeeDetails/profile",
    method: "POST",
    attendance: false,
    data: useMemo(() => ({
      employeeID: selectedRequest?.employeeID || "",
      tenantCode: selectedRequest?.tenantCode || sessionTenant,
      organizationCode: selectedRequest?.organizationCode || selectedRequest?.tenantCode || sessionTenant,
    }), [selectedRequest?.employeeID, selectedRequest?.tenantCode, selectedRequest?.organizationCode, sessionTenant]),
    enabled: !!selectedRequest?.employeeID,
    onSuccess: () => {},
    onError: () => {},
  })
  const profileName = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(" ")
  const profileSubtitle = [
    selectedRequest?.employeeID ? `ID ${selectedRequest.employeeID}` : null,
    profile?.deployment?.designation?.designationName,
    profile?.deployment?.department?.departmentName,
  ].filter(Boolean).join(" · ")

  useEffect(() => { if (selectedRequestId) refetch() }, [selectedRequestId])

  const ws = (selectedRequest?.workflowState || "").toUpperCase()
  const isProcessed = ["APPROVED", "REJECT", "CANCEL", "FAIL"].some(k => ws.includes(k))

  const handleAction = (action: "approve" | "reject" | "cancel") => {
    if ((action === "reject" || action === "cancel") && !statusComment.trim()) {
      setCommentError(true)
      setStatusError(`Please enter a reason to ${action === "cancel" ? "cancel" : "reject"}.`)
      return
    }
    setStatusLoading(true)
    setStatusError("")
    setCommentError(false)

    const stateEvent  = action === "reject" ? "REJECT" : action === "cancel" ? "CANCEL" : "NEXT"
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOn = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.000+05:30`

    const approverId = selectedRequest?.approverID || ""
    const data: any = {
      _id: selectedRequest?._id,
      tenantCode: selectedRequest?.tenantCode || "",
      workflowName: selectedRequest?.workflowName || "outDuty Application",
      stateEvent,
      organizationCode: selectedRequest?.organizationCode || "",
      isDeleted: selectedRequest?.isDeleted || false,
      employeeID: selectedRequest?.employeeID,
      fromDate: selectedRequest?.fromDate,
      toDate: selectedRequest?.toDate,
      fromDuration: selectedRequest?.fromDuration,
      toDuration: selectedRequest?.toDuration,
      Reason: selectedRequest?.Reason,
      OutDutyAddress: selectedRequest?.OutDutyAddress,
      remarks: selectedRequest?.remarks,
      appliedDate: selectedRequest?.appliedDate,
      uploadedBy: selectedRequest?.uploadedBy || "user",
      createdOn: selectedRequest?.createdOn || createdOn,
      workflowState: selectedRequest?.workflowState,
      action,
      comment: statusComment,
      approverID: approverId,
    }
    if (action === "approve" && approverId) data.approvedBy = approverId
    if (action === "reject"  && approverId) data.rejectedBy  = approverId
    if (action === "cancel"  && approverId) data.cancelledBy = approverId

    setStatusAction(action)
    postAction({ tenant: selectedRequest?.tenantCode || "", action: "insert", id: selectedRequest?._id, event: "application", collectionName, data })
  }

  const openSheet = (action: "approve" | "reject" | "cancel") => {
    setSheetAction(action)
    setStatusComment("")
    setStatusError("")
    setCommentError(false)
    setSheetOpen(true)
  }
  const closeSheet = () => { setSheetOpen(false); setStatusComment(""); setStatusError(""); setCommentError(false) }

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
          variant={submitSuccess === "approve" ? "success" : submitSuccess}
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
  const empName    = profileName || selectedRequest?.employeeName || selectedRequest?.employeeID || "—"
  const initials   = empName !== "—"
    ? (() => { const p = empName.trim().split(/\s+/); return (p.length === 1 ? p[0]!.slice(0, 2) : p[0]![0]! + p[p.length - 1]![0]!).toUpperCase() })()
    : selectedRequest?.employeeID?.slice(0, 2).toUpperCase() || "—"

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1 bg-[#f3f5f9]">

        {/* Navy header with employee profile */}
        <SafeAreaView edges={["top"]} className="bg-[#14213a]">
          <View className="flex-row items-center gap-3 px-4 pt-3.5 pb-[18px]">
            <Pressable onPress={onClose} hitSlop={8} className="w-7 h-7 items-center justify-center">
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </Pressable>
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-white">Review request</Text>
              <Text className="text-[11px] text-[#aab4c8] mt-0.5">Out duty application · {appliedLabel(selectedRequest?.createdOn ?? selectedRequest?.appliedDate)}</Text>
            </View>
          </View>

          {selectedRequest && (
            <View className="flex-row items-center gap-3 px-4 pb-14 mt-1">
              <View className="w-11 h-11 rounded-full bg-[#2a7a52] items-center justify-center">
                <Text className="text-[15px] font-bold text-white">{initials}</Text>
              </View>
              <View className="flex-1">
                <Text className="text-base font-bold text-white">{empName}</Text>
                <Text className="text-xs text-[#aab4c8] mt-0.5" numberOfLines={1}>{profileSubtitle}</Text>
              </View>
            </View>
          )}
          {!selectedRequest && <View className="pb-14" />}
        </SafeAreaView>

        <ScrollView
          className="flex-1 -mt-10"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 110 + insets.bottom }}
          showsVerticalScrollIndicator={false}
        >
          {selectedRequest ? (
            <View>

              {/* Summary card */}
              <View className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-5"
                style={{ shadowColor: "#14213a", shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 }}>
                <View className="flex-row items-center gap-3">
                  <View className="w-9 h-9 rounded-[10px] bg-[#e8f3ec] items-center justify-center flex-shrink-0">
                    <Ionicons name="navigate-outline" size={18} color="#1f6b3f" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">Out Duty</Text>
                    <Text className="text-xs text-[#7a8499] mt-px">{period}</Text>
                  </View>
                  {sc && (
                    <View className={`rounded-2xl px-2.5 py-1 flex-shrink-0 ${sc.bgClass}`}>
                      <Text className={`text-xs font-semibold ${sc.textClass}`}>{sc.label}</Text>
                    </View>
                  )}
                </View>
                <View className="flex-row mt-4 pt-3.5 border-t border-[#e7eaf0]">
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499] mb-1">From</Text>
                    <Text className="text-[15px] font-bold text-[#1b2333]">{formatDate(selectedRequest.fromDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499] mb-1">To</Text>
                    <Text className="text-[15px] font-bold text-[#1b2333]">{formatDate(selectedRequest.toDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499] mb-1">Duration</Text>
                    <Text className="text-[15px] font-bold text-[#1b2333]">{selectedRequest.fromDuration || "—"}</Text>
                  </View>
                </View>
                {selectedRequest.Reason ? (
                  <View className="mt-3.5 pt-3 border-t border-[#e7eaf0]">
                    <Text className="text-[11px] text-[#7a8499] mb-1.5">Reason</Text>
                    <Text className="text-sm font-semibold text-[#1b2333] leading-5">{selectedRequest.Reason}</Text>
                  </View>
                ) : null}
              </View>

              {/* Before you decide — AutoStatusUpdate */}
              <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-[10px]">Before you decide</Text>
              <View className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-5">
                <AutoStatusUpdate fileId={selectedRequest._id || ""} onContinue={() => {}} onClose={onClose} />
              </View>

              {/* Details section */}
              <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-[10px]">Details</Text>
              <View className="bg-white rounded-2xl border border-[#e7eaf0] px-4 mb-5">
                {!!selectedRequest.OutDutyAddress && <DetailRow label="Address"    value={selectedRequest.OutDutyAddress} />}
                {!!selectedRequest.appliedDate    && <DetailRow label="Applied on" value={formatDate(selectedRequest.appliedDate)} />}
                {!!selectedRequest.createdOn      && <DetailRow label="Submitted"  value={formatDate(selectedRequest.createdOn)} />}
                {showAllDetails && (
                  <>
                    {!!selectedRequest.employeeID   && <DetailRow label="Employee ID"   value={selectedRequest.employeeID} />}
                    {!!selectedRequest.fromDuration && <DetailRow label="From duration" value={selectedRequest.fromDuration} />}
                    {!!selectedRequest.toDuration   && <DetailRow label="To duration"   value={selectedRequest.toDuration} />}
                    {!!selectedRequest.remarks      && <DetailRow label="Remarks"       value={selectedRequest.remarks} />}
                    {!!selectedRequest.comment      && <DetailRow label="Comment"       value={selectedRequest.comment} />}
                  </>
                )}
                <Pressable onPress={() => setShowAllDetails(v => !v)} className="flex-row items-center gap-1 py-3">
                  <Text className="text-[13px] font-semibold text-[#1f6b3f]">{showAllDetails ? "View less" : "View more"}</Text>
                  <Ionicons name={showAllDetails ? "chevron-up" : "chevron-down"} size={14} color="#1f6b3f" />
                </Pressable>
              </View>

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

        {/* Approve / Reject action bar */}
        {selectedRequest && !isProcessed && (canApprove || canReject || canCancel) && (
          <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0]"
            style={{ paddingBottom: insets.bottom + 12, paddingTop: 12, paddingHorizontal: 16 }}>
            <View className="flex-row gap-[10px]">
              {canCancel && (
                <Pressable
                  onPress={() => openSheet("cancel")}
                  disabled={statusLoading}
                  className="flex-1 py-[14px] rounded-xl items-center border"
                  style={{ borderColor: "#d1d5db", opacity: statusLoading ? 0.5 : 1 }}
                >
                  <Text className="text-sm font-semibold text-[#1b2333]">Cancel</Text>
                </Pressable>
              )}
              {canReject && (
                <Pressable
                  onPress={() => openSheet("reject")}
                  disabled={statusLoading}
                  className="flex-1 py-[14px] rounded-xl items-center border"
                  style={{ borderColor: "#f1c0c0", opacity: statusLoading ? 0.5 : 1 }}
                >
                  <Text className="text-sm font-semibold text-[#c53030]">Reject</Text>
                </Pressable>
              )}
              {canApprove && (
                <Pressable
                  onPress={() => openSheet("approve")}
                  disabled={statusLoading}
                  className="flex-1 py-[14px] rounded-xl items-center bg-[#1f6b3f]"
                  style={{ opacity: statusLoading ? 0.5 : 1 }}
                >
                  <Text className="text-sm font-semibold text-white">Approve</Text>
                </Pressable>
              )}
            </View>
          </View>
        )}

        {/* Confirm sheet — approve / reject / cancel */}
        <Modal visible={sheetOpen} transparent animationType="fade" onRequestClose={closeSheet}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
            <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }} onPress={closeSheet}>
              <Pressable onPress={() => {}}>
                <View className="bg-white rounded-tl-[18px] rounded-tr-[18px] px-4 pt-[22px]" style={{ paddingBottom: insets.bottom + 18 }}>
                  <Text className="text-[17px] font-bold text-[#1b2333]">
                    {sheetAction === "approve" ? "Approve this request?" : sheetAction === "cancel" ? "Cancel this request?" : "Reject this request?"}
                  </Text>
                  <Text className="text-[13px] text-[#7a8499] mt-1.5 mb-5 leading-5">
                    {sheetAction === "approve"
                      ? `${empName}'s out duty request for ${period} will be approved.`
                      : sheetAction === "cancel"
                        ? `${empName}'s out duty request for ${period} will be withdrawn.`
                        : `${empName}'s out duty request for ${period} will be rejected and the employee notified.`}
                  </Text>
                  <TextInput
                    value={statusComment}
                    onChangeText={(v) => { setStatusComment(v); if (v.trim()) { setCommentError(false); setStatusError("") } }}
                    placeholder={sheetAction === "approve" ? "Comment (optional)" : sheetAction === "cancel" ? "Reason for cancellation" : "Reason for rejection (shared with the employee)"}
                    placeholderTextColor="#7a8499"
                    multiline
                    className="bg-[#f3f5f9] rounded-xl px-[14px] py-3 text-[13px] text-[#1b2333] mb-2"
                    style={{ minHeight: 60, textAlignVertical: "top", borderWidth: commentError ? 1 : 0, borderColor: "#c53030" }}
                  />
                  {!!statusError && <Text className="text-xs text-[#c53030] mb-3">{statusError}</Text>}
                  <View className="flex-row gap-[10px] mt-1">
                    <Pressable onPress={closeSheet} className="flex-1 py-[14px] rounded-xl items-center bg-[#f3f5f9]">
                      <Text className="text-sm font-semibold text-[#1b2333]">
                        {sheetAction === "cancel" ? "Keep it" : sheetAction === "approve" ? "Not now" : "Go back"}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleAction(sheetAction)}
                      disabled={statusLoading}
                      className={`flex-1 py-[14px] rounded-xl items-center ${sheetAction === "approve" ? "bg-[#1f6b3f]" : "bg-[#c53030]"}`}
                      style={{ opacity: statusLoading ? 0.5 : 1 }}
                    >
                      {statusLoading
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <Text className="text-sm font-semibold text-white">
                            {sheetAction === "approve" ? "Yes, approve" : sheetAction === "cancel" ? "Yes, cancel" : "Yes, reject"}
                          </Text>}
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            </Pressable>
          </KeyboardAvoidingView>
        </Modal>
      </View>
    </Modal>
  )
}
