import { resolveCockpit } from "@/lib/business";
import { getCalls } from "@/lib/call-store";
import { getVapiAssistant } from "@/lib/vapi";
import { SetupPrompt } from "@/components/app/setup-prompt";
import { CallsView } from "./calls-view";

/** The owner's call log, read from our own `calls` table. */
export default async function CallsPage() {
  const scope = await resolveCockpit();
  const { assistantId } = scope;
  if (!assistantId) return <SetupPrompt />;
  const [calls, assistant] = await Promise.all([getCalls(scope, { limit: 300 }), getVapiAssistant(assistantId)]);
  const agentNames = assistant ? { [assistant.id]: assistant.name } : {};
  return <CallsView calls={calls ?? []} live={calls !== null} agentNames={agentNames} />;
}
