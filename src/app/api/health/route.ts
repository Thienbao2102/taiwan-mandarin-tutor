import { NextResponse } from "next/server";
import { getOmniRouteConfig, createOmniRouteClient } from "@/lib/omniroute/client";
import { isSupabaseServerConfigured, getAuthenticatedUserId } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const probe = searchParams.get("probe") === "1";

  const omniConfig = getOmniRouteConfig();
  const supabaseConfigured = isSupabaseServerConfigured();
  const userId = await getAuthenticatedUserId();

  let omniReachable: boolean | null = null;
  let omniError: string | null = null;
  let availableModelCount: number | null = null;

  if (probe && omniConfig.configured) {
    try {
      const wrapped = createOmniRouteClient();
      if (wrapped) {
        const models = await wrapped.client.models.list();
        omniReachable = true;
        availableModelCount = models.data.length;
      }
    } catch (err) {
      omniReachable = false;
      omniError =
        err instanceof Error ? err.message.slice(0, 140) : "Không kết nối được OmniRoute";
    }
  }

  return NextResponse.json({
    omniroute: {
      baseURL: omniConfig.baseURL,
      model: omniConfig.model,
      configured: omniConfig.configured,
      reachable: omniReachable,
      availableModelCount,
      error: omniError,
    },
    supabase: {
      configured: supabaseConfigured,
      authenticated: Boolean(userId),
    },
  });
}
