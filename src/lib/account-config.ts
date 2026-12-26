/**
 * Accounts exist only where these two are set. Both are public: the key opens
 * nothing by itself, the database decides what each person can reach.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const ACCOUNTS_ON = SUPABASE_URL !== "" && SUPABASE_KEY !== "";
