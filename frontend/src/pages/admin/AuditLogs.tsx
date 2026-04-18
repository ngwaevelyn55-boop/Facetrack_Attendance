import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAuditLogs } from "@/api/endpoints";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { BackButton } from "@/components/ui/BackButton";

const ACTION_COLORS: Record<string, "green"|"blue"|"red"|"amber"|"gray"> = {
  login:"green", logout:"gray", create:"blue", update:"amber", delete:"red", approve:"green", export:"blue", override:"amber",
};

export default function AuditLogs() {
  const [filters, setFilters] = useState({ action: "", resource: "" });
  const { data, isLoading } = useQuery({ queryKey: ["audit", filters], queryFn: () => getAuditLogs(filters).then(r => r.data) });
  const logs = data?.results ?? [];

  return (
    <div className="space-y-4 max-w-6xl">
      <BackButton to="/admin" label="Back to Dashboard" />
      <div className="rounded-3xl p-6 text-white" style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}>
        <h1 className="text-2xl font-extrabold">Audit Logs</h1>
        <p className="text-white/70 text-sm mt-1">Full activity trail across the system</p>
      </div>
      <div className="flex gap-3">
        <Input placeholder="Filter by action…"   value={filters.action}   onChange={e => setFilters(p => ({ ...p, action: e.target.value }))} />
        <Input placeholder="Filter by resource…" value={filters.resource} onChange={e => setFilters(p => ({ ...p, resource: e.target.value }))} />
      </div>
      <Card>
        {isLoading ? <p className="text-sm text-gray-400">Loading…</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b border-gray-100">
                  {["User","Action","Resource","IP","Detail","Time"].map(h => (
                    <th key={h} className="pb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logs.map((log, i) => (
                  <tr key={log.id} className={`border-b border-gray-50 tr-hover ${i%2===0?"":"bg-gray-50/50"}`}>
                    <td className="py-3 font-mono text-xs text-gray-500">{log.user_name}</td>
                    <td className="py-3"><Badge label={log.action} color={ACTION_COLORS[log.action]??"gray"} /></td>
                    <td className="py-3 text-gray-600">{log.resource}</td>
                    <td className="py-3 font-mono text-xs text-gray-400">{log.ip_address}</td>
                    <td className="py-3 text-xs text-gray-500 max-w-xs truncate">{log.detail}</td>
                    <td className="py-3 text-xs text-gray-400 whitespace-nowrap">{new Date(log.timestamp).toLocaleString()}</td>
                  </tr>
                ))}
                {logs.length===0 && <tr><td colSpan={6} className="py-8 text-center text-gray-400">No logs found.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

