"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ClaimPanel } from "@/components/claim-panel";
import { AgentLogo, BrandPicker } from "@/components/agent-logo";
import { AgentStack } from "@/components/agent-stack";
import { MetalButton } from "@/components/metal-button";
import { StartBento } from "@/components/start-bento";
import { Plus } from "@phosphor-icons/react";
import { DEFAULT_LIMITS, LimitsForm, limitsBody, periodLabel, type LimitsDraft } from "@/components/limits-form";
import { Button, Container, Empty, ErrorLine, Field, Meter, PageHead, Panel, SignedOut, StatusPill } from "@/components/shell";
import { useApi, useLoad, useOwnerEvents } from "@/lib/client";
import { ago, shortAddr } from "@/lib/format";
import { fmtUsd } from "@/lib/money";
import type { Agent, Claim, Group } from "@/lib/types";

type Fleet = { agents: Agent[]; groups: Group[] };

export default function FleetView() {
  const { call, isAuthenticated } = useApi();
  const router = useRouter();
  const params = useSearchParams();
  const { data, error, reload } = useLoad<Fleet>("/api/agents");
  useOwnerEvents((e) => (e.event === "agent" || e.event === "order") && reload());

  const [creating, setCreating] = useState(params.get("new") === "1");
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [preselectGroup, setPreselectGroup] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [claim, setClaim] = useState<{ claim: Claim; name: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const agentFormRef = useRef<HTMLDivElement | null>(null);
  const groupFormRef = useRef<HTMLDivElement | null>(null);

  // The forms open below the Bento tiles, off screen on most viewports.
  // Bring the form to the user instead of leaving them to hunt for it.
  useEffect(() => {
    if (creating) agentFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [creating]);
  useEffect(() => {
    if (creatingGroup) groupFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [creatingGroup]);

  if (!isAuthenticated) return <SignedOut what="run your agent fleet" />;

  const agents = data?.agents ?? [];
  const groups = data?.groups ?? [];
  const groupName = (id: string | null) => groups.find((g) => g.id === id)?.name ?? null;
  const shown = agents.filter((a) => filter === "all" || (filter === "none" ? !a.group_id : a.group_id === filter));

  async function toggle(a: Agent) {
    setBusy(a.id);
    setErr(null);
    try {
      await call(`/api/agents/${a.id}/status`, { status: a.status === "suspended" ? "active" : "suspended" });
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Container>
      <PageHead
        title="Agents"
        sub={<AgentStack size={44} label="Works with Claude Code, Codex, Grok, Muse and Cursor" className="mt-1" />}
        right={
          <>
            {creating ? (
              <Button onClick={() => setCreating(false)} kind="ghost">
                Close
              </Button>
            ) : (
              <MetalButton size="sm" onClick={() => setCreating(true)} icon={<Plus size={16} weight="bold" />}>
                New agent
              </MetalButton>
            )}
          </>
        }
      />

      <StartBento
        agentCount={agents.length}
        groupCount={groups.length}
        onNewAgent={() => {
          setCreatingGroup(false);
          setPreselectGroup("");
          setCreating(true);
        }}
        onNewGroup={() => {
          setCreating(false);
          setCreatingGroup(true);
        }}
      />

      {creatingGroup ? (
        <div className="mb-6" ref={groupFormRef}>
          <NewGroupPanel
            onCreated={(g) => {
              setCreatingGroup(false);
              setPreselectGroup(g.id);
              setFilter(g.id);
              setCreating(true);
              reload();
            }}
            onCancel={() => setCreatingGroup(false)}
          />
        </div>
      ) : null}

      {claim ? (
        <div className="mb-6">
          <ClaimPanel claim={claim.claim} agentName={claim.name} onDone={() => setClaim(null)} />
        </div>
      ) : null}

      {creating ? (
        <div className="mb-6" ref={agentFormRef}>
          <NewAgent
            groups={groups}
            initialGroup={preselectGroup}
            onCreated={(r) => {
              setCreating(false);
              setClaim({ claim: r.claim, name: r.agent.name });
              router.replace("/agents");
              reload();
            }}
          />
        </div>
      ) : null}

      {groups.length ? (
        <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by group">
          {[{ id: "all", name: "All" }, ...groups, { id: "none", name: "No group" }].map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={filter === g.id}
              onClick={() => setFilter(g.id)}
              className={`min-h-9 rounded-full px-3.5 text-[13px] font-medium ${filter === g.id ? "bg-ink text-surface" : "border border-line bg-surface text-ink/75 hover:bg-sunk"}`}
            >
              {g.name}
              <span className="num ml-1.5 opacity-60">
                {g.id === "all" ? agents.length : g.id === "none" ? agents.filter((a) => !a.group_id).length : agents.filter((a) => a.group_id === g.id).length}
              </span>
            </button>
          ))}
        </div>
      ) : null}

      <ErrorLine>{error || err}</ErrorLine>

      {data === null ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-[18px] bg-sunk" />
          ))}
        </div>
      ) : agents.length === 0 ? (
        <Empty title="No agents yet">
          <AgentStack className="mt-5 justify-center" label="Any agent works: Claude Code, Codex, Grok, Cursor, Copilot" />
          <div className="mt-5">
            <MetalButton size="sm" onClick={() => setCreating(true)} icon={<Plus size={16} weight="bold" />}>
              New agent
            </MetalButton>
          </div>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((a) => (
            <li key={a.id} className="surface flex flex-wrap items-center gap-x-5 gap-y-3 p-4 md:flex-nowrap">
              <Link href={`/agents/${a.id}`} className="min-w-0 flex-1 basis-56">
                <span className="flex items-center gap-2">
                  <AgentLogo brand={a.brand} name={a.name} size={28} />
                  <span className="bento-title truncate text-[17px]">{a.name}</span>
                  <StatusPill status={a.status} />
                  {a.spend.pending_approvals ? (
                    <span className="chip-accent num px-2.5 py-0.5 text-[11px] font-medium">{a.spend.pending_approvals} to approve</span>
                  ) : null}
                </span>
                <span className="mt-0.5 block truncate text-[12px] text-muted">
                  {groupName(a.group_id) ? `${groupName(a.group_id)} · ` : ""}
                  {a.status === "pending" ? (
                    "Not connected yet: give it its setup code"
                  ) : (
                    <>
                      <span className="mono">{shortAddr(a.wallet_address)}</span> · seen {ago(a.last_seen_at)}
                    </>
                  )}
                </span>
              </Link>
              <div className="w-full basis-48 md:w-48">
                <div className="mb-1 flex justify-between text-[12px]">
                  <span className="text-muted">{periodLabel(a.limit_days)}</span>
                  <span className="num">
                    {fmtUsd(a.spend.day_cents)} <span className="text-muted">/ {fmtUsd(a.daily_cents)}</span>
                  </span>
                </div>
                <Meter used={a.spend.day_cents} limit={a.daily_cents} boxes={16} height={16} label={`${a.name} spend, ${periodLabel(a.limit_days).toLowerCase()}`} />
                <div className="mt-1 text-right text-[11px] text-muted">
                  all time <span className="num">{fmtUsd(a.spend.lifetime_cents)}</span> / <span className="num">{fmtUsd(a.lifetime_cents)}</span>
                </div>
              </div>
              <div className="flex md:w-24 md:justify-end">
                {a.status === "pending" ? (
                  <Link href={`/agents/${a.id}`} className="inline-flex min-h-9 items-center rounded-full border border-line px-3.5 text-[13px] font-medium hover:bg-sunk">
                    Set up
                  </Link>
                ) : (
                  <Button small kind={a.status === "suspended" ? "ghost" : "danger"} disabled={busy === a.id} onClick={() => void toggle(a)}>
                    {a.status === "suspended" ? "Resume" : "Pause"}
                  </Button>
                )}
              </div>
            </li>
          ))}
          {shown.length === 0 ? <Empty title="No agents in this group" /> : null}
        </ul>
      )}
    </Container>
  );
}

