import { ForgotPassword } from "@/components/auth/password-screens";

/** Request a password-reset email. */
export default async function Page({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams;
  return <ForgotPassword expired={expired === "1"} />;
}
