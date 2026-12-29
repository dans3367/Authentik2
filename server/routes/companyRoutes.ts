import { Router } from 'express';
import { z, ZodError } from 'zod';
import { db } from '../db';
import { sql } from 'drizzle-orm';
import { betterAuthUser, tenants, shops, stores, companies, forms, formResponses } from '@shared/schema';
import { authenticateToken, requireTenant, requireRole, requirePermission, requirePlanFeature } from '../middleware/auth-middleware';
import { createCompanySchema, updateCompanySchema, completeOnboardingSchema } from '@shared/schema';
import { sanitizeString } from '../utils/sanitization';
import { deleteManagedUser } from './userRoutes';
import { changeManagedRole } from './roleRoutes';
import { storage } from '../storage';
import { blogSubdomainSchema, blogTakenMessage } from '@shared/blogAddress';
import rateLimit from 'express-rate-limit';
import { asyncHandler } from '../utils/asyncHandler';
import { isBlogNameConflict } from '../services/blogAddress';
import { completeOnboarding } from '../services/completeOnboarding';
import { companyBranding, saveCompanyLogos } from '../services/companyLogos';
import { isSetupLogo } from '../services/initialSetup';

export const companyRoutes = Router();

// Get company information
companyRoutes.get("/", authenticateToken, requireTenant, async (req: any, res) => {
  try {
    console.log(`🏢 [GET /api/company] Fetching company for user ${req.user.email}, tenantId: ${req.user.tenantId}`);

    const company = await db.query.companies.findFirst({
      where: sql`${companies.tenantId} = ${req.user.tenantId}`,
    });

    if (!company) {
      console.warn(`⚠️ [GET /api/company] No company found for tenant ${req.user.tenantId}`);
      console.warn(`   User: ${req.user.email}`);
      console.warn(`   This user won't see the onboarding modal!`);
      return res.status(404).json({ message: 'Company not found' });
    }

    console.log(`✅ [GET /api/company] Found company:`, {
      name: company.name,
      setupCompleted: company.setupCompleted,
      tenantId: company.tenantId,
    });

    if (!company.setupCompleted && company.ownerId === req.user.id) {
      return res.json({ ...company, ownerName: req.user.name, ownerEmail: req.user.email });
    }
    if (company.accountType === 'individual') {
      const owner = await db.query.betterAuthUser.findFirst({
        columns: { name: true },
        where: sql`${betterAuthUser.id} = ${company.ownerId} AND ${betterAuthUser.tenantId} = ${company.tenantId}`,
      });
      if (owner?.name.trim()) company.name = owner.name.trim();
    }
    res.json(company);
  } catch (error) {
    console.error('❌ [GET /api/company] Error:', error);
    res.status(500).json({ message: 'Failed to get company information' });
  }
});

// Edit only the two logo slots, without posting the entire email or blog design.
const manageLogos = [authenticateToken, requireTenant, requirePermission('emails.manage_design')];
companyRoutes.get('/logos', ...manageLogos, async (req: any, res) => {
  try {
    const branding = await companyBranding(req.user.tenantId);
    if (!branding) return res.status(404).json({ message: 'Company not found' });
    res.json(branding);
  } catch (error) {
    console.error('Load company logos error:', error);
    res.status(500).json({ message: 'Could not load company logos' });
  }
});

companyRoutes.patch('/logos', ...manageLogos, async (req: any, res) => {
  const tenantId = req.user.tenantId;
  const uploaded = z.string().max(2048).refine(url => isSetupLogo(url, tenantId)).nullable().optional();
  const input = z.object({ logoUrl: uploaded, darkLogoUrl: uploaded }).strict().safeParse(req.body);
  if (!input.success || !Object.keys(input.data).length) {
    return res.status(400).json({ message: 'Choose a logo uploaded by this company.' });
  }
  try {
    const branding = await saveCompanyLogos(tenantId, input.data);
    if (!branding) return res.status(404).json({ message: 'Company not found' });
    res.json(branding);
  } catch (error) {
    console.error('Save company logos error:', error);
    res.status(500).json({ message: 'Could not save company logos' });
  }
});

