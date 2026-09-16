import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import fs from "fs";
import path from "path";
import bcrypt from "bcrypt";
import {
  createMockRequest,
  createMockResponse,
} from "../helpers/testHelpers.js";
import prisma from "../../src/config/database.js";
import * as userController from "../../src/controllers/userController.js";
import * as passwordController from "../../src/controllers/passwordController.js";

describe("Admin User Security & Password Management Suite (Fase 6)", () => {
  const userViews = [
    "views/admin/users/index.ejs",
    "views/admin/users/create.ejs",
    "views/admin/password/change.ejs",
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. Template Guard & DESIGN.md Conformance", () => {
    it("should have ZERO inline <style> tags across user and password views", () => {
      userViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        const styleTagMatches = content.match(/<style\b[^>]*>([\s\S]*?)<\/style>/gi);
        expect(styleTagMatches).toBeNull();
      });
    });

    it("should have ZERO forbidden gradients (bg-gradient-to-*) across user views", () => {
      userViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toMatch(/bg-gradient-to-[trbl]+/i);
      });
    });

    it("should use standardized bg-indigo-600 buttons across all 3 views", () => {
      userViews.forEach((viewRelPath) => {
        const fullPath = path.resolve(process.cwd(), viewRelPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("bg-indigo-600");
        expect(content).not.toContain("bg-indigo-500");
      });
    });

    it("should use tabular-nums on numeric and date elements in users index", () => {
      const fullPath = path.resolve(process.cwd(), "views/admin/users/index.ejs");
      const content = fs.readFileSync(fullPath, "utf-8");
      expect(content).toContain("tabular-nums");
    });
  });

  describe("2. User Controller - RBAC & Segregation (userController.index)", () => {
    it("should allow Super Admin to see all users including other Super Admins and all filter tabs", async () => {
      const req = createMockRequest();
      req.user = { id: "sa-1", username: "superadmin", role: "SUPER_ADMIN" };
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      const mockUsers = [
        { id: "sa-1", username: "superadmin", role: "SUPER_ADMIN", isActive: true, lastLogin: new Date() },
        { id: "adm-1", username: "admin01", role: "ADMIN", isActive: true, lastLogin: null }
      ];

      jest.spyOn(prisma.user, "findMany").mockResolvedValueOnce(mockUsers);

      await userController.index(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/users/index",
        expect.objectContaining({
          isSuperAdmin: true,
          currentUserRole: "SUPER_ADMIN",
          users: expect.arrayContaining([
            expect.objectContaining({ username: "superadmin", role: "SUPER_ADMIN" }),
            expect.objectContaining({ username: "admin01", role: "ADMIN" })
          ]),
          filterTabs: expect.arrayContaining([
            expect.objectContaining({ key: "ALL" }),
            expect.objectContaining({ key: "SUPER_ADMIN" }),
            expect.objectContaining({ key: "ADMIN" })
          ])
        }),
        "layouts/admin"
      );
    });

    it("should restrict regular Admin from seeing Super Admin accounts and tab", async () => {
      const req = createMockRequest();
      req.user = { id: "adm-1", username: "admin01", role: "ADMIN" };
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();
      const next = jest.fn();

      const mockUsers = [
        { id: "sa-1", username: "superadmin", role: "SUPER_ADMIN", isActive: true, lastLogin: new Date() },
        { id: "adm-1", username: "admin01", role: "ADMIN", isActive: true, lastLogin: null }
      ];

      jest.spyOn(prisma.user, "findMany").mockResolvedValueOnce(mockUsers);

      await userController.index(req, res, next);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/users/index",
        expect.objectContaining({
          isSuperAdmin: false,
          currentUserRole: "ADMIN",
          users: [
            expect.objectContaining({ username: "admin01", role: "ADMIN" })
          ],
          filterTabs: [
            expect.objectContaining({ key: "ALL" }),
            expect.objectContaining({ key: "ADMIN" })
          ]
        }),
        "layouts/admin"
      );
    });
  });

  describe("3. User Controller - Create & Store Accounts", () => {
    it("should reject non-super admin from opening create form", async () => {
      const req = createMockRequest();
      req.user = { id: "adm-1", username: "admin01", role: "ADMIN" };
      req.flash = jest.fn();
      const res = createMockResponse();

      await userController.create(req, res);

      expect(req.flash).toHaveBeenCalledWith("error", expect.stringMatching(/only super administrators/i));
      expect(res.redirect).toHaveBeenCalledWith("/admin/users");
    });

    it("should reject non-super admin from storing new user", async () => {
      const req = createMockRequest();
      req.user = { id: "adm-1", username: "admin01", role: "ADMIN" };
      req.flash = jest.fn();
      const res = createMockResponse();
      const next = jest.fn();

      await userController.store(req, res, next);

      expect(req.flash).toHaveBeenCalledWith("error", expect.stringMatching(/only super administrators/i));
      expect(res.redirect).toHaveBeenCalledWith("/admin/users");
    });

    it("should validate username requirements and prevent duplicate usernames", async () => {
      const req = createMockRequest();
      req.user = { id: "sa-1", username: "superadmin", role: "SUPER_ADMIN" };
      req.body = { username: "existingadmin", role: "ADMIN", passwordMode: "auto" };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({ id: "existing-id", username: "existingadmin" });

      await userController.store(req, res, next);

      expect(req.session.flash.error).toMatch(/already in use/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/users/create");
    });

    it("should successfully create an admin account with bcrypt hash and session credentials", async () => {
      const req = createMockRequest();
      req.user = { id: "sa-1", username: "superadmin", role: "SUPER_ADMIN" };
      req.body = {
        username: "newadmin",
        name: "New Admin",
        email: "newadmin@example.com",
        passwordMode: "auto",
        role: "ADMIN"
      };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce(null);
      jest.spyOn(prisma.user, "create").mockResolvedValueOnce({
        id: "new-admin-id",
        username: "newadmin",
        role: "ADMIN"
      });

      await userController.store(req, res, next);

      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            username: "newadmin",
            role: "ADMIN",
            isActive: true
          })
        })
      );
      expect(req.session.generatedCredentials).toEqual(
        expect.objectContaining({
          username: "newadmin",
          role: "ADMIN"
        })
      );
      expect(res.redirect).toHaveBeenCalledWith("/admin/users");
    });
  });

  describe("4. User Controller - Password Reset & Anti-Lockout Guards", () => {
    it("should reject password reset initiated by regular admin", async () => {
      const req = createMockRequest();
      req.user = { id: "adm-1", username: "admin01", role: "ADMIN" };
      req.params = { id: "target-user-id" };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
        id: "target-user-id",
        role: "ADMIN"
      });

      await userController.resetPassword(req, res, next);

      expect(req.session.flash.error).toMatch(/only super admins can reset passwords/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/users");
    });

    it("should reject Super Admin resetting their own password via user table (anti-lockout self-reset)", async () => {
      const req = createMockRequest();
      req.user = { id: "sa-1", username: "superadmin", role: "SUPER_ADMIN" };
      req.params = { id: "sa-1" };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
        id: "sa-1",
        username: "superadmin",
        role: "SUPER_ADMIN"
      });

      await userController.resetPassword(req, res, next);

      expect(req.session.flash.error).toMatch(/use the change password menu/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/users");
    });

    it("should reject Super Admin resetting another Super Admin password", async () => {
      const req = createMockRequest();
      req.user = { id: "sa-1", username: "superadmin", role: "SUPER_ADMIN" };
      req.params = { id: "sa-2" };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
        id: "sa-2",
        username: "superadmin2",
        role: "SUPER_ADMIN"
      });

      await userController.resetPassword(req, res, next);

      expect(req.session.flash.error).toMatch(/cannot reset another super admin/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/users");
    });

    it("should successfully reset an admin password and save credentials in session", async () => {
      const req = createMockRequest();
      req.user = { id: "sa-1", username: "superadmin", role: "SUPER_ADMIN" };
      req.params = { id: "adm-1" };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
        id: "adm-1",
        username: "admin01",
        role: "ADMIN"
      });
      jest.spyOn(prisma.user, "update").mockResolvedValueOnce({ id: "adm-1" });

      await userController.resetPassword(req, res, next);

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "adm-1" },
          data: expect.objectContaining({ password: expect.any(String) })
        })
      );
      expect(req.session.generatedCredentials).toEqual(
        expect.objectContaining({
          username: "admin01",
          role: "ADMIN"
        })
      );
      expect(req.session.flash.success).toMatch(/password reset successfully/i);
    });
  });

  describe("5. User Controller - Status Toggle & Anti-Lockout Guards", () => {
    it("should reject non-super admin from toggling account status", async () => {
      const req = createMockRequest();
      req.user = { id: "adm-1", username: "admin01", role: "ADMIN" };
      req.params = { id: "adm-2" };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
        id: "adm-2",
        role: "ADMIN",
        isActive: true
      });

      await userController.toggleStatus(req, res, next);

      expect(req.session.flash.error).toMatch(/only super admins/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/users");
    });

    it("should prevent self-deactivation guard (anti-lockout)", async () => {
      const req = createMockRequest();
      req.user = { id: "sa-1", username: "superadmin", role: "SUPER_ADMIN" };
      req.params = { id: "sa-1" };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
        id: "sa-1",
        role: "SUPER_ADMIN",
        isActive: true
      });

      await userController.toggleStatus(req, res, next);

      expect(req.session.flash.error).toMatch(/cannot deactivate your own account/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/users");
    });

    it("should prevent deactivation of any Super Admin account", async () => {
      const req = createMockRequest();
      req.user = { id: "sa-1", username: "superadmin", role: "SUPER_ADMIN" };
      req.params = { id: "sa-2" };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
        id: "sa-2",
        role: "SUPER_ADMIN",
        isActive: true
      });

      await userController.toggleStatus(req, res, next);

      expect(req.session.flash.error).toMatch(/super admin accounts cannot be deactivated/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/users");
    });

    it("should successfully toggle an administrator account status", async () => {
      const req = createMockRequest();
      req.user = { id: "sa-1", username: "superadmin", role: "SUPER_ADMIN" };
      req.params = { id: "adm-1" };
      req.session = { flash: {} };
      const res = createMockResponse();
      const next = jest.fn();

      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
        id: "adm-1",
        role: "ADMIN",
        isActive: true
      });
      jest.spyOn(prisma.user, "update").mockResolvedValueOnce({
        id: "adm-1",
        role: "ADMIN",
        isActive: false
      });

      await userController.toggleStatus(req, res, next);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: "adm-1" },
        data: { isActive: false }
      });
      expect(req.session.flash.success).toMatch(/deactivated successfully/i);
    });
  });

  describe("6. Password Controller - Change Password Workflow", () => {
    it("should render change password form and clear validation errors", async () => {
      const req = createMockRequest();
      req.session = { validationErrors: { currentPassword: "Error" } };
      const res = createMockResponse();
      res.renderWithLayout = jest.fn();

      await passwordController.showChangePasswordForm(req, res);

      expect(res.renderWithLayout).toHaveBeenCalledWith(
        "admin/password/change",
        expect.objectContaining({
          title: "Change Password",
          pageTitle: "Change Password",
          validationErrors: { currentPassword: "Error" }
        }),
        "layouts/admin"
      );
      expect(req.session.validationErrors).toBeUndefined();
    });

    it("should reject password change when passwords do not match", async () => {
      const req = createMockRequest();
      req.user = { id: "u-1" };
      req.body = {
        currentPassword: "OldPassword123!",
        newPassword: "NewSecurePassword123!",
        confirmPassword: "DifferentPassword123!"
      };
      req.session = { flash: {} };
      const res = createMockResponse();

      await passwordController.changePassword(req, res);

      expect(req.session.validationErrors.confirmPassword).toMatch(/passwords do not match/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/password/change");
    });

    it("should reject when current password is wrong", async () => {
      const req = createMockRequest();
      req.user = { id: "u-1" };
      req.body = {
        currentPassword: "WrongPassword123!",
        newPassword: "NewSecurePassword123!",
        confirmPassword: "NewSecurePassword123!"
      };
      req.session = { flash: {} };
      const res = createMockResponse();

      const hashedOldPassword = await bcrypt.hash("RealPassword123!", 10);
      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
        id: "u-1",
        password: hashedOldPassword
      });

      await passwordController.changePassword(req, res);

      expect(req.session.flash.error).toMatch(/current password is incorrect/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/password/change");
    });

    it("should reject when new password is identical to old password", async () => {
      const req = createMockRequest();
      req.user = { id: "u-1" };
      req.body = {
        currentPassword: "SamePassword123!",
        newPassword: "SamePassword123!",
        confirmPassword: "SamePassword123!"
      };
      req.session = { flash: {} };
      const res = createMockResponse();

      const hashedPassword = await bcrypt.hash("SamePassword123!", 10);
      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
        id: "u-1",
        password: hashedPassword
      });

      await passwordController.changePassword(req, res);

      expect(req.session.flash.error).toMatch(/must be different/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/password/change");
    });

    it("should successfully update password and redirect to admin dashboard", async () => {
      const req = createMockRequest();
      req.user = { id: "u-1", username: "superadmin", role: "SUPER_ADMIN" };
      req.body = {
        currentPassword: "OldPassword123!",
        newPassword: "BrandNewSecurePassword123!",
        confirmPassword: "BrandNewSecurePassword123!"
      };
      req.session = { flash: {} };
      const res = createMockResponse();

      const hashedOld = await bcrypt.hash("OldPassword123!", 10);
      jest.spyOn(prisma.user, "findUnique").mockResolvedValueOnce({
        id: "u-1",
        username: "superadmin",
        role: "SUPER_ADMIN",
        password: hashedOld
      });
      jest.spyOn(prisma.user, "update").mockResolvedValueOnce({ id: "u-1" });

      await passwordController.changePassword(req, res);

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "u-1" },
          data: expect.objectContaining({
            password: expect.any(String),
            updatedAt: expect.any(Date)
          })
        })
      );
      expect(req.session.flash.success).toMatch(/password changed successfully/i);
      expect(res.redirect).toHaveBeenCalledWith("/admin/dashboard");
    });
  });
});
