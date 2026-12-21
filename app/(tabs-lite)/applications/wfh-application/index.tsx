import { Redirect } from "expo-router"

export default function WfhApplicationIndex() {
  return <Redirect href={"/(tabs-lite)/applications/wfh-application/applier" as any} />
}
