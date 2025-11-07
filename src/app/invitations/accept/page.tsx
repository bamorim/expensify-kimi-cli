"use client";

import { useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { api } from "~/trpc/react";
import { signIn, useSession } from "next-auth/react";

export default function AcceptInvitationPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const [error, setError] = useState<string | null>(null);

  // Check invitation validity
  const session = useSession();
  const utils = api.useUtils();

  // Get invitation details
  const { data: invitationDetails, isLoading } = api.organization.getInvitationDetails.useQuery(
    { token: token! },
    {
      enabled: !!token,
      retry: false,
    }
  );

  // Accept invitation mutation
  const acceptInvitation = api.organization.acceptInvitation.useMutation({
    onSuccess: async () => {
      await utils.organization.list.invalidate();
      await utils.organization.getMyInvitations.invalidate();
      router.push("/dashboard");
    },
    onError: (error) => {
      setError(error.message);
    },
  });

  const handleAcceptInvitation = async () => {
    if (!token) return;

    if (!session.data?.user) {
      // Redirect to sign in with callback to this page
      await signIn("email", { callbackUrl: window.location.href });
      return;
    }

    acceptInvitation.mutate({ token });
  };

  if (isLoading) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
        <div className="container flex flex-col items-center justify-center gap-8 px-4 py-16">
          <h1 className="text-4xl font-bold">Checking Invitation...</h1>
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-white"></div>
        </div>
      </main>
    );
  }

  if (error || !invitationDetails) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
        <div className="container flex flex-col items-center justify-center gap-8 px-4 py-16">
          <h1 className="text-4xl font-bold">Invitation Error</h1>
          <p className="text-xl text-red-400">{error ?? "Invalid or expired invitation"}</p>
          <div className="flex gap-4">
            <button
              onClick={() => router.push("/")}
              className="rounded-full bg-white/10 px-6 py-2 font-semibold transition hover:bg-white/20"
            >
              Go Home
            </button>
            <button
              onClick={() => router.push("/dashboard")}
              className="rounded-full bg-white/10 px-6 py-2 font-semibold transition hover:bg-white/20"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!session.data?.user) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
        <div className="container flex flex-col items-center justify-center gap-8 px-4 py-16">
          <h1 className="text-4xl font-bold">Join Organization</h1>
          <p className="text-xl text-white/70">
            You&apos;ve been invited to join an organization. Please sign in to accept the invitation.
          </p>
          <button
            onClick={() => signIn("email", { callbackUrl: window.location.href })}
            className="rounded-full bg-white/10 px-10 py-3 font-semibold transition hover:bg-white/20"
          >
            Sign In to Accept
          </button>
          <button
            onClick={() => router.push("/")}
            className="rounded-full bg-white/10 px-6 py-2 font-semibold transition hover:bg-white/20"
          >
            Go Home
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
      <div className="container flex flex-col items-center justify-center gap-8 px-4 py-16">
        <h1 className="text-4xl font-bold">Join Organization</h1>
        <div className="w-full max-w-md rounded-lg bg-white/10 p-8 text-center">
          <h2 className="mb-4 text-2xl font-semibold">Accept Invitation</h2>
          <p className="mb-2 text-lg font-medium text-white/90">
            Join {invitationDetails.organizationName}
          </p>
          <p className="mb-4 text-sm text-white/60">
            Invited by {invitationDetails.invitedByName ?? "an administrator"}
            {invitationDetails.role === "ADMIN" && " as an Admin"}
          </p>
          <p className="mb-6 text-white/70">
            Click below to accept the invitation and get started.
          </p>
          <div className="space-y-4">
            <button
              onClick={handleAcceptInvitation}
              disabled={acceptInvitation.isPending}
              className="w-full rounded-lg bg-blue-600 px-6 py-3 text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {acceptInvitation.isPending ? "Accepting..." : "Accept Invitation"}
            </button>
            <button
              onClick={() => router.push("/dashboard")}
              className="w-full rounded-lg bg-white/10 px-6 py-3 text-white transition hover:bg-white/20"
            >
              Go to Dashboard
            </button>
          </div>
          {acceptInvitation.error && (
            <p className="mt-4 text-red-400">{acceptInvitation.error.message}</p>
          )}
        </div>
      </div>
    </main>
  );
}
