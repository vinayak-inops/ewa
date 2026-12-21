import { useRouter } from "expo-router"
import { ChevronLeft, ChevronRight, FileText, LogIn } from "lucide-react-native"
import React, { useState } from "react"
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TouchableOpacity, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

export type PunchTabKey = "all" | "pending" | "approved" | "rejected" | "cancelled" | "failed"

export interface PunchRecord {
  _id: string
  employeeID: string
  employeeName?: string
  attendanceDate: string
  punchedTime?: string
  transactionTime?: string
  inOut?: string
  typeOfMovement?: string
  status: string
  workflowState: string
  uploadedBy?: string
  createdOn: string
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

interface Props {
  data: PunchRecord[]
  onOpenDetails: (row: PunchRecord) => void
  loading?: boolean
  externalPagination?: ExternalPagination
  activeTab: PunchTabKey
  onTabChange: (tab: PunchTabKey) => void
  onNew?: () => void
  title?: string
  hideSearchBar?: boolean
  headerSlot?: React.ReactNode
  onRefresh?: () => void
  isRefreshing?: boolean
}

const TABS: { key: PunchTabKey; label: string }[] = [
  { key: "all",       label: "All"       },
  { key: "pending",   label: "Pending"   },
  { key: "approved",  label: "Approved"  },
  { key: "rejected",  label: "Rejected"  },
  { key: "cancelled", label: "Cancelled" },
  { key: "failed",    label: "Failed"    },
]

const statusStyle = (s: string) => {
  const u = (s || "").toUpperCase()
  if (u === "APPROVED")                    return { bg: "bg-green-50",  border: "border-green-200", text: "text-green-700"  }
  if (u === "REJECTED")                    return { bg: "bg-red-50",    border: "border-red-200",   text: "text-red-600"   }
  if (u === "CANCELLED" || u === "CANCEL") return { bg: "bg-gray-100",  border: "border-gray-200",  text: "text-gray-700"  }
  if (u === "FAILED")                      return { bg: "bg-orange-50", border: "border-orange-200",text: "text-orange-700"}
  return                                          { bg: "bg-blue-50",   border: "border-blue-200",  text: "text-blue-700"  }
}

const fmtDate = (v?: string) => {
  if (!v) return "-"
  try {
    if (/^\d{2}-\d{2}-\d{4}$/.test(v)) {
      const [dd, mm, yyyy] = v.split("-").map(Number)
      return new Date(yyyy!, mm! - 1, dd).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    }
    return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  } catch { return v }
}

const fmtTime = (v?: string) => {
  if (!v) return "-"
  const normalized = v.replace(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/, "$1T$2")
  const d = new Date(normalized)
  if (!isNaN(d.getTime())) return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
  if (/^\d{1,2}:\d{2}/.test(v)) return v.slice(0, 5)
  const m = v.match(/(\d{2}:\d{2})/)
  return m ? m[1]! : "-"
}

export default function ApplicationTable({
  data, onOpenDetails, loading = false, externalPagination,
  activeTab, onTabChange, onNew, title = "Punch Applications",
  hideSearchBar = false, headerSlot, onRefresh, isRefreshing = false,
}: Props) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [internalPage, setInternalPage] = useState(1)

  const pg = externalPagination ?? {
    currentPage: internalPage,
    totalPages: Math.ceil(data.length / 10),
    totalItems: data.length,
    itemsPerPage: 10,
    startIndex: (internalPage - 1) * 10,
    endIndex: Math.min(internalPage * 10, data.length),
    onPageChange: setInternalPage,
  }

  const currentData = externalPagination ? data : data.slice(pg.startIndex, pg.endIndex)
  const totalItems = pg.totalItems
  const refreshControl = onRefresh
    ? <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
    : undefined

