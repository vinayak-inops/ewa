import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, KeyboardAvoidingView,
  Modal, Platform, Pressable, ScrollView, Text, TextInput, View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import OtSubmitSuccess from "../_components/ot-submit-success"

interface OtRequest {
  _id: string
  employeeID: string
  employeeName?: string
  date: string
  calculatedOT: number
  approvedOT: number
  workflowState: string
  uploadedBy: string
  createdOn: string
  uploadTime?: string
  appliedDate?: string
  remarks?: string
  tenantCode: string
  organizationCode?: string
  approverID?: string
  workflowName?: string
  createdBy?: string
  isDeleted?: boolean
  stateEvent?: string
}

export interface OtRequestsApproverProps {
  isOpen: boolean
  onClose: () => void
  selectedRequestId: string | null
  initialSelectedRequest: OtRequest | null
  userMode?: "user" | "approver"
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

function fmtDate(v?: string) {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) }
  catch { return v }
}

function fmtHours(mins: number) {
  if (!mins) return "—"
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`
}

function statusConfig(state: string) {
  const s = (state || "").toUpperCase()
  if (s.includes("APPROVED")) return { bgClass: "bg-[#e8f5e9]", textClass: "text-[#2e7d32]", label: "Approved" }
  if (s.includes("REJECTED")) return { bgClass: "bg-[#fdecea]", textClass: "text-[#c62828]", label: "Rejected" }
  if (s.includes("CANCEL"))   return { bgClass: "bg-[#f5f5f5]", textClass: "text-[#616161]", label: "Cancelled" }
  if (s.includes("FAILED"))   return { bgClass: "bg-[#fff3e0]", textClass: "text-[#e65100]", label: "Failed" }
  return { bgClass: "bg-[#e3f2fd]", textClass: "text-[#1565c0]", label: "Pending" }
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

function initials(name: string) {
  const p = name.trim().split(/\s+/)
  if (p.length === 1) return p[0]!.slice(0, 2).toUpperCase()
  return (p[0]![0]! + p[p.length - 1]![0]!).toUpperCase()
}

function mapBackend(i: any): OtRequest {
  return {
    _id: String(i._id?.$oid ?? i._id ?? i.id ?? ""),
    employeeID: i.employeeID || "",
    employeeName: i.employeeName || "",
    date: i.date || "",
    calculatedOT: i.calculatedOT ?? 0,
    approvedOT: i.approvedOT ?? 0,
    workflowState: i.workflowState || "INITIATED",
    uploadedBy: i.uploadedBy || "",
    createdOn: i.createdOn || "",
    uploadTime: i.uploadTime,
    appliedDate: i.appliedDate || "",
    remarks: i.remarks || "",
    tenantCode: i.tenantCode || "",
    organizationCode: i.organizationCode || "",
    approverID: i.approverID || "",
    workflowName: i.workflowName || "ot Application",
    createdBy: i.createdBy || "",
    isDeleted: i.isDeleted ?? false,
    stateEvent: i.stateEvent || "NEXT",
  }
}

export default function OtRequestsPopupApprover({
  isOpen, onClose, selectedRequestId, initialSelectedRequest, sourceCollectionName, onActionSuccess,
}: OtRequestsApproverProps) {
  const insets = useSafeAreaInsets()
  const collectionName = sourceCollectionName || "otApplication"

  const [req, setReq]                 = useState<OtRequest | null>(initialSelectedRequest)
  const [action, setAction]           = useState<"approve" | "reject" | "cancel" | null>(null)
  const [comment, setComment]         = useState("")
  const [commentError, setCommentError] = useState("")
  const [submitSuccess, setSubmitSuccess] = useState<"approve" | "reject" | "cancel" | null>(null)
  const [rejectSheet, setRejectSheet] = useState(false)
  const [sheetAction, setSheetAction] = useState<"approve" | "reject" | "cancel">("approve")

  const { loading: permsLoading } = useRolePermissions()
  const approverPerms = useScreenPermissions("applicationApprover", "overtime")
  const canApprove = !permsLoading && !!approverPerms?.approve
  const canReject  = !permsLoading && !!approverPerms?.reject
  const canCancel  = !permsLoading && !!approverPerms?.cancel

  const ws          = req?.workflowState?.toUpperCase() || ""
  const isProcessed = ["APPROVED", "REJECT", "CANCEL", "FAIL"].some(k => ws.includes(k))
  const showActions = !isProcessed && (canApprove || canReject || canCancel) && collectionName !== "otApplicationTransaction"

  const { loading } = useGetRequest<any>({
    url: selectedRequestId ? `${collectionName}/${selectedRequestId}` : "",
    method: "GET",
    onSuccess: (d: any) => { if (d && typeof d === "object" && d._id) setReq(mapBackend(d)) },
    onError: () => {},
  })

  useEffect(() => {
    if (!isOpen) { setAction(null); setComment(""); setCommentError(""); setSubmitSuccess(null); setRejectSheet(false) }
  }, [isOpen])

  const openSheet = (act: "approve" | "reject" | "cancel") => {
    setSheetAction(act); setComment(""); setCommentError(""); setRejectSheet(true)
  }
  const closeRejectSheet = () => { setRejectSheet(false); setComment(""); setCommentError("") }

  const { post: postAction, loading: posting } = usePostRequest({
    url: "otApplication",
    onSuccess: () => {
      closeRejectSheet()
      setSubmitSuccess(action)
      setAction(null)
      setComment("")
      onActionSuccess?.()
    },
    onError: () => setCommentError("Action failed. Please try again."),
  })

  const handleAction = (act: "approve" | "reject" | "cancel") => {
    if (!req) return
    if ((act === "reject" || act === "cancel") && !comment.trim()) {
      setCommentError(`Please enter a reason to ${act === "cancel" ? "cancel" : "reject"}.`); return
    }
    setAction(act)
    const stateEvent = act === "approve" ? "NEXT" : act === "cancel" ? "CANCEL" : "REJECT"
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOnIST = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.${String(ist.getMilliseconds()).padStart(3,"0")}+05:30`
    postAction({
      tenant: req.tenantCode || "",
      action: act,
      id: req._id,
      event: "application",
      collectionName: "otApplication",
      data: {
        _id: req._id,
        tenantCode: req.tenantCode || "",
        workflowName: req.workflowName || "ot Application",
        stateEvent,
        organizationCode: req.organizationCode || "",
        isDeleted: req.isDeleted ?? false,
        employeeID: req.employeeID,
        date: req.date,
        calculatedOT: req.calculatedOT,
        approvedOT: req.approvedOT,
        remarks: req.remarks,
        uploadedBy: req.uploadedBy || "user",
        createdBy: req.createdBy || "user",
        createdOn: req.createdOn || createdOnIST,
        uploadTime: req.uploadTime,
        appliedDate: req.appliedDate,
        workflowState: req.workflowState,
        comment,
        approverID: req.approverID || "",
        ...(act === "cancel" && req.approverID ? { cancelledBy: req.approverID } : {}),
      },
    })
  }

  const { data: profile } = useGetRequest<any>({
    url: "employeeDetails/profile",
    method: "POST",
    attendance: false,
    data: useMemo(() => ({
      employeeID: req?.employeeID || "",
      tenantCode: req?.tenantCode || "",
      organizationCode: req?.organizationCode || req?.tenantCode || "",
    }), [req?.employeeID, req?.tenantCode, req?.organizationCode]),
    enabled: !!(req?.employeeID && req?.tenantCode),
    onSuccess: () => {},
    onError: () => {},
  })
  const profileName = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(" ")
  const empSubtitle = [
    req?.employeeID ? `ID ${req.employeeID}` : null,
    profile?.deployment?.designation?.designationName,
    profile?.deployment?.department?.departmentName,
  ].filter(Boolean).join(" · ")

  const empName = profileName || req?.employeeName || req?.uploadedBy || req?.employeeID || "Employee"
  const ini     = initials(empName)

  const successRows = req ? [
    { label: "Employee",      value: empName },
    { label: "Date",          value: fmtDate(req.date) },
    { label: "Calculated OT", value: fmtHours(req.calculatedOT) },
    { label: "Status",        value: submitSuccess === "approve" ? "Approved" : submitSuccess === "cancel" ? "Cancelled" : "Rejected" },
  ] : undefined

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {submitSuccess ? (
        <OtSubmitSuccess
          variant={submitSuccess === "approve" ? "success" : submitSuccess}
          rows={successRows}
          onDone={onClose}
        />
      ) : (
        <View className="flex-1 bg-[#f3f5f9]">

          {/* Header */}
          <SafeAreaView edges={["top"]} className="bg-[#14213a]">
            <View className="px-4 pt-3.5 pb-14">
              <View className="flex-row items-center gap-3 mb-[18px]">
                <Pressable hitSlop={12} onPress={onClose}>
                  <Ionicons name="arrow-back" size={22} color="#fff" />
                </Pressable>
                <View className="flex-1">
                  <Text className="text-[17px] font-bold text-white">Review request</Text>
                  <Text className="text-[11px] text-[#aab4c8] mt-0.5">OT application · {appliedLabel(req?.createdOn || req?.appliedDate)}</Text>
                </View>
              </View>
              {req ? (
                <View className="flex-row items-center gap-3">
                  <View className="w-11 h-11 rounded-full bg-[#2a7a52] items-center justify-center">
                    <Text className="text-[15px] font-bold text-white">{ini}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-base font-bold text-white" numberOfLines={1}>{empName}</Text>
                    <Text className="text-xs text-[#aab4c8] mt-0.5" numberOfLines={1}>{empSubtitle}</Text>
                  </View>
                </View>
              ) : null}
            </View>
          </SafeAreaView>

          <ScrollView
            className="flex-1 -mt-10"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 110 }}
          >
            {req ? (
              <View>

                {/* Summary card */}
                <View
                  className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-5"
                  style={{ shadowColor: "#14213a", shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 }}
                >
                  <View className="flex-row items-center gap-3">
                    <View className="w-9 h-9 rounded-[10px] bg-[#e8f3ec] items-center justify-center">
                      <Ionicons name="briefcase-outline" size={18} color="#1f6b3f" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-[15px] font-bold text-[#1b2333]">Overtime</Text>
                      <Text className="text-xs text-[#7a8499] mt-px">{fmtDate(req.date)}</Text>
                    </View>
                    <View className={`rounded-2xl px-2.5 py-1 ${statusConfig(req.workflowState).bgClass}`}>
                      <Text className={`text-xs font-semibold ${statusConfig(req.workflowState).textClass}`}>
                        {statusConfig(req.workflowState).label}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row mt-4 pt-3.5 border-t border-[#e7eaf0]">
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#7a8499] mb-1">Date</Text>
                      <Text className="text-[15px] font-bold text-[#1b2333]">{fmtDate(req.date)}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#7a8499] mb-1">Calculated</Text>
                      <Text className="text-[15px] font-bold text-[#1b2333]">{fmtHours(req.calculatedOT)}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#7a8499] mb-1">Approved</Text>
                      <Text className="text-[15px] font-bold text-[#1b2333]">{fmtHours(req.approvedOT)}</Text>
                    </View>
                  </View>

                  {req.remarks ? (
                    <View className="mt-3.5 pt-3 border-t border-[#e7eaf0]">
                      <Text className="text-[11px] text-[#7a8499] mb-1.5">Reason</Text>
                      <Text className="text-sm font-semibold text-[#1b2333] leading-5">{req.remarks}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Details */}
                <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-2.5">Details</Text>
                <View className="bg-white rounded-2xl border border-[#e7eaf0] mb-5 overflow-hidden">
                  {[
                    ...(req.appliedDate ? [{ label: "Applied date", value: fmtDate(req.appliedDate) }] : []),
                    ...(req.createdOn   ? [{ label: "Submitted",    value: fmtDate(req.createdOn) }] : []),
                    { label: "Employee ID", value: req.employeeID || "—" },
                  ].map((row, i) => (
                    <View key={row.label} className={`flex-row justify-between items-center py-3.5 px-4 gap-4 ${i === 0 ? "" : "border-t border-slate-100"}`}>
                      <Text className="text-sm text-slate-500 flex-1">{row.label}</Text>
                      <Text className="text-sm font-semibold text-[#1b2333] text-right">{row.value}</Text>
                    </View>
                  ))}
                </View>

                {/* Status timeline */}
                <View className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-5">
                  <AutoStatusUpdate fileId={req._id || ""} onContinue={() => {}} onClose={onClose} />
                </View>
              </View>
            ) : (
              <View className="items-center justify-center py-24">
                {loading || selectedRequestId
                  ? <ActivityIndicator size="large" color="#14213a" />
                  : <>
                      <Ionicons name="time-outline" size={48} color="#c8cdd8" />
                      <Text className="text-[14px] text-[#7a8499] mt-3">No request selected</Text>
                    </>
                }
              </View>
            )}
          </ScrollView>

          {/* Bottom action bar */}
          {req && showActions && (
            <View
              className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0] flex-row px-4 pt-3.5 gap-3"
              style={{ paddingBottom: insets.bottom > 0 ? insets.bottom + 4 : 16 }}
            >
              {canCancel && (
                <Pressable
                  onPress={() => openSheet("cancel")}
                  className="flex-1 py-[15px] rounded-[14px] border-[1.5px] border-[#d1d5db] bg-white items-center justify-center"
                >
                  <Text className="text-[15px] font-semibold text-[#1b2333]">Cancel</Text>
                </Pressable>
              )}
              {canReject && (
                <Pressable
                  onPress={() => openSheet("reject")}
                  className="flex-1 py-[15px] rounded-[14px] border-[1.5px] border-[#f1c0c0] bg-white items-center justify-center"
                >
                  <Text className="text-[15px] font-semibold text-[#c53030]">Reject</Text>
                </Pressable>
              )}
              {canApprove && (
                <Pressable
                  onPress={() => openSheet("approve")}
                  className="flex-1 py-[15px] rounded-[14px] bg-[#1f6b3f] items-center justify-center"
                >
                  <Text className="text-[15px] font-bold text-white">Approve</Text>
                </Pressable>
              )}
            </View>
          )}

          {/* Confirm sheet — approve / reject / cancel */}
          <Modal visible={rejectSheet} transparent animationType="fade" onRequestClose={closeRejectSheet}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
              <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }} onPress={closeRejectSheet}>
                <Pressable onPress={() => {}}>
                  <View className="bg-white rounded-tl-[18px] rounded-tr-[18px] px-4 pt-[22px]" style={{ paddingBottom: insets.bottom + 18 }}>
                    <Text className="text-[17px] font-bold text-[#1b2333]">
                      {sheetAction === "approve" ? "Approve this request?" : sheetAction === "cancel" ? "Cancel this request?" : "Reject this request?"}
                    </Text>
                    <Text className="text-[13px] text-[#7a8499] mt-1.5 mb-5 leading-5">
                      {sheetAction === "approve"
                        ? `${empName}'s OT request for ${fmtDate(req?.date)} (${fmtHours(req?.calculatedOT ?? 0)}) will be approved.`
                        : sheetAction === "cancel"
                          ? `${empName}'s OT request for ${fmtDate(req?.date)} (${fmtHours(req?.calculatedOT ?? 0)}) will be withdrawn.`
                          : `${empName}'s OT request for ${fmtDate(req?.date)} (${fmtHours(req?.calculatedOT ?? 0)}) will be rejected and the employee notified.`}
                    </Text>
                    <TextInput
                      value={comment}
                      onChangeText={v => { setComment(v); if (v.trim()) setCommentError("") }}
                      placeholder={sheetAction === "approve" ? "Comment (optional)" : sheetAction === "cancel" ? "Reason for cancellation" : "Reason for rejection (shared with the employee)"}
                      placeholderTextColor="#7a8499"
                      multiline
                      className="bg-[#f3f5f9] rounded-xl px-[14px] py-3 text-[13px] text-[#1b2333] mb-2"
                      style={{ minHeight: 60, textAlignVertical: "top", borderWidth: commentError ? 1 : 0, borderColor: "#c53030" }}
                    />
                    {!!commentError && <Text className="text-xs text-[#c53030] mb-3">{commentError}</Text>}
                    <View className="flex-row gap-[10px] mt-1">
                      <Pressable onPress={closeRejectSheet} className="flex-1 py-[14px] rounded-xl items-center bg-[#f3f5f9]">
                        <Text className="text-sm font-semibold text-[#1b2333]">
                          {sheetAction === "cancel" ? "Keep it" : sheetAction === "approve" ? "Not now" : "Go back"}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => handleAction(sheetAction)}
                        disabled={posting}
                        className={`flex-1 py-[14px] rounded-xl items-center ${sheetAction === "approve" ? "bg-[#1f6b3f]" : "bg-[#c53030]"}`}
                        style={{ opacity: posting ? 0.5 : 1 }}
                      >
                        {posting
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
      )}
    </Modal>
  )
}
