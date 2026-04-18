import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getDepartments } from "@/api/endpoints";
import api from "@/api/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { unwrap } from "@/api/utils";
import { BackButton } from "@/components/ui/BackButton";

export default function AdminDepartments() {
  const qc = useQueryClient();
  const { data: raw } = useQuery({ queryKey: ["departments"], queryFn: () => getDepartments().then(r => r.data) });
  const departments = unwrap(raw ?? []);
  const toggleMut = useMutation({
    mutationFn: (id: number) => api.post(`/institution/departments/${id}/toggle_interdepartmental/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["departments"] }),
  });

  return (
    <div className="space-y-4 max-w-4xl">
      <BackButton to="/admin" label="Back to Dashboard" />
      <div className="rounded-3xl p-6 text-white" style={{ background: "linear-gradient(135deg,#4f46e5 0%,#7c3aed 50%,#db2777 100%)" }}>
        <h1 className="text-2xl font-extrabold">Department Settings</h1>
        <p className="text-white/70 text-sm mt-1">Control interdepartmental course selection per department.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {departments?.map(dept => (
          <Card key={dept.id}>
            <div className="flex items-start justify-between">
              <div>
                <p className="font-bold text-gray-800">{dept.name}</p>
                <p className="text-xs font-mono text-gray-400 mt-0.5">{dept.code}</p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <Badge label={dept.allow_interdepartmental_courses ? "Cross-dept ON" : "Cross-dept OFF"} color={dept.allow_interdepartmental_courses ? "green" : "gray"} />
                <Button size="sm" variant={dept.allow_interdepartmental_courses ? "danger" : "secondary"} onClick={() => toggleMut.mutate(dept.id)} disabled={toggleMut.isPending}>
                  {dept.allow_interdepartmental_courses ? "Disable" : "Enable"} Cross-dept
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

