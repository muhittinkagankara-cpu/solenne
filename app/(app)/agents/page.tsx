import { getVapiAssistant, isVapiConfigured } from "@/lib/vapi";
import { AgentsView } from "./agents-view";

/** The configured Vapi assistant, read live from Vapi. */
export default async function AgentsPage() {
  const assistant = await getVapiAssistant();
  return <AgentsView assistant={assistant} connected={isVapiConfigured} />;
}
