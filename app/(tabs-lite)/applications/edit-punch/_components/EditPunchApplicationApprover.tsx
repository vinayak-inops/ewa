import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import React, { useCallback, useEffect, useMemo, useState } from "react"
import { Modal, Pressable, Text, TextInput, View } from "react-native"
import { useSelector } from "react-redux"
import ApplicationTable, { EditPunchTabKey } from "./application-table"
import EditPunchRequestsPopup from "./edit-punch-requests-popup"

interface Props {
  isApprovalPermission?: boolean
}

type SearchField = {
  label: string
  field: string
  icon: React.ComponentProps<typeof Ionicons>['name']
  iconColor: string
  iconBg: string
}

const SEARCH_FIELDS: SearchField[] = [
  { label: 'Employee ID',   field: 'employeeID',        icon: 'person-outline',          iconColor: '#6366f1', iconBg: '#eef2ff' },
  { label: 'Employee Name', field: 'employeeName',      icon: 'people-outline',          iconColor: '#0891b2', iconBg: '#ecfeff' },
  { label: 'Att. Date',     field: 'attendanceDate',    icon: 'calendar-outline',        iconColor: '#f97316', iconBg: '#fff7ed' },
  { label: 'New Att. Date', field: 'newAttendanceDate', icon: 'calendar-outline',        iconColor: '#ef4444', iconBg: '#fef2f2' },
  { label: 'In/Out',        field: 'inOut',             icon: 'swap-horizontal-outline', iconColor: '#0ea5e9', iconBg: '#f0f9ff' },
  { label: 'Remarks',       field: 'remarks',           icon: 'chatbox-outline',         iconColor: '#64748b', iconBg: '#f1f5f9' },
  { label: 'Status',        field: 'workflowState',     icon: 'flag-outline',            iconColor: '#8b5cf6', iconBg: '#f5f3ff' },
]

