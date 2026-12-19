import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth";

export const academyRouter = Router();
academyRouter.use(requireAuth);

const courses = [
  { id: "creator-foundations", title: "Creator Foundations", summary: "Build a creator profile, portfolio, pitch and collaboration workflow.", lessons: 6, level: "Beginner" },
  { id: "short-form-ugc", title: "Short-form Video & UGC", summary: "Plan and produce authentic vertical videos for brands.", lessons: 8, level: "Beginner" },
  { id: "performance-creative", title: "Performance Creative", summary: "Understand ad angles, testing, creative iteration and conversion.", lessons: 7, level: "Intermediate" },
  { id: "social-management", title: "Social Media Management", summary: "Run a consistent content operation across major platforms.", lessons: 7, level: "Beginner" },
  { id: "brand-design", title: "Brand & Design Essentials", summary: "Create a recognisable identity and repeatable visual system.", lessons: 6, level: "Beginner" },
  { id: "freelance-business", title: "Freelance Business Skills", summary: "Scope projects, communicate, price work and manage delivery.", lessons: 6, level: "Intermediate" }
] as const;

academyRouter.get("/", async (req, res, next) => {
  try {
    const enrollments = await prisma.courseEnrollment.findMany({
      where: { userId: req.auth!.userId, organizationId: req.auth!.organizationId },
      select: { id: true, courseId: true, completedLessons: true, enrolledAt: true, completedAt: true }
    });
    return res.json({ courses: courses.map(course => ({ ...course, enrollment: enrollments.find(e => e.courseId === course.id) || null })) });
  } catch (error) { return next(error); }
});

academyRouter.post("/:courseId/enroll", async (req, res, next) => {
  try {
    const courseId = z.string().min(1).max(60).safeParse(req.params.courseId);
    if (!courseId.success || !courses.some(c => c.id === courseId.data)) return res.status(404).json({ error: "Course not found" });
    const enrollment = await prisma.courseEnrollment.upsert({
      where: { userId_organizationId_courseId: { userId: req.auth!.userId, organizationId: req.auth!.organizationId, courseId: courseId.data } },
      create: { userId: req.auth!.userId, organizationId: req.auth!.organizationId, courseId: courseId.data },
      update: {},
      select: { id: true, courseId: true, completedLessons: true, enrolledAt: true, completedAt: true }
    });
    return res.status(200).json({ enrollment });
  } catch (error) { return next(error); }
});

academyRouter.patch("/:courseId/progress", async (req, res, next) => {
  try {
    const courseId = z.string().min(1).max(60).safeParse(req.params.courseId);
    const parsed = z.object({ completedLessons: z.number().int().min(0).max(20) }).safeParse(req.body);
    if (!courseId.success || !parsed.success) return res.status(400).json({ error: "Invalid course progress" });
    const course = courses.find(c => c.id === courseId.data);
    if (!course) return res.status(404).json({ error: "Course not found" });
    if (parsed.data.completedLessons > course.lessons) return res.status(400).json({ error: "Progress exceeds course lesson count" });
    const existing = await prisma.courseEnrollment.findUnique({
      where: { userId_organizationId_courseId: { userId: req.auth!.userId, organizationId: req.auth!.organizationId, courseId: course.id } }
    });
    if (!existing) return res.status(404).json({ error: "Enroll in this course first" });
    const enrollment = await prisma.courseEnrollment.update({
      where: { id: existing.id },
      data: { completedLessons: parsed.data.completedLessons, completedAt: parsed.data.completedLessons === course.lessons ? new Date() : null },
      select: { id: true, courseId: true, completedLessons: true, enrolledAt: true, completedAt: true }
    });
    return res.json({ enrollment });
  } catch (error) { return next(error); }
});