function NewAgent({ groups, initialGroup = "", onCreated }: { groups: Group[]; initialGroup?: string; onCreated: (r: { agent: Agent; claim: Claim }) => void }) {
  const { call } = useApi();
  const [name, setName] = useState("");
  const [group, setGroup] = useState(initialGroup);
  const [brand, setBrand] = useState("claudecode");
  const [limits, setLimits] = useState<LimitsDraft>(DEFAULT_LIMITS);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      onCreated(await call<{ agent: Agent; claim: Claim }>("/api/agents", { name, brand, group_id: group || null, ...limitsBody(limits) }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="New agent">
      <div className="mb-4">
        <span className="text-xs text-muted">Which agent is it?</span>
        <div className="mt-1.5">
          <BrandPicker value={brand} onChange={setBrand} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name" value={name} onChange={setName} placeholder="e.g. travel-booker" />
        <label className="block">
          <span className="text-xs text-muted">Group</span>
          <select value={group} onChange={(e) => setGroup(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-paper/40 px-3 text-[15px] outline-none focus:border-ink">
            <option value="">No group</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-4">
        <LimitsForm value={limits} onChange={setLimits} />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button onClick={() => void submit()} disabled={busy || !name.trim()}>
          {busy ? "Creating…" : "Create and get setup code"}
        </Button>
        <ErrorLine>{err}</ErrorLine>
      </div>
    </Panel>
  );
}

/** A group to organise agents under one name. Each agent in it keeps its own spend account and limits. */
function NewGroupPanel({ onCreated, onCancel }: { onCreated: (g: Group) => void; onCancel: () => void }) {
  const { call } = useApi();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      const r = await call<{ group: Group }>("/api/groups", { name });
      onCreated(r.group);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="New group">
      <p className="mb-4 max-w-lg text-[14px] text-muted">
        One name for a team, a project, or an environment. Add agents to it next: each agent keeps its own spend account and its own limits, under this group.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="max-w-sm">
          <Field label="Group name" value={name} onChange={setName} placeholder="e.g. travel team" />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy || !name.trim()}>
            {busy ? "Creating…" : "Create group and add an agent"}
          </Button>
          <Button kind="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <ErrorLine>{err}</ErrorLine>
        </div>
      </form>
    </Panel>
  );
}
