import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { useAppSelector } from "@/hooks/useAppSelector"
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
import EditPunchSubmitSuccess from "../_components/edit-punch-submit-success"

/* ── Types ── */

export interface EditPunchRecord {
  _id: string
  employeeID: string
  punchedTime?: string
  transactionTime?: string
  inOut?: string
  typeOfMovement?: string
  newAttendanceDate?: string
  attendanceDate?: string
  appliedDate?: string
  remarks?: string
  comment?: string
  workflowState?: string
  createdOn?: string
  workflowName?: string
  stateEvent?: string
  isDeleted?: boolean
  tenantCode?: string
  organizationCode?: string
  approverID?: string
  approverName?: string
  approverPhone?: string
}

export interface EditPunchRequestsApplierProps {
  isOpen: boolean
  onClose: () => void
  selectedRequestId: string | null
  initialSelectedRequest?: EditPunchRecord | null
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

/* ── Helpers ── */

export function mapBackendToEditPunchRecord(item: any): EditPunchRecord {
  return {
    _id: String(item._id?.$oid ?? item._id ?? item.id ?? item.applicationId ?? ""),
    employeeID: item.employeeID || "",
    punchedTime: item.punchedTime || "",
    transactionTime: item.transactionTime || "",
    inOut: item.inOut || "",
    typeOfMovement: item.typeOfMovement || "",
    newAttendanceDate: item.newAttendanceDate || "",
    attendanceDate: item.attendanceDate || "",
    appliedDate: item.appliedDate || "",
    remarks: item.remarks || "",
    comment: item.comment || "",
    workflowState: item.workflowState || "",
    createdOn: item.createdOn,
    workflowName: item.workflowName || "EditPunch Application",
    stateEvent: item.stateEvent,
    isDeleted: item.isDeleted,
    tenantCode: item.tenantCode || "",
    organizationCode: item.organizationCode || "",
    approverID: item.approverID || item.approvedBy || item.rejectedBy || item.cancelledBy || "",
    approverName: item.approverName || item.managerName || "",
    approverPhone: item.approverMobile || item.approverPhone || item.approverContact || "",
  }
}

function parseDate(v?: string): Date | null {
  if (!v) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    const [y, m, d] = v.split("-").map(Number)
    return new Date(y!, m! - 1, d)
  }
  if (/^\d{2}-\d{2}-\d{4}$/.test(v)) {
    const [dd, mm, yyyy] = v.split("-").map(Number)
    return new Date(yyyy!, mm! - 1, dd)
  }
  const d = new Date(v)
  return isNaN(d.getTime()) ? null : d
}

function fmtDate(v?: string) {
  const d = parseDate(v)
  return d ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : (v || "—")
}

function fmtShort(v?: string) {
  const d = parseDate(v)
  return d ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : (v || "—")
}

/** Time of day from "2025-09-04T07:00:00" style strings (no timezone shifting). */
function fmtTime(v?: string) {
  if (!v) return "—"
  if (v.includes("T")) {
    const timePart = v.split("T")[1]?.split("+")[0]?.split("Z")[0]?.split(".")[0] || ""
    const parts = timePart.split(":")
    if (parts.length >= 2) {
      const h = parseInt(parts[0]!, 10)
      const m = parts[1]!.padStart(2, "0")
      return `${String(h % 12 || 12).padStart(2, "0")}:${m} ${h >= 12 ? "PM" : "AM"}`
    }
  }
  return /^\d{1,2}:\d{2}/.test(v) ? v.slice(0, 5) : v
}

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

/* ── Component ── */

