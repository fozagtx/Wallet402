-- Which agent this is (Claude Code, Codex, Grok, ...), so the dashboard can show its logo.
-- Safe to run more than once.
alter table agents add column if not exists brand text not null default 'other'
  check (brand in ('claudecode', 'codex', 'grok', 'cursor', 'githubcopilot', 'muse', 'other'));
