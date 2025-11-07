import Link from "next/link";

import { CreateOrganization } from "~/app/_components/create-organization";
import { OrganizationList } from "~/app/_components/organization-list";
import { UserInvitations } from "~/app/_components/user-invitations";
import { auth } from "~/server/auth";
import { api, HydrateClient } from "~/trpc/server";

export default async function Dashboard() {
  const session = await auth();

  if (!session?.user) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
        <div className="container flex flex-col items-center justify-center gap-8 px-4 py-16">
          <h1 className="text-4xl font-bold">Access Denied</h1>
          <p className="text-xl text-white/70">
            Please sign in to access the dashboard.
          </p>
          <Link
            href="/api/auth/signin"
            className="rounded-full bg-white/10 px-10 py-3 font-semibold no-underline transition hover:bg-white/20"
          >
            Sign In
          </Link>
        </div>
      </main>
    );
  }

  // Prefetch the organization data and invitations
  void api.organization.list.prefetch();
  void api.organization.getMyInvitations.prefetch();

  return (
    <HydrateClient>
      <main className="flex min-h-screen flex-col items-center bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
        <div className="container flex flex-col items-center justify-center gap-12 px-4 py-16">
          <div className="text-center">
            <h1 className="text-5xl font-extrabold tracking-tight sm:text-[5rem]">
              Welcome back, {session.user.name}!
            </h1>
            <p className="mt-4 text-xl text-white/70">
              Manage your organizations and expenses
            </p>
          </div>

          <div className="flex flex-col items-center gap-8">
            <UserInvitations />
            <OrganizationList />
            <CreateOrganization />
          </div>

          <div className="flex gap-4">
            <Link
              href="/"
              className="rounded-full bg-white/10 px-6 py-2 font-semibold no-underline transition hover:bg-white/20"
            >
              ← Back to Home
            </Link>
            <Link
              href="/api/auth/signout"
              className="rounded-full bg-white/10 px-6 py-2 font-semibold no-underline transition hover:bg-white/20"
            >
              Sign Out
            </Link>
          </div>
        </div>
      </main>
    </HydrateClient>
  );
}