// Shapes the dashboard receives from the operator API.

export type AgentStatus = "pending" | "active" | "suspended";

export type Spend = { day_cents: number; lifetime_cents: number; pending_approvals: number };

export type Agent = {
  id: string;
  group_id: string | null;
  name: string;
  status: AgentStatus;
  wallet_address: string | null;
  seal_public_key: string | null;
  api_key_prefix: string | null;
  claim_expires_at: string | null;
  per_order_cents: number;
  daily_cents: number;
  limit_days: number;
  brand: string;
  squads_limit?: string | null;
  squads_limit_cents?: number | null;
  squads_period?: string | null;
  lifetime_cents: number;
  approval_over_cents: number | null;
  webhook_url: string | null;
  last_seen_at: string | null;
  suspended_at: string | null;
  created_at: string;
  spend: Spend;
};

export type Group = { id: string; name: string; created_at: string };

export type Order = {
  id: string;
  agent_id: string;
  amount_cents: number;
  purpose: string;
  phase: string;
  pay_to: string | null;
  expires_at: string | null;
  tx_ref: string | null;
  payer: string | null;
  paid_at: string | null;
  decided_by: string | null;
  decided_at: string | null;
  decision_note: string | null;
  card_ref: string | null;
  last4: string | null;
  exp_month: string | null;
  exp_year: string | null;
  ready_at: string | null;
  delivered_at: string | null;
  attempts: number;
  error: string | null;
  created_at: string;
  updated_at: string;
  agents?: { name: string; group_id: string | null; brand?: string };
};

export type Claim = { code: string; expires_at: string };

export type AuditEntry = {
  id: number;
  actor_type: "operator" | "agent" | "system";
  actor_id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  details: Record<string, unknown>;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
};
