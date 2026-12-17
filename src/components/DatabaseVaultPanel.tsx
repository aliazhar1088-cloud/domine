import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  Key,
  Layers,
  RefreshCw,
  Search,
} from 'lucide-react';
import type {
  CloudVaultCollectionGroup,
  CloudVaultCredentials,
} from '../services/cloudVault';
import type { PortalData } from '../types/portal';

interface DatabaseVaultPanelProps {
  authToken: string | null;
  portalData: PortalData;
  onVerifyAdminPassword: (
    adminPassword: string
  ) => Promise<
    | { ok: true; adminKey: string; passwordsByAdmission: Record<string, string> }
    | { ok: false; error: string }
  >;
  onToast: (msg: string) => void;
}

function formatFieldValue(val: unknown): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'string') return val || '""';
  try {
    return JSON.stringify(val, null, 2);
  } catch {
    return String(val);
  }
}

export function DatabaseVaultPanel({
  authToken,
  portalData,
  onVerifyAdminPassword,
  onToast,
}: DatabaseVaultPanelProps) {
  const [groups, setGroups] = useState<CloudVaultCollectionGroup[]>([]);
  const [storageEngine, setStorageEngine] = useState('Server Database');
  const [isLoadingRecords, setIsLoadingRecords] = useState(false);
  const [vaultError, setVaultError] = useState('');
  const [selectedCollection, setSelectedCollection] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [lastRefreshedAt, setLastRefreshedAt] = useState('');

  // Credentials remain masked until Admin verifies Admin Password inside Database
  const [revealedCredentials, setRevealedCredentials] = useState<CloudVaultCredentials | null>(null);
  const [showPassPrompt, setShowPassPrompt] = useState(false);
  const [adminPassInput, setAdminPassInput] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [isVerifyingPass, setIsVerifyingPass] = useState(false);

  const loadDatabaseRecords = useCallback(async () => {
    if (!authToken) {
      setVaultError('Admin session required to load database.');
      return;
    }
    setIsLoadingRecords(true);
    setVaultError('');
    try {
      const res = await fetch('/api/admin/database', {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !Array.isArray(json.groups)) {
        setVaultError(json?.error || 'Could not load database records.');
        return;
      }
      setGroups(json.groups);
      if (json.storageEngine) {
        setStorageEngine(String(json.storageEngine));
      }
      setLastRefreshedAt(new Date().toLocaleTimeString());
    } catch {
      setVaultError('Unable to reach server database. Check connection and retry.');
    } finally {
      setIsLoadingRecords(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadDatabaseRecords();
  }, [loadDatabaseRecords, portalData]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = adminPassInput.trim();
    if (!entered) {
      setVerifyError('Please enter your Admin Password.');
      return;
    }
    setIsVerifyingPass(true);
    setVerifyError('');
    try {
      const res = await onVerifyAdminPassword(entered);
      if (!res.ok) {
        setVerifyError(res.error);
        return;
      }
      setRevealedCredentials({
        adminKey: res.adminKey,
        passwordsByAdmission: res.passwordsByAdmission,
      });
      setAdminPassInput('');
      setShowPassPrompt(false);
      setVerifyError('');
      onToast('Raw passwords visible in database viewer.');
    } finally {
      setIsVerifyingPass(false);
    }
  };

  const mergedGroups = useMemo(() => {
    if (!revealedCredentials) return groups;
    return groups.map((g) => {
      if (g.collectionName === 'portal_admissions') {
        return {
          ...g,
          records: g.records.map((rec) => {
            const rawPass = revealedCredentials.passwordsByAdmission?.[rec.id];
            return {
              ...rec,
              fields: {
                ...rec.fields,
                password: rawPass || rec.fields.password,
              },
            };
          }),
        };
      }
      if (g.collectionName === 'portal_settings') {
        return {
          ...g,
          records: g.records.map((rec) => ({
            ...rec,
            fields: {
              ...rec.fields,
              adminKey: revealedCredentials.adminKey || rec.fields.adminKey,
            },
          })),
        };
      }
      return g;
    });
  }, [groups, revealedCredentials]);

  const totalRecords = useMemo(
    () => mergedGroups.reduce((sum, g) => sum + g.records.length, 0),
    [mergedGroups]
  );

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mergedGroups
      .filter((g) => selectedCollection === 'all' || g.collectionName === selectedCollection)
      .map((g) => ({
        ...g,
        records: q
          ? g.records.filter((rec) => {
              if (rec.id.toLowerCase().includes(q)) return true;
              return JSON.stringify(rec.fields).toLowerCase().includes(q);
            })
          : g.records,
      }))
      .filter((g) => selectedCollection !== 'all' || !q || g.records.length > 0);
  }, [mergedGroups, selectedCollection, searchQuery]);

  const secretsVisible = Boolean(
    revealedCredentials &&
      (revealedCredentials.adminKey ||
        Object.keys(revealedCredentials.passwordsByAdmission || {}).length > 0)
  );

  return (
    <div className="space-y-5">
      {/* Top Status & Controls */}
      <div className="rounded-2xl bg-slate-950/50 border border-white/20 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
              <HardDrive className="w-3 h-3" />
              <span>{storageEngine}: Connected</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase bg-cyan-400/20 text-cyan-200 border border-cyan-300/30">
              <Database className="w-3 h-3" />
              <span>{totalRecords} Records</span>
            </span>
            {lastRefreshedAt && (
              <span className="text-[11px] text-white/60">Updated: {lastRefreshedAt}</span>
            )}
          </div>
          <h4 className="font-display text-lg font-extrabold text-white">
            Portal Database Explorer
          </h4>
          <p className="text-xs text-white/75">
            Direct access to every student record, subject, quiz item, message, and portal setting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDatabaseRecords()}
            disabled={isLoadingRecords}
            className="px-3.5 py-2 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/35 text-cyan-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingRecords ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {secretsVisible ? (
            <button
              type="button"
              onClick={() => {
                setRevealedCredentials(null);
                setShowPassPrompt(false);
                setAdminPassInput('');
                setVerifyError('');
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>Hide Passwords</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setShowPassPrompt((prev) => !prev);
                setVerifyError('');
              }}
              className="px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/35 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Show Passwords</span>
            </button>
          )}
        </div>
      </div>

      {showPassPrompt && !secretsVisible && (
        <form
          onSubmit={handlePasswordSubmit}
          className="rounded-2xl bg-slate-950/60 border border-amber-300/30 p-4 flex flex-wrap items-center gap-2.5"
          noValidate
        >
          <span className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
            <Key className="w-3.5 h-3.5" />
            <span>Enter Admin Password to show raw passwords:</span>
          </span>
          <input
            type="password"
            value={adminPassInput}
            onChange={(e) => {
              setAdminPassInput(e.target.value);
              if (verifyError) setVerifyError('');
            }}
            placeholder="Admin Password"
            autoFocus
            className="px-3.5 py-2 rounded-xl bg-slate-950/75 border border-white/25 text-white placeholder-white/50 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-300"
          />
          <button
            type="submit"
            disabled={isVerifyingPass}
            className="px-4 py-2 rounded-xl bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-60"
          >
            {isVerifyingPass ? 'Checking...' : 'Reveal'}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowPassPrompt(false);
              setAdminPassInput('');
              setVerifyError('');
            }}
            className="px-3 py-2 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
          >
            Cancel
          </button>
          {verifyError && (
            <span className="text-xs font-semibold text-rose-200">{verifyError}</span>
          )}
        </form>
      )}

      {vaultError && (
        <div className="rounded-2xl bg-rose-500/25 border border-rose-300/35 px-4 py-3 text-xs sm:text-sm font-semibold text-rose-100">
          {vaultError}
        </div>
      )}

      {/* Filter + Search Bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-white/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any ID, admission no, subject, message..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/60 border border-white/20 text-white placeholder-white/50 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-cyan-300"
            />
          </div>
          <div className="text-xs font-semibold text-white/75 flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
            <span>Direct Database Ready</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCollection('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
              selectedCollection === 'all'
                ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                : 'bg-white/10 text-white/85 border-white/15 hover:bg-white/20'
            }`}
          >
            All ({totalRecords})
          </button>
          {mergedGroups.map((g) => (
            <button
              key={g.collectionName}
              type="button"
              onClick={() => setSelectedCollection(g.collectionName)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                selectedCollection === g.collectionName
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                  : 'bg-white/10 text-white/85 border-white/15 hover:bg-white/20'
              }`}
            >
              {g.label} ({g.records.length})
            </button>
          ))}
        </div>
      </div>

      {/* Records List */}
      {isLoadingRecords && mergedGroups.length === 0 ? (
        <div className="rounded-2xl bg-slate-950/45 border border-white/15 p-8 text-center text-sm text-white/80">
          Loading database records...
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="rounded-2xl bg-slate-950/45 border border-white/15 p-8 text-center text-sm text-white/75">
          No matching records found.
        </div>
      ) : (
        <div className="space-y-5">
          {filteredGroups.map((group) => (
            <div
              key={group.collectionName}
              className="rounded-2xl bg-slate-950/50 border border-white/15 p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-cyan-300" />
                  <h5 className="font-display text-sm sm:text-base font-extrabold text-white">
                    {group.label}
                  </h5>
                  <span className="px-2 py-0.5 rounded-md bg-white/10 text-[11px] font-mono text-white/75">
                    {group.collectionName}
                  </span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-cyan-400/20 text-cyan-200">
                  {group.records.length}{' '}
                  {group.records.length === 1 ? 'record' : 'records'}
                </span>
              </div>

              {group.records.length === 0 ? (
                <p className="text-xs text-white/65 py-2">
                  No documents in this collection yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {group.records.map((rec) => {
                    const entries = Object.entries(rec.fields);
                    return (
                      <div
                        key={`${group.collectionName}-${rec.id}`}
                        className="rounded-xl bg-slate-950/65 border border-white/15 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-amber-300/20 border border-amber-300/30 text-amber-200 text-xs font-mono font-bold">
                            ID: {rec.id}
                          </span>
                          <span className="text-[11px] text-white/55">
                            {entries.length} fields
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {entries.map(([key, val]) => {
                            const isCredentialField = key === 'adminKey' || key === 'password';
                            return (
                              <div
                                key={key}
                                className={`rounded-lg border px-2.5 py-1.5 min-w-0 ${
                                  isCredentialField
                                    ? 'bg-amber-400/15 border-amber-300/40'
                                    : 'bg-white/5 border-white/10'
                                }`}
                              >
                                <span
                                  className={`block text-[10px] font-bold uppercase tracking-wider truncate ${
                                    isCredentialField ? 'text-amber-200' : 'text-cyan-200/80'
                                  }`}
                                >
                                  {key}
                                </span>
                                <span
                                  className={`block text-xs break-words whitespace-pre-wrap max-h-24 overflow-y-auto mt-0.5 ${
                                    isCredentialField
                                      ? 'text-amber-100 font-mono font-bold'
                                      : 'text-white/90'
                                  }`}
                                >
                                  {formatFieldValue(val)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
