import type { Organization, Prisma } from "@prisma/client";
import { BaseRepository } from "./base.repository.js";

export class OrganizationRepository extends BaseRepository {
  async findById(id: string) {
    return this.db.organization.findFirst({
      where: { id, deletedAt: null },
      include: { aiSettings: true },
    });
  }

  async findBySlug(slug: string): Promise<Organization | null> {
    return this.db.organization.findFirst({
      where: { slug: slug.toLowerCase(), deletedAt: null },
    });
  }

  async create(data: Prisma.OrganizationCreateInput): Promise<Organization> {
    return this.db.organization.create({
      data: {
        ...data,
        slug: data.slug.toLowerCase(),
        aiSettings: {
          create: {
            provider: "openai",
            model: "gpt-4o-mini",
            confidenceThreshold: 0.7,
            systemPrompt:
              "You are an intelligent support assistant for this organization. Answer customer questions accurately using the provided context.",
          },
        },
      },
      include: { aiSettings: true },
    });
  }
}

export const organizationRepository = new OrganizationRepository();
