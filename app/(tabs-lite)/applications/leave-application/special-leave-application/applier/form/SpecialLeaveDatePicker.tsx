import { Ionicons } from '@expo/vector-icons'
import React, { useEffect, useMemo, useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
const M_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const W_SHORT = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']

interface Props {
  visible: boolean
  onClose: () => void
  onSelect: (iso: string) => void
  minDate?: string
  title: string
  selected: string
}

function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function dayLabel(iso: string) {
  const d = new Date(iso + 'T00:00:00')
  if (isNaN(d.getTime())) return iso
  return `${String(d.getDate()).padStart(2, '0')} ${M_SHORT[d.getMonth()]}, ${W_SHORT[d.getDay()]}`
}

export default function SpecialLeaveDatePicker({ visible, onClose, onSelect, minDate, title, selected }: Props) {
  const insets = useSafeAreaInsets()
  const now = new Date()
  const [year, setYear]   = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())

  useEffect(() => {
    if (!visible) return
    const base = selected ? new Date(selected + 'T00:00:00') : minDate ? new Date(minDate + 'T00:00:00') : new Date()
    const b = isNaN(base.getTime()) ? new Date() : base
    setYear(b.getFullYear()); setMonth(b.getMonth())
  }, [visible])

  const minObj = useMemo(() => {
    const d = minDate ? new Date(minDate + 'T00:00:00') : new Date(0)
    d.setHours(0, 0, 0, 0)
    return d
  }, [minDate])

  const days = useMemo(() => {
    const count = new Date(year, month + 1, 0).getDate()
    const today = new Date(); today.setHours(0, 0, 0, 0)
    return Array.from({ length: count }, (_, i) => {
      const d    = i + 1
      const date = new Date(year, month, d); date.setHours(0, 0, 0, 0)
      return { d, disabled: date < minObj, isToday: date.getTime() === today.getTime() }
    })
  }, [year, month, minObj])

  const blanks = Array(new Date(year, month, 1).getDay()).fill(null)
  const prev = () => month === 0 ? (setMonth(11), setYear(y => y - 1)) : setMonth(m => m - 1)
  const next = () => month === 11 ? (setMonth(0), setYear(y => y + 1)) : setMonth(m => m + 1)
  const t = todayIso()
  const todayDisabled = new Date(t + 'T00:00:00') < minObj

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/40 justify-end" onPress={onClose}>
        <Pressable onPress={e => e.stopPropagation()}>
          <View className="bg-white rounded-t-3xl" style={{ paddingBottom: insets.bottom + 16 }}>
            <View className="w-9 h-1 rounded-sm bg-[#e7eaf0] self-center mt-2.5" />
            <View className="flex-row items-center justify-between px-5 pt-3.5 pb-2">
              <View className="flex-1">
                <Text className="text-[17px] font-bold text-[#1b2333]">{title}</Text>
                <Text className="text-[12px] text-[#7a8499] mt-0.5">{selected ? dayLabel(selected) : 'Pick a date'}</Text>
              </View>
              <Pressable onPress={onClose} hitSlop={8} className="w-8 h-8 rounded-full bg-[#f3f5f9] items-center justify-center">
                <Ionicons name="close" size={16} color="#64748b" />
              </Pressable>
            </View>
            <View className="px-4">
              <View className="flex-row items-center justify-between py-3">
                <Pressable onPress={prev} className="w-10 h-10 rounded-xl bg-[#f3f5f9] items-center justify-center">
                  <Ionicons name="chevron-back" size={18} color="#1b2333" />
                </Pressable>
                <Text className="text-[16px] font-bold text-[#1b2333]">{MONTHS[month]} {year}</Text>
                <Pressable onPress={next} className="w-10 h-10 rounded-xl bg-[#f3f5f9] items-center justify-center">
                  <Ionicons name="chevron-forward" size={18} color="#1b2333" />
                </Pressable>
              </View>
              <View className="flex-row mb-1 pb-2 border-b border-[#f0f2f5]">
                {['Su','Mo','Tu','We','Th','Fr','Sa'].map((d, k) => (
                  <View key={d} className="flex-1 items-center">
                    <Text className={`text-[11px] font-bold ${k === 0 ? 'text-[#d64545]' : 'text-[#94a3b8]'}`}>{d}</Text>
                  </View>
                ))}
              </View>
              <View className="flex-row flex-wrap pt-1">
                {blanks.map((_, k) => <View key={`b${k}`} style={{ width: `${100/7}%` }} />)}
                {days.map(({ d, disabled, isToday }) => {
                  const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
                  const sel = iso === selected
                  const sunday = new Date(year, month, d).getDay() === 0
                  return (
                    <View key={d} className="items-center py-[3px]" style={{ width: `${100/7}%` }}>
                      <Pressable
                        disabled={disabled}
                        onPress={() => { onSelect(iso); onClose() }}
                        className={`w-10 h-10 rounded-full items-center justify-center ${sel ? 'bg-[#1f6b3f]' : isToday ? 'border border-[#1f6b3f] bg-[#f4faf6]' : ''}`}
                      >
                        <Text className={`text-[14px] ${sel ? 'font-bold text-white' : disabled ? 'text-[#c8cdd8]' : isToday ? 'font-bold text-[#1f6b3f]' : sunday ? 'font-medium text-[#d64545]' : 'font-medium text-[#1b2333]'}`}>{d}</Text>
                      </Pressable>
                    </View>
                  )
                })}
              </View>
              <View className="flex-row gap-2.5 mt-3 pt-3 border-t border-[#f0f2f5]">
                <Pressable onPress={onClose} className="flex-1 items-center py-3 rounded-xl bg-[#f3f5f9]">
                  <Text className="text-[14px] font-semibold text-[#1b2333]">Cancel</Text>
                </Pressable>
                <Pressable
                  disabled={todayDisabled}
                  onPress={() => { onSelect(t); onClose() }}
                  className={`flex-1 items-center py-3 rounded-xl bg-[#e8f3ec] ${todayDisabled ? 'opacity-40' : ''}`}
                >
                  <Text className="text-[14px] font-bold text-[#1f6b3f]">Today</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}
