import { describe, it, expect, jest, beforeEach } from "@jest/globals";
import fs from "fs";
import path from "path";
import prisma from "../../src/config/database.js";
import { index } from "../../src/controllers/adminThesisController.js";
import { createMockRequest, createMockResponse } from "../helpers/testHelpers.js";

describe("Admin Thesis Lecturer Search Suite", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. Controller Query Construction", () => {
    it("should include advisor and examiner lecturer name matches in where.OR clause when search query provided", async () => {
      const req = createMockRequest();
      req.query = { search: "Sutrisno" };
      const res = createMockResponse();
      const next = jest.fn();

      const findManySpy = jest.spyOn(prisma.thesis, "findMany").mockResolvedValueOnce([]);
      jest.spyOn(prisma.thesis, "count").mockResolvedValue(0);

      await index(req, res, next);

      expect(findManySpy).toHaveBeenCalled();
      const callArgs = findManySpy.mock.calls[0][0];
      const orConditions = callArgs.where.OR;

      expect(orConditions).toEqual(
        expect.arrayContaining([
          { title: { contains: "Sutrisno", mode: "insensitive" } },
          { authorName: { contains: "Sutrisno", mode: "insensitive" } },
          { studentId: { contains: "Sutrisno", mode: "insensitive" } },
          { advisor1: { is: { displayName: { contains: "Sutrisno", mode: "insensitive" } } } },
          { advisor1: { is: { name: { contains: "Sutrisno", mode: "insensitive" } } } },
          { advisor2: { is: { displayName: { contains: "Sutrisno", mode: "insensitive" } } } },
          { advisor2: { is: { name: { contains: "Sutrisno", mode: "insensitive" } } } },
          { examiner1: { is: { displayName: { contains: "Sutrisno", mode: "insensitive" } } } },
          { examiner1: { is: { name: { contains: "Sutrisno", mode: "insensitive" } } } },
          { examiner2: { is: { displayName: { contains: "Sutrisno", mode: "insensitive" } } } },
          { examiner2: { is: { name: { contains: "Sutrisno", mode: "insensitive" } } } },
          { examiner3: { is: { displayName: { contains: "Sutrisno", mode: "insensitive" } } } },
          { examiner3: { is: { name: { contains: "Sutrisno", mode: "insensitive" } } } },
        ])
      );
    });

    it("should not construct where.OR when search query is empty", async () => {
      const req = createMockRequest();
      req.query = { search: "   " };
      const res = createMockResponse();
      const next = jest.fn();

      const findManySpy = jest.spyOn(prisma.thesis, "findMany").mockResolvedValueOnce([]);
      jest.spyOn(prisma.thesis, "count").mockResolvedValue(0);

      await index(req, res, next);

      expect(findManySpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
        })
      );
    });
  });

  describe("2. UI Template Lecturer Search Hints", () => {
    it("should inform administrators about lecturer search in placeholder and subtitle", () => {
      const templatePath = path.resolve(process.cwd(), "views/admin/theses/index.ejs");
      const templateContent = fs.readFileSync(templatePath, "utf-8");

      expect(templateContent).toContain("Search by title, author, student ID, or lecturer.");
      expect(templateContent).toContain('placeholder="Search by title, author, student ID, or lecturer..."');
    });
  });
});
