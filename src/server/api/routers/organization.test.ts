import { describe, it, expect, vi, beforeEach } from "vitest";
import { organizationRouter } from "./organization";
import { db } from "~/server/db";
import { faker } from "@faker-js/faker";

// Mock the database to use the transactional testing wrapper
vi.mock("~/server/db");

// Mock the auth module
vi.mock("~/server/auth", () => ({
  auth: vi.fn(),
}));

describe("organizationRouter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("create", () => {
    it("should create organization and admin membership", async () => {
      const user = await db.user.create({
        data: {
          name: "Test User",
          email: faker.internet.email(),
        },
      });

      const mockSession = {
        user,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      const result = await caller.create({
        name: "Test Org",
        description: "Test Description",
      });

      expect(result.name).toEqual("Test Org");
      expect(result.description).toEqual("Test Description");

      const membership = await db.organizationMembership.findUnique({
        where: {
          userId_organizationId: {
            userId: user.id,
            organizationId: result.id,
          },
        },
      });

      expect(membership).toBeDefined();
      expect(membership?.role).toEqual("ADMIN");
    });

    it("should validate input", async () => {
      const user = await db.user.create({
        data: {
          name: "Test User",
          email: faker.internet.email(),
        },
      });

      const mockSession = {
        user,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      await expect(
        caller.create({
          name: "",
          description: "Test Description",
        }),
      ).rejects.toThrow();
    });
  });

  describe("list", () => {
    it("should return user's organizations with roles", async () => {
      const user = await db.user.create({
        data: {
          name: "Test User",
          email: faker.internet.email(),
        },
      });

      const mockSession = {
        user,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      // Create test organizations
      await caller.create({
        name: "Test Org 1",
        description: "Test Description 1",
      });

      await caller.create({
        name: "Test Org 2",
        description: "Test Description 2",
      });

      const result = await caller.list();

      expect(result).toHaveLength(2);
      expect(result[0]?.name).toEqual("Test Org 2"); // Most recent first
      expect(result[0]?.userRole).toEqual("ADMIN");
      expect(result[1]?.name).toEqual("Test Org 1");
      expect(result[1]?.userRole).toEqual("ADMIN");
    });
  });

  describe("getById", () => {
    it("should return organization if user has access", async () => {
      const user = await db.user.create({
        data: {
          name: "Test User",
          email: faker.internet.email(),
        },
      });

      const mockSession = {
        user,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      const org = await caller.create({
        name: "Test Org",
        description: "Test Description",
      });

      const result = await caller.getById({ id: org.id });

      expect(result.name).toEqual("Test Org");
      expect(result.description).toEqual("Test Description");
      expect(result.userRole).toEqual("ADMIN");
    });

    it("should throw error if organization not found", async () => {
      const user = await db.user.create({
        data: {
          name: "Test User",
          email: faker.internet.email(),
        },
      });

      const mockSession = {
        user,
        expires: "2030-12-31T23:59:59.999Z",
      };

      const caller = organizationRouter.createCaller({
        db: db,
        session: mockSession,
        headers: new Headers(),
      });

      await expect(caller.getById({ id: "non-existent" })).rejects.toThrow(
        "Organization not found or you don't have access to it",
      );
    });
  });
});

