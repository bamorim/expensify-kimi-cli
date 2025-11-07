"use client";

import { useState } from "react";
import { api } from "~/trpc/react";

interface ExpenseCategoriesProps {
  organizationId: string;
  userRole: string | null;
}

export function ExpenseCategories({ organizationId, userRole }: ExpenseCategoriesProps) {
  const utils = api.useUtils();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
  });

  // Get categories for this organization
  const { data: categories, isLoading: categoriesLoading } = api.expenseCategories.list.useQuery(
    { organizationId },
    {
      enabled: !!organizationId,
    }
  );

  // Create category mutation
  const createCategory = api.expenseCategories.create.useMutation({
    onSuccess: async () => {
      await utils.expenseCategories.list.invalidate({ organizationId });
      setFormData({ name: "", description: "" });
      setShowCreateForm(false);
    },
  });

  // Update category mutation
  const updateCategory = api.expenseCategories.update.useMutation({
    onSuccess: async () => {
      await utils.expenseCategories.list.invalidate({ organizationId });
      setEditingCategory(null);
      setFormData({ name: "", description: "" });
    },
  });

  // Delete category mutation
  const deleteCategory = api.expenseCategories.delete.useMutation({
    onSuccess: async () => {
      await utils.expenseCategories.list.invalidate({ organizationId });
    },
  });

  const isAdmin = userRole === "ADMIN";

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name.trim()) {
      createCategory.mutate({
        organizationId,
        name: formData.name.trim(),
        description: formData.description.trim() || undefined,
      });
    }
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name.trim() && editingCategory) {
      updateCategory.mutate({
        id: editingCategory,
        name: formData.name.trim(),
        description: formData.description.trim() || undefined,
      });
    }
  };

  const handleDelete = (categoryId: string, categoryName: string) => {
    if (confirm(`Are you sure you want to delete the category "${categoryName}"?`)) {
      deleteCategory.mutate({ id: categoryId });
    }
  };

  const startEdit = (category: { id: string; name: string; description: string | null }) => {
    setEditingCategory(category.id);
    setFormData({
      name: category.name,
      description: category.description ?? "",
    });
  };

  const cancelEdit = () => {
    setEditingCategory(null);
    setFormData({ name: "", description: "" });
  };

  const getStatusBadge = (isActive: boolean) => {
    return isActive
      ? "bg-green-100 text-green-800"
      : "bg-gray-100 text-gray-800";
  };

  return (
    <div className="w-full">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-xl font-semibold">Expense Categories</h3>
        {isAdmin && (
          <button
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-white transition hover:bg-blue-700"
          >
            {showCreateForm ? "Cancel" : "Create Category"}
          </button>
        )}
      </div>

      {showCreateForm && isAdmin && (
        <div className="mb-6 rounded-lg border border-white/20 bg-white/5 p-6">
          <h4 className="mb-4 font-medium">Create New Category</h4>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label htmlFor="category-name" className="mb-2 block text-sm font-medium">
                Category Name *
              </label>
              <input
                id="category-name"
                type="text"
                placeholder="e.g., Travel, Meals, Office Supplies"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full rounded-lg bg-white/10 px-4 py-2 text-white placeholder-white/50"
                required
                disabled={createCategory.isPending}
              />
            </div>

            <div>
              <label htmlFor="category-description" className="mb-2 block text-sm font-medium">
                Description (Optional)
              </label>
              <textarea
                id="category-description"
                placeholder="Brief description of what this category is for..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full rounded-lg bg-white/10 px-4 py-2 text-white placeholder-white/50"
                rows={3}
                disabled={createCategory.isPending}
              />
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-6 py-2 text-white transition hover:bg-blue-700 disabled:opacity-50"
                disabled={createCategory.isPending || !formData.name.trim()}
              >
                {createCategory.isPending ? "Creating..." : "Create Category"}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg bg-white/10 px-6 py-2 text-white transition hover:bg-white/20"
                disabled={createCategory.isPending}
              >
                Cancel
              </button>
            </div>

            {createCategory.error && (
              <p className="text-sm text-red-400">{createCategory.error.message}</p>
            )}
          </form>
        </div>
      )}

      {categoriesLoading ? (
        <div className="text-center text-white/70">Loading categories...</div>
      ) : categories && categories.length > 0 ? (
        <div className="space-y-3">
          {categories.map((category) => (
            <div
              key={category.id}
              className="rounded-lg bg-white/5 p-4"
            >
              {editingCategory === category.id ? (
                <form onSubmit={handleUpdate} className="space-y-4">
                  <div>
                    <label htmlFor={`edit-name-${category.id}`} className="mb-2 block text-sm font-medium">
                      Category Name *
                    </label>
                    <input
                      id={`edit-name-${category.id}`}
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full rounded-lg bg-white/10 px-4 py-2 text-white"
                      required
                      disabled={updateCategory.isPending}
                    />
                  </div>

                  <div>
                    <label htmlFor={`edit-description-${category.id}`} className="mb-2 block text-sm font-medium">
                      Description (Optional)
                    </label>
                    <textarea
                      id={`edit-description-${category.id}`}
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="w-full rounded-lg bg-white/10 px-4 py-2 text-white"
                      rows={3}
                      disabled={updateCategory.isPending}
                    />
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="submit"
                      className="rounded-lg bg-blue-600 px-4 py-2 text-white transition hover:bg-blue-700 disabled:opacity-50"
                      disabled={updateCategory.isPending || !formData.name.trim()}
                    >
                      {updateCategory.isPending ? "Saving..." : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={cancelEdit}
                      className="rounded-lg bg-white/10 px-4 py-2 text-white transition hover:bg-white/20"
                      disabled={updateCategory.isPending}
                    >
                      Cancel
                    </button>
                  </div>

                  {updateCategory.error && (
                    <p className="text-sm text-red-400">{updateCategory.error.message}</p>
                  )}
                </form>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span className="font-medium">{category.name}</span>
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-medium ${getStatusBadge(category.isActive)}`}
                      >
                        {category.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    {category.description && (
                      <p className="mt-1 text-sm text-white/60">{category.description}</p>
                    )}
                    <div className="mt-1 text-sm text-white/60">
                      Created {new Date(category.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => startEdit(category)}
                        className="rounded-md px-3 py-1 text-sm text-blue-400 transition hover:bg-blue-500/10"
                        disabled={deleteCategory.isPending}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(category.id, category.name)}
                        className="rounded-md px-3 py-1 text-sm text-red-400 transition hover:bg-red-500/10"
                        disabled={deleteCategory.isPending}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-center text-white/70">
          No categories created yet. {isAdmin ? "Create your first expense category!" : "Ask an admin to create categories."}
        </p>
      )}
    </div>
  );
}
