"use client";

import { use, useEffect, useState } from "react";

type Member = { userId: string; role: "ADMIN" | "MEMBER"; user: { id: string; name: string; email: string } };
type Task = {
  id: string;
  title: string;
  status: "TODO" | "IN_PROGRESS" | "DONE";
  dueDate?: string | null;
  assigneeId?: string | null;
  assignee?: { id: string; name: string } | null;
};
type Activity = { id: string; message: string; createdAt: string; user: { name: string; email: string } };

export default function ProjectDetailPage({ params }: { params: Promise<{ id: string }> | { id: string } }) {
  const resolvedParams = "then" in (params as any) ? use(params as Promise<{ id: string }>) : (params as { id: string });
  const projectId = resolvedParams.id;
  const [project, setProject] = useState<any>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [deadline, setDeadline] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [statusFilter, setStatusFilter] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [search, setSearch] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const myMembership = ((project?.memberships ?? []) as Member[]).find((m) => m.user.id === currentUserId);
  const isAdmin = myMembership?.role === "ADMIN";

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

  async function loadProject() {
    const token = localStorage.getItem("token");
    const res = await fetch(`/api/projects/${projectId}`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await res.json();
    setProject(data);
    setDeadline(data?.deadline ? new Date(data.deadline).toISOString().slice(0, 10) : "");
  }

  async function loadTasks() {
    const token = localStorage.getItem("token");
    const q = new URLSearchParams();
    if (statusFilter) q.set("status", statusFilter);
    if (assigneeFilter) q.set("assigneeId", assigneeFilter);
    if (search) q.set("search", search);
    const res = await fetch(`/api/projects/${projectId}/tasks?${q.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    setTasks(Array.isArray(data) ? data : []);
  }

  async function loadActivity() {
    const token = localStorage.getItem("token");
    const res = await fetch(`/api/projects/${projectId}/activity`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    setActivity(Array.isArray(data) ? data : []);
  }

  useEffect(() => {
    loadProject();
    loadTasks();
    loadActivity();
  }, [projectId, statusFilter, assigneeFilter, search]);

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`/api/projects/${projectId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title, status: "TODO", dueDate: dueDate || null }),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to create task");
      }
      
      setTitle("");
      setDueDate("");
      loadTasks();
      loadActivity();
    } catch (err: any) {
      setError(err.message || "Failed to create task");
    } finally {
      setLoading(false);
    }
  }

  async function updateTaskStatus(taskId: string, status: Task["status"]) {
    const token = localStorage.getItem("token");
    await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    });
    loadTasks();
    loadActivity();
  }

  async function updateTaskAssignee(taskId: string, assigneeId: string) {
    const token = localStorage.getItem("token");
    await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ assigneeId: assigneeId || null }),
    });
    loadTasks();
    loadActivity();
  }

  async function updateTaskDueDate(taskId: string, dueDate: string) {
    const token = localStorage.getItem("token");
    await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ dueDate: dueDate || null }),
    });
    loadTasks();
    loadActivity();
  }

  async function deleteTask(taskId: string) {
    const token = localStorage.getItem("token");
    await fetch(`/api/tasks/${taskId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    loadTasks();
    loadActivity();
  }

  async function deleteProject() {
    const token = localStorage.getItem("token");
    await fetch(`/api/projects/${projectId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    window.location.href = "/projects";
  }

  async function updateDeadline(e: React.FormEvent) {
    e.preventDefault();
    const token = localStorage.getItem("token");
    await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ deadline }),
    });
    loadProject();
    loadActivity();
  }

  async function inviteMember(e: React.FormEvent) {
    e.preventDefault();
    const token = localStorage.getItem("token");
    await fetch(`/api/projects/${projectId}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
    });
    setInviteEmail("");
    setInviteRole("MEMBER");
    loadActivity();
  }

  if (!project) return <div className="p-6">Loading project...</div>;

  const startDate = new Date(project.startDate || project.createdAt);
  const endDate = new Date(project.deadline);
  const now = new Date();
  const total = Math.max(endDate.getTime() - startDate.getTime(), 1);
  const elapsed = Math.max(now.getTime() - startDate.getTime(), 0);
  const progress = Math.min(100, Math.max(0, (elapsed / total) * 100));
  const remainingDays = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const overdueProject = remainingDays < 0;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Error Display */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-800 font-medium">{error}</p>
          <button 
            onClick={() => setError(null)} 
            className="mt-2 text-sm text-red-600 hover:text-red-800"
          >
            Dismiss
          </button>
        </div>
      )}
      
      {/* Project Header */}
      <header className="mb-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">{project.name}</h1>
            <p className="text-gray-600 text-lg">{project.description || "No description"}</p>
          </div>
          {isAdmin && (
            <button 
              onClick={deleteProject} 
              className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm hover:bg-red-700 transition-colors"
            >
              Delete Project
            </button>
          )}
        </div>
      </header>

      {/* Project Timeline Section */}
      <section className="bg-white rounded-xl border border-gray-200 p-6 mb-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <span className="w-2 h-2 bg-indigo-500 rounded-full"></span>
          Project Timeline
        </h2>
        <div className="grid md:grid-cols-2 gap-4 mb-4">
          <div>
            <p className="text-sm text-gray-600">Start Date</p>
            <p className="font-medium">{startDate.toLocaleDateString()}</p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Deadline</p>
            <p className="font-medium">{endDate.toLocaleDateString()}</p>
          </div>
        </div>
        <div className="mb-4">
          <p className={`text-sm font-medium mb-2 ${overdueProject ? "text-red-600" : "text-gray-700"}`}>
            {overdueProject ? "⚠️ Project Overdue" : `📅 ${remainingDays} days remaining`}
          </p>
          <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
            <div 
              className={`h-full rounded-full transition-all duration-300 ${overdueProject ? "bg-red-500" : "bg-indigo-500"}`} 
              style={{ width: `${progress}%` }} 
            />
          </div>
        </div>
        {isAdmin && (
          <form onSubmit={updateDeadline} className="flex gap-3 items-center">
            <input 
              type="date" 
              className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
              value={deadline} 
              onChange={(e) => setDeadline(e.target.value)} 
            />
            <button className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors">
              Update Deadline
            </button>
          </form>
        )}
      </section>

      {/* Main Content Grid */}
      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        {/* Tasks Section */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <span className="w-2 h-2 bg-indigo-500 rounded-full"></span>
              Tasks
            </h2>
            
            {/* Add Task Form */}
            <form onSubmit={addTask} className="mb-6 p-4 bg-gray-50 rounded-lg">
              <h3 className="font-medium text-gray-900 mb-3">Add New Task</h3>
              <div className="flex gap-2">
                <input 
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                  value={title} 
                  onChange={(e) => setTitle(e.target.value)} 
                  placeholder="Task title" 
                  required 
                />
                <input 
                  type="date" 
                  className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                  value={dueDate} 
                  onChange={(e) => setDueDate(e.target.value)} 
                />
                <button 
                  type="submit"
                  disabled={loading}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? "Creating..." : "Create Task"}
                </button>
              </div>
            </form>

            {/* Task Filters */}
            <div className="mb-4 p-4 bg-gray-50 rounded-lg">
              <h3 className="font-medium text-gray-900 mb-3">Filters</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <select className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="">All status</option>
                  <option value="TODO">TODO</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="DONE">DONE</option>
                </select>
                <select className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)}>
                  <option value="">All assignees</option>
                  {((project?.memberships ?? []) as Member[]).map((m) => (
                    <option key={m.user.id} value={m.user.id}>{m.user.name}</option>
                  ))}
                </select>
                <input className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title" />
              </div>
            </div>

            {/* Tasks List */}
            <div className="space-y-3">
              {tasks.map((task) => {
                const overdue = !!task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "DONE";
                return (
                  <div key={task.id} className={`border rounded-lg p-4 ${overdue ? "bg-red-50 border-red-300" : "border-gray-200"}`}>
                    <div className="flex items-start justify-between mb-2">
                      <p className="font-medium text-gray-900">{task.title}</p>
                      <div className="flex items-center gap-2">
                        {overdue && <span className="inline-block text-xs px-2 py-1 rounded bg-red-100 text-red-700 font-medium">Overdue</span>}
                        {isAdmin && (
                          <button onClick={() => deleteTask(task.id)} className="text-xs px-2 py-1 rounded bg-red-600 text-white hover:bg-red-700 transition-colors">
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                    {task.dueDate && (
                      <p className="text-xs text-gray-600 mb-3">Due: {new Date(task.dueDate).toLocaleDateString()}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <select className="border border-gray-300 rounded px-2 py-1 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" value={task.status} onChange={(e) => updateTaskStatus(task.id, e.target.value as Task["status"])}>
                        <option value="TODO">TODO</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="DONE">DONE</option>
                      </select>
                      <select
                        className="border border-gray-300 rounded px-2 py-1 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                        value={task.assigneeId || ""}
                        onChange={(e) => updateTaskAssignee(task.id, e.target.value)}
                      >
                        <option value="">Unassigned</option>
                        {((project?.memberships ?? []) as Member[]).map((m) => (
                          <option key={m.user.id} value={m.user.id}>{m.user.name}</option>
                        ))}
                      </select>
                      <input
                        type="date"
                        className="border border-gray-300 rounded px-2 py-1 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                        value={task.dueDate ? new Date(task.dueDate).toISOString().slice(0, 10) : ""}
                        onChange={(e) => updateTaskDueDate(task.id, e.target.value)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Members Section */}
          <section className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <span className="w-2 h-2 bg-indigo-500 rounded-full"></span>
              Members
            </h2>
            <ul className="space-y-3">
              {((project?.memberships ?? []) as Member[]).map((m) => (
                <li key={m.userId} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{m.user.name}</p>
                    <p className="text-sm text-gray-600">{m.user.email}</p>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded font-medium ${
                    m.role === "ADMIN" ? "bg-purple-100 text-purple-700" : "bg-gray-100 text-gray-700"
                  }`}>
                    {m.role}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Invite Members Section */}
          {isAdmin && (
            <section className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <span className="w-2 h-2 bg-indigo-500 rounded-full"></span>
                Invite Members
              </h2>
              <form onSubmit={inviteMember} className="space-y-3">
                <input 
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" 
                  placeholder="Email address" 
                  value={inviteEmail} 
                  onChange={(e) => setInviteEmail(e.target.value)} 
                  required 
                />
                <select className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as "ADMIN" | "MEMBER")}>
                  <option value="MEMBER">MEMBER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
                <button className="w-full bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors">
                  Send Invite
                </button>
              </form>
            </section>
          )}
        </div>
      </div>

      {/* Activity Timeline Section */}
      <section className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <span className="w-2 h-2 bg-indigo-500 rounded-full"></span>
          Activity Timeline
        </h2>
        <div className="space-y-3">
          {activity.map((a) => (
            <div key={a.id} className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg">
              <div className="w-2 h-2 bg-indigo-500 rounded-full mt-2 flex-shrink-0"></div>
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-900">{a.message}</p>
                <p className="text-xs text-gray-500 mt-1">{a.user?.name} • {new Date(a.createdAt).toLocaleString()}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