  return (
    <View className="flex-1 bg-slate-50">

      {/* Header */}
      <View
        className="bg-[#0a1c63] flex-row items-center px-4 pb-3.5 gap-2.5"
        style={{ paddingTop: insets.top + 14 }}
      >

        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          className="w-8 h-8 rounded-lg items-center justify-center bg-white/[0.15]"
        >
          <ChevronLeft size={20} color="#fff" />
        </Pressable>
        <Text className="flex-1 text-white text-[15px] font-bold">{title}</Text>
        <View className="px-2.5 py-0.5 rounded-2xl border bg-white/[0.15] border-white/20">
          <Text className="text-white text-[11px] font-bold">
            {totalItems} {totalItems !== 1 ? "records" : "record"}
          </Text>
        </View>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ flexGrow: 1 }} refreshControl={refreshControl}>

        {/* Banner */}
        <View className="bg-[#1a3080] mx-3 mt-3 rounded-2xl px-[18px] py-4 flex-row items-center">
          <View className="flex-1 gap-0.5">
            <Text className="text-[15px] font-extrabold text-white">Forgot to Punch? We've Got You.</Text>
            <Text className="text-[11px] mt-0.5 text-white/75">
              Submit & track missed punch requests instantly
            </Text>
          </View>
          <View className="w-16 h-16 rounded-2xl items-center justify-center ml-3 bg-white/[0.08]">
            <LogIn size={38} color="rgba(255,255,255,0.25)" />
          </View>
        </View>

        {/* Content */}
        <View className="flex-1 bg-slate-50 px-3 pt-3 pb-24">

          {headerSlot && (
            <View className="gap-2.5 mb-2.5">{headerSlot}</View>
          )}

          {/* List label */}
          <View className="flex-row justify-between items-center px-1 pb-2">
            <Text className="text-[10px] tracking-widest text-slate-400 font-bold">APPLICATIONS</Text>
            <Text className="text-xs text-slate-500">{totalItems} total</Text>
          </View>

          {/* Card */}
          <View className="bg-white rounded-xl border border-slate-200 overflow-hidden">

            {/* Tab strip */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 4 }}>
              {TABS.map(({ key, label }) => {
                const active = activeTab === key
                return (
                  <Pressable
                    key={key}
                    onPress={() => { onTabChange(key); setInternalPage(1) }}
                    className={`px-3.5 py-2 border-b-2 ${active ? "border-[#0a1c63]" : "border-transparent"}`}
                  >
                    <Text className={`text-xs font-bold ${active ? "text-[#0a1c63]" : "text-slate-400"}`}>
                      {label}
                    </Text>
                  </Pressable>
                )
              })}
            </ScrollView>

            <View className="h-px bg-slate-100" />

            {/* Records */}
            <View className="px-3.5 pb-3.5">
              {loading ? (
                <View className="items-center justify-center py-10 gap-2">
                  <ActivityIndicator size="large" color="#0a1c63" />
                  <Text className="text-[13px] text-slate-500">Loading records...</Text>
                </View>
              ) : currentData.length === 0 ? (
                <View className="items-center justify-center py-10 gap-2">
                  <View className="w-14 h-14 bg-slate-100 rounded-full items-center justify-center">
                    <FileText size={28} color="#9ca3af" />
                  </View>
                  <Text className="text-sm font-bold text-gray-700">No Applications</Text>
                  <Text className="text-xs text-gray-400">No records found for the selected filter.</Text>
                </View>
              ) : (
                currentData.map((row, idx) => {
                  const st = statusStyle(row.status || row.workflowState)
                  const isLast = idx === currentData.length - 1
                  const subInfo = [row.inOut, row.typeOfMovement].filter(Boolean).join(" · ")
                  return (
                    <React.Fragment key={row._id || idx}>
                      <Pressable
                        onPress={() => onOpenDetails(row)}
                        className="flex-row items-center py-2.5 gap-2.5"
                      >
                        <View className="w-[34px] h-[34px] rounded-full bg-slate-200 items-center justify-center shrink-0">
                          <LogIn size={15} color="#334155" />
                        </View>
                        <View className="flex-1 gap-0.5">
                          <Text className="text-[13px] font-bold text-slate-900" numberOfLines={1}>
                            {row.employeeID && row.employeeName
                              ? `${row.employeeID} - ${row.employeeName}`
                              : row.employeeName || row.employeeID || "Punch Request"}
                          </Text>
                          <Text className="text-xs text-slate-500" numberOfLines={1}>
                            {fmtDate(row.attendanceDate)}{fmtTime(row.punchedTime) !== "-" ? `  →  ${fmtTime(row.punchedTime)}` : ""}
                          </Text>
                          {subInfo ? <Text className="text-[11px] text-slate-400" numberOfLines={1}>{subInfo}</Text> : null}
                        </View>
                        <View className="items-end shrink-0 gap-1">
                          <View className={`rounded-full border px-2 py-0.5 ${st.bg} ${st.border}`}>
                            <Text className={`text-[10px] font-bold ${st.text}`}>
                              {(row.status || row.workflowState || "PENDING").toUpperCase()}
                            </Text>
                          </View>
                          <Text className="text-[11px] text-slate-400">{fmtDate(row.createdOn)}</Text>
                        </View>
                      </Pressable>
                      {!isLast && <View className="h-px bg-slate-100 my-0.5" />}
                    </React.Fragment>
                  )
                })
              )}

              {/* Pagination */}
              {!loading && pg.totalPages > 1 && (
                <View className="flex-row items-center justify-between pt-3 mt-2 border-t border-slate-100">
                  <Text className="text-[11px] text-slate-400 font-medium">
                    {pg.startIndex + 1}–{Math.min(pg.endIndex, pg.totalItems)} of {pg.totalItems}
                  </Text>
                  <View className="flex-row items-center gap-1">
                    <TouchableOpacity
                      onPress={() => pg.onPageChange(Math.max(1, pg.currentPage - 1))}
                      disabled={pg.currentPage === 1}
                      className={`w-7 h-7 rounded-lg border items-center justify-center ${pg.currentPage === 1 ? "bg-gray-50 border-slate-100" : "bg-white border-slate-200"}`}
                    >
                      <ChevronLeft size={13} color={pg.currentPage === 1 ? "#d1d5db" : "#374151"} />
                    </TouchableOpacity>
                    {Array.from({ length: pg.totalPages }, (_, i) => i + 1)
                      .filter(p => p === 1 || p === pg.totalPages || Math.abs(p - pg.currentPage) <= 1)
                      .map((p, i, arr) => (
                        <React.Fragment key={p}>
                          {i > 0 && arr[i - 1]! !== p - 1 && (
                            <Text className="text-[11px] text-slate-300 px-0.5">…</Text>
                          )}
                          <TouchableOpacity
                            onPress={() => pg.onPageChange(p)}
                            className={`w-7 h-7 rounded-lg border items-center justify-center ${p === pg.currentPage ? "bg-[#0a1c63] border-[#0a1c63]" : "bg-white border-slate-200"}`}
                          >
                            <Text className={`text-[11px] font-bold ${p === pg.currentPage ? "text-white" : "text-gray-700"}`}>
                              {p}
                            </Text>
                          </TouchableOpacity>
                        </React.Fragment>
                      ))}
                    <TouchableOpacity
                      onPress={() => pg.onPageChange(Math.min(pg.totalPages, pg.currentPage + 1))}
                      disabled={pg.currentPage === pg.totalPages}
                      className={`w-7 h-7 rounded-lg border items-center justify-center ${pg.currentPage === pg.totalPages ? "bg-gray-50 border-slate-100" : "bg-white border-slate-200"}`}
                    >
                      <ChevronRight size={13} color={pg.currentPage === pg.totalPages ? "#d1d5db" : "#374151"} />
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
