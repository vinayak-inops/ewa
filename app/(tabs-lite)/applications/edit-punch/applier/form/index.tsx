import { useRouter } from "expo-router"
import React from "react"
import AttendancePunchPanel from "./AttendancePunchPanel"

export default function EditPunchFormPage() {
  const router = useRouter()

  return (
    <AttendancePunchPanel
      onClose={() => router.back()}
      onSuccess={() => router.back()}
    />
  )
}
