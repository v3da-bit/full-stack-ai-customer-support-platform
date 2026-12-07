import type { User, Role, Prisma } from "@prisma/client";
import { BaseRepository } from "./base.repository.js";

export class UserRepository extends BaseRepository {
  async findById(id: string): Promise<User | null> {
    return this.db.user.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.db.user.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null },
      include: { organization: true },
    });
  }

  async create(data: Prisma.UserCreateInput): Promise<User> {
    return this.db.user.create({
      data: {
        ...data,
        email: data.email.toLowerCase(),
      },
    });
  }

  async update(id: string, data: Prisma.UserUpdateInput): Promise<User> {
    return this.db.user.update({
      where: { id },
      data,
    });
  }

  async listByOrganization(organizationId: string, role?: Role): Promise<User[]> {
    return this.db.user.findMany({
      where: {
        organizationId,
        deletedAt: null,
        ...(role ? { role } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
  }
}

export const userRepository = new UserRepository();
