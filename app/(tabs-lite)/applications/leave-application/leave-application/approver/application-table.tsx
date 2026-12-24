import { useRouter } from 'expo-router'
import { Check, ChevronDown, ChevronLeft, ChevronRight, FileText, Search, X } from 'lucide-react-native'
import React, { useState } from 'react'
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

export type LeaveTabKey = 'all' | 'pending' | 'approved' | 'rejected' | 'cancelled' | 'failed'

interface Application {
  _id: string
  tenantCode?: string
  workflowName?: string
  stateEvent?: string
  uploadedBy: string
  createdOn: string
  employeeID: string
  employeeName?: string
  fromDate?: string
  toDate?: string
  uploadTime?: string
  organizationCode?: string
  appliedDate?: string
  workflowState: string
  remarks?: string
}

interface ExternalPagination {
  currentPage: number
  totalPages: number
  totalItems: number
  itemsPerPage: number
  startIndex: number
  endIndex: number
  onPageChange: (page: number) => void
}

interface ApplicationTableProps {
  data: Application[]
  onOpenDetails: (row: Application) => void
  loading?: boolean
  externalPagination?: ExternalPagination
  onNew?: () => void
  title?: string
  subtitle?: string
  activeTab: LeaveTabKey
  onTabChange: (tab: LeaveTabKey) => void
  hideSearchBar?: boolean
  headerSlot?: React.ReactNode
  onRefresh?: () => void
  isRefreshing?: boolean
}

const TABS: { key: LeaveTabKey; label: string }[] = [
  { key: 'all',       label: 'All'       },
  { key: 'pending',   label: 'Pending'   },
  { key: 'approved',  label: 'Approved'  },
  { key: 'rejected',  label: 'Rejected'  },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'failed',    label: 'Failed'    },
]

const SEARCH_FIELDS = [
  { value: 'employeeID',    label: 'Employee ID',  icon: '👤' },
  { value: 'fromDate',      label: 'From Date',    icon: '📅' },
  { value: 'toDate',        label: 'To Date',      icon: '📅' },
  { value: 'appliedDate',   label: 'Applied Date', icon: '📅' },
  { value: 'remarks',       label: 'Remarks',      icon: '💬' },
  { value: 'workflowState', label: 'Status',       icon: '🔖' },
]

