import { resolveCockpit } from "@/lib/business";
import { getVapiAssistant, isVapiConfigured } from "@/lib/vapi";
import { SetupPrompt } from "@/components/app/setup-prompt";
import { AgentsView } from "./agents-view";

/** The owner's assistant, read live from Vapi. */
export default async function AgentsPage({ searchParams }: { searchParams: Promise<{ kaydedildi?: string }> }) {
  const { assistantId, business } = await resolveCockpit();
  if (!assistantId) return <SetupPrompt />;
  const [assistant, { kaydedildi }] = await Promise.all([getVapiAssistant(assistantId), searchParams]);
  return (
    <AgentsView
      assistant={assistant}
      connected={isVapiConfigured}
      editHref={business ? "/kurulum" : `https://dashboard.vapi.ai/assistants/${assistantId}`}
      saved={kaydedildi === "1"}
    />
  );
}
