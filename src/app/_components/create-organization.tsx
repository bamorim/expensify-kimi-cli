"use client";

import { useState } from "react";

import { api } from "~/trpc/react";

export function CreateOrganization() {
  const utils = api.useUtils();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  
  const createOrganization = api.organization.create.useMutation({
    onSuccess: async () => {
      await utils.organization.invalidate();
      setName("");
      setDescription("");
    },
  });

  return (
    <div className="w-full max-w-md">
      <h2 className="mb-4 text-2xl font-bold">Create New Organization</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createOrganization.mutate({ name, description });
        }}
        className="flex flex-col gap-4"
      >
        <div>
          <label htmlFor="org-name" className="mb-2 block text-sm font-medium">
            Organization Name
          </label>
          <input
            id="org-name"
            type="text"
            placeholder="Enter organization name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg bg-white/10 px-4 py-2 text-white placeholder-white/50"
            required
          />
        </div>
        
        <div>
          <label htmlFor="org-description" className="mb-2 block text-sm font-medium">
            Description (Optional)
          </label>
          <textarea
            id="org-description"
            placeholder="Describe your organization"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg bg-white/10 px-4 py-2 text-white placeholder-white/50"
            rows={3}
          />
        </div>
        
        <button
          type="submit"
          className="rounded-full bg-white/10 px-10 py-3 font-semibold transition hover:bg-white/20 disabled:opacity-50"
          disabled={createOrganization.isPending || !name.trim()}
        >
          {createOrganization.isPending ? "Creating..." : "Create Organization"}
        </button>
      </form>
    </div>
  );
}