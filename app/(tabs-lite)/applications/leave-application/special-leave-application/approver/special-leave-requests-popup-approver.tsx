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
  ActivityIndicator, Image, KeyboardAvoidingView,
  Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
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
  if (!name) return "?"
  if (/^\d+$/.test(name.trim())) return name.trim().slice(-2)
  const p = name.trim().split(/\s+/)
  if (p.length === 1) return p[0]!.slice(0, 2).toUpperCase()
  return (p[0]![0]! + p[p.length - 1]![0]!).toUpperCase()
}

function mapBackend(item: any): SpecialLeaveRequest {
  return {
    id: String(item._id?.$oid ?? item._id ?? item.id ?? item.applicationId ?? ""),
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
  const insets = useSafeAreaInsets()
  const [req, setReq]                     = useState<SpecialLeaveRequest | null>(initialSelectedRequest || null)
  const [action, setAction]               = useState<"approve" | "reject" | "cancel" | null>(null)
  const [comment, setComment]             = useState("")
  const [commentError, setCommentError]   = useState("")
  const [submitSuccess, setSubmitSuccess] = useState<"approve" | "reject" | "cancel" | null>(null)
  const [rejectSheet, setRejectSheet]     = useState(false)
  const [docPreviewIdx, setDocPreviewIdx] = useState<number | null>(null)
  const [docPreviewUrl, setDocPreviewUrl] = useState("")
  const [sheetAction, setSheetAction] = useState<"approve" | "reject" | "cancel">("approve")

  const { loading: permsLoading } = useRolePermissions()
  const approverPerms = useScreenPermissions("applicationApprover", "specialLeave")
  const canApprove    = !permsLoading && !!approverPerms?.approve
  const canReject     = !permsLoading && !!approverPerms?.reject
  const canCancel     = !permsLoading && !!approverPerms?.cancel

  const { fetchByteArray, loading: docLoading, error: docError } = useByteToBase64()

  const collectionName = useMemo(() => {
    if (sourceCollectionName) return sourceCollectionName
    const ws = req?.workflowState?.toUpperCase()
    if (ws?.includes("APPROVED") || ws?.includes("REJECTED") || ws?.includes("CANCELLED")) return "specialLeaveApplicationTransaction"
    return "specialLeaveApplication"
  }, [req?.workflowState, sourceCollectionName])

  const ws          = req?.workflowState?.toUpperCase() || ""
  const isProcessed = ["APPROVED", "REJECT", "CANCEL", "FAIL"].some(k => ws.includes(k))
  const showActions = !isProcessed && (canApprove || canReject || canCancel) && collectionName !== "specialLeaveApplicationTransaction"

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

  const openSheet = (act: "approve" | "reject" | "cancel") => {
    setSheetAction(act); setComment(""); setCommentError(""); setRejectSheet(true)
  }
  const closeRejectSheet = () => { setRejectSheet(false); setComment(""); setCommentError("") }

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

  const handleAction = (act: "approve" | "reject" | "cancel") => {
    if (!req) return
    if ((act === "reject" || act === "cancel") && !comment.trim()) {
      setCommentError(`Please enter a reason to ${act === "cancel" ? "cancel" : "reject"}.`); return
    }
    setAction(act)
    const stateEvent = act === "approve" ? "NEXT" : act === "cancel" ? "CANCEL" : "REJECT"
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
    else if (act === "cancel" && approverId) data.cancelledBy = approverId
    postAction({ tenant: req.tenantCode || "", action: "insert", id: req.id, event: "application", collectionName, data })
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
  const leavePeriod = `${fmtDate(req?.fromDate)}${req?.toDate && req.toDate !== req.fromDate ? ` – ${fmtDate(req.toDate)}` : ""}`

  const successRows = req ? [
    { label: "Employee",    value: empName },
    { label: "Leave Title", value: req.leaveTitle || "Special Leave" },
    { label: "From Date",   value: fmtDate(req.fromDate) },
    { label: "To Date",     value: fmtDate(req.toDate) },
    { label: "Status",      value: submitSuccess === "approve" ? "Approved" : submitSuccess === "cancel" ? "Cancelled" : "Rejected" },
  ] : undefined

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {submitSuccess ? (
        <SpecialLeaveSubmitSuccess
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
                  <Text className="text-[11px] text-[#aab4c8] mt-0.5">Special leave application · {appliedLabel(req?.createdOn ?? req?.appliedDate)}</Text>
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
            keyboardShouldPersistTaps="handled"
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
                      <Ionicons name="calendar-outline" size={18} color="#1f6b3f" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-[15px] font-bold text-[#1b2333]">{req.leaveTitle || "Special Leave"}</Text>
                      <Text className="text-xs text-[#7a8499] mt-px">{req.typeOfAbsence || "Special leave"}</Text>
                    </View>
                    <View className={`rounded-2xl px-2.5 py-1 ${statusConfig(req.workflowState || "").bgClass}`}>
                      <Text className={`text-xs font-semibold ${statusConfig(req.workflowState || "").textClass}`}>
                        {statusConfig(req.workflowState || "").label}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row mt-4 pt-3.5 border-t border-[#e7eaf0]">
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#7a8499] mb-1">From</Text>
                      <Text className="text-[15px] font-bold text-[#1b2333]">{fmtDate(req.fromDate)}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#7a8499] mb-1">To</Text>
                      <Text className="text-[15px] font-bold text-[#1b2333]">{fmtDate(req.toDate)}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#7a8499] mb-1">Days</Text>
                      <Text className="text-[15px] font-bold text-[#1b2333]">{req.noOfDays != null && req.noOfDays !== "" ? String(req.noOfDays) : "—"}</Text>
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
                    ...(req.typeOfAbsence         ? [{ label: "Type",          value: req.typeOfAbsence }] : []),
                    ...(req.lastDayOfWork         ? [{ label: "Last day work", value: fmtDate(req.lastDayOfWork) }] : []),
                    ...(req.DOBOfChild            ? [{ label: "DOB of child",  value: fmtDate(req.DOBOfChild) }] : []),
                    ...(req.AdoptionPlacementDate ? [{ label: "Adoption date", value: fmtDate(req.AdoptionPlacementDate) }] : []),
                    ...(req.uploadTime            ? [{ label: "Upload time",   value: formatDateTime(req.uploadTime) }] : []),
                    ...(req.appliedDate           ? [{ label: "Applied date",  value: fmtDate(req.appliedDate) }] : []),
                    ...(req.comment               ? [{ label: "Comment",       value: req.comment }] : []),
                    { label: "Employee ID", value: req.employeeID || "—" },
                  ].map((row, i) => (
                    <View key={row.label} className={`flex-row justify-between items-center py-3.5 px-4 gap-4 ${i === 0 ? "" : "border-t border-slate-100"}`}>
                      <Text className="text-sm text-slate-500 flex-1">{row.label}</Text>
                      <Text className="text-sm font-semibold text-[#1b2333] text-right">{row.value}</Text>
                    </View>
                  ))}
                </View>

                {/* leaves table */}
                {Array.isArray(req.leaves) && req.leaves.length > 0 && (
                  <View
                    className="bg-white rounded-2xl border border-[#e7eaf0] overflow-hidden mb-5"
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
                    className="bg-white rounded-2xl border border-[#e7eaf0] overflow-hidden mb-5"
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

                {/* Status timeline */}
                <View className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-5">
                  <AutoStatusUpdate fileId={req.id || ""} onContinue={() => {}} onClose={onClose} />
                </View>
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
                        ? `${empName}'s special leave request for ${leavePeriod} will be approved.`
                        : sheetAction === "cancel"
                          ? `${empName}'s special leave request for ${leavePeriod} will be withdrawn.`
                          : `${empName}'s special leave request for ${leavePeriod} will be rejected and the employee notified.`}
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
