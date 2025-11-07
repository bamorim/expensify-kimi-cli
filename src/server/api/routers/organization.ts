import { z } from "zod";
import { TRPCError } from "@trpc/server";

import {
  createTRPCRouter,
  protectedProcedure,
} from "~/server/api/trpc";
import { db } from "~/server/db";
import { sendInvitationEmail, sendInvitationAcceptedEmail } from "~/server/email";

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
        userRole: org.memberships[0]?.role ?? null,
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
        userRole: organization.memberships[0]?.role ?? null,
      };
    }),

  // Invitation management procedures
  inviteUser: protectedProcedure
    .input(z.object({
      organizationId: z.string(),
      email: z.string().email("Invalid email address"),
      role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
    }))
    .mutation(async ({ ctx, input }) => {
      const { session } = ctx;
      const { organizationId, email, role } = input;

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
          message: "You must be an admin to invite users to this organization",
        });
      }

      // Check if user is already a member
      const existingMembership = await db.organizationMembership.findFirst({
        where: {
          organizationId,
          user: {
            email,
          },
        },
      });

      if (existingMembership) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "User is already a member of this organization",
        });
      }

      // Check for existing pending invitation
      const existingInvitation = await db.organizationInvitation.findFirst({
        where: {
          email,
          organizationId,
          status: "PENDING",
        },
      });

      if (existingInvitation) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "A pending invitation already exists for this email",
        });
      }

      // Get organization details
      const organization = await db.organization.findUnique({
        where: { id: organizationId },
      });

      if (!organization) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Organization not found",
        });
      }

      // Get inviter details
      const inviter = await db.user.findUnique({
        where: { id: session.user.id },
      });

      // Create invitation
      const invitation = await db.organizationInvitation.create({
        data: {
          email,
          organizationId,
          role,
          invitedById: session.user.id,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        },
      });

      // Send invitation email
      try {
        await sendInvitationEmail({
          to: email,
          organizationName: organization.name,
          inviterName: inviter?.name ?? null,
          invitationToken: invitation.token,
        });
      } catch {
        // If email fails, delete the invitation
        await db.organizationInvitation.delete({
          where: { id: invitation.id },
        });
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to send invitation email",
        });
      }

      return invitation;
    }),

  listInvitations: protectedProcedure
    .input(z.object({
      organizationId: z.string(),
    }))
    .query(async ({ ctx, input }) => {
      const { session } = ctx;
      const { organizationId } = input;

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
          message: "You must be an admin to view invitations",
        });
      }

      const invitations = await db.organizationInvitation.findMany({
        where: {
          organizationId,
        },
        include: {
          invitedBy: {
            select: {
              name: true,
              email: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return invitations;
    }),

  cancelInvitation: protectedProcedure
    .input(z.object({
      invitationId: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { session } = ctx;
      const { invitationId } = input;

      // Get invitation with organization details
      const invitation = await db.organizationInvitation.findUnique({
        where: { id: invitationId },
        include: {
          organization: true,
        },
      });

      if (!invitation) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Invitation not found",
        });
      }

      // Check if user is admin of the organization
      const membership = await db.organizationMembership.findFirst({
        where: {
          userId: session.user.id,
          organizationId: invitation.organizationId,
          role: "ADMIN",
        },
      });

      if (!membership) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You must be an admin to cancel invitations",
        });
      }

      if (invitation.status !== "PENDING") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only pending invitations can be cancelled",
        });
      }

      const cancelledInvitation = await db.organizationInvitation.update({
        where: { id: invitationId },
        data: {
          status: "CANCELLED",
        },
      });

      return cancelledInvitation;
    }),

  acceptInvitation: protectedProcedure
    .input(z.object({
      token: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { session } = ctx;
      const { token } = input;

      // Get invitation with organization details
      const invitation = await db.organizationInvitation.findUnique({
        where: {
          token,
          status: "PENDING",
        },
        include: {
          organization: true,
          invitedBy: true,
        },
      });

      if (!invitation) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Invitation not found or already processed",
        });
      }

      // Check if invitation has expired
      if (invitation.expiresAt < new Date()) {
        await db.organizationInvitation.update({
          where: { id: invitation.id },
          data: { status: "EXPIRED" },
        });
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invitation has expired",
        });
      }

      // Check if the email matches the user's email
      if (invitation.email !== session.user.email) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This invitation is for a different email address",
        });
      }

      // Check if user is already a member
      const existingMembership = await db.organizationMembership.findFirst({
        where: {
          userId: session.user.id,
          organizationId: invitation.organizationId,
        },
      });

      if (existingMembership) {
        // Update invitation status to accepted
        await db.organizationInvitation.update({
          where: { id: invitation.id },
          data: {
            status: "ACCEPTED",
            acceptedAt: new Date(),
          },
        });
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "You are already a member of this organization",
        });
      }

      // Create membership in a transaction
      const result = await db.$transaction(async (tx) => {
        // Create membership
        const membership = await tx.organizationMembership.create({
          data: {
            userId: session.user.id,
            organizationId: invitation.organizationId,
            role: invitation.role,
          },
        });

        // Update invitation status
        const updatedInvitation = await tx.organizationInvitation.update({
          where: { id: invitation.id },
          data: {
            status: "ACCEPTED",
            acceptedAt: new Date(),
          },
        });

        return { membership, invitation: updatedInvitation };
      });

      // Send notification email to inviter
      try {
        if (invitation.invitedBy.email) {
          await sendInvitationAcceptedEmail({
            to: invitation.invitedBy.email,
            organizationName: invitation.organization.name,
            newMemberName: session.user.name ?? null,
          });
        }
      } catch (error) {
        console.error("Failed to send acceptance notification email:", error);
        // Don't fail the request if notification email fails
      }

      return result;
    }),

  getMyInvitations: protectedProcedure
    .query(async ({ ctx }) => {
      const { session } = ctx;

      if (!session.user.email) { return [] }

      const invitations = await db.organizationInvitation.findMany({
        where: {
          email: session.user.email,
          status: "PENDING",
          expiresAt: {
            gt: new Date(),
          },
        },
        include: {
          organization: true,
          invitedBy: {
            select: {
              name: true,
              email: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return invitations;
    }),

  getInvitationDetails: protectedProcedure
    .input(z.object({
      token: z.string(),
    }))
    .query(async ({ input }) => {
      const { token } = input;

      const invitation = await db.organizationInvitation.findUnique({
        where: { token },
        include: {
          organization: true,
          invitedBy: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      });

      if (!invitation) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Invitation not found",
        });
      }

      // Check if invitation has expired
      if (invitation.expiresAt < new Date()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invitation has expired",
        });
      }

      // Check if invitation is still pending
      if (invitation.status !== "PENDING") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invitation has already been processed",
        });
      }

      return {
        id: invitation.id,
        organizationName: invitation.organization.name,
        invitedByName: invitation.invitedBy.name,
        role: invitation.role,
        email: invitation.email,
        expiresAt: invitation.expiresAt,
      };
    }),
});
