import { describe, it, expect, beforeEach } from "vitest";
import { expenseCategoriesRouter } from "./expense-categories";
import { db } from "~/server/db";
import { faker } from "@faker-js/faker";
import type { User, Organization } from "@prisma/client";

describe("Expense Categories", () => {
  let adminUser: User;
  let regularUser: User;
  let testOrganization: Organization;
  let otherOrganization: Organization;

  const createCaller = (user: User) => expenseCategoriesRouter.createCaller({
    db: db,
    session: {
      user,
      expires: "2030-12-31T23:59:59.999Z",
    },
    headers: new Headers(),
  });

  beforeEach(async () => {
    // Create test users
    adminUser = await db.user.create({
      data: {
        email: faker.internet.email(),
        name: faker.person.fullName(),
      },
    });

    regularUser = await db.user.create({
      data: {
        email: faker.internet.email(),
        name: faker.person.fullName(),
      },
    });

    // Create test organizations
    testOrganization = await db.organization.create({
      data: {
        name: faker.company.name(),
        description: faker.company.catchPhrase(),
      },
    });

    otherOrganization = await db.organization.create({
      data: {
        name: faker.company.name(),
        description: faker.company.catchPhrase(),
      },
    });

    // Create memberships
    await db.organizationMembership.create({
      data: {
        userId: adminUser.id,
        organizationId: testOrganization.id,
        role: "ADMIN",
      },
    });

    await db.organizationMembership.create({
      data: {
        userId: regularUser.id,
        organizationId: testOrganization.id,
        role: "MEMBER",
      },
    });

    // Regular user also has access to other organization
    await db.organizationMembership.create({
      data: {
        userId: regularUser.id,
        organizationId: otherOrganization.id,
        role: "ADMIN",
      },
    });
  });

  describe("list", () => {
    it("should return categories for organization", async () => {
      // Create test categories
      await db.expenseCategory.create({
        data: {
          name: "Travel",
          description: "Travel expenses",
          organizationId: testOrganization.id,
        },
      });

      await db.expenseCategory.create({
        data: {
          name: "Meals",
          description: "Meal expenses",
          organizationId: testOrganization.id,
        },
      });

      // Create category in other organization (should not be returned)
      await db.expenseCategory.create({
        data: {
          name: "Office Supplies",
          organizationId: otherOrganization.id,
        },
      });

      const caller = createCaller(adminUser);

      const result = await caller.list({ organizationId: testOrganization.id });

      expect(result).toHaveLength(2);
      expect(result.map(c => c.name)).toEqual(["Meals", "Travel"]);
    });

    it("should fail if user has no access to organization", async () => {
      const caller = createCaller(adminUser);

      await expect(
        caller.list({ organizationId: otherOrganization.id })
      ).rejects.toThrow("You don't have access to this organization");
    });
  });

  describe("getById", () => {
    it("should return category by ID", async () => {
      const category = await db.expenseCategory.create({
        data: {
          name: "Travel",
          description: "Travel expenses",
          organizationId: testOrganization.id,
        },
      });

      const caller = createCaller(adminUser);

      const result = await caller.getById({ id: category.id });

      expect(result.name).toBe("Travel");
      expect(result.description).toBe("Travel expenses");
    });

    it("should fail if category not found", async () => {
      const caller = createCaller(adminUser);

      await expect(
        caller.getById({ id: "non-existent-id" })
      ).rejects.toThrow("Category not found");
    });

    it("should fail if user has no access to category's organization", async () => {
      const category = await db.expenseCategory.create({
        data: {
          name: "Travel",
          organizationId: otherOrganization.id,
        },
      });

      const caller = createCaller(adminUser);

      await expect(
        caller.getById({ id: category.id })
      ).rejects.toThrow("You don't have access to this category");
    });
  });

  describe("create", () => {
    it("should create category as admin", async () => {
      const caller = createCaller(adminUser);

      const result = await caller.create({
        organizationId: testOrganization.id,
        name: "Travel",
        description: "Travel expenses",
      });

      expect(result.name).toBe("Travel");
      expect(result.description).toBe("Travel expenses");
      expect(result.isActive).toBe(true);
      expect(result.organizationId).toBe(testOrganization.id);
    });

    it("should fail if user is not admin", async () => {
      const caller = createCaller(regularUser);

      await expect(
        caller.create({
          organizationId: testOrganization.id,
          name: "Travel",
        })
      ).rejects.toThrow("You must be an admin to create categories");
    });

    it("should fail if category with same name exists", async () => {
      await db.expenseCategory.create({
        data: {
          name: "Travel",
          organizationId: testOrganization.id,
        },
      });

      const caller = createCaller(adminUser);

      await expect(
        caller.create({
          organizationId: testOrganization.id,
          name: "Travel",
        })
      ).rejects.toThrow("A category with this name already exists");
    });

    it("should allow same category name in different organizations", async () => {
      await db.expenseCategory.create({
        data: {
          name: "Travel",
          organizationId: testOrganization.id,
        },
      });

      const caller = createCaller(regularUser); // admin of otherOrganization

      const result = await caller.create({
        organizationId: otherOrganization.id,
        name: "Travel",
      });

      expect(result.name).toBe("Travel");
      expect(result.organizationId).toBe(otherOrganization.id);
    });
  });

  describe("update", () => {
    it("should update category as admin", async () => {
      const category = await db.expenseCategory.create({
        data: {
          name: "Travel",
          description: "Travel expenses",
          organizationId: testOrganization.id,
        },
      });

      const caller = createCaller(adminUser);

      const result = await caller.update({
        id: category.id,
        name: "Business Travel",
        description: "Business travel expenses",
        isActive: false,
      });

      expect(result.name).toBe("Business Travel");
      expect(result.description).toBe("Business travel expenses");
      expect(result.isActive).toBe(false);
    });

    it("should fail if user is not admin", async () => {
      const category = await db.expenseCategory.create({
        data: {
          name: "Travel",
          organizationId: testOrganization.id,
        },
      });

      const caller = createCaller(regularUser);

      await expect(
        caller.update({
          id: category.id,
          name: "Business Travel",
        })
      ).rejects.toThrow("You must be an admin to update categories");
    });

    it("should fail if category not found", async () => {
      const caller = createCaller(adminUser);

      await expect(
        caller.update({
          id: "non-existent-id",
          name: "Business Travel",
        })
      ).rejects.toThrow("Category not found");
    });

    it("should fail if trying to update to existing category name", async () => {
      await db.expenseCategory.create({
        data: {
          name: "Travel",
          organizationId: testOrganization.id,
        },
      });

      const category2 = await db.expenseCategory.create({
        data: {
          name: "Meals",
          organizationId: testOrganization.id,
        },
      });

      const caller = createCaller(adminUser);

      await expect(
        caller.update({
          id: category2.id,
          name: "Travel",
        })
      ).rejects.toThrow("A category with this name already exists");
    });
  });

  describe("delete", () => {
    it("should delete category as admin", async () => {
      const category = await db.expenseCategory.create({
        data: {
          name: "Travel",
          organizationId: testOrganization.id,
        },
      });

      const caller = createCaller(adminUser);

      const result = await caller.delete({ id: category.id });

      expect(result.success).toBe(true);

      // Verify category is deleted
      const deletedCategory = await db.expenseCategory.findUnique({
        where: { id: category.id },
      });

      expect(deletedCategory).toBeNull();
    });

    it("should fail if user is not admin", async () => {
      const category = await db.expenseCategory.create({
        data: {
          name: "Travel",
          organizationId: testOrganization.id,
        },
      });

      const caller = createCaller(regularUser);

      await expect(
        caller.delete({ id: category.id })
      ).rejects.toThrow("You must be an admin to delete categories");
    });

    it("should fail if category not found", async () => {
      const caller = createCaller(adminUser);

      await expect(
        caller.delete({ id: "non-existent-id" })
      ).rejects.toThrow("Category not found");
    });
  });
});