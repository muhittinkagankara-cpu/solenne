import { CALLS } from "@/lib/demo/data";
import { getVapiAssistantNames, getVapiCalls } from "@/lib/vapi";
import { CallsView } from "./calls-view";

/** Real Vapi calls when VAPI_API_KEY is set, otherwise the demo call log. */
export default async function CallsPage() {
  const [calls, agentNames] = await Promise.all([getVapiCalls(), getVapiAssistantNames()]);
  return <CallsView calls={calls ?? CALLS} live={calls !== null} agentNames={agentNames} />;
}
