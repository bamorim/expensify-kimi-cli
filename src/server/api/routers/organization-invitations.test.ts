import { describe, it, expect, vi, beforeEach } from "vitest";
import { organizationRouter } from "./organization";
import { db } from "~/server/db";
import { faker } from "@faker-js/faker";
import type { User, Organization } from "@prisma/client";

// Mock the email service
vi.mock("~/server/email", () => ({
  sendInvitationEmail: vi.fn().mockResolvedValue({ success: true, messageId: "test-message-id" }),
  sendInvitationAcceptedEmail: vi.fn().mockResolvedValue({ success: true, messageId: "test-message-id" }),
}));

describe("Organization Invitations", () => {
  let adminUser: User;
  let regularUser: User;
  let testOrganization: Organization;

  beforeEach(async () => {
    vi.clearAllMocks();

    // Create test users
    adminUser = await db.user.create({
      data: {
        name: "Admin User",
        email: faker.internet.email(),
      },
    });

    regularUser = await db.user.create({
      data: {
        name: "Regular User",
        email: faker.internet.email(),
      },
    });

    // Create test organization with admin user
    testOrganization = await db.organization.create({
      data: {
        name: "Test Organization",
        description: "Test Description",
        memberships: {
          create: {
            userId: adminUser.id,
            role: "ADMIN",
          },
        },
      },
    });
  });

  describe("inviteUser", () => {
    it("should successfully invite a user", async () => {
      const mockSession = {
        user: adminUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      const inviteeEmail = faker.internet.email();
      const result = await caller.inviteUser({
        organizationId: testOrganization.id,
        email: inviteeEmail,
        role: "MEMBER",
      });

      expect(result.email).toEqual(inviteeEmail);
      expect(result.organizationId).toEqual(testOrganization.id);
      expect(result.role).toEqual("MEMBER");
      expect(result.status).toEqual("PENDING");
      expect(result.token).toBeDefined();

      // Verify invitation was created in database
      const invitation = await db.organizationInvitation.findUnique({
        where: { id: result.id },
      });

      expect(invitation).toBeDefined();
      expect(invitation?.email).toEqual(inviteeEmail);
    });

    it("should fail if user is not an admin", async () => {
      const mockSession = {
        user: regularUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      await expect(
        caller.inviteUser({
          organizationId: testOrganization.id,
          email: faker.internet.email(),
          role: "MEMBER",
        })
      ).rejects.toThrow("You must be an admin to invite users to this organization");
    });

    it("should fail if user is already a member", async () => {
      // Add regular user to organization first
      await db.organizationMembership.create({
        data: {
          userId: regularUser.id,
          organizationId: testOrganization.id,
          role: "MEMBER",
        },
      });

      const mockSession = {
        user: adminUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      await expect(
        caller.inviteUser({
          organizationId: testOrganization.id,
          email: regularUser.email!,
          role: "MEMBER",
        })
      ).rejects.toThrow("User is already a member of this organization");
    });

    it("should fail if pending invitation already exists", async () => {
      const mockSession = {
        user: adminUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      const inviteeEmail = faker.internet.email();
      
      // Create first invitation
      await caller.inviteUser({
        organizationId: testOrganization.id,
        email: inviteeEmail,
        role: "MEMBER",
      });

      // Try to create second invitation
      await expect(
        caller.inviteUser({
          organizationId: testOrganization.id,
          email: inviteeEmail,
          role: "MEMBER",
        })
      ).rejects.toThrow("A pending invitation already exists for this email");
    });
  });

  describe("acceptInvitation", () => {
    it("should successfully accept an invitation", async () => {
      // Create invitation first
      const invitation = await db.organizationInvitation.create({
        data: {
          email: regularUser.email!,
          organizationId: testOrganization.id,
          role: "MEMBER",
          invitedById: adminUser.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      const mockSession = {
        user: regularUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      const result = await caller.acceptInvitation({
        token: invitation.token,
      });

      expect(result.membership.userId).toEqual(regularUser.id);
      expect(result.membership.organizationId).toEqual(testOrganization.id);
      expect(result.membership.role).toEqual("MEMBER");
      expect(result.invitation.status).toEqual("ACCEPTED");
      expect(result.invitation.acceptedAt).toBeDefined();

      // Verify membership was created
      const membership = await db.organizationMembership.findUnique({
        where: {
          userId_organizationId: {
            userId: regularUser.id,
            organizationId: testOrganization.id,
          },
        },
      });

      expect(membership).toBeDefined();
      expect(membership?.role).toEqual("MEMBER");

      // Verify invitation was updated
      const updatedInvitation = await db.organizationInvitation.findUnique({
        where: { id: invitation.id },
      });

      expect(updatedInvitation?.status).toEqual("ACCEPTED");
      expect(updatedInvitation?.acceptedAt).toBeDefined();
    });

    it("should fail if invitation is not found", async () => {
      const mockSession = {
        user: regularUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      await expect(
        caller.acceptInvitation({
          token: "invalid-token",
        })
      ).rejects.toThrow("Invitation not found or already processed");
    });

    it("should fail if invitation has expired", async () => {
      // Create expired invitation
      const invitation = await db.organizationInvitation.create({
        data: {
          email: regularUser.email!,
          organizationId: testOrganization.id,
          role: "MEMBER",
          invitedById: adminUser.id,
          expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // Expired
        },
      });

      const mockSession = {
        user: regularUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      await expect(
        caller.acceptInvitation({
          token: invitation.token,
        })
      ).rejects.toThrow("Invitation has expired");

      // Verify invitation status was updated to EXPIRED
      const updatedInvitation = await db.organizationInvitation.findUnique({
        where: { id: invitation.id },
      });

      expect(updatedInvitation?.status).toEqual("EXPIRED");
    });

    it("should fail if email doesn't match", async () => {
      // Create invitation for different email
      const invitation = await db.organizationInvitation.create({
        data: {
          email: "different@example.com",
          organizationId: testOrganization.id,
          role: "MEMBER",
          invitedById: adminUser.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      const mockSession = {
        user: regularUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      await expect(
        caller.acceptInvitation({
          token: invitation.token,
        })
      ).rejects.toThrow("This invitation is for a different email address");
    });
  });

  describe("listInvitations", () => {
    it("should return invitations for admin user", async () => {
      // Create some invitations
      await db.organizationInvitation.create({
        data: {
          email: faker.internet.email(),
          organizationId: testOrganization.id,
          role: "MEMBER",
          invitedById: adminUser.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      await db.organizationInvitation.create({
        data: {
          email: faker.internet.email(),
          organizationId: testOrganization.id,
          role: "ADMIN",
          invitedById: adminUser.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      const mockSession = {
        user: adminUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      const result = await caller.listInvitations({
        organizationId: testOrganization.id,
      });

      expect(result).toHaveLength(2);
      expect(result[0]?.organizationId).toEqual(testOrganization.id);
      expect(result[0]?.invitedBy).toBeDefined();
    });

    it("should fail if user is not an admin", async () => {
      const mockSession = {
        user: regularUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      await expect(
        caller.listInvitations({
          organizationId: testOrganization.id,
        })
      ).rejects.toThrow("You must be an admin to view invitations");
    });
  });

  describe("getMyInvitations", () => {
    it("should return pending invitations for the current user", async () => {
      // Create a second organization to test with different invitations
      const secondOrganization = await db.organization.create({
        data: {
          name: "Second Test Organization",
          memberships: {
            create: {
              userId: adminUser.id,
              role: "ADMIN",
            },
          },
        },
      });

      // Create invitations for regular user from different organizations
      await db.organizationInvitation.create({
        data: {
          email: regularUser.email!,
          organizationId: testOrganization.id,
          role: "MEMBER",
          invitedById: adminUser.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      await db.organizationInvitation.create({
        data: {
          email: regularUser.email!,
          organizationId: secondOrganization.id,
          role: "ADMIN",
          invitedById: adminUser.id,
          expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        },
      });

      // Create invitation for different user (should not be returned)
      await db.organizationInvitation.create({
        data: {
          email: faker.internet.email(),
          organizationId: testOrganization.id,
          role: "MEMBER",
          invitedById: adminUser.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      const mockSession = {
        user: regularUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      const result = await caller.getMyInvitations();

      expect(result).toHaveLength(2);
      expect(result[0]?.email).toEqual(regularUser.email);
      expect(result[1]?.email).toEqual(regularUser.email);
      expect(result[0]?.organization).toBeDefined();
      expect(result[0]?.invitedBy).toBeDefined();
    });
  });

  describe("cancelInvitation", () => {
    it("should successfully cancel a pending invitation", async () => {
      // Create invitation
      const invitation = await db.organizationInvitation.create({
        data: {
          email: faker.internet.email(),
          organizationId: testOrganization.id,
          role: "MEMBER",
          invitedById: adminUser.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      const mockSession = {
        user: adminUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      const result = await caller.cancelInvitation({
        invitationId: invitation.id,
      });

      expect(result.status).toEqual("CANCELLED");

      // Verify invitation was updated
      const updatedInvitation = await db.organizationInvitation.findUnique({
        where: { id: invitation.id },
      });

      expect(updatedInvitation?.status).toEqual("CANCELLED");
    });

    it("should fail if user is not an admin", async () => {
      // Create invitation first
      const invitation = await db.organizationInvitation.create({
        data: {
          email: faker.internet.email(),
          organizationId: testOrganization.id,
          role: "MEMBER",
          invitedById: adminUser.id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      const mockSession = {
        user: regularUser,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      await expect(
        caller.cancelInvitation({
          invitationId: invitation.id,
        })
      ).rejects.toThrow("You must be an admin to cancel invitations");
    });
  });
});