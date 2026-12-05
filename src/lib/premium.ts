import { supabase } from "./supabase";

export type PremiumEntitlement = {
  user_id: string;
  tier: "premium";
  source: "launch_promotion" | "subscription" | "admin_grant";
  status: "active" | "expired" | "revoked";
  starts_at: string;
  ends_at: string | null;
};

export async function getMyPremiumEntitlement(): Promise<PremiumEntitlement | null> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!user) return null;

  const { data, error } = await supabase
    .from("premium_entitlements")
    .select("user_id,tier,source,status,starts_at,ends_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  const entitlement = data as PremiumEntitlement;
  if (entitlement.status !== "active") return null;
  if (entitlement.ends_at && new Date(entitlement.ends_at).getTime() <= Date.now()) return null;
  return entitlement;
}

export async function claimLaunchPremium(): Promise<{status:string; award?:string; ends_at?:string|null; source?:string}> {
  const { data, error } = await supabase.rpc("claim_launch_premium");
  if (error) throw error;
  return data as {status:string; award?:string; ends_at?:string|null; source?:string};
}