// Create company (for owners)
companyRoutes.post("/", authenticateToken, requireTenant, requireRole('Owner'), async (req: any, res) => {
  try {
    const validatedData = createCompanySchema.parse(req.body);
    const { name, description, website, address, companyType, businessType, companyEmail, phone } = validatedData;

    const sanitizedName = sanitizeString(name) ?? name.trim();
    const sanitizedDescription = description ? sanitizeString(description) : null;
    const sanitizedWebsite = website ? sanitizeString(website) : null;
    const sanitizedAddress = address ? sanitizeString(address) : null;
    const sanitizedCompanyType = companyType ? sanitizeString(companyType) : null;
    const sanitizedCompanyEmail = companyEmail ? sanitizeString(companyEmail) : null;
    const sanitizedPhone = phone ? sanitizeString(phone) : null;

    // Check if company name is already taken (tenant isolation not needed for global uniqueness)
    const existingCompany = await db.query.companies.findFirst({
      where: sql`${companies.name} = ${sanitizedName}`,
    });

    if (existingCompany) {
      return res.status(400).json({ message: 'Company name already exists' });
    }

    const newCompany = await db.insert(companies).values({
      tenantId: req.user.tenantId,
      name: sanitizedName,
      description: sanitizedDescription,
      website: sanitizedWebsite,
      socialLinks: validatedData.socialLinks,
      address: sanitizedAddress,
      companyType: sanitizedCompanyType,
      businessType: businessType || null,
      companyEmail: sanitizedCompanyEmail,
      phone: sanitizedPhone,
      ownerId: req.user.id,
      createdAt: new Date(),
    }).returning();

    res.status(201).json(newCompany[0]);
  } catch (error) {
    if (error instanceof ZodError) return res.status(400).json({ message: error.issues[0].message });
    console.error('Create company error:', error);
    res.status(500).json({ message: 'Failed to create company' });
  }
});

// Update company information
companyRoutes.patch("/", authenticateToken, requireTenant, requirePermission('settings.edit'), requireRole(["Owner", "Administrator"]), async (req: any, res) => {
  try {
    const validatedData = updateCompanySchema.parse(req.body);
    const { name, description, website, address, companyType, businessType, companyEmail, phone, isActive } = validatedData;

    const company = await db.query.companies.findFirst({
      where: sql`${companies.tenantId} = ${req.user.tenantId}`,
    });

    if (!company) {
      return res.status(404).json({ message: 'Company not found' });
    }

    const updateData: any = {
      updatedAt: new Date(),
    };

    const individual = company.accountType === 'individual';
    if (individual && validatedData.profession !== undefined) updateData.profession = validatedData.profession;
    if (!individual && name !== undefined) {
      const sanitizedName = sanitizeString(name) ?? name.trim();

      // Check if new name is already taken by another company
      const existingCompany = await db.query.companies.findFirst({
        where: sql`${companies.name} = ${sanitizedName} AND ${companies.tenantId} != ${req.user.tenantId}`,
      });

      if (existingCompany) {
        return res.status(400).json({ message: 'Company name already exists' });
      }

      updateData.name = sanitizedName;
    }

    if (description !== undefined) {
      updateData.description = description ? sanitizeString(description) : null;
    }

    if (website !== undefined) {
      updateData.website = website ? sanitizeString(website) : null;
    }

    if (validatedData.socialLinks !== undefined) {
      updateData.socialLinks = validatedData.socialLinks;
    }

    if (address !== undefined) {
      updateData.address = address ? sanitizeString(address) : null;
    }

    if (!individual && companyType !== undefined) {
      updateData.companyType = companyType ? sanitizeString(companyType) : null;
    }

    if (!individual && businessType !== undefined) {
      updateData.businessType = businessType || null;
    }

    if (companyEmail !== undefined) {
      updateData.companyEmail = companyEmail ? sanitizeString(companyEmail) : null;
    }

    if (phone !== undefined) {
      updateData.phone = phone ? sanitizeString(phone) : null;
    }

    if (isActive !== undefined) {
      updateData.isActive = isActive;
    }

    const updatedCompany = await db.update(companies)
      .set(updateData)
      .where(sql`${companies.tenantId} = ${req.user.tenantId}`)
      .returning();

    res.json(updatedCompany[0]);
  } catch (error) {
    if (error instanceof ZodError) return res.status(400).json({ message: error.issues[0].message });
    console.error('Update company error:', error);
    res.status(500).json({ message: 'Failed to update company information' });
  }
});

