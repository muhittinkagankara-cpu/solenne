import { getVapiAssistantNames, getVapiCalls } from "@/lib/vapi";
import { CallsView } from "./calls-view";

/** The full call log, read from Vapi. */
export default async function CallsPage() {
  const [calls, agentNames] = await Promise.all([getVapiCalls(), getVapiAssistantNames()]);
  return <CallsView calls={calls ?? []} live={calls !== null} agentNames={agentNames} />;
}
