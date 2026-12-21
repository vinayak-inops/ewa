import { Redirect } from "expo-router"

export default function OtApplicationIndex() {
  return <Redirect href={"/(tabs-lite)/applications/ot-application/applier" as any} />
}
