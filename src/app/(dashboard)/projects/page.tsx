"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Project = {
  id: string;
  name: string;
  description?: string;
  memberships?: Array<{ userId: string; role: "ADMIN" | "MEMBER" }>;
};

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [deadline, setDeadline] = useState("");
  const [inviteEmails, setInviteEmails] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string>("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      setCurrentUserId(payload.userId || "");
    } catch {
      setCurrentUserId("");
    }
  }, []);

  async function loadProjects() {
    const token = localStorage.getItem("token");
    const res = await fetch("/api/projects", { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    setProjects(Array.isArray(data) ? data : []);
  }

  useEffect(() => {
    loadProjects();
  }, []);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    const token = localStorage.getItem("token");
    await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name, description, startDate, deadline, inviteEmails }),
    });
    setName("");
    setDescription("");
    setStartDate(new Date().toISOString().slice(0, 10));
    setDeadline("");
    setInviteEmails("");
    loadProjects();
  }

  async function deleteProject(projectId: string) {
    const token = localStorage.getItem("token");
    await fetch(`/api/projects/${projectId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    loadProjects();
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">Projects</h1>

      <form onSubmit={createProject} className="rounded border bg-white p-4 space-y-3">
        <h2 className="font-semibold">Create Project</h2>
        <input className="w-full border rounded p-2" placeholder="Project name" value={name} onChange={(e) => setName(e.target.value)} required />
        <textarea className="w-full border rounded p-2" placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
        <div className="grid md:grid-cols-2 gap-2">
          <input type="date" className="w-full border rounded p-2" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
          <input type="date" className="w-full border rounded p-2" value={deadline} onChange={(e) => setDeadline(e.target.value)} required />
        </div>
        <input
          className="w-full border rounded p-2"
          placeholder="Invite emails (comma separated)"
          value={inviteEmails}
          onChange={(e) => setInviteEmails(e.target.value)}
        />
        <button className="bg-indigo-600 text-white px-4 py-2 rounded">Create</button>
      </form>

      <div className="grid gap-3">
        {projects.map((p) => (
          <div key={p.id} className="rounded border bg-white p-4 hover:border-indigo-400">
            <Link href={`/projects/${p.id}`}>
              <p className="font-medium">{p.name}</p>
              <p className="text-sm text-gray-600">{p.description || "No description"}</p>
            </Link>
            {p.memberships?.some((m) => m.userId === currentUserId && m.role === "ADMIN") && (
              <button
                type="button"
                onClick={() => deleteProject(p.id)}
                className="mt-2 text-sm px-3 py-1 rounded bg-red-600 text-white"
              >
                Delete Project
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

