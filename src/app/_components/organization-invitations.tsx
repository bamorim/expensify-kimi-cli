"use client";

import { useState } from "react";
import { api } from "~/trpc/react";

interface OrganizationInvitationsProps {
  organizationId: string;
  organizationName: string;
}

export function OrganizationInvitations({ organizationId, organizationName }: OrganizationInvitationsProps) {
  const utils = api.useUtils();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [showInviteForm, setShowInviteForm] = useState(false);

  // Get invitations for this organization
  const { data: invitations, isLoading: invitationsLoading } = api.organization.listInvitations.useQuery(
    { organizationId },
    {
      enabled: !!organizationId,
    }
  );

  // Invite user mutation
  const inviteUser = api.organization.inviteUser.useMutation({
    onSuccess: async () => {
      await utils.organization.listInvitations.invalidate({ organizationId });
      setEmail("");
      setRole("MEMBER");
      setShowInviteForm(false);
    },
  });

  // Cancel invitation mutation
  const cancelInvitation = api.organization.cancelInvitation.useMutation({
    onSuccess: async () => {
      await utils.organization.listInvitations.invalidate({ organizationId });
    },
  });

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      inviteUser.mutate({
        organizationId,
        email: email.trim(),
        role,
      });
    }
  };

  const handleCancelInvitation = (invitationId: string) => {
    if (confirm("Are you sure you want to cancel this invitation?")) {
      cancelInvitation.mutate({ invitationId });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return "bg-yellow-100 text-yellow-800";
      case "ACCEPTED":
        return "bg-green-100 text-green-800";
      case "EXPIRED":
        return "bg-red-100 text-red-800";
      case "CANCELLED":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="w-full">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-xl font-semibold">Team Invitations</h3>
        <button
          onClick={() => setShowInviteForm(!showInviteForm)}
          className="rounded-lg bg-blue-600 px-4 py-2 text-white transition hover:bg-blue-700"
        >
          {showInviteForm ? "Cancel" : "Invite Member"}
        </button>
      </div>

      {showInviteForm && (
        <div className="mb-6 rounded-lg border border-white/20 bg-white/5 p-6">
          <h4 className="mb-4 font-medium">Invite someone to {organizationName}</h4>
          <form onSubmit={handleInvite} className="space-y-4">
            <div>
              <label htmlFor="invite-email" className="mb-2 block text-sm font-medium">
                Email Address
              </label>
              <input
                id="invite-email"
                type="email"
                placeholder="colleague@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg bg-white/10 px-4 py-2 text-white placeholder-white/50"
                required
                disabled={inviteUser.isPending}
              />
            </div>

            <div>
              <label htmlFor="invite-role" className="mb-2 block text-sm font-medium">
                Role
              </label>
              <select
                id="invite-role"
                value={role}
                onChange={(e) => setRole(e.target.value as "ADMIN" | "MEMBER")}
                className="w-full rounded-lg bg-white/10 px-4 py-2 text-white"
                disabled={inviteUser.isPending}
              >
                <option value="MEMBER">Member - Can submit expenses</option>
                <option value="ADMIN">Admin - Can manage organization and review expenses</option>
              </select>
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-6 py-2 text-white transition hover:bg-blue-700 disabled:opacity-50"
                disabled={inviteUser.isPending || !email.trim()}
              >
                {inviteUser.isPending ? "Sending..." : "Send Invitation"}
              </button>
              <button
                type="button"
                onClick={() => setShowInviteForm(false)}
                className="rounded-lg bg-white/10 px-6 py-2 text-white transition hover:bg-white/20"
                disabled={inviteUser.isPending}
              >
                Cancel
              </button>
            </div>

            {inviteUser.error && (
              <p className="text-sm text-red-400">{inviteUser.error.message}</p>
            )}
          </form>
        </div>
      )}

      {invitationsLoading ? (
        <div className="text-center text-white/70">Loading invitations...</div>
      ) : invitations && invitations.length > 0 ? (
        <div className="space-y-3">
          {invitations.map((invitation) => (
            <div
              key={invitation.id}
              className="flex items-center justify-between rounded-lg bg-white/5 p-4"
            >
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <span className="font-medium">{invitation.email}</span>
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-medium ${getStatusBadge(
                      invitation.status
                    )}`}
                  >
                    {invitation.status}
                  </span>
                  <span className="text-sm text-white/60">
                    {invitation.role === "ADMIN" ? "Admin" : "Member"}
                  </span>
                </div>
                <div className="mt-1 text-sm text-white/60">
                  Invited by {invitation.invitedBy.name ?? invitation.invitedBy.email} on{" "}
                  {formatDate(invitation.createdAt)}
                  {invitation.status === "PENDING" && (
                    <>
                      {" • "}
                      Expires {formatDate(invitation.expiresAt)}
                    </>
                  )}
                </div>
              </div>
              {invitation.status === "PENDING" && (
                <button
                  onClick={() => handleCancelInvitation(invitation.id)}
                  className="rounded-md px-3 py-1 text-sm text-red-400 transition hover:bg-red-500/10"
                  disabled={cancelInvitation.isPending}
                >
                  Cancel
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-center text-white/70">
          No invitations sent yet. Invite your first team member!
        </p>
      )}
    </div>
  );
}