// Get company statistics
companyRoutes.get("/stats", authenticateToken, requireTenant, requirePermission('analytics.view_dashboard'), async (req: any, res) => {
  try {
    const [
      userStats,
      formStats,
      responseStats,
    ] = await Promise.all([
      // User statistics
      db.select({
        totalUsers: sql<number>`count(*)`,
        activeUsers: sql<number>`count(*) filter (where last_login > current_date - interval '30 days')`,
        newUsers: sql<number>`count(*) filter (where created_at > current_date - interval '30 days')`,
      }).from(betterAuthUser).where(sql`${betterAuthUser.tenantId} = ${req.user.tenantId}`),

      // Form statistics
      db.select({
        totalForms: sql<number>`count(*)`,
        activeForms: sql<number>`count(*) filter (where is_active = true)`,
        inactiveForms: sql<number>`count(*) filter (where is_active = false)`,
        newForms: sql<number>`count(*) filter (where created_at > current_date - interval '30 days')`,
      }).from(forms).where(sql`${forms.tenantId} = ${req.user.tenantId}`),

      // Response statistics
      db.select({
        totalResponses: sql<number>`count(*)`,
        responsesToday: sql<number>`count(*) filter (where submitted_at >= current_date)`,
        responsesThisWeek: sql<number>`count(*) filter (where submitted_at >= current_date - interval '7 days')`,
        responsesThisMonth: sql<number>`count(*) filter (where submitted_at >= current_date - interval '30 days')`,
      }).from(formResponses)
        .innerJoin(forms, sql`${forms.id} = ${formResponses.formId}`)
        .where(sql`${forms.tenantId} = ${req.user.tenantId}`),
    ]);

    res.json({
      users: userStats[0],
      forms: formStats[0],
      responses: responseStats[0],
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Get company stats error:', error);
    res.status(500).json({ message: 'Failed to get company statistics' });
  }
});

// Get company users
companyRoutes.get("/users", authenticateToken, requireTenant, requirePlanFeature('allowUsersManagement'), requirePermission('users.view'), requireRole(["Owner", "Administrator", "Manager"]), async (req: any, res) => {
  try {
    const { page = 1, limit = 50, role, search } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let whereClause = sql`${betterAuthUser.tenantId} = ${req.user.tenantId}`;

    if (role) {
      whereClause = sql`${whereClause} AND ${betterAuthUser.role} = ${role}`;
    }

    if (search) {
      const sanitizedSearch = sanitizeString(search as string);
      whereClause = sql`${whereClause} AND (
        ${betterAuthUser.email} ILIKE ${`%${sanitizedSearch}%`} OR
        ${betterAuthUser.firstName} ILIKE ${`%${sanitizedSearch}%`} OR
        ${betterAuthUser.lastName} ILIKE ${`%${sanitizedSearch}%`}
      )`;
    }

    const userList = await db.query.betterAuthUser.findMany({
      where: whereClause,
      columns: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        emailVerified: true,
        twoFactorEnabled: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: sql`${betterAuthUser.createdAt} DESC`,
      limit: Number(limit),
      offset,
    });

    const totalCount = await db.select({
      count: sql<number>`count(*)`,
    }).from(betterAuthUser).where(whereClause);

    res.json({
      users: userList,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: totalCount[0].count,
        pages: Math.ceil(totalCount[0].count / Number(limit)),
      },
    });
  } catch (error) {
    console.error('Get company users error:', error);
    res.status(500).json({ message: 'Failed to get company users' });
  }
});

companyRoutes.patch('/users/:userId/role', ...changeManagedRole);
companyRoutes.delete('/users/:userId', ...deleteManagedUser);

companyRoutes.get("/blog-availability", authenticateToken, requireTenant, requireRole("Owner"),
  rateLimit({ windowMs: 60_000, limit: 60, keyGenerator: (req: any) => req.user.tenantId }),
  asyncHandler(async (req, res) => {
    const name = blogSubdomainSchema.safeParse(req.query.name);
    if (!name.success) return res.status(400).json({ message: name.error.issues[0].message });
    const existing = await db.query.tenants.findFirst({
      columns: { id: true },
      where: sql`${tenants.blogSubdomain} = ${name.data}`,
    });
    res.set("Cache-Control", "no-store").json({ available: !existing });
  }),
);

// Complete onboarding wizard
companyRoutes.post("/complete-onboarding", authenticateToken, requireTenant, requireRole('Owner'), async (req: any, res) => {
  try {
    const input = completeOnboardingSchema.safeParse(req.body);
    if (!input.success) {
      return res.status(400).json({ message: input.error.issues[0].message, errors: input.error.issues });
    }

    const { tenantId, id } = req.user;
    const company = await db.query.companies.findFirst({
      where: sql`${companies.tenantId} = ${tenantId}`,
    });
    if (!company) return res.status(404).json({ message: 'Company not found' });
    if (company.ownerId !== id) return res.status(403).json({ message: 'Only the account owner can complete setup.' });
    if (input.data.accountType === 'individual' && !sanitizeString(req.user.name)) {
      return res.status(400).json({ message: 'Add your full name to your profile before completing setup.' });
    }
    const logoUrl = input.data.accountType === 'business' ? input.data.logoUrl : undefined;
    const light = await storage.isLightTenant(tenantId);
    if (!light && !input.data.blogSubdomain) {
      return res.status(400).json({ field: 'blogSubdomain', message: 'Choose a blog address.' });
    }
    if (light && input.data.blogSubdomain) {
      return res.status(403).json({ message: 'Newsletters are unavailable for this account.' });
    }
    if (logoUrl && light) {
      return res.status(403).json({ message: 'Logo upload is unavailable for this account.' });
    }
    if (logoUrl && !isSetupLogo(logoUrl, tenantId)) {
      return res.status(400).json({ message: 'Choose a logo uploaded for this company.' });
    }

    const updated = await completeOnboarding(company.id, tenantId, input.data, req.user.name);
    if (!updated) return res.status(400).json({ message: 'Onboarding already completed' });

    res.json({ message: 'Onboarding completed successfully', company: updated });
  } catch (error) {
    if (isBlogNameConflict(error)) {
      return res.status(409).json({ field: 'blogSubdomain', message: blogTakenMessage });
    }
    console.error('❌ [Onboarding] Unexpected error:', error);
    res.status(500).json({
      message: 'Failed to complete onboarding'
    });
  }
});