export default function EditPunchApplicationApprover({ isApprovalPermission: _isApprovalPermission = false }: Props) {
  const [applications, setApplications] = useState<any[]>([])
  const [activeTab, setActiveTab] = useState<EditPunchTabKey>("pending")
  const [isPopupOpen, setIsPopupOpen] = useState(false)
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [showFieldPicker, setShowFieldPicker] = useState(false)
  const [activeSearchField, setActiveSearchField] = useState<SearchField>(SEARCH_FIELDS[1]!)

  const itemsPerPage = 10

  const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""

  const approverPerms = useScreenPermissions('applicationApprover', 'editPunchApplication')

  const canApprove = !!approverPerms?.approve
  const canReject  = !!approverPerms?.reject
  const canCancel  = !!approverPerms?.cancel

  const offset = useMemo(() => (currentPage - 1) * itemsPerPage, [currentPage])

  useEffect(() => { setCurrentPage(1) }, [searchTerm])

  const collectionName = useMemo(() => {
    if (activeTab === "approved" || activeTab === "rejected" || activeTab === "cancelled")
      return "editPunchApplicationTransaction"
    return "editPunchApplication"
  }, [activeTab])

  const buildRequestData = useMemo(() => {
    const data: any[] = [
      { field: "tenantCode", value: tenantCode, operator: "eq" },
      { field: "createdOn",  value: "",         operator: "desc" },
    ]
    if (searchTerm.trim()) {
      data.push({ field: activeSearchField.field, value: searchTerm.trim(), operator: "like" })
    }
    if (activeTab === "pending" && employeeId)
      data.push({ field: "approverID", value: employeeId, operator: "eq" })
    if (activeTab === "failed" && employeeId) {
      data.push({ field: "workflowState", value: "FAILED", operator: "like" })
      data.push({ field: "approverID", value: employeeId, operator: "eq" })
    }
    if (activeTab === "approved" && employeeId) {
      data.push({ field: "approvedBy",    value: employeeId, operator: "eq" })
      data.push({ field: "workflowState", value: "APPROVED", operator: "eq" })
    }
    if (activeTab === "rejected" && employeeId) {
      data.push({ field: "rejectedBy",    value: employeeId, operator: "eq" })
      data.push({ field: "workflowState", value: "REJECTED", operator: "eq" })
    }
    if (activeTab === "cancelled" && employeeId) {
      data.push({ field: "cancelledBy",   value: employeeId, operator: "eq" })
      data.push({ field: "workflowState", value: ["CANCELLED", "CANCEL"], operator: "in" })
    }
    return data
  }, [activeTab, tenantCode, employeeId, searchTerm, activeSearchField])

  const { refetch: refetchCount } = useGetRequest<number>({
    url: `${collectionName}/count`,
    method: "POST",
    data: buildRequestData,
    onSuccess: (data: any) => { if (data !== null && data !== undefined) setTotalCount(data || 0) },
  })

  const { loading, refetch } = useGetRequest<any[]>({
    url: `${collectionName}/search?offset=${offset}&limit=${itemsPerPage}`,
    method: "POST",
    data: buildRequestData,
    onSuccess: (data: any) => {
      if (!data || !Array.isArray(data)) { setApplications([]); return }
      setApplications(
        data
          .filter((item: any) => item && typeof item === "object" && Object.keys(item).length > 0)
          .map((item: any) => ({
            _id: item._id || "",
            employeeID: item.employeeID || "",
            employeeName: item.employeeName || "",
            punchedTime: item.punchedTime || "",
            transactionTime: item.transactionTime || "",
            inOut: item.inOut || "",
            typeOfMovement: item.typeOfMovement || "",
            attendanceDate: item.attendanceDate || "",
            newAttendanceDate: item.newAttendanceDate || "",
            remarks: item.remarks || "",
            workflowState: item.workflowState || "",
            status: item.status || item.workflowState || "INITIATED",
          }))
      )
    },
  })

  const refreshAll = useCallback(() => {
    const shouldFetch =
      activeTab === "pending" ||
      activeTab === "failed" ||
      (activeTab === "approved" && canApprove) ||
      (activeTab === "rejected" && canReject) ||
      (activeTab === "cancelled" && canCancel)
    if (shouldFetch) { refetch(); refetchCount() }
  }, [refetch, refetchCount, activeTab, canApprove, canReject, canCancel])

  const handlePullRefresh = useCallback(() => {
    setIsRefreshing(true)
    refreshAll()
    setIsRefreshing(false)
  }, [refreshAll])

  useEffect(() => { refreshAll() }, [activeTab, employeeId, currentPage, canApprove, canReject, canCancel])

  const handleTabChange = useCallback((tab: EditPunchTabKey) => {
    setActiveTab(tab)
    setCurrentPage(1)
  }, [])

  const totalPages = Math.ceil(totalCount / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = Math.min(startIndex + itemsPerPage, totalCount)

  const headerSlot = (
    <View className="flex-row items-center gap-2 bg-[#f8fafc] rounded-xl px-[10px] h-11 border border-[#e2e8f0]">
      <View className="w-7 h-7 rounded-lg bg-[#eff6ff] items-center justify-center">
        <Ionicons name="search-outline" size={15} color="#1d4ed8" />
      </View>
      <TextInput
        className="flex-1 text-[14px] text-[#0f172a]"
        placeholder={`Search ${activeSearchField.label}…`}
        placeholderTextColor="#94a3b8"
        value={searchTerm}
        onChangeText={setSearchTerm}
        returnKeyType="search"
        autoCorrect={false}
      />
      {searchTerm.length > 0 ? (
        <Pressable onPress={() => setSearchTerm("")} hitSlop={8}>
          <Ionicons name="close-circle" size={16} color="#cbd5e1" />
        </Pressable>
      ) : (
        <Pressable onPress={() => setShowFieldPicker(true)} hitSlop={8}>
          <Ionicons name="options-outline" size={20} color="#64748b" />
        </Pressable>
      )}
    </View>
  )

  return (
    <View className="flex-1">
      {/* Field picker modal */}
      <Modal
        visible={showFieldPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowFieldPicker(false)}
      >
        <Pressable className="flex-1 bg-black/[0.35] justify-end" onPress={() => setShowFieldPicker(false)}>
          <Pressable className="bg-white rounded-t-[20px] px-4 pb-8 pt-3" onPress={e => e.stopPropagation()}>
            <View className="self-center w-10 h-1 rounded-sm bg-[#e2e8f0] mb-4" />
            <Text className="text-[15px] font-bold text-[#0f172a] mb-3 px-1">Search by field</Text>
            {SEARCH_FIELDS.map(f => {
              const isSelected = f.field === activeSearchField.field
              return (
                <Pressable
                  key={f.field}
                  className={`flex-row items-center gap-3 py-[13px] px-2 rounded-xl ${isSelected ? "bg-[#f0f4ff]" : ""}`}
                  onPress={() => { setActiveSearchField(f); setSearchTerm(""); setShowFieldPicker(false) }}
                >
                  <View className={`w-[34px] h-[34px] rounded-[10px] items-center justify-center bg-[${f.iconBg}]`}>
                    <Ionicons name={f.icon} size={16} color={f.iconColor} />
                  </View>
                  <Text className={`flex-1 text-[14px] ${isSelected ? "text-[#0a1c63] font-semibold" : "text-[#334155]"}`}>{f.label}</Text>
                  {isSelected && (
                    <View className="w-5 h-5 rounded-[10px] border-2 border-[#0a1c63] items-center justify-center">
                      <View className="w-[10px] h-[10px] rounded-[5px] bg-[#0a1c63]" />
                    </View>
                  )}
                </Pressable>
              )
            })}
          </Pressable>
        </Pressable>
      </Modal>

      <ApplicationTable
        data={applications}
        onOpenDetails={row => { if (!row?._id) return; setSelectedRequestId(row._id); setIsPopupOpen(true) }}
        loading={loading}
        title="Edit Punch Approvals"
        activeTab={activeTab}
        onTabChange={handleTabChange}
        externalPagination={{ currentPage, totalPages, totalItems: totalCount, itemsPerPage, startIndex, endIndex, onPageChange: (p: number) => setCurrentPage(p) }}
        hideSearchBar
        headerSlot={headerSlot}
        onRefresh={handlePullRefresh}
        isRefreshing={isRefreshing}
      />

      <EditPunchRequestsPopup
        isOpen={isPopupOpen}
        onClose={() => { setIsPopupOpen(false); setSelectedRequestId(null) }}
        selectedRequestId={selectedRequestId}
        userMode="approver"
        sourceCollectionName={collectionName}
        onActionSuccess={refreshAll}
      />
    </View>
  )
}

