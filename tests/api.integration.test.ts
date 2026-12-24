import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { PrismaClient } from "@prisma/client";

const enabled = process.env.RUN_API_INTEGRATION === "true";

test("API integration: health, registration, login and role boundaries", { skip: !enabled }, async () => {
  const port = 4317 + Math.floor(Math.random() * 200);
  const base = `http://127.0.0.1:${port}`;
  const secret = "hooklab-ci-integration-secret-at-least-32-characters";
  const db = new PrismaClient();
  const ownerOrg = await db.organization.create({ data: { name: "HookLab Platform Owner Test" } });
  const ownerUser = await db.user.create({
    data: { name: "Platform Owner Test", email: "platform-owner-" + randomUUID() + "@example.test", passwordHash: "integration-only" }
  });
  await db.membership.create({ data: { userId: ownerUser.id, organizationId: ownerOrg.id, role: "ADMIN" } });
  const otherAdminOrg = await db.organization.create({ data: { name: "Other Admin Workspace" } });
  const otherAdminUser = await db.user.create({
    data: { name: "Other Admin Test", email: "other-admin-" + randomUUID() + "@example.test", passwordHash: "integration-only" }
  });
  await db.membership.create({ data: { userId: otherAdminUser.id, organizationId: otherAdminOrg.id, role: "ADMIN" } });

  const child = spawn(process.execPath, ["--import", "tsx", "src/server.ts"], {
    env: {
      ...process.env,
      PORT: String(port),
      AUTH_RATE_LIMIT: "100",
      PUBLIC_LEAD_RATE_LIMIT: "100",
      PROJECT_MESSAGE_RATE_LIMIT: "2",
      CLIENT_BRIEF_RATE_LIMIT: "2",
      PLATFORM_ADMIN_USER_ID: ownerUser.id,
      JWT_SECRET: secret,
      CORS_ORIGIN: "http://localhost"
    },
    stdio: ["ignore", "pipe", "pipe"]
  });
  let output = "";
  child.stdout.on("data", chunk => { output += String(chunk); });
  child.stderr.on("data", chunk => { output += String(chunk); });

  const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
  const request = async (path: string, init?: RequestInit) => fetch(base + path, init);
  const ownerToken = jwt.sign(
    { userId: ownerUser.id, role: "ADMIN", organizationId: ownerOrg.id, sessionVersion: 0 },
    secret, { expiresIn: "2h", issuer: "hooklab-api", audience: "hooklab-app" }
  );
  const otherAdminToken = jwt.sign(
    { userId: otherAdminUser.id, role: "ADMIN", organizationId: otherAdminOrg.id, sessionVersion: 0 },
    secret, { expiresIn: "2h", issuer: "hooklab-api", audience: "hooklab-app" }
  );

  try {
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      if (child.exitCode !== null) throw new Error(`API process exited early: ${output}`);
      try {
        const response = await request("/api/health/ready");
        if (response.status === 200) { ready = true; break; }
      } catch { /* server is still starting */ }
      await wait(250);
    }
    assert.equal(ready, true, `API did not become ready: ${output}`);

    // Business Network profiles are scoped to the signed-in admin's organization.
    const businessProfileBefore = await request("/api/businesses/me", {
      headers: { authorization: "Bearer " + otherAdminToken }
    });
    assert.equal(businessProfileBefore.status, 200);
    const businessProfileBeforeData = await businessProfileBefore.json() as { profile: unknown };
    assert.equal(businessProfileBeforeData.profile, null);

    const unsafeBusinessWebsite = await request("/api/businesses/me", {
      method: "PUT",
      headers: { authorization: "Bearer " + otherAdminToken, "content-type": "application/json" },
      body: JSON.stringify({ websiteUrl: "javascript:alert(1)" })
    });
    assert.equal(unsafeBusinessWebsite.status, 400);

    const savedBusinessProfile = await request("/api/businesses/me", {
      method: "PUT",
      headers: { authorization: "Bearer " + otherAdminToken, "content-type": "application/json" },
      body: JSON.stringify({
        tagline: "Creative teams, connected.",
        description: "An integration-test agency profile.",
        websiteUrl: "https://agency.example.test",
        industry: "Creative agency",
        city: "Kanpur",
        isPublic: true
      })
    });
    assert.equal(savedBusinessProfile.status, 200);
    const publicBusinessDirectory = await request("/api/businesses/public?city=Kanpur");
    assert.equal(publicBusinessDirectory.status, 200);
    const publicBusinessData = await publicBusinessDirectory.json() as { businesses: Array<{ organization: { name: string }; websiteUrl: string }> };
    const publishedBusiness = publicBusinessData.businesses.find(item => item.organization.name === "Other Admin Workspace");
    assert.ok(publishedBusiness);
    assert.equal(publishedBusiness?.websiteUrl, "https://agency.example.test");
    assert.equal("email" in (publishedBusiness || {}), false);


    // Public enquiry intake accepts valid consented submissions without a login.
    const publicEnquiry = await request("/api/leads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Public Integration",
        phone: "9876543210",
        email: "public-integration@example.test",
        service: "Video editing",
        message: "Please contact me about a creator campaign.",
        consent: true
      })
    });
    assert.equal(publicEnquiry.status, 201);
    const publicEnquiryData = await publicEnquiry.json() as { message: string; lead: { id: string; status: string } };
    assert.equal(publicEnquiryData.message, "Enquiry received");
    assert.equal(publicEnquiryData.lead.status, "NEW");

    // A filled hidden honeypot receives a generic success but is not persisted.
    const honeypotEmail = "honeypot-" + randomUUID() + "@example.test";
    const honeypotBefore = await db.lead.count({ where: { email: honeypotEmail } });
    const honeypotEnquiry = await request("/api/leads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Automated form filler",
        phone: "9876543210",
        email: honeypotEmail,
        message: "This should not be stored.",
        consent: true,
        website: "https://spam.example"
      })
    });
    assert.equal(honeypotEnquiry.status, 201);
    const honeypotAfter = await db.lead.count({ where: { email: honeypotEmail } });
    assert.equal(honeypotAfter, honeypotBefore);

    const suffix = randomUUID();
    const email = `client-${suffix}@example.test`;
    const password = "HookLab-Integration-Password-2026";
    const registerBody = {
      name: "Integration Client",
      email,
      organizationName: "Integration Workspace",
      password,
      accountType: "CLIENT"
    };
    const register = await request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(registerBody)
    });
    assert.equal(register.status, 201);
    const registered = await register.json() as {
      token: string;
      user: { id: string; email: string };
      organization: { id: string };
    };
    assert.equal(registered.user.email, email);
    assert.ok(registered.token);

    const clientCannotManageBusinessProfile = await request("/api/businesses/me", {
      headers: { authorization: "Bearer " + registered.token }
    });
    assert.equal(clientCannotManageBusinessProfile.status, 403);

    const me = await request("/api/auth/me", {
      headers: { authorization: `Bearer ${registered.token}` }
    });
    assert.equal(me.status, 200);
    const identity = await me.json() as { role: string; organizationId: string };
    assert.equal(identity.role, "CLIENT");
    assert.equal(identity.organizationId, registered.organization.id);
    
    // Client briefs are rate-limited per authenticated account.
    const clientBriefHeaders = { authorization: "Bearer " + registered.token, "content-type": "application/json" };
    const clientBriefBody = JSON.stringify({
      service: "Creator campaign",
      message: "Please prepare a campaign proposal for our launch.",
      phone: "9876543210",
      consent: true
    });
    for (let i = 0; i < 2; i++) {
      const brief = await request("/api/leads/client", {
        method: "POST", headers: clientBriefHeaders, body: clientBriefBody
      });
      assert.equal(brief.status, 201);
    }
    const rateLimitedBrief = await request("/api/leads/client", {
      method: "POST", headers: clientBriefHeaders, body: clientBriefBody
    });
    assert.equal(rateLimitedBrief.status, 429);

    // Client-created briefs are global intake: only the configured platform owner
    // can review and convert them, while the submitting client keeps project access.
    const savedClientBrief = await db.lead.findFirst({
      where: { createdByUserId: registered.user.id, organizationId: null },
      select: { id: true }
    });
    assert.ok(savedClientBrief);
    const ownerBriefList = await request("/api/leads", {
      headers: { authorization: "Bearer " + ownerToken }
    });
    assert.equal(ownerBriefList.status, 200);
    const ownerBriefData = await ownerBriefList.json() as { leads: Array<{ id: string }> };
    assert.ok(ownerBriefData.leads.some(item => item.id === savedClientBrief?.id));
    const otherAdminBriefList = await request("/api/leads", {
      headers: { authorization: "Bearer " + otherAdminToken }
    });
    assert.equal(otherAdminBriefList.status, 200);
    const otherAdminBriefData = await otherAdminBriefList.json() as { leads: Array<{ id: string }> };
    assert.ok(!otherAdminBriefData.leads.some(item => item.id === savedClientBrief?.id));

    const convertedClientBrief = await request("/api/leads/" + savedClientBrief!.id + "/convert", {
      method: "POST",
      headers: { authorization: "Bearer " + ownerToken }
    });
    assert.equal(convertedClientBrief.status, 201);
    const convertedClientBriefData = await convertedClientBrief.json() as { project: { id: string } };
    const clientProjectsAfterConversion = await request("/api/projects", {
      headers: { authorization: "Bearer " + registered.token }
    });
    assert.equal(clientProjectsAfterConversion.status, 200);
    const clientProjectsData = await clientProjectsAfterConversion.json() as { projects: Array<{ id: string }> };
    assert.ok(clientProjectsData.projects.some(item => item.id === convertedClientBriefData.project.id));

    const duplicate = await request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(registerBody)
    });
    assert.equal(duplicate.status, 409);

    const login = await request("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: email.toUpperCase(), password })
    });
    assert.equal(login.status, 200);

    const badLogin = await request("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "incorrect-password" })
    });
    assert.equal(badLogin.status, 401);

    const selfPromote = await request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...registerBody, email: `admin-${suffix}@example.test`, accountType: "ADMIN" })
    });
    assert.equal(selfPromote.status, 400);

    const clientFinance = await request("/api/finance", {
      headers: { authorization: `Bearer ${registered.token}` }
    });
    assert.equal(clientFinance.status, 403);

    const unauthenticatedFinance = await request("/api/finance");
    assert.equal(unauthenticatedFinance.status, 401);

    const creatorEmail = `creator-${suffix}@example.test`;
    const creatorRegister = await request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...registerBody, email: creatorEmail, accountType: "CREATOR" })
    });
    assert.equal(creatorRegister.status, 201);
    const creator = await creatorRegister.json() as { token: string };

    const creatorMine = await request("/api/finance/mine", {
      headers: { authorization: `Bearer ${creator.token}` }
    });
    assert.equal(creatorMine.status, 200);

    const creatorAdminFinance = await request("/api/finance", {
      headers: { authorization: `Bearer ${creator.token}` }
    });
    assert.equal(creatorAdminFinance.status, 403);
    
    const otherEmail = "other-client-" + suffix + "@example.test";
    const otherRegister = await request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...registerBody, email: otherEmail, organizationName: "Other Workspace" })
    });
    assert.equal(otherRegister.status, 201);
    const otherClient = await otherRegister.json() as {
      token: string;
      user: { id: string };
      organization: { id: string };
    };

    const creatorIdentity = await db.user.findUniqueOrThrow({
      where: { email: creatorEmail },
      select: { id: true }
    });
    const creatorProfile = await db.creatorProfile.create({
      data: { userId: creatorIdentity.id, isPublic: false, city: "Kanpur", bio: "Integration creator", skills: ["UGC", "Editing"] }
    });


    // Global Creator Network moderation is reserved for the configured platform owner.
    const ownerReview = await request("/api/creators/review", { headers: { authorization: "Bearer " + ownerToken } });
    assert.equal(ownerReview.status, 200);
    const nonOwnerReview = await request("/api/creators/review", { headers: { authorization: "Bearer " + otherAdminToken } });
    assert.equal(nonOwnerReview.status, 403);
    const nonOwnerPublish = await request("/api/creators/" + creatorProfile.id + "/publication", {
      method: "PATCH",
      headers: { authorization: "Bearer " + otherAdminToken, "content-type": "application/json" },
      body: JSON.stringify({ isPublic: true })
    });
    assert.equal(nonOwnerPublish.status, 403);
    // Creator Network must expose only admin-published profiles and safe public fields.
    const privateDirectory = await request("/api/creators/public");
    assert.equal(privateDirectory.status, 200);
    const privateDirectoryData = await privateDirectory.json() as { creators: Array<{ id: string }> };
    assert.ok(!privateDirectoryData.creators.some(profile => profile.id === creatorProfile.id));

    const ownerPublish = await request("/api/creators/" + creatorProfile.id + "/publication", {
      method: "PATCH",
      headers: { authorization: "Bearer " + ownerToken, "content-type": "application/json" },
      body: JSON.stringify({ isPublic: true })
    });
    assert.equal(ownerPublish.status, 200);

    // Creator portfolio links must be safe web URLs; reject executable and non-web schemes.
    const creatorRejectsUnsafePortfolio = await request("/api/creators/me", {
      method: "PUT",
      headers: { authorization: "Bearer " + creator.token, "content-type": "application/json" },
      body: JSON.stringify({ portfolioUrl: "javascript:alert(1)" })
    });
    assert.equal(creatorRejectsUnsafePortfolio.status, 400);
    const creatorAcceptsHttpsPortfolio = await request("/api/creators/me", {
      method: "PUT",
      headers: { authorization: "Bearer " + creator.token, "content-type": "application/json" },
      body: JSON.stringify({ portfolioUrl: "https://example.com/portfolio" })
    });
    assert.equal(creatorAcceptsHttpsPortfolio.status, 200);

    const creatorCannotPublish = await request("/api/creators/" + creatorProfile.id + "/publication", {
      method: "PATCH",
      headers: { authorization: "Bearer " + creator.token, "content-type": "application/json" },
      body: JSON.stringify({ isPublic: true })
    });
    assert.equal(creatorCannotPublish.status, 403);

    // The platform owner publication above makes the creator visible.
    const publicDirectory = await request("/api/creators/public?city=Kanpur");
    assert.equal(publicDirectory.status, 200);
    const publicDirectoryData = await publicDirectory.json() as { creators: Array<Record<string, unknown> & { id: string }> };
    const publishedCreator = publicDirectoryData.creators.find(profile => profile.id === creatorProfile.id);
    assert.ok(publishedCreator);
    assert.equal(publishedCreator?.bio, "Integration creator");
    assert.equal("email" in (publishedCreator || {}), false);
    assert.equal("phone" in (publishedCreator || {}), false);

    // Brand and agency collaboration requests are private to their organization and the selected creator.
    const collaborationRequest = await request("/api/collaborations", {
      method: "POST",
      headers: { authorization: "Bearer " + ownerToken, "content-type": "application/json" },
      body: JSON.stringify({
        creatorProfileId: creatorProfile.id,
        subject: "UGC product launch",
        message: "We need two short-form UGC videos for a product launch campaign next month."
      })
    });
    assert.equal(collaborationRequest.status, 201);
    const collaborationRequestData = await collaborationRequest.json() as { collaboration: { id: string; status: string } };
    assert.equal(collaborationRequestData.collaboration.status, "PENDING");

    const duplicateCollaboration = await request("/api/collaborations", {
      method: "POST",
      headers: { authorization: "Bearer " + ownerToken, "content-type": "application/json" },
      body: JSON.stringify({
        creatorProfileId: creatorProfile.id,
        subject: "Second UGC request",
        message: "A duplicate pending request should be blocked for this organization and creator."
      })
    });
    assert.equal(duplicateCollaboration.status, 409);

    const creatorInbox = await request("/api/collaborations/inbox", {
      headers: { authorization: "Bearer " + creator.token }
    });
    assert.equal(creatorInbox.status, 200);
    const creatorInboxData = await creatorInbox.json() as { collaborations: Array<{ id: string; status: string }> };
    assert.ok(creatorInboxData.collaborations.some(item => item.id === collaborationRequestData.collaboration.id));

    const otherOrganizationCollaborations = await request("/api/collaborations/mine", {
      headers: { authorization: "Bearer " + otherAdminToken }
    });
    assert.equal(otherOrganizationCollaborations.status, 200);
    const otherOrganizationData = await otherOrganizationCollaborations.json() as { collaborations: Array<{ id: string }> };
    assert.ok(!otherOrganizationData.collaborations.some(item => item.id === collaborationRequestData.collaboration.id));

    const creatorAcceptsCollaboration = await request("/api/collaborations/" + collaborationRequestData.collaboration.id + "/response", {
      method: "PATCH",
      headers: { authorization: "Bearer " + creator.token, "content-type": "application/json" },
      body: JSON.stringify({ status: "ACCEPTED", responseNote: "Available next month. Let's discuss the brief." })
    });
    assert.equal(creatorAcceptsCollaboration.status, 200);
    const acceptedCollaboration = await creatorAcceptsCollaboration.json() as { collaboration: { status: string } };
    assert.equal(acceptedCollaboration.collaboration.status, "ACCEPTED");

    const ownerCollaborationList = await request("/api/collaborations/mine", {
      headers: { authorization: "Bearer " + ownerToken }
    });
    assert.equal(ownerCollaborationList.status, 200);
    const ownerCollaborationData = await ownerCollaborationList.json() as { collaborations: Array<{ id: string; status: string }> };
    assert.ok(ownerCollaborationData.collaborations.some(item => item.id === collaborationRequestData.collaboration.id && item.status === "ACCEPTED"));

    const convertedCollaboration = await request("/api/collaborations/" + collaborationRequestData.collaboration.id + "/project", {
      method: "POST",
      headers: { authorization: "Bearer " + ownerToken }
    });
    assert.equal(convertedCollaboration.status, 201);
    const convertedProjectData = await convertedCollaboration.json() as { project: { id: string; tasks: Array<{ assignedCreatorId: string | null }> } };
    assert.equal(convertedProjectData.project.tasks.length, 1);
    assert.equal(convertedProjectData.project.tasks[0].assignedCreatorId, creatorProfile.id);
    const duplicateProjectConversion = await request("/api/collaborations/" + collaborationRequestData.collaboration.id + "/project", {
      method: "POST",
      headers: { authorization: "Bearer " + ownerToken }
    });
    assert.equal(duplicateProjectConversion.status, 409);

    const otherOrgProjectConversion = await request("/api/collaborations/" + collaborationRequestData.collaboration.id + "/project", {
      method: "POST",
      headers: { authorization: "Bearer " + otherAdminToken }
    });
    assert.equal(otherOrgProjectConversion.status, 409);

    // A project linked directly to a client (as collaboration conversions are) must be visible and approvable without a source lead.
    const requesterLinkedProject = await db.project.create({
      data: {
        name: "Requester-linked collaboration project",
        organizationId: registered.organization.id,
        clientUserId: registered.user.id,
        status: "REVIEW",
        tasks: { create: { title: "Creator delivery", deliveryStatus: "APPROVED" } }
      },
      select: { id: true }
    });
    const requesterProjectsResponse = await request("/api/projects", {
      headers: { authorization: "Bearer " + registered.token }
    });
    assert.equal(requesterProjectsResponse.status, 200);
    const requesterProjects = await requesterProjectsResponse.json() as { projects: Array<{ id: string }> };
    assert.ok(requesterProjects.projects.some(project => project.id === requesterLinkedProject.id));
    const requesterApproval = await request("/api/projects/" + requesterLinkedProject.id + "/client-approval", {
      method: "PATCH",
      headers: { authorization: "Bearer " + registered.token, "content-type": "application/json" },
      body: JSON.stringify({ status: "APPROVED", reviewNote: "Delivery accepted" })
    });
    assert.equal(requesterApproval.status, 200);
    const requesterApprovalData = await requesterApproval.json() as { project: { status: string; clientApprovalStatus: string } };
    assert.equal(requesterApprovalData.project.status, "COMPLETED");
    assert.equal(requesterApprovalData.project.clientApprovalStatus, "APPROVED");

    // Final approval must re-check every task in the same write as project completion.
    const pendingDeliveryProject = await db.project.create({
      data: {
        name: "Final approval delivery race guard",
        organizationId: registered.organization.id,
        clientUserId: registered.user.id,
        status: "REVIEW",
        tasks: { create: { title: "Delivery awaiting review", deliveryStatus: "IN_REVIEW" } }
      },
      select: { id: true, tasks: { select: { id: true } } }
    });
    const earlyFinalApproval = await request("/api/projects/" + pendingDeliveryProject.id + "/client-approval", {
      method: "PATCH",
      headers: { authorization: "Bearer " + registered.token, "content-type": "application/json" },
      body: JSON.stringify({ status: "APPROVED" })
    });
    assert.equal(earlyFinalApproval.status, 409);
    await db.task.update({ where: { id: pendingDeliveryProject.tasks[0].id }, data: { deliveryStatus: "APPROVED" } });
    const finalApprovalAfterDelivery = await request("/api/projects/" + pendingDeliveryProject.id + "/client-approval", {
      method: "PATCH",
      headers: { authorization: "Bearer " + registered.token, "content-type": "application/json" },
      body: JSON.stringify({ status: "APPROVED" })
    });
    assert.equal(finalApprovalAfterDelivery.status, 200);

    const creatorCannotCreateCollaboration = await request("/api/collaborations", {
      method: "POST",
      headers: { authorization: "Bearer " + creator.token, "content-type": "application/json" },
      body: JSON.stringify({
        creatorProfileId: creatorProfile.id,
        subject: "Self collaboration",
        message: "Creators cannot request a collaboration with their own creator profile."
      })
    });
    assert.equal(creatorCannotCreateCollaboration.status, 403);

    // Disabled creator accounts must disappear from the public marketplace.
    await db.user.update({ where: { id: creatorIdentity.id }, data: { isActive: false } });
    const inactiveCreatorDirectory = await request("/api/creators/public?city=Kanpur");
    assert.equal(inactiveCreatorDirectory.status, 200);
    const inactiveCreatorData = await inactiveCreatorDirectory.json() as { creators: Array<{ id: string }> };
    assert.ok(!inactiveCreatorData.creators.some(profile => profile.id === creatorProfile.id));
    const inactiveCreatorCannotBeRepublished = await request("/api/creators/" + creatorProfile.id + "/publication", {
      method: "PATCH",
      headers: { authorization: "Bearer " + ownerToken, "content-type": "application/json" },
      body: JSON.stringify({ isPublic: true })
    });
    assert.equal(inactiveCreatorCannotBeRepublished.status, 409);
    await db.user.update({ where: { id: creatorIdentity.id }, data: { isActive: true } });

    const ownProject = await db.project.create({
      data: { name: "Private client A project", organizationId: registered.organization.id },
      select: { id: true }
    });
    const ownLead = await db.lead.create({
      data: {
        name: "Client A brief",
        phone: "9876543210",
        email,
        consentAt: new Date(),
        createdByUserId: registered.user.id,
        assignedCreatorId: creatorProfile.id,
        projectId: ownProject.id
      },
      select: { id: true }
    });
    const creatorAssignedLeads = await request("/api/leads/assigned", {
      headers: { authorization: "Bearer " + creator.token }
    });
    assert.equal(creatorAssignedLeads.status, 200);
    const assignedLeadData = await creatorAssignedLeads.json() as { leads: Array<{ id: string }> };
    assert.ok(assignedLeadData.leads.some(lead => lead.id === ownLead.id));
    await db.task.create({
      data: { projectId: ownProject.id, assignedCreatorId: creatorProfile.id, title: "Creator A task" }
    });

    // A creator must also see a project assigned through its source lead,
    // even when no task has been assigned on that project yet.
    const leadOnlyProject = await db.project.create({
      data: { name: "Creator lead-only project", organizationId: registered.organization.id },
      select: { id: true }
    });
    await db.lead.create({
      data: {
        name: "Lead-only creator brief",
        phone: "9876543213",
        email,
        consentAt: new Date(),
        createdByUserId: registered.user.id,
        assignedCreatorId: creatorProfile.id,
        projectId: leadOnlyProject.id
      },
      select: { id: true }
    });

    await db.invoice.create({
      data: { invoiceNumber: "CI-A-" + suffix, projectId: ownProject.id, amountPaise: 15000 }
    });
    await db.projectMessage.create({
      data: { projectId: ownProject.id, authorUserId: registered.user.id, content: "Private client A message" }
    });

    const otherProject = await db.project.create({
      data: { name: "Private client B project", organizationId: otherClient.organization.id },
      select: { id: true }
    });
    await db.lead.create({
      data: {
        name: "Client B brief",
        phone: "9876543211",
        email: otherEmail,
        consentAt: new Date(),
        createdByUserId: otherClient.user.id,
        projectId: otherProject.id
      }
    });
    await db.invoice.create({
      data: { invoiceNumber: "CI-B-" + suffix, projectId: otherProject.id, amountPaise: 25000 }
    });

    const ownProjectsResponse = await request("/api/projects", {
      headers: { authorization: "Bearer " + registered.token }
    });
    assert.equal(ownProjectsResponse.status, 200);
    const ownProjects = await ownProjectsResponse.json() as { projects: Array<{ id: string }> };
    assert.ok(ownProjects.projects.some(project => project.id === ownProject.id));
    assert.ok(!ownProjects.projects.some(project => project.id === otherProject.id));

    const otherProjectsResponse = await request("/api/projects", {
      headers: { authorization: "Bearer " + otherClient.token }
    });
    const otherProjects = await otherProjectsResponse.json() as { projects: Array<{ id: string }> };
    assert.ok(otherProjects.projects.some(project => project.id === otherProject.id));
    assert.ok(!otherProjects.projects.some(project => project.id === ownProject.id));

    const ownInvoicesResponse = await request("/api/billing", {
      headers: { authorization: "Bearer " + registered.token }
    });
    const ownInvoices = await ownInvoicesResponse.json() as { invoices: Array<{ project: { id: string } }> };
    assert.ok(ownInvoices.invoices.some(invoice => invoice.project.id === ownProject.id));
    assert.ok(!ownInvoices.invoices.some(invoice => invoice.project.id === otherProject.id));

    const otherInvoicesResponse = await request("/api/billing", {
      headers: { authorization: "Bearer " + otherClient.token }
    });
    const otherInvoices = await otherInvoicesResponse.json() as { invoices: Array<{ project: { id: string } }> };
    assert.ok(otherInvoices.invoices.some(invoice => invoice.project.id === otherProject.id));
    assert.ok(!otherInvoices.invoices.some(invoice => invoice.project.id === ownProject.id));

    const ownMessages = await request("/api/projects/" + ownProject.id + "/messages", {
      headers: { authorization: "Bearer " + registered.token }
    });
    assert.equal(ownMessages.status, 200);

    const messageHeaders = { authorization: "Bearer " + registered.token, "content-type": "application/json" };
    for (const content of ["First test message", "Second test message"]) {
      const sent = await request("/api/projects/" + ownProject.id + "/messages", {
        method: "POST", headers: messageHeaders, body: JSON.stringify({ content })
      });
      assert.equal(sent.status, 201);
    }
    const rateLimitedMessage = await request("/api/projects/" + ownProject.id + "/messages", {
      method: "POST", headers: messageHeaders, body: JSON.stringify({ content: "Third test message" })
    });
    assert.equal(rateLimitedMessage.status, 429);

    const crossClientMessages = await request("/api/projects/" + ownProject.id + "/messages", {
      headers: { authorization: "Bearer " + otherClient.token }
    });
    assert.equal(crossClientMessages.status, 404);

    const creatorProjectsResponse = await request("/api/projects", {
      headers: { authorization: "Bearer " + creator.token }
    });
    const creatorProjects = await creatorProjectsResponse.json() as { projects: Array<{ id: string }> };
    assert.ok(creatorProjects.projects.some(project => project.id === ownProject.id));
    assert.ok(creatorProjects.projects.some(project => project.id === leadOnlyProject.id));
    assert.ok(!creatorProjects.projects.some(project => project.id === otherProject.id));

    const creatorLeadOnlyMessages = await request("/api/projects/" + leadOnlyProject.id + "/messages", {
      headers: { authorization: "Bearer " + creator.token }
    });
    assert.equal(creatorLeadOnlyMessages.status, 200);

    const creatorOwnMessages = await request("/api/projects/" + ownProject.id + "/messages", {
      headers: { authorization: "Bearer " + creator.token }
    });
    assert.equal(creatorOwnMessages.status, 200);

    const creatorOtherMessages = await request("/api/projects/" + otherProject.id + "/messages", {
      headers: { authorization: "Bearer " + creator.token }
    });
    assert.equal(creatorOtherMessages.status, 404);

    const creatorUpdatesAssignedLead = await request("/api/leads/assigned/" + ownLead.id, {
      method: "PATCH",
      headers: { authorization: "Bearer " + creator.token, "content-type": "application/json" },
      body: JSON.stringify({ status: "QUALIFIED" })
    });
    assert.equal(creatorUpdatesAssignedLead.status, 200);
    const creatorCannotUpdateUnassignedLead = await request("/api/leads/assigned/" + otherProject.id, {
      method: "PATCH",
      headers: { authorization: "Bearer " + creator.token, "content-type": "application/json" },
      body: JSON.stringify({ status: "QUALIFIED" })
    });
    assert.equal(creatorCannotUpdateUnassignedLead.status, 404);

    const completedProject = await db.project.create({
      data: { name: "Completed project task lock", organizationId: registered.organization.id, status: "COMPLETED" },
      select: { id: true }
    });
    const completedTask = await db.task.create({
      data: { projectId: completedProject.id, assignedCreatorId: creatorProfile.id, title: "Locked completed task" },
      select: { id: true }
    });
    const creatorCannotChangeCompletedTask = await request("/api/projects/tasks/assigned/" + completedTask.id, {
      method: "PATCH",
      headers: { authorization: "Bearer " + creator.token, "content-type": "application/json" },
      body: JSON.stringify({ status: "IN_PROGRESS" })
    });
    assert.equal(creatorCannotChangeCompletedTask.status, 404);

    const closedLead = await db.lead.create({
      data: {
        name: "Closed enquiry",
        phone: "9876543212",
        consentAt: new Date(),
        assignedCreatorId: creatorProfile.id,
        status: "WON"
      },
      select: { id: true }
    });
    const creatorCannotReopenWonLead = await request("/api/leads/assigned/" + closedLead.id, {
      method: "PATCH",
      headers: { authorization: "Bearer " + creator.token, "content-type": "application/json" },
      body: JSON.stringify({ status: "LOST" })
    });
    assert.equal(creatorCannotReopenWonLead.status, 404);

    const ownDraft = await db.contentPost.create({
      data: {
        organizationId: registered.organization.id,
        createdByUserId: registered.user.id,
        title: "Client A internal draft",
        platform: "INSTAGRAM",
        format: "REEL",
        caption: "Draft copy",
        status: "DRAFT"
      },
      select: { id: true }
    });
    const ownReviewPost = await db.contentPost.create({
      data: {
        organizationId: registered.organization.id,
        createdByUserId: registered.user.id,
        title: "Client A review post",
        platform: "INSTAGRAM",
        format: "REEL",
        caption: "Review this copy",
        status: "IN_REVIEW"
      },
      select: { id: true }
    });
    const otherReviewPost = await db.contentPost.create({
      data: {
        organizationId: otherClient.organization.id,
        createdByUserId: otherClient.user.id,
        title: "Client B review post",
        platform: "YOUTUBE",
        format: "SHORT",
        caption: "Other workspace content",
        status: "IN_REVIEW"
      },
      select: { id: true }
    });

    const clientContentResponse = await request("/api/content", {
      headers: { authorization: "Bearer " + registered.token }
    });
    assert.equal(clientContentResponse.status, 200);
    const clientContent = await clientContentResponse.json() as { posts: Array<{ id: string }> };
    assert.ok(clientContent.posts.some(post => post.id === ownReviewPost.id));
    assert.ok(!clientContent.posts.some(post => post.id === ownDraft.id));
    assert.ok(!clientContent.posts.some(post => post.id === otherReviewPost.id));

    const clientBContentResponse = await request("/api/content", {
      headers: { authorization: "Bearer " + otherClient.token }
    });
    const clientBContent = await clientBContentResponse.json() as { posts: Array<{ id: string }> };
    assert.ok(clientBContent.posts.some(post => post.id === otherReviewPost.id));
    assert.ok(!clientBContent.posts.some(post => post.id === ownReviewPost.id));

    const approveReviewPost = await request("/api/content/" + ownReviewPost.id, {
      method: "PATCH",
      headers: {
        authorization: "Bearer " + registered.token,
        "content-type": "application/json"
      },
      body: JSON.stringify({ status: "APPROVED" })
    });
    assert.equal(approveReviewPost.status, 200);

    const approveDraft = await request("/api/content/" + ownDraft.id, {
      method: "PATCH",
      headers: {
        authorization: "Bearer " + registered.token,
        "content-type": "application/json"
      },
      body: JSON.stringify({ status: "APPROVED" })
    });
    assert.equal(approveDraft.status, 403);

    const creatorContent = await request("/api/content", {
      headers: { authorization: "Bearer " + creator.token }
    });
    assert.equal(creatorContent.status, 403);

    const academyResponse = await request("/api/academy", {
      headers: { authorization: "Bearer " + registered.token }
    });
    assert.equal(academyResponse.status, 200);
    const academy = await academyResponse.json() as { courses: Array<{ id: string; lessons: number; enrollment: null | { completedLessons: number } }> };
    assert.ok(academy.courses.some(course => course.id === "creator-foundations" && course.lessons === 6));

    const enroll = await request("/api/academy/creator-foundations/enroll", {
      method: "POST",
      headers: { authorization: "Bearer " + registered.token }
    });
    assert.equal(enroll.status, 200);

    const skippedProgress = await request("/api/academy/creator-foundations/progress", {
      method: "PATCH",
      headers: {
        authorization: "Bearer " + registered.token,
        "content-type": "application/json"
      },
      body: JSON.stringify({ completedLessons: 2 })
    });
    assert.equal(skippedProgress.status, 409);

    const firstLesson = await request("/api/academy/creator-foundations/progress", {
      method: "PATCH",
      headers: {
        authorization: "Bearer " + registered.token,
        "content-type": "application/json"
      },
      body: JSON.stringify({ completedLessons: 1 })
    });
    assert.equal(firstLesson.status, 200);
    const firstLessonData = await firstLesson.json() as { enrollment: { completedLessons: number } };
    assert.equal(firstLessonData.enrollment.completedLessons, 1);

    const progress = await request("/api/academy/creator-foundations/progress", {
      method: "PATCH",
      headers: {
        authorization: "Bearer " + registered.token,
        "content-type": "application/json"
      },
      body: JSON.stringify({ completedLessons: 2 })
    });
    assert.equal(progress.status, 200);
    const progressData = await progress.json() as { enrollment: { completedLessons: number } };
    assert.equal(progressData.enrollment.completedLessons, 2);

    const excessiveProgress = await request("/api/academy/creator-foundations/progress", {
      method: "PATCH",
      headers: {
        authorization: "Bearer " + registered.token,
        "content-type": "application/json"
      },
      body: JSON.stringify({ completedLessons: 7 })
    });
    assert.equal(excessiveProgress.status, 400);

    const otherAcademyResponse = await request("/api/academy", {
      headers: { authorization: "Bearer " + otherClient.token }
    });
    const otherAcademy = await otherAcademyResponse.json() as { courses: Array<{ id: string; enrollment: null | { completedLessons: number } }> };
    const otherEnrollment = otherAcademy.courses.find(course => course.id === "creator-foundations")?.enrollment;
    assert.equal(otherEnrollment, null);

    // Admin account management is limited to the administrator's own workspace.
    const adminUser = await db.user.create({
      data: {
        name: "Integration Admin",
        email: `admin-${suffix}@example.test`,
        passwordHash: "unused-integration-password-hash",
        memberships: {
          create: { organizationId: registered.organization.id, role: "ADMIN" }
        }
      },
      select: { id: true }
    });
    const adminToken = jwt.sign(
      { userId: adminUser.id, role: "ADMIN", organizationId: registered.organization.id },
      secret,
      { expiresIn: "2h", issuer: "hooklab-api", audience: "hooklab-app" }
    );

    // Project task assignment must reject inactive creator accounts on create and update.
    const inactiveAssignmentTask = await db.task.create({
      data: { projectId: ownProject.id, title: "Task awaiting creator assignment" },
      select: { id: true }
    });
    await db.user.update({ where: { id: creatorIdentity.id }, data: { isActive: false } });
    const adminCannotCreateTaskForInactiveCreator = await request("/api/projects/" + ownProject.id + "/tasks", {
      method: "POST",
      headers: { authorization: "Bearer " + adminToken, "content-type": "application/json" },
      body: JSON.stringify({ title: "Inactive creator task", assignedCreatorId: creatorProfile.id })
    });
    assert.equal(adminCannotCreateTaskForInactiveCreator.status, 400);
    const adminCannotAssignInactiveCreator = await request("/api/projects/" + ownProject.id + "/tasks/" + inactiveAssignmentTask.id, {
      method: "PATCH",
      headers: { authorization: "Bearer " + adminToken, "content-type": "application/json" },
      body: JSON.stringify({ assignedCreatorId: creatorProfile.id })
    });
    assert.equal(adminCannotAssignInactiveCreator.status, 400);
    await db.user.update({ where: { id: creatorIdentity.id }, data: { isActive: true } });

    // The platform owner moderation endpoint must publish and unpublish creator profiles.
    const adminUnpublishesCreator = await request("/api/creators/" + creatorProfile.id + "/publication", {
      method: "PATCH",
      headers: { authorization: "Bearer " + ownerToken, "content-type": "application/json" },
      body: JSON.stringify({ isPublic: false })
    });
    assert.equal(adminUnpublishesCreator.status, 200);
    const unpublishedDirectory = await request("/api/creators/public?city=Kanpur");
    const unpublishedDirectoryData = await unpublishedDirectory.json() as { creators: Array<{ id: string }> };
    assert.ok(!unpublishedDirectoryData.creators.some(profile => profile.id === creatorProfile.id));

    const adminPublishesCreator = await request("/api/creators/" + creatorProfile.id + "/publication", {
      method: "PATCH",
      headers: { authorization: "Bearer " + ownerToken, "content-type": "application/json" },
      body: JSON.stringify({ isPublic: true })
    });
    assert.equal(adminPublishesCreator.status, 200);
    const republishedDirectory = await request("/api/creators/public?city=Kanpur");
    const republishedDirectoryData = await republishedDirectory.json() as { creators: Array<{ id: string }> };
    assert.ok(republishedDirectoryData.creators.some(profile => profile.id === creatorProfile.id));

    // Admins must not assign enquiries to creators whose accounts are disabled.
    await db.user.update({ where: { id: creatorIdentity.id }, data: { isActive: false } });
    const publishInactiveCreator = await request("/api/creators/" + creatorProfile.id + "/publication", {
      method: "PATCH",
      headers: { authorization: "Bearer " + ownerToken, "content-type": "application/json" },
      body: JSON.stringify({ isPublic: true })
    });
    assert.equal(publishInactiveCreator.status, 409);

    const assignInactiveCreator = await request("/api/leads/" + ownLead.id, {
      method: "PATCH",
      headers: { authorization: "Bearer " + adminToken, "content-type": "application/json" },
      body: JSON.stringify({ assignedCreatorId: creatorProfile.id })
    });
    assert.equal(assignInactiveCreator.status, 400);
    await db.user.update({ where: { id: creatorIdentity.id }, data: { isActive: true } });

    const completedProjectForAdmin = await db.project.create({
      data: {
        name: "Approved completed project cannot reopen",
        organizationId: registered.organization.id,
        status: "COMPLETED",
        clientApprovalStatus: "APPROVED"
      },
      select: { id: true }
    });
    const adminCannotReopenCompletedProject = await request("/api/projects/" + completedProjectForAdmin.id, {
      method: "PATCH",
      headers: { authorization: "Bearer " + adminToken, "content-type": "application/json" },
      body: JSON.stringify({ status: "ACTIVE" })
    });
    assert.equal(adminCannotReopenCompletedProject.status, 409);

    const adminUsersResponse = await request("/api/users", {
      headers: { authorization: "Bearer " + adminToken }
    });
    assert.equal(adminUsersResponse.status, 200);
    const adminUsers = await adminUsersResponse.json() as { users: Array<{ id: string; email: string }> };
    assert.ok(adminUsers.users.some(user => user.id === registered.user.id));
    assert.ok(!adminUsers.users.some(user => user.id === otherClient.user.id));

    const clientCannotListUsers = await request("/api/users", {
      headers: { authorization: "Bearer " + registered.token }
    });
    assert.equal(clientCannotListUsers.status, 403);

    const clientCannotChangeUser = await request("/api/users/" + otherClient.user.id + "/status", {
      method: "PATCH",
      headers: { authorization: "Bearer " + registered.token, "content-type": "application/json" },
      body: JSON.stringify({ isActive: false })
    });
    assert.equal(clientCannotChangeUser.status, 403);

    const adminCannotDeactivateSelf = await request("/api/users/" + adminUser.id + "/status", {
      method: "PATCH",
      headers: { authorization: "Bearer " + adminToken, "content-type": "application/json" },
      body: JSON.stringify({ isActive: false })
    });
    assert.equal(adminCannotDeactivateSelf.status, 409);

    const adminCannotChangeOtherWorkspaceUser = await request("/api/users/" + otherClient.user.id + "/status", {
      method: "PATCH",
      headers: { authorization: "Bearer " + adminToken, "content-type": "application/json" },
      body: JSON.stringify({ isActive: false })
    });
    assert.equal(adminCannotChangeOtherWorkspaceUser.status, 404);

    // A user can belong to multiple workspaces. Suspending one membership must not
    // revoke access to the user's other active workspace.
    await db.membership.create({
      data: { userId: registered.user.id, organizationId: otherClient.organization.id, role: "CLIENT" }
    });

    const adminDeactivatesWorkspaceUser = await request("/api/users/" + registered.user.id + "/status", {
      method: "PATCH",
      headers: { authorization: "Bearer " + adminToken, "content-type": "application/json" },
      body: JSON.stringify({ isActive: false })
    });
    assert.equal(adminDeactivatesWorkspaceUser.status, 200);
    const deactivatedData = await adminDeactivatesWorkspaceUser.json() as { user: { isActive: boolean } };
    assert.equal(deactivatedData.user.isActive, false);

    const deactivatedSession = await request("/api/auth/me", {
      headers: { authorization: "Bearer " + registered.token }
    });
    assert.equal(deactivatedSession.status, 401);

    const otherWorkspaceLogin = await request("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    assert.equal(otherWorkspaceLogin.status, 200);
    const otherWorkspaceLoginData = await otherWorkspaceLogin.json() as { token: string; organization: { id: string } };
    assert.equal(otherWorkspaceLoginData.organization.id, otherClient.organization.id);
    const otherWorkspaceSession = await request("/api/auth/me", {
      headers: { authorization: "Bearer " + otherWorkspaceLoginData.token }
    });
    assert.equal(otherWorkspaceSession.status, 200);

    // Changing a password revokes previously issued sessions for that user.
    const sessionEmail = `session-revoke-${suffix}@example.test`;
    const sessionPassword = "HookLab-Session-Password-2026";
    const sessionRegister = await request("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Session Revocation",
        email: sessionEmail,
        organizationName: "Session Revocation Workspace",
        password: sessionPassword,
        accountType: "CLIENT"
      })
    });
    assert.equal(sessionRegister.status, 201);
    const sessionAccount = await sessionRegister.json() as { token: string };
    const passwordChange = await request("/api/auth/password", {
      method: "PATCH",
      headers: { authorization: `Bearer ${sessionAccount.token}`, "content-type": "application/json" },
      body: JSON.stringify({ currentPassword: sessionPassword, newPassword: "HookLab-New-Session-Password-2026" })
    });
    assert.equal(passwordChange.status, 200);
    const revokedSession = await request("/api/auth/me", {
      headers: { authorization: `Bearer ${sessionAccount.token}` }
    });
    assert.equal(revokedSession.status, 401);
    const freshLogin = await request("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: sessionEmail, password: "HookLab-New-Session-Password-2026" })
    });
    assert.equal(freshLogin.status, 200);
    const freshSession = await freshLogin.json() as { token: string };
    const freshSessionMe = await request("/api/auth/me", {
      headers: { authorization: `Bearer ${freshSession.token}` }
    });
    assert.equal(freshSessionMe.status, 200);
  } finally {
    await db.$disconnect();
    child.kill("SIGTERM");
    await Promise.race([once(child, "exit"), wait(3000)]);
    if (child.exitCode === null) child.kill("SIGKILL");
  }
});
