"use client";

import Link from "next/link";
import { api } from "~/trpc/react";

export function OrganizationList() {
  const [organizations] = api.organization.list.useSuspenseQuery();

  if (!organizations || organizations.length === 0) {
    return (
      <div className="w-full max-w-2xl">
        <p className="text-center text-white/70">
          You haven&apos;t created any organizations yet.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl">
      <h2 className="mb-4 text-2xl font-bold">Your Organizations</h2>
      <div className="grid gap-4">
        {organizations.map((org) => (
          <Link
            key={org.id}
            href={`/organizations/${org.id}`}
            className="rounded-lg bg-white/10 p-6 transition hover:bg-white/20"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-semibold">{org.name}</h3>
                {org.description && (
                  <p className="mt-1 text-white/70">{org.description}</p>
                )}
                <p className="mt-2 text-sm text-white/50">
                  Created {new Date(org.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="text-right">
                <span className="rounded-full bg-white/20 px-3 py-1 text-sm font-medium">
                  {org.userRole}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
