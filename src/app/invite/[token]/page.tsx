"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function InvitePage({ params }: { params: Promise<{ token: string }> | { token: string } }) {
  const resolved = "then" in (params as any) ? use(params as Promise<{ token: string }>) : (params as { token: string });
  const token = resolved.token;
  const router = useRouter();
  const [invite, setInvite] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch(`/api/invitations/${token}`)
      .then((r) => r.json())
      .then(setInvite)
      .catch(() => setInvite(null));
  }, [token]);

  async function acceptInvite() {
    setLoading(true);
    try {
      const authToken = localStorage.getItem("token");
      const res = await fetch("/api/invitations/accept", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ token }),
      });
      if (res.ok) {
        router.push(`/projects/${invite.project.id}`);
      } else if (res.status === 401) {
        router.push("/login");
      }
    } finally {
      setLoading(false);
    }
  }

  if (!invite) return <div className="p-6">Loading invitation...</div>;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
      <div className="max-w-lg w-full bg-white border rounded-lg p-6 space-y-3">
        <h1 className="text-2xl font-bold">Project Invitation</h1>
        <p>You were invited to join <strong>{invite.project?.name}</strong> as <strong>{invite.role}</strong>.</p>
        <p className="text-sm text-gray-600">Status: {invite.status}</p>
        <button
          onClick={acceptInvite}
          disabled={loading || invite.status !== "PENDING"}
          className="bg-indigo-600 text-white px-4 py-2 rounded disabled:opacity-50"
        >
          {loading ? "Accepting..." : "Accept Invitation"}
        </button>
      </div>
    </div>
  );
}

