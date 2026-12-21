import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useByteToBase64 } from "@/hooks/api/file-handle/useByteToBase64"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useState } from "react"
import {
  ActivityIndicator, Image, KeyboardAvoidingView,
  Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import SpecialLeaveSubmitSuccess from "../special-leave-submit-success"

interface SpecialLeaveRequest {
  id: string
  employeeID: string
  uploadedBy: string
  fromDate?: string
  toDate?: string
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
  approverPhone?: string
  lastDayOfWork?: string
  noOfDays?: number | string
  DOBOfChild?: string
  AdoptionPlacementDate?: string
  leaveTitle?: string
  typeOfAbsence?: string
}

export interface SpecialLeaveRequestsApplierProps {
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

function formatDDMMYYYY(value?: string) {
  if (!value) return "—"
  try {
    if (/^\d{2}-\d{2}-\d{4}$/.test(value)) {
      const [dd, mm, yyyy] = value.split("-").map(Number)
      return new Date(yyyy!, mm! - 1, dd!).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    }
    return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  } catch { return value }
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

function parseDate(v?: string): Date | null {
  if (!v) return null
  if (/^\d{2}-\d{2}-\d{4}/.test(v)) { const [dd, mm, yyyy] = v.slice(0, 10).split("-").map(Number); return new Date(yyyy!, mm! - 1, dd!) }
  const d = new Date(v)
  return isNaN(d.getTime()) ? null : d
}

function shortDate(v?: string) {
  const d = parseDate(v)
  return d ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "—"
}

function totalDaysOf(r: SpecialLeaveRequest): string {
  let n = Number(r.noOfDays) || 0
  if (!n && r.leaves && r.leaves.length) {
    n = r.leaves.reduce((a, l) => a + (/full/i.test(l.duration || "") ? 1 : 0.5), 0)
  } else {
    const f = parseDate(r.fromDate), t = parseDate(r.toDate)
    if (f && t) n = Math.round((t.getTime() - f.getTime()) / 86400000) + 1
  }
  if (!n) return "—"
  return `${n} ${n === 1 ? "day" : "days"}`
}

export function mapBackendToSpecialLeaveRequest(item: any): SpecialLeaveRequest {
  return mapBackend(item)
}

function mapBackend(item: any): SpecialLeaveRequest {
  return {
    id: String(item._id?.$oid ?? item._id ?? item.id ?? item.applicationId ?? ""),
    approverPhone: item.approverPhone || item.approverMobile || item.approverContact || "",
    uploadedBy: item.uploadedBy || "",
    employeeID: item.employeeID || "",
    fromDate: item.fromDate || "",
    toDate: item.toDate || "",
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
    lastDayOfWork: item.lastDayOfWork || "",
    noOfDays: item.noOfDays,
    DOBOfChild: item.DOBOfChild || "",
    AdoptionPlacementDate: item.AdoptionPlacementDate || "",
    leaveTitle: item.leaveTitle || "",
    typeOfAbsence: item.typeOfAbsence || "",
  }
}


const CARD_SHADOW = { shadowColor: "#14213a", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 } as const

export default function SpecialLeaveRequestsPopupApplier({
  isOpen, onClose, initialSelectedRequest, selectedRequestId, sourceCollectionName, onActionSuccess,
}: SpecialLeaveRequestsApplierProps) {
  const insets = useSafeAreaInsets()
  const [fetched, setFetched]           = useState<SpecialLeaveRequest | null>(null)
  const [cancelSheet, setCancelSheet]   = useState(false)
  const [cancelReason, setCancelReason] = useState("")
  const [cancelError, setCancelError]   = useState("")
  const [submitSuccess, setSubmitSuccess] = useState(false)
  const [docPreviewIdx, setDocPreviewIdx] = useState<number | null>(null)
  const [docPreviewUrl, setDocPreviewUrl] = useState("")

  const { loading: permsLoading } = useRolePermissions()
  const applierPerms = useScreenPermissions("applicationApplier", "specialLeave")
  const canCancel = !permsLoading && !!applierPerms?.cancel

  const { fetchByteArray, loading: docLoading, error: docError } = useByteToBase64()

  const req: SpecialLeaveRequest | null =
    fetched && fetched.id === selectedRequestId ? fetched
    : initialSelectedRequest && initialSelectedRequest.id === selectedRequestId ? initialSelectedRequest
    : null

  const collectionName = useMemo(() => {
    if (sourceCollectionName) return sourceCollectionName
    const w = req?.workflowState?.toUpperCase()
    if (w?.includes("APPROVED") || w?.includes("REJECTED") || w?.includes("CANCELLED")) return "specialLeaveApplicationTransaction"
    return "specialLeaveApplication"
  }, [req?.workflowState, sourceCollectionName])

  const ws          = req?.workflowState?.toUpperCase() || ""
  const isProcessed = ws === "APPROVED" || ws === "REJECTED" || ws === "CANCELLED" || ws === "FAILED"
  const showCancel  = !isProcessed && canCancel && collectionName !== "specialLeaveApplicationTransaction"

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
      const list = Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : []
      const mapped = list.map(mapBackend)
      const found = mapped.find((r: SpecialLeaveRequest) => r.id === selectedRequestId)
      if (found) setFetched(found)
    },
    onError: () => {},
  })

  useEffect(() => { if (selectedRequestId) refetch() }, [selectedRequestId])
  useEffect(() => {
    if (!isOpen) { setFetched(null); setCancelSheet(false); setCancelReason(""); setCancelError(""); setSubmitSuccess(false); setDocPreviewIdx(null); setDocPreviewUrl("") }
  }, [isOpen])

  const openSheet  = () => { setCancelReason(""); setCancelError(""); setCancelSheet(true) }
  const closeSheet = () => setCancelSheet(false)

  const { post: postCancel, loading: cancelling } = usePostRequest({
    url: collectionName,
    onSuccess: () => { closeSheet(); setSubmitSuccess(true); onActionSuccess?.() },
    onError:   () => setCancelError("Failed to cancel. Please try again."),
  })

  const handleCancel = () => {
    if (!cancelReason.trim()) { setCancelError("Please add a reason."); return }
    if (!req) return
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOn = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.${pad(ist.getMilliseconds())}+05:30`
    postCancel({
      tenant: req.tenantCode || "",
      action: "insert",
      id: req.id,
      event: "application",
      collectionName,
      data: {
        _id: req.id,
        tenantCode: req.tenantCode || "",
        workflowName: req.workflowName || "specialLeave Application",
        stateEvent: "CANCEL",
        leaveCode: req.leaveCode,
        leaveTitle: req.leaveTitle,
        typeOfAbsence: req.typeOfAbsence,
        lastDayOfWork: req.lastDayOfWork,
        noOfDays: req.noOfDays,
        DOBOfChild: req.DOBOfChild,
        AdoptionPlacementDate: req.AdoptionPlacementDate,
        organizationCode: req.organizationCode || "",
        isDeleted: req.isDeleted || false,
        employeeID: req.employeeID,
        fromDate: req.fromDate,
        toDate: req.toDate,
        leaves: req.leaves,
        appliedDate: req.appliedDate,
        uploadTime: req.uploadTime || createdOn,
        uploadedBy: req.uploadedBy || "user",
        createdOn: req.createdOn || createdOn,
        workflowState: req.workflowState,
        remarks: req.remarks,
        action: "cancel",
        comment: cancelReason.trim(),
        cancelledBy: req.approverID || req.employeeID || "",
      },
    })
  }

  const callApprover = () => { if (req?.approverPhone) Linking.openURL(`tel:${req.approverPhone}`) }

  const successRows = req ? [
    { label: "Leave Title", value: req.leaveTitle || "Special Leave" },
    { label: "From Date", value: formatDDMMYYYY(req.fromDate) },
    { label: "To Date",   value: formatDDMMYYYY(req.toDate) },
    { label: "No. of Days", value: req.noOfDays != null ? String(req.noOfDays) : "—" },
    { label: "Status",    value: "Cancelled" },
  ] : undefined

  const st = statusConfig(req?.workflowState || "")
  const codes = req ? Array.from(new Set([...(req.leaves || []).map(l => l.leaveCode).filter(Boolean), ...(req.leaveCode ? [req.leaveCode] : [])])) : []
  const appliedOn = req ? formatDDMMYYYY(req.appliedDate || req.createdOn) : ""
  const sameDay = !!req && req.fromDate === req.toDate

  const detailRows: Array<[string, string]> = req ? ([
    ["Leave type", codes.join(", ")],
    ["Absence type", req.typeOfAbsence || ""],
    ["Reason", req.remarks],
    ["Last day of work", req.lastDayOfWork ? formatDDMMYYYY(req.lastDayOfWork) : ""],
    ["DOB of child", req.DOBOfChild ? formatDDMMYYYY(req.DOBOfChild) : ""],
    ["Adoption date", req.AdoptionPlacementDate ? formatDDMMYYYY(req.AdoptionPlacementDate) : ""],
    ["Applied on", appliedOn === "—" ? "" : appliedOn],
    ["Employee ID", req.employeeID],
    ["Applied by", req.uploadedBy],
    ["Approver", req.approverID || ""],
    ["Comment", req.comment || ""],
  ] as Array<[string, string]>).filter(([, v]) => !!v && v !== "—") : []

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {submitSuccess ? (
        <SpecialLeaveSubmitSuccess variant="cancel" rows={successRows} onDone={onClose} />
      ) : (
        <View className="flex-1 bg-[#f3f5f9]">
          {/* Header */}
          <View className="bg-[#14213a] px-4 pt-4 pb-14">
            <View className="flex-row items-center gap-3">
              <Pressable onPress={onClose} className="w-9 h-9 rounded-full bg-white/10 items-center justify-center active:bg-white/20" hitSlop={8}>
                <Ionicons name="arrow-back" size={18} color="#fff" />
              </Pressable>
              <View className="flex-1">
                <Text className="text-[18px] font-bold text-white">Request details</Text>
                {!!req?.id && <Text className="text-[12px] font-semibold text-[#7fa6ff] mt-0.5" numberOfLines={1}>{req.id}</Text>}
                {!!req && (
                  <Text className="text-[12px] text-white/60 mt-0.5" numberOfLines={1}>
                    {req.leaveTitle || "Special Leave"}{req.employeeID ? ` · ${req.employeeID}` : ""}{appliedOn && appliedOn !== "—" ? ` · Applied ${appliedOn}` : ""}
                  </Text>
                )}
              </View>
            </View>
          </View>

          <ScrollView className="-mt-10" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 140 }}>
            {req ? (
              <View className="px-4">
                {/* summary card */}
                <View className="bg-white rounded-2xl p-4 mb-3" style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 }}>
                  <View className="flex-row items-center gap-3 mb-4">
                    <View className="w-11 h-11 rounded-xl bg-[#f3e8ff] items-center justify-center">
                      <Ionicons name="document-text-outline" size={22} color="#7c3aed" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-[15px] font-bold text-[#1b2333]" numberOfLines={1}>{req.leaveTitle || "Special Leave"}</Text>
                      <Text className="text-[12px] text-[#7a8499] mt-0.5">{req.typeOfAbsence || codes.join(", ") || "—"}</Text>
                    </View>
                    <View className={`rounded-2xl px-3 py-1 ${st.bgClass}`}>
                      <Text className={`text-[11px] font-semibold ${st.textClass}`}>{st.label}</Text>
                    </View>
                  </View>
                  <View className="flex-row border-t border-[#f0f2f5] pt-3">
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#7a8499]">From</Text>
                      <Text className="text-[14px] font-bold text-[#1b2333] mt-0.5">{shortDate(req.fromDate)}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#7a8499]">To</Text>
                      <Text className="text-[14px] font-bold text-[#1b2333] mt-0.5">{sameDay ? shortDate(req.fromDate) : shortDate(req.toDate)}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#7a8499]">Total</Text>
                      <Text className="text-[14px] font-bold text-[#1b2333] mt-0.5">{totalDaysOf(req)}</Text>
                    </View>
                  </View>
                </View>

                {/* status timeline */}
                <View className="bg-white rounded-2xl p-4 mb-3" style={CARD_SHADOW}>
                  <AutoStatusUpdate fileId={req.id || ""} onContinue={() => {}} onClose={onClose} />
                </View>

                {/* details */}
                {detailRows.length > 0 && (
                  <View className="bg-white rounded-2xl p-4 mb-3" style={CARD_SHADOW}>
                    <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-widest mb-3">Details</Text>
                    {detailRows.map(([label, value], i) => (
                      <View key={label} className={`flex-row items-start justify-between py-[11px] ${i < detailRows.length - 1 ? "border-b border-[#f0f2f5]" : ""}`}>
                        <Text className="text-[13px] text-[#7a8499] w-32 flex-shrink-0">{label}</Text>
                        <Text className="text-[13px] font-semibold text-[#1b2333] flex-1 text-right">{value}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* leaves table */}
                {Array.isArray(req.leaves) && req.leaves.length > 0 && (
                  <View className="bg-white rounded-2xl overflow-hidden mb-3" style={CARD_SHADOW}>
                    <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-widest p-4 pb-2">Leaves</Text>
                    <View className="flex-row bg-[#f3f5f9] border-t border-b border-[#e7eaf0] px-4 py-2">
                      <Text className="text-[11px] font-bold text-[#7a8499] flex-1">Date</Text>
                      <Text className="text-[11px] font-bold text-[#7a8499] flex-1">Code</Text>
                      <Text className="text-[11px] font-bold text-[#7a8499] flex-1">Duration</Text>
                    </View>
                    {req.leaves.map((l, idx) => (
                      <View key={idx} className="flex-row px-4 py-2 border-b border-[#f0f2f5]">
                        <Text className="text-[13px] text-[#1b2333] flex-1">{formatDDMMYYYY(l.date)}</Text>
                        <Text className="text-[13px] text-[#1b2333] flex-1">{l.leaveCode}</Text>
                        <Text className="text-[13px] text-[#1b2333] flex-1">{l.duration}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* documents */}
                {Array.isArray(req.documents) && req.documents.length > 0 && (
                  <View className="bg-white rounded-2xl overflow-hidden mb-3" style={CARD_SHADOW}>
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
              </View>
            ) : (
              <View className="items-center justify-center py-24">
                {loading || selectedRequestId
                  ? <ActivityIndicator size="large" color="#14213a" />
                  : <>
                      <Ionicons name="calendar-outline" size={48} color="#c8cdd8" />
                      <Text className="text-[14px] text-[#7a8499] mt-3">No request selected</Text>
                    </>
                }
              </View>
            )}
          </ScrollView>

          {/* footer */}
          {!!req && (
            <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0] px-4 pt-3 flex-row gap-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
              {showCancel && (
                <Pressable onPress={openSheet} className="flex-1 items-center justify-center py-[14px] rounded-xl border border-[#e3a3a3] bg-white active:opacity-80">
                  <Text className="text-[14px] font-semibold text-[#c53030]">Cancel request</Text>
                </Pressable>
              )}
              <Pressable
                onPress={callApprover}
                disabled={!req.approverPhone}
                className={`flex-1 flex-row items-center justify-center gap-2 py-[14px] rounded-xl bg-[#1f6b3f] active:opacity-80 ${req.approverPhone ? "" : "opacity-40"}`}
              >
                <Ionicons name="call-outline" size={16} color="#fff" />
                <Text className="text-[14px] font-bold text-white">Call approver</Text>
              </Pressable>
            </View>
          )}

          {/* cancel sheet */}
          {cancelSheet && (
            <Pressable className="absolute inset-0 bg-[#14213a]/50 justify-end" onPress={closeSheet}>
              <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
                <Pressable onPress={e => e.stopPropagation()} className="bg-white rounded-t-[20px] p-5" style={{ paddingBottom: Math.max(insets.bottom, 20) }}>
                  <View className="w-9 h-1 rounded-sm bg-[#e2e8f0] self-center mb-4" />
                  <Text className="text-[17px] font-bold text-[#1b2333] mb-1">Cancel this application?</Text>
                  <Text className="text-[13px] text-[#7a8499] mb-4">Please provide a reason for cancelling.</Text>
                  <TextInput
                    value={cancelReason}
                    onChangeText={v => { setCancelReason(v); if (v.trim()) setCancelError("") }}
                    placeholder="Reason for cancelling…"
                    placeholderTextColor="#a3abbb"
                    multiline numberOfLines={4} textAlignVertical="top"
                    className={`border rounded-xl p-3 text-[13px] text-[#1b2333] min-h-[84px] ${cancelError ? "border-[#c53030] bg-white" : "border-[#e7eaf0] bg-[#f3f5f9]"}`}
                  />
                  {!!cancelError && <Text className="text-[12px] text-[#c53030] mt-1.5">{cancelError}</Text>}
                  <View className="flex-row gap-2.5 mt-4">
                    <Pressable onPress={closeSheet} className="flex-1 items-center py-[13px] rounded-xl bg-[#f3f5f9] active:opacity-80">
                      <Text className="text-[14px] font-semibold text-[#1b2333]">Go back</Text>
                    </Pressable>
                    <Pressable onPress={handleCancel} disabled={cancelling} className="flex-1 items-center py-[13px] rounded-xl bg-[#c53030] active:opacity-80">
                      {cancelling ? <ActivityIndicator size="small" color="#fff" /> : <Text className="text-[14px] font-bold text-white">Confirm Cancel</Text>}
                    </Pressable>
                  </View>
                </Pressable>
              </KeyboardAvoidingView>
            </Pressable>
          )}
        </View>
      )}
    </Modal>
  )
}