const statusStyle = (s: string) => {
  const u = (s || '').toUpperCase()
  if (u.includes('APPROVED'))                           return { bg: '#f0fdf4', text: '#15803d', border: '#bbf7d0' }
  if (u.includes('REJECTED'))                           return { bg: '#fef2f2', text: '#dc2626', border: '#fecaca' }
  if (u.includes('CANCELLED') || u.includes('CANCEL'))  return { bg: '#f3f4f6', text: '#374151', border: '#e5e7eb' }
  if (u.includes('FAILED'))                             return { bg: '#fff7ed', text: '#c2410c', border: '#fed7aa' }
  return { bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe' }
}

const formatDate = (v?: string) => {
  if (!v) return '-'
  try {
    if (/^\d{2}-\d{2}-\d{4}$/.test(v)) {
      const [dd, mm, yyyy] = v.split('-').map(Number)
      return new Date(yyyy!, mm! - 1, dd!).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    }
    return new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  } catch { return v }
}

export default function ApplicationTable({
  data,
  onOpenDetails,
  loading = false,
  externalPagination,
  onNew,
  title = 'Leave Applications',
  activeTab,
  onTabChange,
  hideSearchBar = false,
  headerSlot,
  onRefresh,
  isRefreshing = false,
}: ApplicationTableProps) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [internalPage, setInternalPage] = useState(1)
  const [searchValue, setSearchValue] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [searchField, setSearchField] = useState('employeeID')
  const [showFieldPicker, setShowFieldPicker] = useState(false)

  const activeField = SEARCH_FIELDS.find(f => f.value === searchField) ?? SEARCH_FIELDS[0]!

  const pg = externalPagination ?? {
    currentPage: internalPage,
    totalPages: Math.ceil(data.length / 10),
    totalItems: data.length,
    itemsPerPage: 10,
    startIndex: (internalPage - 1) * 10,
    endIndex: Math.min(internalPage * 10, data.length),
    onPageChange: setInternalPage,
  }

  const filtered = searchValue.trim()
    ? data.filter(row => String((row as any)[searchField] ?? '').toLowerCase().includes(searchValue.toLowerCase()))
    : data

  const currentData = externalPagination ? filtered : filtered.slice(pg.startIndex, pg.endIndex)
  const totalItems = pg.totalItems
  const refreshControl = onRefresh
    ? <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
    : undefined

  return (
    <View className="flex-1 bg-[#f8fafc]">

      {/* Field picker modal */}
      <Modal visible={showFieldPicker} transparent animationType="fade" onRequestClose={() => setShowFieldPicker(false)}>
        <Pressable className="flex-1 bg-black/[0.4]" onPress={() => setShowFieldPicker(false)}>
          <Pressable onPress={() => {}} className="absolute bottom-0 left-0 right-0 bg-white rounded-t-[20px] pb-8">
            <View className="w-9 h-1 bg-[#e5e7eb] rounded-sm self-center mt-[10px] mb-4" />
            <Text className="text-[13px] font-bold text-[#374151] px-4 mb-2">Search by field</Text>
            {SEARCH_FIELDS.map(f => {
              const selected = f.value === searchField
              return (
                <TouchableOpacity
                  key={f.value}
                  onPress={() => { setSearchField(f.value); setSearchValue(''); setShowFieldPicker(false) }}
                  className={`flex-row items-center justify-between px-4 py-3 border-b border-[#f3f4f6] ${selected ? "bg-[#eef2ff]" : "bg-white"}`}
                >
                  <View className="flex-row items-center gap-[10px]">
                    <Text className="text-[18px]">{f.icon}</Text>
                    <Text className={`text-[13px] font-medium ${selected ? "text-[#4338ca]" : "text-[#374151]"}`}>{f.label}</Text>
                  </View>
                  {selected && (
                    <View className="w-5 h-5 rounded-[10px] bg-[#4338ca] items-center justify-center">
                      <Check size={11} color="#fff" />
                    </View>
                  )}
                </TouchableOpacity>
              )
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Header - fixed */}
      <View className="bg-[#0a1c63] flex-row items-center px-4 pb-[14px] gap-[10px]" style={{ paddingTop: insets.top + 14 }}>
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-8 h-8 rounded-lg bg-white/[0.15] items-center justify-center">
          <ChevronLeft size={20} color="#fff" />
        </Pressable>
        <Text className="flex-1 text-white text-[15px] font-bold">{title}</Text>
        <View className="px-[10px] py-[3px] bg-white/[0.15] rounded-[20px] border border-white/[0.2]">
          <Text className="text-white text-[11px] font-bold">{totalItems} records</Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={refreshControl}
      >

      {/* Banner */}
      <View className="bg-[#1a3080] mx-3 mt-3 rounded-[14px] px-[18px] py-4 flex-row items-center">
        <View className="flex-1 gap-[3px]">
          <Text className="text-[15px] font-extrabold text-white">Apply Leave Hassle-Free.</Text>
          <Text className="text-[11px] text-white/75 mt-[2px]">Submit & track leave requests instantly</Text>
        </View>
        <View className="w-16 h-16 rounded-2xl bg-white/[0.08] items-center justify-center ml-3">
          <FileText size={38} color="rgba(255,255,255,0.25)" />
        </View>
      </View>

      {/* Content */}
      <View className="bg-[#f8fafc] px-3 pt-3 pb-[100px]">

        {/* headerSlot: New card + search */}
        {headerSlot && (
          <View className="gap-[10px] mb-[10px]">
            {headerSlot}
          </View>
        )}

        {/* List title — outside the card */}
        <View className="flex-row justify-between items-center px-1 pb-2">
          <Text className="text-[10px] tracking-[0.8px] text-[#94a3b8] font-bold">APPLICATIONS</Text>
          <Text className="text-xs text-[#64748b]">{totalItems} total</Text>
        </View>

        {/* Card with tabs inside */}
        <View className="bg-white rounded-xl border border-[#e2e8f0] overflow-hidden">

          {/* Tab strip */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 4 }}>
            {TABS.map(({ key, label }) => {
              const active = activeTab === key
              return (
                <Pressable
                  key={key}
                  onPress={() => { onTabChange(key); setInternalPage(1) }}
                  className={`px-[14px] py-3 border-b-2 ${active ? "border-[#0a1c63]" : "border-transparent"}`}
                >
                  <Text className={`text-xs font-bold ${active ? "text-[#0a1c63]" : "text-[#94a3b8]"}`}>{label}</Text>
                </Pressable>
              )
            })}
          </ScrollView>

          {/* Divider below tabs */}
          <View className="h-px bg-[#f1f5f9]" />

          {/* Internal search (when hideSearchBar is false) */}
          {!hideSearchBar && (
            <View className="flex-row items-center gap-2 p-3">
              <View className={`flex-1 flex-row items-center h-10 bg-[#f8fafc] rounded-lg overflow-hidden border-[1.5px] ${searchFocused ? "border-[#6366f1]" : "border-[#e5e7eb]"}`}>
                <TouchableOpacity
                  onPress={() => setShowFieldPicker(true)}
                  className="flex-row items-center gap-1 w-[100px] h-full px-[10px] border-r border-[#e5e7eb]"
                >
                  <Text className="flex-1 text-xs font-semibold text-[#374151]" numberOfLines={1}>{activeField.label}</Text>
                  <ChevronDown size={12} color="#9ca3af" />
                </TouchableOpacity>
                <View className="flex-1 flex-row items-center px-2 gap-[6px]">
                  <Search size={13} color={searchFocused ? '#6366f1' : '#9ca3af'} />
                  <TextInput
                    placeholder="Search..."
                    placeholderTextColor="#d1d5db"
                    value={searchValue}
                    onChangeText={setSearchValue}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setSearchFocused(false)}
                    className="flex-1 text-[13px] text-[#111827]"
                  />
                  {searchValue.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchValue('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <X size={12} color="#6b7280" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
              {onNew && (
                <TouchableOpacity onPress={onNew} className="px-3 py-2 bg-[#0a1c63] rounded-lg">
                  <Text className="text-white text-xs font-bold">+ New</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Records */}
          <View className="px-[14px] pb-[14px]">
            {loading ? (
              <View className="items-center justify-center py-10 gap-2">
                <ActivityIndicator size="large" color="#0a1c63" />
                <Text className="text-[13px] text-[#64748b]">Loading records...</Text>
              </View>
            ) : currentData.length === 0 ? (
              <View className="items-center justify-center py-10 gap-2">
                <View className="w-14 h-14 bg-[#f1f5f9] rounded-[28px] items-center justify-center">
                  <FileText size={28} color="#9ca3af" />
                </View>
                <Text className="text-sm font-bold text-[#374151]">No Applications</Text>
                <Text className="text-xs text-[#9ca3af]">No records found for the selected filter.</Text>
              </View>
            ) : (
              currentData.map((row, idx) => {
                const st = statusStyle(row.workflowState)
                const isLast = idx === currentData.length - 1
                const dateRange = formatDate(row.fromDate) + (row.toDate && row.toDate !== row.fromDate ? `  →  ${formatDate(row.toDate)}` : '')
                return (
                  <React.Fragment key={row._id || idx}>
                    <Pressable
                      onPress={() => onOpenDetails(row)}
                      className="flex-row items-center py-[10px] gap-[10px]"
                    >
                      <View className="w-[34px] h-[34px] rounded-[17px] bg-[#e2e8f0] items-center justify-center shrink-0">
                        <FileText size={15} color="#334155" />
                      </View>
                      <View className="flex-1 gap-[2px]">
                        <Text className="text-[13px] font-bold text-[#0f172a]" numberOfLines={1}>
                          {row.employeeID && row.employeeName
                            ? `${row.employeeID} - ${row.employeeName}`
                            : row.employeeName || row.employeeID || 'Leave Request'}
                        </Text>
                        <Text className="text-xs text-[#64748b]" numberOfLines={1}>{dateRange}</Text>
                        {row.remarks ? <Text className="text-[11px] text-[#94a3b8]" numberOfLines={1}>{row.remarks}</Text> : null}
                      </View>
                      <View className="items-end shrink-0 gap-1">
                        <View className={`rounded-[999px] border px-2 py-[2px] bg-[${st.bg}] border-[${st.border}]`}>
                          <Text className={`text-[10px] font-bold text-[${st.text}]`}>{(row.workflowState || 'PENDING').toUpperCase()}</Text>
                        </View>
                        <Text className="text-[11px] text-[#94a3b8]">{formatDate(row.createdOn)}</Text>
                      </View>
                    </Pressable>
                    {!isLast && <View className="h-px bg-[#f1f5f9] my-[2px]" />}
                  </React.Fragment>
                )
              })
            )}

            {/* Pagination */}
            {!loading && pg.totalPages > 1 && (
              <View className="flex-row items-center justify-between pt-3 mt-2 border-t border-[#f1f5f9]">
                <Text className="text-[11px] text-[#94a3b8] font-medium">
                  {pg.startIndex + 1}–{Math.min(pg.endIndex, pg.totalItems)} of {pg.totalItems}
                </Text>
                <View className="flex-row items-center gap-1">
                  <TouchableOpacity
                    onPress={() => pg.onPageChange(Math.max(1, pg.currentPage - 1))}
                    disabled={pg.currentPage === 1}
                    className={`w-7 h-7 rounded-lg border items-center justify-center ${pg.currentPage === 1 ? "border-[#f1f5f9] bg-[#f9fafb]" : "border-[#e2e8f0] bg-white"}`}
                  >
                    <ChevronLeft size={13} color={pg.currentPage === 1 ? '#d1d5db' : '#374151'} />
                  </TouchableOpacity>
                  {Array.from({ length: pg.totalPages }, (_, i) => i + 1)
                    .filter(p => p === 1 || p === pg.totalPages || Math.abs(p - pg.currentPage) <= 1)
                    .map((p, i, arr) => (
                      <React.Fragment key={p}>
                        {i > 0 && arr[i - 1]! !== p - 1 && <Text className="text-[11px] text-[#cbd5e1] px-[2px]">…</Text>}
                        <TouchableOpacity
                          onPress={() => pg.onPageChange(p)}
                          className={`w-7 h-7 rounded-lg border items-center justify-center ${p === pg.currentPage ? "border-[#0a1c63] bg-[#0a1c63]" : "border-[#e2e8f0] bg-white"}`}
                        >
                          <Text className={`text-[11px] font-bold ${p === pg.currentPage ? "text-white" : "text-[#374151]"}`}>{p}</Text>
                        </TouchableOpacity>
                      </React.Fragment>
                    ))}
                  <TouchableOpacity
                    onPress={() => pg.onPageChange(Math.min(pg.totalPages, pg.currentPage + 1))}
                    disabled={pg.currentPage === pg.totalPages}
                    className={`w-7 h-7 rounded-lg border items-center justify-center ${pg.currentPage === pg.totalPages ? "border-[#f1f5f9] bg-[#f9fafb]" : "border-[#e2e8f0] bg-white"}`}
                  >
                    <ChevronRight size={13} color={pg.currentPage === pg.totalPages ? '#d1d5db' : '#374151'} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

        </View>
      </View>

      </ScrollView>
    </View>
  )
}