export default function EditPunchRequestsPopupApplier({
  isOpen,
  onClose,
  selectedRequestId,
  initialSelectedRequest,
  sourceCollectionName,
  onActionSuccess,
}: EditPunchRequestsApplierProps) {
  const insets = useSafeAreaInsets()

  const [fetchedRecord, setFetchedRecord] = useState<EditPunchRecord | null>(initialSelectedRequest ?? null)
  // Always have something to show: the record fetched by _id if it matches, else the card's own data.
  const record: EditPunchRecord | null =
    fetchedRecord && (!selectedRequestId || fetchedRecord._id === selectedRequestId)
      ? fetchedRecord
      : initialSelectedRequest && (!selectedRequestId || initialSelectedRequest._id === selectedRequestId)
        ? initialSelectedRequest
        : null

  const [cancelSheetVisible, setCancelSheetVisible] = useState(false)
  const [cancelReason, setCancelReason] = useState("")
  const [cancelLoading, setCancelLoading] = useState(false)
  const [cancelError, setCancelError] = useState("")
  const [submitDone, setSubmitDone] = useState(false)

  const employeeId = useAppSelector(s => s.role.employeeId) ?? ""
  const { loading: permsLoading } = useRolePermissions()
  const perms     = useScreenPermissions("applicationApplier", "editPunchApplication")
  const canCancel = !permsLoading && !!perms?.cancel

  const collectionName = useMemo(
    () => sourceCollectionName || "editPunchApplication",
    [sourceCollectionName],
  )

  const fetchData = useMemo(() => {
    if (!selectedRequestId) return []
    return [{ field: "_id", operator: "eq", value: selectedRequestId }]
  }, [selectedRequestId])

  const { data: res, loading, refetch } = useGetRequest<any>({
    url: `${collectionName}/search?offset=0&limit=1`,
    method: "POST",
    data: fetchData,
    enabled: Boolean(selectedRequestId),
    onError: () => {},
  })

  useEffect(() => {
    if (!isOpen) {
      setFetchedRecord(initialSelectedRequest ?? null)
      setSubmitDone(false)
      setCancelSheetVisible(false)
      setCancelReason("")
      setCancelError("")
      setCancelLoading(false)
    }
  }, [isOpen])

  // Seed from the card only when a different request is opened; depending on the object itself
  // would overwrite the record fetched by _id on every parent re-render.
  useEffect(() => {
    setFetchedRecord((prev) => (prev && prev._id === initialSelectedRequest?._id ? prev : initialSelectedRequest ?? null))
  }, [initialSelectedRequest?._id])

  useEffect(() => {
    const list = Array.isArray(res) ? res : res?.data
    if (Array.isArray(list) && list.length > 0) {
      const mapped = list.map(mapBackendToEditPunchRecord)
      const found = selectedRequestId ? mapped.find((r) => r._id === selectedRequestId) : mapped[0]
      if (found) setFetchedRecord(found)
    }
  }, [res, selectedRequestId])

  const { post: postAction } = usePostRequest<any>({
    url: "editPunchApplication",
    onSuccess: () => {
      setCancelLoading(false)
      setCancelSheetVisible(false)
      setCancelReason("")
      setCancelError("")
      refetch()
      onActionSuccess?.()
      setSubmitDone(true)
    },
    onError: () => {
      setCancelLoading(false)
      setCancelError("Failed to cancel. Please try again.")
    },
  })

  const workflowState = (record?.workflowState || "").toUpperCase()
  const isProcessed = ["APPROVED", "REJECTED", "CANCELLED", "CANCEL", "FAILED"].includes(workflowState)
  const isPending = !isProcessed

  function handleCancel() {
    if (!cancelReason.trim()) { setCancelError("Please enter a reason to cancel."); return }
    setCancelLoading(true)
    setCancelError("")
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOn = `${ist.getFullYear()}-${pad(ist.getMonth() + 1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.000+05:30`
    const { _id, approverName, approverPhone, ...rest } = record ?? ({} as EditPunchRecord)
    postAction({
      tenant: record?.tenantCode || "",
      action: "insert", id: record?._id, event: "application",
      collectionName: "editPunchApplication",
      data: {
        ...rest,
        _id: record?._id,
        stateEvent: "CANCEL",
        comment: cancelReason,
        cancelledBy: employeeId,
        isDeleted: record?.isDeleted || false,
        createdOn: record?.createdOn || createdOn,
      },
    })
  }

  if (submitDone) {
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <EditPunchSubmitSuccess
          variant="cancel"
          rows={[
            { label: "Employee ID",   value: record?.employeeID || "—" },
            { label: "Att. Date",     value: fmtDate(record?.attendanceDate) },
            { label: "New Att. Date", value: fmtDate(record?.newAttendanceDate) },
          ]}
          onDone={() => { setSubmitDone(false); onClose() }}
        />
      </Modal>
    )
  }

  /* ── Main render ── */

  const sc = record ? statusConfig(record.workflowState) : null
  const kind = inOutKind(record?.inOut)
  const punchLabel = kind === "in" ? "Punch in" : kind === "out" ? "Punch out" : "Punch"
  const inOutText = kind === "in" ? "In" : kind === "out" ? "Out" : "—"
  const headerDate = record?.createdOn || record?.appliedDate
  const attDate = record?.attendanceDate || record?.newAttendanceDate

  const detailRows: [string, string | undefined][] = record ? [
    ["Reason", record.remarks],
    ["Applied on", record.createdOn
      ? formatDateTimeIST(record.createdOn)
      : record.appliedDate ? fmtDate(record.appliedDate) : ""],
    ["New attendance date", record.newAttendanceDate && record.newAttendanceDate !== record.attendanceDate ? fmtDate(record.newAttendanceDate) : ""],
    ["Original time", record.transactionTime ? fmtTime(record.transactionTime) : ""],
    ["Movement type", record.typeOfMovement],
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
                  {["Edit punch", record.employeeID, headerDate ? `Applied ${fmtShort(headerDate)}` : ""].filter(Boolean).join(" · ")}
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
                  <View className="w-10 h-10 rounded-[10px] bg-[#e8f3ec] items-center justify-center flex-shrink-0">
                    <Ionicons name="create-outline" size={19} color="#1f6b3f" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">Edit punch</Text>
                    <Text className="text-xs text-[#7a8499] mt-0.5" numberOfLines={1}>{punchLabel}</Text>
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
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{fmtShort(attDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">Punch time</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{fmtTime(record.punchedTime)}</Text>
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
                  Your edit punch request for {fmtDate(attDate)} will be withdrawn. You can apply again later.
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
                    disabled={cancelLoading}
                    className="flex-1 py-[14px] rounded-xl items-center bg-[#c53030]"
                    style={{ opacity: cancelLoading ? 0.5 : 1 }}
                  >
                    {cancelLoading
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
