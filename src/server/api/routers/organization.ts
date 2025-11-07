import { z } from "zod";
import { TRPCError } from "@trpc/server";

import {
  createTRPCRouter,
  protectedProcedure,
} from "~/server/api/trpc";
import { db } from "~/server/db";

export const organizationRouter = createTRPCRouter({
  create: protectedProcedure
    .input(z.object({
      name: z.string().min(1, "Organization name is required").max(100),
      description: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { session } = ctx;
      
      // Create organization and membership in a transaction
      const organization = await db.$transaction(async (tx) => {
        // Create the organization
        const org = await tx.organization.create({
          data: {
            name: input.name,
            description: input.description,
          },
        });

        // Create membership with ADMIN role for the creator
        await tx.organizationMembership.create({
          data: {
            userId: session.user.id,
            organizationId: org.id,
            role: "ADMIN",
          },
        });

        return org;
      });

      return organization;
    }),

  list: protectedProcedure
    .query(async ({ ctx }) => {
      const { session } = ctx;
      
      const organizations = await db.organization.findMany({
        where: {
          memberships: {
            some: {
              userId: session.user.id,
            },
          },
        },
        include: {
          memberships: {
            where: {
              userId: session.user.id,
            },
            select: {
              role: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return organizations.map(org => ({
        ...org,
        userRole: org.memberships[0]?.role || null,
      }));
    }),

  getById: protectedProcedure
    .input(z.object({
      id: z.string(),
    }))
    .query(async ({ ctx, input }) => {
      const { session } = ctx;
      
      const organization = await db.organization.findFirst({
        where: {
          id: input.id,
          memberships: {
            some: {
              userId: session.user.id,
            },
          },
        },
        include: {
          memberships: {
            where: {
              userId: session.user.id,
            },
            select: {
              role: true,
            },
          },
        },
      });

      if (!organization) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Organization not found or you don't have access to it",
        });
      }

      return {
        ...organization,
        userRole: organization.memberships[0]?.role || null,
      };
    }),
});