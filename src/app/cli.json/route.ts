import { ACCOUNTS_ON, SUPABASE_KEY, SUPABASE_URL } from "@/lib/account-config";

/** Tells `tokai login` where accounts live. Both values are public. */
export function GET() {
  if (!ACCOUNTS_ON) return new Response("This site has no accounts.", { status: 404 });
  return Response.json({ url: SUPABASE_URL, key: SUPABASE_KEY });
}
