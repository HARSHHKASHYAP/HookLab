import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middleware/auth";

export const academyRouter = Router();
academyRouter.use(requireAuth);

const courses = [
  {
    id: "creator-foundations", title: "Creator Foundations", summary: "Build a creator identity, portfolio, pitch and reliable collaboration process.", outcome: "Build a clear creator identity, portfolio and professional brand pitch.", finalProject: "A mini creator portfolio with three sample pieces, a concise bio and a tailored brand pitch.", lessons: 6, level: "Beginner",
    curriculum: [
      ["Choose your creator niche", "Pick a topic where your interests, skills and audience demand overlap. Study 5 creators in that niche and note what makes their content useful.", "Write one sentence describing who you help and what they get from your content."],
      ["Understand your audience", "Define your ideal viewer: their goals, frustrations, questions and the platforms they use. Use comments and search suggestions as research.", "Create a 5-question audience profile. Avoid guessing; use real comments or conversations."],
      ["Build your creator identity", "Choose a memorable name, clear bio, profile image and 3–4 content themes. Keep your promise consistent across platforms.", "Draft a  bio under 150 characters and list four repeatable content pillars."],
      ["Create a starter portfolio", "Show your best work even if you have no paid clients. Include sample videos, photos, scripts or mock brand concepts and explain your role.", "Prepare three sample pieces and add a short explanation for each."],
      ["Pitch brands professionally", "A good pitch is personal, brief and focused on the brand's goal. Include your idea, deliverables, timeline and a link to relevant work.", "Write a 100-word pitch for a brand you genuinely understand."],
      ["Work safely with clients", "Confirm scope, revisions, usage rights, deadlines and payment terms in writing before starting. Keep communication respectful and records organised.", "Make a pre-project checklist covering brief, deliverables, dates, rights and payment."]
    ]
  },
  {
    id: "short-form-ugc", title: "Short-form Video & UGC", summary: "Plan, shoot and edit authentic vertical videos that hold attention.", outcome: "Plan, shoot and edit a short vertical video with a clear message.", finalProject: "A 20–30 second UGC-style video with two hook variations and a clear call to action.", lessons: 8, level: "Beginner",
    curriculum: [
      ["How short-form works", "A short video must earn attention quickly, deliver one clear idea and finish with a relevant next step. Remove anything that does not help the viewer.", "Choose one audience problem and express the video promise in one sentence."],
      ["Research and find angles", "Review customer questions, reviews and competitor content. Turn a feature into a benefit and a benefit into a relatable situation.", "Write five different angles for one product: problem, demo, comparison, story and objection."],
      ["Write a strong hook", "Open with a specific question, surprising result, relatable pain point or visual demonstration. Avoid misleading claims and slow introductions.", "Write five hooks under 12 words; make each truthful and concrete."],
      ["Build a simple script", "Use Hook → Context → Demonstration → Proof → CTA. Keep sentences conversational and show rather than only tell.", "Write a 20–30 second script with one message and one CTA."],
      ["Shoot on a phone", "Clean the lens, face a soft light source, stabilise the phone and record clear audio. Frame vertically and leave safe space for captions.", "Record three takes: talking head, product close-up and a demonstration."],
      ["Edit for retention", "Cut pauses, vary shot size, add readable captions and use sound intentionally. Make the first frame understandable without audio.", "Edit a 20-second cut and remove every pause that does not add meaning."],
      ["Make UGC feel authentic", "Use natural language and a real use case. Show the product in context; disclose paid partnerships and follow brand/platform rules.", "Create a demo with a genuine personal-style explanation and clear disclosure placeholder."],
      ["Review and improve", "Judge the creative against its goal: watch time, saves, clicks or enquiries. Compare versions and change one major variable at a time.", "Create two hook variations and write what result would make one the winner."]
    ]
  },
  {
    id: "performance-creative", title: "Performance Creative", summary: "Develop ad concepts, test creative angles and learn from campaign results.", outcome: "Turn customer insight into testable ad concepts and a useful learning report.", finalProject: "A one-page ad brief, three creative concepts and a post-test learning report.", lessons: 7, level: "Intermediate",
    curriculum: [
      ["Creative and business goals", "Start with the business outcome: awareness, qualified leads, sales or retention. Match the message and CTA to the audience's stage.", "Choose one goal and define the action a viewer should take."],
      ["Customer insight and objections", "Collect real customer language from reviews, support questions and interviews. Identify the desired outcome and the main reason people hesitate.", "List three customer pains, three desired outcomes and three objections."],
      ["Build a creative strategy", "Turn one insight into multiple concepts. Use distinct mechanisms such as demonstration, testimonial, founder story, comparison and problem/solution.", "Write three concepts that solve the same customer problem in different ways."],
      ["Create an ad brief", "A useful brief includes audience, insight, promise, proof, offer, mandatory details, deliverables and restrictions. Keep claims supportable.", "Fill a one-page brief for one product or service."],
      ["Design a testing plan", "Test meaningful differences such as hook, angle or format. Keep the audience and other conditions as consistent as possible.", "Plan a three-variant test and state the single variable changing in each."],
      ["Read performance signals", "Interpret metrics in context. Views and clicks are not business outcomes by themselves; examine conversion quality and the full funnel.", "Make a simple table of metric, what it suggests and what it cannot prove."],
      ["Iterate responsibly", "Keep a record of hypotheses, results and learnings. Scale only when results are reliable and claims remain accurate.", "Write a short post-test report with winner, evidence, caveats and next test."]
    ]
  },
  {
    id: "social-management", title: "Social Media Management", summary: "Plan content, run publishing workflows and report useful results.", outcome: "Run a consistent content workflow and explain performance clearly.", finalProject: "A two-week content calendar, approval checklist and monthly insights report.", lessons: 7, level: "Beginner",
    curriculum: [
      ["Set goals and channel roles", "Choose a small number of measurable goals. Give each platform a role based on audience behaviour and the content you can sustain.", "Write one primary goal and a purpose for each active platform."],
      ["Create content pillars", "Use 3–5 repeatable themes that connect audience needs to the brand's expertise, products and personality.", "Define four pillars and write two post ideas under each."],
      ["Build a content calendar", "Balance educational, entertaining, proof-led and promotional posts. Plan around capacity, campaigns and timely topics.", "Draft a two-week calendar with format, topic, owner and deadline."],
      ["Write captions and CTAs", "Lead with a clear first line, deliver value in scannable language and use one relevant CTA. Avoid engagement bait.", "Write one educational caption and one conversion-focused caption."],
      ["Community management", "Respond promptly and respectfully, move private issues to the right channel and escalate complaints or safety concerns.", "Create response templates for a question, positive comment and complaint."],
      ["Brand consistency and approvals", "Use approved brand assets, tone and claims. Route content for review and keep feedback specific and documented.", "Build a pre-publish checklist for copy, visuals, links, accessibility and approval."],
      ["Measure and report", "Track metrics tied to goals, compare periods fairly and explain what action the data supports. Do not present correlation as proof.", "Write a one-page monthly report with three insights and three next actions."]
    ]
  },
  {
    id: "brand-design", title: "Brand & Design Essentials", summary: "Create a clear visual identity and practical design system for digital content.", outcome: "Create a consistent, readable visual identity and reusable content templates.", finalProject: "A compact brand kit with colour and type choices, a reusable vertical template and handoff checklist.", lessons: 6, level: "Beginner",
    curriculum: [
      ["Brand strategy basics", "A brand is the promise and experience people associate with a business. Define audience, positioning, personality and proof.", "Write a one-sentence positioning statement and three brand traits."],
      ["Colour and typography", "Choose a compact palette with accessible contrast and a small type system with clear hierarchy. Prioritise readability on mobile.", "Select 3–5 colours and two complementary type styles; check contrast."],
      ["Layout and hierarchy", "Use alignment, spacing, scale and contrast to guide the eye. Give each design one primary message and focal point.", "Redesign a crowded post with one headline, one visual and one CTA."],
      ["Design for platforms", "Respect platform dimensions, safe areas and cropping. Preview at phone size and avoid placing key text near edges.", "Create a reusable vertical-post layout and test it at small size."],
      ["Build a reusable brand kit", "Organise logos, colour values, fonts, templates and voice guidance. Use consistent file names and approved versions.", "Create a simple brand-kit document with asset links and usage notes."],
      ["Review and hand off designs", "Check spelling, contrast, alignment, licensing and export settings. Package editable source and final assets clearly.", "Make a final QA checklist and a tidy delivery folder structure."]
    ]
  },
  {
    id: "freelance-business", title: "Freelance Business Skills", summary: "Scope work, price transparently, communicate clearly and deliver professionally.", outcome: "Package a freelance service and manage a client project professionally.", finalProject: "A sample service package, proposal outline, delivery timeline and weekly client update template.", lessons: 6, level: "Intermediate",
    curriculum: [
      ["Find a clear service offer", "Sell an outcome and defined deliverables rather than a vague promise. Start with a service you can deliver consistently.", "Write a service description with audience, outcome and three deliverables."],
      ["Discovery and client fit", "Ask about goals, audience, existing assets, timeline, budget range and decision process. Decline work that is unsafe or outside your capability.", "Prepare six discovery questions for a first client call."],
      ["Scope and pricing", "Estimate effort, revisions, complexity and usage rights. State inclusions, exclusions, milestones and change-request handling.", "Draft a sample package with deliverables, timeline, revision limit and price placeholder."],
      ["Proposal and agreement", "Put scope, payment schedule, ownership/licensing, confidentiality and cancellation terms in writing. Get appropriate professional advice for legal terms.", "Create a proposal outline and flag terms that need legal review."],
      ["Project delivery and communication", "Use milestones, written updates and early risk flags. Share drafts for focused feedback and keep approvals documented.", "Build a weekly client update template with progress, blockers and next steps."],
      ["Build repeatable operations", "Track leads, time, invoices and outcomes. Ask for feedback and permission before using client work as a case study.", "Create a simple weekly business review with five numbers and three actions."]
    ]
  }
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
      where: { userId_organizationId_courseId: { userId: req.auth!.userId, organizationId: req.auth!.organizationId, courseId: course.id } },
      select: { id: true, completedLessons: true }
    });
    if (!existing) return res.status(404).json({ error: "Enroll in this course first" });
    // Progress is sequential: one lesson at a time. Accept the current value as
    // an idempotent retry, but never allow clients to jump to the end of a course.
    if (parsed.data.completedLessons === existing.completedLessons) {
      const enrollment = await prisma.courseEnrollment.findUnique({
        where: { id: existing.id },
        select: { id: true, courseId: true, completedLessons: true, enrolledAt: true, completedAt: true }
      });
      return res.json({ enrollment });
    }
    if (parsed.data.completedLessons !== existing.completedLessons + 1) {
      return res.status(409).json({ error: "Complete lessons in order, one lesson at a time" });
    }
    const updated = await prisma.courseEnrollment.updateMany({
      where: { id: existing.id, completedLessons: existing.completedLessons },
      data: {
        completedLessons: parsed.data.completedLessons,
        completedAt: parsed.data.completedLessons === course.lessons ? new Date() : null
      }
    });
    if (!updated.count) return res.status(409).json({ error: "Course progress changed. Refresh and continue with the next lesson." });
    const enrollment = await prisma.courseEnrollment.findUnique({
      where: { id: existing.id },
      select: { id: true, courseId: true, completedLessons: true, enrolledAt: true, completedAt: true }
    });
    return res.json({ enrollment });
  } catch (error) { return next(error); }
});
