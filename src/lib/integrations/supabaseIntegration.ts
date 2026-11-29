/**
 * Supabase integration.
 *
 * Job: agents, limits, orders, history, and live updates to the
 * dashboard. Auth is email link sign in. Postgres holds the fleet.
 * Realtime pushes status changes to the dashboard with no refresh.
 *
 * Env: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
 * SUPABASE_SERVICE_ROLE_KEY (server only).
 *
 * Migrations run in order in the Supabase SQL editor:
 * 0001_init.sql, 0002_spending_period.sql, 0003_agent_brand.sql,
 * 0004_squads.sql.
 *
 * Entry points exported here: the server database client and the
 * client data hooks. Row level security keeps each owner on their
 * own rows. History is append only: the database refuses edits.
 */
export { db, must, ensureProfile, broadcast, randomToken, NotConfigured, NotFound } from "@/lib/db/server";
export { useApi, useMe, useLoad, useOwnerChannel, useOwnerEvents, useLive, useInterval, ApiError } from "@/lib/client";
