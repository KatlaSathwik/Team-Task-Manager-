"use client";

import { useEffect, useState } from "react";

type DashboardData = {
  projects: number;
  totalTasks: number;
  tasksByStatus: { TODO: number; IN_PROGRESS: number; DONE: number };
  overdueTasks: Array<{ id: string; title: string; dueDate: string; project: { name: string } }>;
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    fetch("/api/dashboard", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData(null));
  }, []);

  if (!data) return <div className="p-6">Loading dashboard...</div>;

  return (
    <div className="space-y-6 p-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card title="Projects" value={data.projects} />
        <Card title="Total Tasks" value={data.totalTasks} />
        <Card title="In Progress" value={data.tasksByStatus.IN_PROGRESS} />
        <Card title="Done" value={data.tasksByStatus.DONE} />
      </div>
      <div>
        <h2 className="text-lg font-semibold mb-2">Overdue Tasks</h2>
        <div className="space-y-2">
          {data.overdueTasks.length === 0 && <p className="text-gray-500">No overdue tasks</p>}
          {data.overdueTasks.map((t) => (
            <div key={t.id} className="border border-red-300 bg-red-50 rounded p-3">
              <p className="font-medium">{t.title}</p>
              <p className="text-sm text-gray-600">{t.project.name} • Due {new Date(t.dueDate).toLocaleDateString()}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Card({ title, value }: { title: string; value: number }) {
  return (
    <div className="rounded-lg border bg-white p-4">
      <p className="text-sm text-gray-500">{title}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

