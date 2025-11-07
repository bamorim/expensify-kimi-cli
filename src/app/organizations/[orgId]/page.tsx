import { notFound } from "next/navigation";
import Link from "next/link";

import { OrganizationInvitations } from "~/app/_components/organization-invitations";
import { ExpenseCategories } from "~/app/_components/expense-categories";
import { auth } from "~/server/auth";
import { api, HydrateClient } from "~/trpc/server";

interface OrganizationDetailPageProps {
  params: Promise<{
    orgId: string;
  }>;
}

export default async function OrganizationDetailPage(props: OrganizationDetailPageProps) {
  const session = await auth();
  const params = await props.params

  if (!session?.user) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
        <div className="container flex flex-col items-center justify-center gap-8 px-4 py-16">
          <h1 className="text-4xl font-bold">Access Denied</h1>
          <p className="text-xl text-white/70">
            Please sign in to access this organization.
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

  // Prefetch organization data
  const organization = await api.organization.getById({ id: params.orgId });

  if (!organization) {
    notFound();
  }

  // Prefetch invitations for this organization
  void api.organization.listInvitations.prefetch({ organizationId: params.orgId });

  // Prefetch expense categories for this organization
  void api.expenseCategories.list.prefetch({ organizationId: params.orgId });

  return (
    <HydrateClient>
      <main className="flex min-h-screen flex-col items-center bg-gradient-to-b from-[#2e026d] to-[#15162c] text-white">
        <div className="container flex flex-col items-center gap-12 px-4 py-16">
          <div className="w-full max-w-4xl">
            <div className="mb-8 flex items-center justify-between">
              <div>
                <Link
                  href="/dashboard"
                  className="mb-4 inline-flex items-center text-white/70 hover:text-white"
                >
                  ← Back to Dashboard
                </Link>
                <h1 className="text-4xl font-bold">{organization.name}</h1>
                {organization.description && (
                  <p className="mt-2 text-xl text-white/70">{organization.description}</p>
                )}
                <div className="mt-4 flex items-center gap-4">
                  <span className="rounded-full bg-white/20 px-3 py-1 text-sm font-medium">
                    Your Role: {organization.userRole}
                  </span>
                  <span className="text-sm text-white/60">
                    Created {new Date(organization.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
              <div className="flex gap-3">
                <Link
                  href="/dashboard"
                  className="rounded-lg bg-white/10 px-6 py-2 font-semibold transition hover:bg-white/20"
                >
                  Dashboard
                </Link>
                <Link
                  href="/api/auth/signout"
                  className="rounded-lg bg-white/10 px-6 py-2 font-semibold transition hover:bg-white/20"
                >
                  Sign Out
                </Link>
              </div>
            </div>

            {/* Organization Management Sections */}
            <div className="grid gap-8">
              {/* Team Invitations Section */}
              <div className="rounded-lg bg-white/10 p-8">
                <OrganizationInvitations
                  organizationId={organization.id}
                  organizationName={organization.name}
                />
              </div>

              {/* Expense Categories Section */}
              <div className="rounded-lg bg-white/10 p-8">
                <ExpenseCategories
                  organizationId={organization.id}
                  userRole={organization.userRole}
                />
              </div>

              {/* Additional organization management sections can be added here */}
              {/*
              <div className="rounded-lg bg-white/10 p-8">
                <h3 className="mb-4 text-xl font-semibold">Organization Settings</h3>
                <p className="text-white/70">Organization settings will go here...</p>
              </div>

              <div className="rounded-lg bg-white/10 p-8">
                <h3 className="mb-4 text-xl font-semibold">Members</h3>
                <p className="text-white/70">Member management will go here...</p>
              </div>
              */}
            </div>
          </div>
        </div>
      </main>
    </HydrateClient>
  );
}
