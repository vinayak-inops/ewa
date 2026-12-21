import { useRouter } from "expo-router"
import React from "react"
import ShiftChangeFormPopup from "./ShiftChangeFormPopup"

export default function ShiftChangeFormPage() {
  const router = useRouter()

  return (
    <ShiftChangeFormPopup
      isOpen={true}
      onClose={() => router.back()}
      onSubmit={() => router.back()}
    />
  )
}
