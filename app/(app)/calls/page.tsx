import { resolveCockpit } from "@/lib/business";
import { getVapiAssistant, getVapiCalls } from "@/lib/vapi";
import { SetupPrompt } from "@/components/app/setup-prompt";
import { CallsView } from "./calls-view";

/** The owner's full call log, read from Vapi. */
export default async function CallsPage() {
  const { assistantId } = await resolveCockpit();
  if (!assistantId) return <SetupPrompt />;
  const [calls, assistant] = await Promise.all([getVapiCalls(assistantId), getVapiAssistant(assistantId)]);
  const agentNames = assistant ? { [assistant.id]: assistant.name } : {};
  return <CallsView calls={calls ?? []} live={calls !== null} agentNames={agentNames} />;
}
