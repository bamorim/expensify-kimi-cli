"use client";

import { useState } from "react";
import { api } from "~/trpc/react";

export function UserInvitations() {
  const utils = api.useUtils();
  const [acceptingInvitation, setAcceptingInvitation] = useState<string | null>(null);

  // Get pending invitations for the current user
  const { data: invitations, isLoading } = api.organization.getMyInvitations.useQuery();

  // Accept invitation mutation
  const acceptInvitation = api.organization.acceptInvitation.useMutation({
    onSuccess: async () => {
      await utils.organization.getMyInvitations.invalidate();
      await utils.organization.list.invalidate();
      setAcceptingInvitation(null);
    },
    onError: () => {
      setAcceptingInvitation(null);
    },
  });

  const handleAcceptInvitation = (token: string) => {
    setAcceptingInvitation(token);
    acceptInvitation.mutate({ token });
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  if (isLoading) {
    return (
      <div className="w-full max-w-2xl">
        <h2 className="mb-4 text-2xl font-bold">Pending Invitations</h2>
        <div className="text-center text-white/70">Loading invitations...</div>
      </div>
    );
  }

  if (!invitations || invitations.length === 0) {
    return null; // Don't show anything if no pending invitations
  }

  return (
    <div className="w-full max-w-2xl">
      <h2 className="mb-4 text-2xl font-bold">Pending Invitations</h2>
      <div className="space-y-4">
        {invitations.map((invitation) => (
          <div
            key={invitation.id}
            className="rounded-lg border border-white/20 bg-white/5 p-6"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h3 className="text-xl font-semibold">{invitation.organization.name}</h3>
                <p className="mt-1 text-white/70">
                  You&apos;ve been invited to join this organization by{" "}
                  {invitation.invitedBy.name ?? invitation.invitedBy.email}
                </p>
                <div className="mt-2 flex items-center gap-4 text-sm text-white/60">
                  <span>
                    Invited on {formatDate(invitation.createdAt)}
                  </span>
                  <span>
                    Expires {formatDate(invitation.expiresAt)}
                  </span>
                  <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-800">
                    {invitation.role === "ADMIN" ? "Admin" : "Member"}
                  </span>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => handleAcceptInvitation(invitation.token)}
                  disabled={acceptInvitation.isPending && acceptingInvitation === invitation.token}
                  className="rounded-lg bg-blue-600 px-6 py-2 text-white transition hover:bg-blue-700 disabled:opacity-50"
                >
                  {acceptInvitation.isPending && acceptingInvitation === invitation.token
                    ? "Accepting..."
                    : "Accept Invitation"}
                </button>
              </div>
            </div>

            {acceptInvitation.error && acceptingInvitation === invitation.token && (
              <div className="mt-4 rounded-md bg-red-500/10 p-3 text-sm text-red-400">
                {acceptInvitation.error.message}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
