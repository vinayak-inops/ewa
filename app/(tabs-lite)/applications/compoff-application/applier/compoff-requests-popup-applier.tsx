import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import AutoStatusUpdate from "@/components/ui/auto-status-update"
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
import CompoffSubmitSuccess from "../_components/compoff-submit-success"

/* ── Types ── */

export interface CompoffRequest {
  _id: string
  employeeID: string
  fromDate: string
  toDate: string
  fromDuration: string
  toDuration: string
  availForDates?: string[]
  leaveCode?: string
  workflowState: string
  remarks?: string
  comment?: string
  createdOn: string
  uploadedBy?: string
  uploadTime?: string
  appliedDate?: string
  tenantCode: string
  organizationCode?: string
  approverID?: string
  approverName?: string
  approverPhone?: string
  workflowName?: string
  createdBy?: string
  isDeleted?: boolean
}

export interface CompoffRequestsApplierProps {
  isOpen: boolean
  onClose: () => void
  selectedRequestId: string | null
  initialSelectedRequest?: CompoffRequest | null
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

/* ── Helpers ── */

export function mapBackendToCompoffRequest(i: any): CompoffRequest {
  return {
    _id: String(i._id?.$oid ?? i._id ?? i.id ?? i.applicationId ?? ""),
    employeeID: i.employeeID || "",
    fromDate: i.fromDate || "",
    toDate: i.toDate || "",
    fromDuration: i.fromDuration || "",
    toDuration: i.toDuration || "",
    availForDates: Array.isArray(i.availForDates) ? i.availForDates : [],
    leaveCode: i.leaves?.[0]?.leaveCode || "",
    workflowState: i.workflowState || "PENDING",
    remarks: i.remarks || "",
    comment: i.comment || "",
    createdOn: i.createdOn || "",
    uploadedBy: i.uploadedBy || "",
    uploadTime: i.uploadTime,
    appliedDate: i.appliedDate || "",
    tenantCode: i.tenantCode || "",
    organizationCode: i.organizationCode || "",
    approverID: i.approverID || i.approvedBy || i.rejectedBy || i.cancelledBy || "",
    approverName: i.approverName || i.managerName || "",
    approverPhone: i.approverMobile || i.approverPhone || i.approverContact || "",
    workflowName: i.workflowName || "compOff Application",
    createdBy: i.createdBy || "",
    isDeleted: i.isDeleted ?? false,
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

const fmtDate = (v?: string) => {
  const d = parseDate(v)
  return d ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : (v || "—")
}

const fmtShort = (v?: string) => {
  const d = parseDate(v)
  return d ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : (v || "—")
}

function totalDays(from?: string, to?: string): string {
  const a = parseDate(from)
  const b = parseDate(to || from)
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

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-4 py-[13px] border-b border-[#e7eaf0]">
      <Text className="text-[13px] text-[#7a8499]">{label}</Text>
      <Text className="text-[13px] font-semibold text-[#1b2333] text-right flex-1">{value}</Text>
    </View>
  )
}

/* ── Main component ── */

export default function CompoffRequestsPopupApplier({
  isOpen, onClose, selectedRequestId, initialSelectedRequest, sourceCollectionName, onActionSuccess,
}: CompoffRequestsApplierProps) {
  const insets = useSafeAreaInsets()
  const collectionName = sourceCollectionName || "leaveApplication"

  const [fetchedRequest, setFetchedRequest] = useState<CompoffRequest | null>(initialSelectedRequest ?? null)
  // Always have something to show: the record fetched by _id if it matches, else the card's own data.
  const record: CompoffRequest | null =
    fetchedRequest && (!selectedRequestId || fetchedRequest._id === selectedRequestId)
      ? fetchedRequest
      : initialSelectedRequest && (!selectedRequestId || initialSelectedRequest._id === selectedRequestId)
        ? initialSelectedRequest
        : null

  const [showSuccess, setShowSuccess]   = useState(false)
  const [cancelSheetVisible, setCancelSheetVisible] = useState(false)
  const [cancelReason, setCancelReason] = useState("")
  const [cancelError, setCancelError]   = useState("")

  useEffect(() => {
    if (!isOpen) {
      setFetchedRequest(initialSelectedRequest ?? null)
      setShowSuccess(false)
      setCancelSheetVisible(false)
      setCancelReason("")
      setCancelError("")
    }
  }, [isOpen])

  // Seed from the card only when a different request is opened; depending on the object itself
  // would overwrite the record fetched by _id on every parent re-render.
  useEffect(() => {
    setFetchedRequest((prev) => (prev && prev._id === initialSelectedRequest?._id ? prev : initialSelectedRequest ?? null))
  }, [initialSelectedRequest?._id])

  const buildRequestData = useMemo(() => {
    const d: any[] = []
    if (selectedRequestId) d.push({ field: "_id", operator: "eq", value: selectedRequestId })
    return d
  }, [selectedRequestId])

  const { data: res, loading, refetch } = useGetRequest<any>({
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
      const found = list.map(mapBackendToCompoffRequest).find((r) => r._id === selectedRequestId)
      if (found) setFetchedRequest(found)
    }
  }, [res, selectedRequestId])

  const { loading: permsLoading } = useRolePermissions()
  const applierPerms = useScreenPermissions("applicationApplier", "compOff")
  const canCancel = !permsLoading && !!applierPerms?.cancel

  const { post: postAction, loading: posting } = usePostRequest({
    url: "leaveApplication",
    onSuccess: () => { setShowSuccess(true); setCancelSheetVisible(false); onActionSuccess?.() },
    onError: () => { setCancelError("Action failed. Please try again.") },
  })

  const ws = (record?.workflowState || "").toUpperCase()
  const isProcessed = ["APPROVED", "REJECTED", "CANCELLED", "CANCEL", "FAILED"].includes(ws)
  const isPending = !isProcessed

  const handleCancel = () => {
    if (!record) return
    if (!cancelReason.trim()) { setCancelError("Please add a reason."); return }

    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOnIST = `${ist.getFullYear()}-${pad(ist.getMonth() + 1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.${String(ist.getMilliseconds()).padStart(3, "0")}+05:30`

    postAction({
      tenant: record.tenantCode || "", action: "cancel", id: record._id, event: "application",
      collectionName: "leaveApplication",
      data: {
        _id: record._id,
        tenantCode: record.tenantCode || "",
        workflowName: record.workflowName || "compOff Application",
        stateEvent: "CANCELLED",
        organizationCode: record.organizationCode || "",
        isDeleted: record.isDeleted ?? false,
        employeeID: record.employeeID,
        fromDate: record.fromDate, toDate: record.toDate,
        fromDuration: record.fromDuration, toDuration: record.toDuration,
        availForDates: record.availForDates || [],
        remarks: record.remarks,
        uploadedBy: record.uploadedBy || "",
        createdOn: record.createdOn || createdOnIST,
        uploadTime: record.uploadTime,
        appliedDate: record.appliedDate,
        workflowState: "CANCELLED", action: "cancel", comment: cancelReason,
        approverID: record.approverID || "",
      },
    })
  }

  if (showSuccess) {
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <CompoffSubmitSuccess
          variant="cancel"
          rows={[
            { label: "Employee ID", value: record?.employeeID || "—" },
            { label: "From Date",   value: fmtDate(record?.fromDate) },
            { label: "To Date",     value: fmtDate(record?.toDate)   },
          ]}
          onDone={() => { setShowSuccess(false); onClose() }}
        />
      </Modal>
    )
  }

  /* ── Main render ── */

  const sc = record ? statusConfig(record.workflowState) : null
  const period = record
    ? record.fromDate && record.toDate && record.fromDate !== record.toDate
      ? `${fmtShort(record.fromDate)} – ${fmtShort(record.toDate)}`
      : fmtShort(record.fromDate)
    : "—"
  const durationText = record
    ? record.fromDuration && record.toDuration && record.fromDuration !== record.toDuration
      ? `${record.fromDuration} – ${record.toDuration}`
      : record.fromDuration || record.toDuration
    : ""
  const headerDate = record?.createdOn || record?.appliedDate

  const detailRows: [string, string | undefined][] = record ? [
    ["Reason", record.remarks],
    ["Applied on", record.createdOn
      ? formatDateTimeIST(record.createdOn)
      : record.appliedDate ? fmtDate(record.appliedDate) : ""],
    ["Avail for", record.availForDates?.length ? record.availForDates.map(fmtDate).join(", ") : ""],
    ["Duration", durationText],
    ["Leave code", record.leaveCode],
    ["Employee ID", record.employeeID],
    ["Approver", record.approverName || record.approverID],
    ["Comment", record.comment],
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
              {!!(record?._id || selectedRequestId) && (
                <Text className="text-[11px] text-[#7fa6ff] mt-0.5" numberOfLines={1}>
                  {record?._id || selectedRequestId}
                </Text>
              )}
              {!!record && (
                <Text className="text-[11px] text-[#aab4c8] mt-0.5" numberOfLines={1}>
                  {["Comp off", record.employeeID, headerDate ? `Applied ${fmtShort(headerDate)}` : ""].filter(Boolean).join(" · ")}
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
          {record ? (
            <View className="px-4">

              {/* Summary card (overlaps the navy header) */}
              <View className="bg-white rounded-[14px] border border-[#e7eaf0] mb-5"
                style={{ shadowColor: "#14213a", shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}>
                <View className="flex-row items-start gap-3 p-4">
                  <View className="w-10 h-10 rounded-[10px] bg-[#fff3e0] items-center justify-center flex-shrink-0">
                    <Ionicons name="refresh-outline" size={19} color="#e65100" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">Comp off application</Text>
                    <Text className="text-xs text-[#7a8499] mt-0.5" numberOfLines={1}>{durationText || period}</Text>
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
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{fmtShort(record.fromDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">To</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{fmtShort(record.toDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">Total</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{totalDays(record.fromDate, record.toDate)}</Text>
                  </View>
                </View>
              </View>

              {/* Status timeline (live, from AutoStatusUpdate) */}
              <View className="bg-white rounded-[14px] border border-[#e7eaf0] px-4 py-2 mb-5">
                <AutoStatusUpdate
                  fileId={record._id}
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
              {loading ? (
                <ActivityIndicator size="large" color="#e65100" />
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
        {record && isPending && (
          <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0] flex-row gap-3"
            style={{ paddingBottom: insets.bottom + 12, paddingTop: 12, paddingHorizontal: 16 }}>
            {canCancel && (
              <Pressable
                onPress={() => { setCancelReason(""); setCancelError(""); setCancelSheetVisible(true) }}
                className="flex-1 py-[14px] rounded-xl items-center border"
                style={{ borderColor: "#f1c0c0" }}
              >
                <Text className="text-sm font-semibold text-[#c53030]">Cancel request</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => { if (record.approverPhone) Linking.openURL(`tel:${record.approverPhone}`) }}
              disabled={!record.approverPhone}
              className="flex-1 py-[14px] rounded-xl items-center bg-[#1f6b3f]"
              style={{ opacity: record.approverPhone ? 1 : 0.5 }}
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
                  Your comp off request for {period} will be withdrawn. You can apply again later.
                </Text>
                <TextInput
                  value={cancelReason}
                  onChangeText={(v) => { setCancelReason(v); if (v.trim()) setCancelError("") }}
                  placeholder="Reason for cancellation"
                  placeholderTextColor="#7a8499"
                  multiline
                  className="bg-[#f3f5f9] rounded-xl px-[14px] py-3 text-[13px] text-[#1b2333] mb-2"
                  style={{ minHeight: 60, textAlignVertical: "top", borderWidth: cancelError ? 1 : 0, borderColor: "#c53030" }}
                />
                {!!cancelError && <Text className="text-xs text-[#c53030] mb-3">{cancelError}</Text>}
                <View className="flex-row gap-[10px] mt-1">
                  <Pressable
                    onPress={() => { setCancelSheetVisible(false); setCancelReason(""); setCancelError("") }}
                    className="flex-1 py-[14px] rounded-xl items-center bg-[#f3f5f9]"
                  >
                    <Text className="text-sm font-semibold text-[#1b2333]">Keep it</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleCancel}
                    disabled={posting}
                    className="flex-1 py-[14px] rounded-xl items-center bg-[#c53030]"
                    style={{ opacity: posting ? 0.5 : 1 }}
                  >
                    {posting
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
