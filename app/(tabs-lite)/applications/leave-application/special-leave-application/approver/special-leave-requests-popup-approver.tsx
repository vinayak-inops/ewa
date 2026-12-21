import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useByteToBase64 } from "@/hooks/api/file-handle/useByteToBase64"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { formatDateTime } from "@/utils/time/time-control"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, Image, KeyboardAvoidingView,
  Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import SpecialLeaveSubmitSuccess from "../special-leave-submit-success"

interface SpecialLeaveRequest {
  id: string
  employeeID: string
  employeeName?: string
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
  workflowState?: string
  uploadTime?: string
  appliedDate?: string
  createdOn?: string
  organizationCode: string
  tenantCode: string
  comment?: string
  workflowName?: string
  stateEvent?: string
  isDeleted?: boolean
  approverID?: string
  leaveCode?: string
}

export interface SpecialLeaveRequestsApproverProps {
  isOpen: boolean
  onClose: () => void
  initialSelectedRequest?: SpecialLeaveRequest | null
  selectedRequestId?: string | null
  isSelfPermission?: boolean
  isAllPermission?: boolean
  userMode?: "user" | "approver"
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

function fmtDate(v?: string) {
  if (!v) return "—"
  try {
    if (/^\d{2}-\d{2}-\d{4}$/.test(v)) {
      const [dd, mm, yyyy] = v.split("-").map(Number)
      return new Date(yyyy!, mm! - 1, dd!).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    }
    return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  } catch { return v }
}

function guessMime(nameOrPath?: string, fallback?: string) {
  const lower = (nameOrPath || "").toLowerCase()
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg"
  if (lower.endsWith(".png")) return "image/png"
  if (lower.endsWith(".pdf")) return "application/pdf"
  return fallback || "application/octet-stream"
}

function statusConfig(state: string) {
  const s = (state || "").toUpperCase()
  if (s.includes("APPROVED")) return { bgClass: "bg-[#e8f5e9]", textClass: "text-[#2e7d32]", label: "Approved" }
  if (s.includes("REJECTED")) return { bgClass: "bg-[#fdecea]", textClass: "text-[#c62828]", label: "Rejected" }
  if (s.includes("CANCEL"))   return { bgClass: "bg-[#f5f5f5]", textClass: "text-[#616161]", label: "Cancelled" }
  if (s.includes("FAILED"))   return { bgClass: "bg-[#fff3e0]", textClass: "text-[#e65100]", label: "Failed" }
  return { bgClass: "bg-[#f3e8ff]", textClass: "text-[#7c3aed]", label: "Pending" }
}

function initials(name: string) {
  if (!name) return "?"
  if (/^\d+$/.test(name.trim())) return name.trim().slice(-2)
  const p = name.trim().split(/\s+/)
  if (p.length === 1) return p[0]!.slice(0, 2).toUpperCase()
  return (p[0]![0]! + p[p.length - 1]![0]!).toUpperCase()
}

function mapBackend(item: any): SpecialLeaveRequest {
  return {
    id: item._id,
    uploadedBy: item.uploadedBy || "",
    employeeID: item.employeeID || "",
    employeeName: item.employeeName || "",
    fromDate: item.fromDate || "",
    toDate: item.toDate || "",
    lastDayOfWork: item.lastDayOfWork || "",
    noOfDays: item.noOfDays,
    DOBOfChild: item.DOBOfChild || "",
    AdoptionPlacementDate: item.AdoptionPlacementDate || "",
    leaveTitle: item.leaveTitle || "",
    typeOfAbsence: item.typeOfAbsence || "",
    leaves: Array.isArray(item.leaves) ? item.leaves : [],
    documents: Array.isArray(item.documents) ? item.documents : [],
    remarks: item.remarks || "",
    workflowState: item.workflowState,
    uploadTime: item.uploadTime,
    appliedDate: item.appliedDate,
    organizationCode: item.organizationCode || "",
    tenantCode: item.tenantCode || "",
    comment: item.comment || "",
    createdOn: item.createdOn,
    workflowName: item.workflowName,
    stateEvent: item.stateEvent,
    isDeleted: item.isDeleted,
    approverID: item.approverID || item.approvedBy || item.rejectedBy || item.cancelledBy || "",
    leaveCode: item.leaveCode || "",
  }
}

export default function SpecialLeaveRequestsPopupApprover({
  isOpen, onClose, initialSelectedRequest, selectedRequestId, sourceCollectionName, onActionSuccess,
}: SpecialLeaveRequestsApproverProps) {
  const [req, setReq]                     = useState<SpecialLeaveRequest | null>(initialSelectedRequest || null)
  const [action, setAction]               = useState<"approve" | "reject" | null>(null)
  const [comment, setComment]             = useState("")
  const [commentError, setCommentError]   = useState("")
  const [submitSuccess, setSubmitSuccess] = useState<"approve" | "reject" | null>(null)
  const [rejectSheet, setRejectSheet]     = useState(false)
  const [docPreviewIdx, setDocPreviewIdx] = useState<number | null>(null)
  const [docPreviewUrl, setDocPreviewUrl] = useState("")
  const sheetAnim = useRef(new Animated.Value(400)).current

  const { loading: permsLoading } = useRolePermissions()
  const approverPerms = useScreenPermissions("applicationApprover", "specialLeave")
  const canApprove    = !permsLoading && !!approverPerms?.approve
  const canReject     = !permsLoading && !!approverPerms?.reject

  const { fetchByteArray, loading: docLoading, error: docError } = useByteToBase64()

  const collectionName = useMemo(() => {
    if (sourceCollectionName) return sourceCollectionName
    const ws = req?.workflowState?.toUpperCase()
    if (ws?.includes("APPROVED") || ws?.includes("REJECTED") || ws?.includes("CANCELLED")) return "specialLeaveApplicationTransaction"
    return "specialLeaveApplication"
  }, [req?.workflowState, sourceCollectionName])

  const ws          = req?.workflowState?.toUpperCase() || ""
  const isProcessed = ws === "APPROVED" || ws === "REJECTED" || ws === "CANCELLED" || ws === "FAILED"
  const showActions = !isProcessed && (canApprove || canReject) && collectionName !== "specialLeaveApplicationTransaction"

  const buildRequestData = useMemo(() => {
    const d: any[] = []
    if (selectedRequestId) d.push({ field: "_id", operator: "eq", value: selectedRequestId })
    return d
  }, [selectedRequestId])

  const { loading, refetch } = useGetRequest<any>({
    url: `${collectionName}/search`,
    method: "POST",
    data: buildRequestData,
    enabled: Boolean(selectedRequestId),
    onSuccess: (d: any) => {
      if (Array.isArray(d)) {
        const mapped = d.map(mapBackend)
        const found = mapped.find(r => r.id === selectedRequestId)
        if (found) setReq(found)
        else if (initialSelectedRequest) setReq(initialSelectedRequest)
      }
    },
    onError: () => {},
  })

  useEffect(() => { if (selectedRequestId) refetch() }, [selectedRequestId])
  useEffect(() => { setReq(initialSelectedRequest || null) }, [initialSelectedRequest])
  useEffect(() => {
    if (!isOpen) { setAction(null); setComment(""); setCommentError(""); setSubmitSuccess(null); setRejectSheet(false); setDocPreviewIdx(null); setDocPreviewUrl("") }
  }, [isOpen])

  const openRejectSheet = () => {
    setComment(""); setCommentError(""); setRejectSheet(true)
    Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
  }
  const closeRejectSheet = () => {
    Animated.timing(sheetAnim, { toValue: 400, duration: 260, useNativeDriver: true }).start(() => setRejectSheet(false))
  }

  const { post: postAction, loading: posting } = usePostRequest({
    url: collectionName,
    onSuccess: () => {
      closeRejectSheet()
      setSubmitSuccess(action)
      setAction(null)
      setComment("")
      onActionSuccess?.()
    },
    onError: () => setCommentError("Action failed. Please try again."),
  })

  const handleAction = (act: "approve" | "reject") => {
    if (!req) return
    if (act === "reject" && !comment.trim()) { setCommentError("Please add a reason."); return }
    setAction(act)
    const stateEvent = act === "approve" ? "NEXT" : "REJECT"
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOn = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.${pad(ist.getMilliseconds())}+05:30`
    const uploadTime = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}`
    const data: any = {
      _id: req.id,
      tenantCode: req.tenantCode || "",
      workflowName: req.workflowName || "specialLeave Application",
      stateEvent,
      leaveCode: req.leaveCode,
      leaveTitle: req.leaveTitle,
      typeOfAbsence: req.typeOfAbsence,
      organizationCode: req.organizationCode || "",
      isDeleted: req.isDeleted || false,
      employeeID: req.employeeID,
      fromDate: req.fromDate,
      toDate: req.toDate,
      lastDayOfWork: req.lastDayOfWork,
      noOfDays: req.noOfDays,
      DOBOfChild: req.DOBOfChild,
      AdoptionPlacementDate: req.AdoptionPlacementDate,
      leaves: req.leaves,
      appliedDate: req.appliedDate,
      uploadTime: req.uploadTime || uploadTime,
      uploadedBy: req.uploadedBy || "user",
      createdOn: req.createdOn || createdOn,
      workflowState: req.workflowState,
      remarks: req.remarks,
      action: act,
      comment,
      approverID: req.approverID || "",
    }
    const approverId = req.approverID || ""
    if (act === "approve" && approverId) data.approvedBy = approverId
    else if (act === "reject" && approverId) data.rejectedBy = approverId
    postAction({ tenant: req.tenantCode || "", action: "insert", id: req.id, event: "application", collectionName, data })
  }

  const empName = req?.employeeName || req?.uploadedBy || req?.employeeID || "Employee"
  const ini     = initials(empName)

  const successRows = req ? [
    { label: "Employee",    value: empName },
    { label: "Leave Title", value: req.leaveTitle || "Special Leave" },
    { label: "From Date",   value: fmtDate(req.fromDate) },
    { label: "To Date",     value: fmtDate(req.toDate) },
    { label: "Status",      value: submitSuccess === "approve" ? "Approved" : "Rejected" },
  ] : undefined

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {submitSuccess ? (
        <SpecialLeaveSubmitSuccess
          variant={submitSuccess === "approve" ? "success" : "reject"}
          rows={successRows}
          onDone={onClose}
        />
      ) : (
        <View className="flex-1 bg-[#f3f5f9]">

          {/* Header */}
          <SafeAreaView edges={["top"]} className="bg-[#14213a]">
            <View className="flex-row items-center px-4 pt-2 pb-4 gap-3">
              <Pressable onPress={onClose} className="w-8 h-8 rounded-full bg-white/10 items-center justify-center active:bg-white/20" hitSlop={8}>
                <Ionicons name="chevron-down" size={18} color="#fff" />
              </Pressable>
              <View className="flex-1">
                <Text className="text-[18px] font-bold text-white">Special Leave Review</Text>
                <Text className="text-[12px] text-white/60 mt-0.5">Approve or reject this request</Text>
              </View>
              {req && (
                <View className={`rounded-2xl px-3 py-1 ${statusConfig(req.workflowState || "").bgClass}`}>
                  <Text className={`text-[11px] font-semibold ${statusConfig(req.workflowState || "").textClass}`}>
                    {statusConfig(req.workflowState || "").label}
                  </Text>
                </View>
              )}
            </View>
          </SafeAreaView>

          <ScrollView className="-mt-10" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
            <View className="bg-[#14213a] h-10" />

            {req ? (
              <View className="px-4">

                {/* employee card */}
                <View
                  className="bg-white rounded-2xl p-4 mb-3 -mt-4"
                  style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 }}
                >
                  <View className="flex-row items-center gap-3">
                    <View className="w-12 h-12 rounded-full bg-[#e8f3ec] items-center justify-center">
                      <Text className="text-[15px] font-bold text-[#1f6b3f]">{ini}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[15px] font-bold text-[#1b2333]" numberOfLines={1}>{empName}</Text>
                      <Text className="text-[12px] text-[#7a8499] mt-0.5">{req.employeeID}</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-[11px] text-[#7a8499]">{req.leaveTitle || "Special Leave"}</Text>
                    </View>
                  </View>
                </View>

                {/* details */}
                <View
                  className="bg-white rounded-2xl p-4 mb-3"
                  style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }}
                >
                  <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-widest mb-3">Leave Details</Text>
                  {[
                    { label: "Period",          value: `${fmtDate(req.fromDate)}${req.toDate ? ` – ${fmtDate(req.toDate)}` : ""}` },
                    ...(req.noOfDays != null     ? [{ label: "No. of Days",    value: String(req.noOfDays) }] : []),
                    ...(req.typeOfAbsence        ? [{ label: "Type",           value: req.typeOfAbsence }] : []),
                    ...(req.lastDayOfWork        ? [{ label: "Last Day Work",  value: fmtDate(req.lastDayOfWork) }] : []),
                    ...(req.DOBOfChild           ? [{ label: "DOB of Child",   value: fmtDate(req.DOBOfChild) }] : []),
                    ...(req.AdoptionPlacementDate? [{ label: "Adoption Date",  value: fmtDate(req.AdoptionPlacementDate) }] : []),
                    ...(req.uploadTime           ? [{ label: "Upload Time",    value: formatDateTime(req.uploadTime) }] : []),
                    ...(req.appliedDate          ? [{ label: "Applied Date",   value: fmtDate(req.appliedDate) }] : []),
                    ...(req.remarks              ? [{ label: "Remarks",        value: req.remarks }] : []),
                    ...(req.comment              ? [{ label: "Comment",        value: req.comment }] : []),
                  ].map((row, i, arr) => (
                    <View key={row.label} className={`flex-row items-start justify-between py-[11px] ${i < arr.length - 1 ? "border-b border-[#f0f2f5]" : ""}`}>
                      <Text className="text-[13px] text-[#7a8499] w-32 flex-shrink-0">{row.label}</Text>
                      <Text className="text-[13px] font-semibold text-[#1b2333] flex-1 text-right">{row.value}</Text>
                    </View>
                  ))}
                </View>

                {/* leaves table */}
                {Array.isArray(req.leaves) && req.leaves.length > 0 && (
                  <View
                    className="bg-white rounded-2xl overflow-hidden mb-3"
                    style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }}
                  >
                    <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-widest p-4 pb-2">Leaves</Text>
                    <View className="flex-row bg-[#f3f5f9] border-t border-b border-[#e7eaf0] px-4 py-2">
                      <Text className="text-[11px] font-bold text-[#7a8499] flex-1">Date</Text>
                      <Text className="text-[11px] font-bold text-[#7a8499] flex-1">Code</Text>
                      <Text className="text-[11px] font-bold text-[#7a8499] flex-1">Duration</Text>
                    </View>
                    {req.leaves.map((l, idx) => (
                      <View key={idx} className="flex-row px-4 py-2 border-b border-[#f0f2f5]">
                        <Text className="text-[13px] text-[#1b2333] flex-1">{fmtDate(l.date)}</Text>
                        <Text className="text-[13px] text-[#1b2333] flex-1">{l.leaveCode}</Text>
                        <Text className="text-[13px] text-[#1b2333] flex-1">{l.duration}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* documents */}
                {Array.isArray(req.documents) && req.documents.length > 0 && (
                  <View
                    className="bg-white rounded-2xl overflow-hidden mb-3"
                    style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }}
                  >
                    <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-widest p-4 pb-2">Documents</Text>
                    {req.documents.map((d, idx) => {
                      const serverPath = d.filePath || ""
                      const mime = d.fileType || guessMime(d.fileName || d.filePath)
                      const isImage = (mime || "").startsWith("image/")
                      return (
                        <View key={idx} className="border-t border-[#f0f2f5]">
                          <View className="flex-row items-center justify-between px-4 py-3">
                            <View className="flex-1 mr-3">
                              <Text className="text-[13px] text-[#1b2333] font-medium" numberOfLines={1}>{d.fileName || "Document"}</Text>
                              {!!d.fileSize && <Text className="text-[11px] text-[#7a8499] mt-0.5">{Math.round((d.fileSize || 0) / 1024)} KB</Text>}
                            </View>
                            <View className="flex-row gap-2">
                              {serverPath && (
                                <Pressable
                                  onPress={async () => {
                                    if (docPreviewIdx === idx) { setDocPreviewIdx(null); setDocPreviewUrl(""); return }
                                    setDocPreviewIdx(idx); setDocPreviewUrl("")
                                    const res: any = await fetchByteArray(serverPath, mime || "application/octet-stream")
                                    if (res?.success && res.objectUrl) setDocPreviewUrl(res.objectUrl)
                                  }}
                                  className="px-2.5 py-1.5 border border-[#c7d2fe] rounded-lg bg-[#eef2ff] active:opacity-80"
                                >
                                  <Text className="text-[#4f46e5] text-[11px] font-semibold">{docPreviewIdx === idx ? "Hide" : "Preview"}</Text>
                                </Pressable>
                              )}
                              {serverPath && (
                                <Pressable onPress={() => Linking.openURL(serverPath)} className="px-2.5 py-1.5 border border-[#e7eaf0] rounded-lg bg-white active:opacity-80">
                                  <Text className="text-[#1b2333] text-[11px] font-semibold">Download</Text>
                                </Pressable>
                              )}
                            </View>
                          </View>
                          {docPreviewIdx === idx && (
                            <View className="mx-4 mb-3 rounded-xl border border-[#e7eaf0] bg-[#f3f5f9] overflow-hidden min-h-[100px]">
                              {docLoading ? (
                                <View className="items-center justify-center py-10 gap-2">
                                  <ActivityIndicator size="small" color="#7a8499" />
                                  <Text className="text-[13px] text-[#7a8499]">Loading preview…</Text>
                                </View>
                              ) : docError ? (
                                <View className="items-center justify-center py-10">
                                  <Text className="text-[13px] text-[#c53030]">{docError}</Text>
                                </View>
                              ) : docPreviewUrl && isImage ? (
                                <Image source={{ uri: docPreviewUrl }} className="w-full h-[200px]" resizeMode="contain" />
                              ) : docPreviewUrl ? (
                                <View className="items-center justify-center py-8 px-4 gap-3">
                                  <Text className="text-[13px] text-[#7a8499] text-center">Preview not available for this file type.</Text>
                                  <Pressable onPress={() => Linking.openURL(docPreviewUrl)} className="px-4 py-2 bg-[#1a3a8f] rounded-lg active:opacity-80">
                                    <Text className="text-white text-[13px] font-semibold">Open File</Text>
                                  </Pressable>
                                </View>
                              ) : (
                                <View className="items-center justify-center py-8">
                                  <Text className="text-[13px] text-[#7a8499]">No preview available</Text>
                                </View>
                              )}
                            </View>
                          )}
                        </View>
                      )
                    })}
                  </View>
                )}

                {/* auto status */}
                <View
                  className="bg-white rounded-2xl overflow-hidden mb-3"
                  style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }}
                >
                  <View className="p-4 border-b border-[#f0f2f5]">
                    <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-widest">Before you decide</Text>
                  </View>
                  <View className="p-4">
                    <AutoStatusUpdate fileId={req.id || ""} onContinue={() => {}} onClose={onClose} />
                  </View>
                </View>

                {/* actions */}
                {showActions && (
                  <View className="flex-row gap-3 mb-4">
                    {canReject && (
                      <Pressable
                        onPress={openRejectSheet}
                        className="flex-1 items-center justify-center py-4 rounded-2xl border border-[#f1c0c0] bg-white active:opacity-80"
                      >
                        <Ionicons name="close" size={16} color="#c53030" />
                        <Text className="text-[14px] font-semibold text-[#c53030] mt-1">Reject</Text>
                      </Pressable>
                    )}
                    {canApprove && (
                      <Pressable
                        onPress={() => handleAction("approve")}
                        disabled={posting}
                        className="flex-1 items-center justify-center py-4 rounded-2xl bg-[#1f6b3f] active:bg-[#185a34]"
                        style={{ shadowColor: "#1f6b3f", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}
                      >
                        {posting && action === "approve"
                          ? <ActivityIndicator size="small" color="#fff" />
                          : <>
                              <Ionicons name="checkmark" size={16} color="#fff" />
                              <Text className="text-[14px] font-bold text-white mt-1">Approve</Text>
                            </>
                        }
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
            ) : (
              <View className="items-center justify-center py-24">
                {loading || selectedRequestId
                  ? <ActivityIndicator size="large" color="#14213a" />
                  : <>
                      <Ionicons name="document-text-outline" size={48} color="#c8cdd8" />
                      <Text className="text-[14px] text-[#7a8499] mt-3">No request selected</Text>
                    </>
                }
              </View>
            )}
          </ScrollView>

          {/* reject sheet */}
          {rejectSheet && (
            <Modal visible={rejectSheet} transparent animationType="none" onRequestClose={closeRejectSheet}>
              <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
                <Pressable className="flex-1 bg-[#14213a]/50" onPress={closeRejectSheet}>
                  <Animated.View
                    style={{ position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, transform: [{ translateY: sheetAnim }] }}
                  >
                    <Pressable onPress={e => e.stopPropagation()}>
                      <View className="p-5" style={{ paddingBottom: Platform.OS === "ios" ? 32 : 20 }}>
                        <View className="w-9 h-1 rounded-sm bg-[#e2e8f0] self-center mb-4" />
                        <Text className="text-[17px] font-bold text-[#1b2333] mb-1">Reject {empName}'s request?</Text>
                        <Text className="text-[13px] text-[#7a8499] mb-4">{req?.leaveTitle || "Special Leave"} · {fmtDate(req?.fromDate)}</Text>
                        <TextInput
                          value={comment}
                          onChangeText={v => { setComment(v); if (v.trim()) setCommentError("") }}
                          placeholder="Reason for rejecting (shared with the employee)…"
                          placeholderTextColor="#a3abbb"
                          multiline numberOfLines={4} textAlignVertical="top"
                          className={`border rounded-xl p-3 text-[13px] text-[#1b2333] min-h-[84px] ${commentError ? "border-[#c53030] bg-white" : "border-[#e7eaf0] bg-[#f3f5f9]"}`}
                        />
                        {!!commentError && <Text className="text-[12px] text-[#c53030] mt-1.5">{commentError}</Text>}
                        <View className="flex-row gap-2.5 mt-4">
                          <Pressable onPress={closeRejectSheet} className="flex-1 items-center py-[13px] rounded-xl bg-[#f3f5f9] active:opacity-80">
                            <Text className="text-[14px] font-semibold text-[#1b2333]">Go back</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => handleAction("reject")}
                            disabled={posting}
                            className="flex-1 items-center py-[13px] rounded-xl bg-[#c53030] active:opacity-80"
                          >
                            {posting && action === "reject"
                              ? <ActivityIndicator size="small" color="#fff" />
                              : <Text className="text-[14px] font-bold text-white">Reject</Text>
                            }
                          </Pressable>
                        </View>
                      </View>
                    </Pressable>
                  </Animated.View>
                </Pressable>
              </KeyboardAvoidingView>
            </Modal>
          )}
        </View>
      )}
    </Modal>
  )
}
