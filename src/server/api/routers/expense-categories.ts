import { z } from "zod";
import { TRPCError } from "@trpc/server";

import {
  createTRPCRouter,
  protectedProcedure,
} from "~/server/api/trpc";
import { db } from "~/server/db";

export const expenseCategoriesRouter = createTRPCRouter({
  // List all categories for an organization
  list: protectedProcedure
    .input(z.object({
      organizationId: z.string(),
    }))
    .query(async ({ ctx, input }) => {
      const { session } = ctx;
      const { organizationId } = input;

      // Check if user has access to the organization
      const membership = await db.organizationMembership.findFirst({
        where: {
          userId: session.user.id,
          organizationId,
        },
      });

      if (!membership) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You don't have access to this organization",
        });
      }

      const categories = await db.expenseCategory.findMany({
        where: {
          organizationId,
        },
        orderBy: {
          name: "asc",
        },
      });

      return categories;
    }),

  // Get a single category by ID
  getById: protectedProcedure
    .input(z.object({
      id: z.string(),
    }))
    .query(async ({ ctx, input }) => {
      const { session } = ctx;
      const { id } = input;

      const category = await db.expenseCategory.findFirst({
        where: {
          id,
        },
        include: {
          organization: {
            include: {
              memberships: {
                where: {
                  userId: session.user.id,
                },
              },
            },
          },
        },
      });

      if (!category) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Category not found",
        });
      }

      // Check if user has access to the organization
      if (category.organization.memberships.length === 0) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You don't have access to this category",
        });
      }

      return category;
    }),

  // Create a new category (admin only)
  create: protectedProcedure
    .input(z.object({
      organizationId: z.string(),
      name: z.string().min(1, "Category name is required").max(100),
      description: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { session } = ctx;
      const { organizationId, name, description } = input;

      // Check if user is admin of the organization
      const membership = await db.organizationMembership.findFirst({
        where: {
          userId: session.user.id,
          organizationId,
          role: "ADMIN",
        },
      });

      if (!membership) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You must be an admin to create categories",
        });
      }

      // Check if category with same name already exists
      const existingCategory = await db.expenseCategory.findFirst({
        where: {
          organizationId,
          name: {
            equals: name,
            mode: "insensitive",
          },
        },
      });

      if (existingCategory) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "A category with this name already exists",
        });
      }

      const category = await db.expenseCategory.create({
        data: {
          name,
          description,
          organizationId,
        },
      });

      return category;
    }),

  // Update a category (admin only)
  update: protectedProcedure
    .input(z.object({
      id: z.string(),
      name: z.string().min(1, "Category name is required").max(100).optional(),
      description: z.string().optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { session } = ctx;
      const { id, name, description, isActive } = input;

      // Get the category and check organization access
      const category = await db.expenseCategory.findFirst({
        where: { id },
        include: {
          organization: {
            include: {
              memberships: {
                where: {
                  userId: session.user.id,
                },
              },
            },
          },
        },
      });

      if (!category) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Category not found",
        });
      }

      // Check if user is admin of the organization
      const membership = category.organization.memberships.find(m => m.role === "ADMIN");
      if (!membership) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You must be an admin to update categories",
        });
      }

      // If updating name, check for conflicts
      if (name && name !== category.name) {
        const existingCategory = await db.expenseCategory.findFirst({
          where: {
            organizationId: category.organizationId,
            name: {
              equals: name,
              mode: "insensitive",
            },
            NOT: {
              id,
            },
          },
        });

        if (existingCategory) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "A category with this name already exists",
          });
        }
      }

      const updatedCategory = await db.expenseCategory.update({
        where: { id },
        data: {
          name,
          description,
          isActive,
        },
      });

      return updatedCategory;
    }),

  // Delete a category (admin only)
  delete: protectedProcedure
    .input(z.object({
      id: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { session } = ctx;
      const { id } = input;

      // Get the category and check organization access
      const category = await db.expenseCategory.findFirst({
        where: { id },
        include: {
          organization: {
            include: {
              memberships: {
                where: {
                  userId: session.user.id,
                },
              },
            },
          },
        },
      });

      if (!category) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Category not found",
        });
      }

      // Check if user is admin of the organization
      const membership = category.organization.memberships.find(m => m.role === "ADMIN");
      if (!membership) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You must be an admin to delete categories",
        });
      }

      // TODO: Add constraint checks here when expenses are implemented
      // For now, we can delete any category

      await db.expenseCategory.delete({
        where: { id },
      });

      return { success: true };
    }),
});