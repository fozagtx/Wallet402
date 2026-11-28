"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, Container, Empty, ErrorLine, PageHead, SignedOut } from "@/components/shell";
import { useApi, useLoad, useOwnerEvents } from "@/lib/client";
import { when } from "@/lib/format";
import type { Agent, AuditEntry } from "@/lib/types";

const ACTORS = [
  ["", "Everyone"],
  ["operator", "You"],
  ["agent", "Agents"],
] as const;

// Each recorded action in plain words.
const ACTION: Record<string, string> = {
  "agent.created": "added an agent",
  "agent.claim_code_created": "made a new setup code",
  "agent.claimed": "connected",
  "agent.updated": "changed settings",
  "agent.suspended": "paused",
  "agent.resumed": "resumed",
  "agent.deleted": "deleted an agent",
  "group.created": "made a group",
  "group.deleted": "deleted a group",
  "order.created": "asked for a card",
  "order.refused": "was refused a card (over its limit)",
  "order.approved": "approved a card",
  "order.rejected": "rejected a card",
  "order.cancelled": "card request cancelled",
  "order.paid": "paid for a card",
  "order.paid_late": "paid after the request closed (refund it)",
  "order.failed": "card request failed",
  "card.issued": "card made",
  "card.ready": "card ready",
  "card.delivered": "agent received its card",
  "card.issue_failed": "couldn't make the card",
  "card.retry": "trying the card again",
};

export default function AuditView() {
  const { call, isAuthenticated } = useApi();
  const [q, setQ] = useState("");
  const [actor, setActor] = useState("");
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [more, setMore] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fleet = useLoad<{ agents: Agent[] }>("/api/agents");
  const [tick, setTick] = useState(0);
  useOwnerEvents(() => setTick((t) => t + 1));

  const url = (before?: number) => {
    const p = new URLSearchParams();
    if (q.trim()) p.set("q", q.trim());
    if (actor) p.set("actor", actor);
    if (before) p.set("before", String(before));
    return `/api/audit?${p}`;
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    const t = setTimeout(() => {
      call<{ entries: AuditEntry[] }>(url()).then(
        (r) => {
          setEntries(r.entries);
          setMore(r.entries.length === 100);
          setErr(null);
        },
        (e) => setErr(e.message),
      );
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- url() reads q and actor
  }, [isAuthenticated, call, q, actor, tick]);

  if (!isAuthenticated) return <SignedOut what="see the audit log" />;

  const agentName = (id: string) => fleet.data?.agents.find((a) => a.id === id)?.name;
  const who = (e: AuditEntry) => (e.actor_type === "operator" ? "You" : e.actor_type === "agent" ? (agentName(e.actor_id) ?? `agent ${e.actor_id.slice(0, 6)}`) : "System");

  return (
    <Container>
      <PageHead title="Audit log" sub="Every change, who made it, when, and from which IP and user agent. Nothing here can be edited or deleted." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search actions, agents, IPs, card digits…"
          aria-label="Search the audit log"
          className="min-h-11 w-full max-w-sm rounded-full border border-line bg-surface px-4 text-sm outline-none focus:border-ink"
        />
        <div className="flex gap-1.5">
          {ACTORS.map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => setActor(v)}
              aria-pressed={actor === v}
              className={`min-h-9 rounded-full px-3.5 text-[13px] font-medium ${actor === v ? "bg-ink text-surface" : "border border-line bg-surface text-ink/75 hover:bg-sunk"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <ErrorLine>{err}</ErrorLine>
      {entries === null ? (
        <div className="h-48 animate-pulse rounded-[18px] bg-sunk" />
      ) : entries.length === 0 ? (
        <Empty title={q || actor ? "Nothing matches" : "Nothing yet"}>Actions show up here as you and your agents make them.</Empty>
      ) : (
        <div className="surface overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-line text-[12px] text-muted">
                <th className="px-4 py-2.5 font-medium">When</th>
                <th className="py-2.5 pr-3 font-medium">Who</th>
                <th className="py-2.5 pr-3 font-medium">What happened</th>
                <th className="py-2.5 pr-3 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id} className="border-b border-dashed border-line align-top last:border-0">
                  <td className="whitespace-nowrap px-4 py-2.5 text-muted">{when(e.created_at)}</td>
                  <td className="whitespace-nowrap py-2.5 pr-3 font-medium">
                    {e.actor_type === "agent" ? (
                      <Link href={`/agents/${e.actor_id}`} className="hover:underline">
                        {who(e)}
                      </Link>
                    ) : (
                      who(e)
                    )}
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3">
                    <span>{ACTION[e.action] ?? e.action.replace(/[._]/g, " ")}</span>
                    {e.target_type === "agent" && e.target_id && e.actor_type !== "agent" ? (
                      <Link href={`/agents/${e.target_id}`} className="ml-1.5 text-muted hover:underline">
                        {agentName(e.target_id) ?? ""}
                      </Link>
                    ) : null}
                  </td>
                  <td className="max-w-[320px] py-2.5 pr-3">
                    <Details d={e.details} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {more && entries ? (
        <div className="mt-4">
          <Button
            kind="ghost"
            onClick={() =>
              call<{ entries: AuditEntry[] }>(url(entries[entries.length - 1].id)).then((r) => {
                setEntries([...entries, ...r.entries]);
                setMore(r.entries.length === 100);
              })
            }
          >
            Older entries
          </Button>
        </div>
      ) : null}
    </Container>
  );
}

function Details({ d }: { d: Record<string, unknown> }) {
  const keys = Object.keys(d ?? {});
  if (!keys.length) return <span className="text-muted">—</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {keys.slice(0, 6).map((k) => {
        const v = d[k];
        const text =
          v && typeof v === "object" && "from" in (v as object) ? `${fmt((v as { from: unknown }).from)} → ${fmt((v as { to: unknown }).to)}` : fmt(v);
        return (
          <span key={k} className="rounded-md bg-sunk/70 px-1.5 py-0.5 text-[11px]">
            <span className="text-muted">{k.replace(/_/g, " ")}</span> <span className="mono">{text}</span>
          </span>
        );
      })}
    </span>
  );
}

function fmt(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (Array.isArray(v)) return v.length ? `${v.length} item${v.length === 1 ? "" : "s"}` : "none";
  if (typeof v === "object") return JSON.stringify(v).slice(0, 60);
  const s = String(v);
  return s.length > 24 ? `${s.slice(0, 10)}…${s.slice(-6)}` : s;
}
