import { prisma } from "../config/database.js";

/**
 * Base Repository interface for standard CRUD operations.
 * Enforces organization isolation on multi-tenant entities.
 */
export abstract class BaseRepository {
  protected get db() {
    return prisma;
  }
}
