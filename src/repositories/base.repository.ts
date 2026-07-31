/**
 * Base repository pattern — extend per collection in future modules.
 * Keeps data access out of services/controllers.
 */
export abstract class BaseRepository<T> {
  constructor(protected readonly model: {
    create: (doc: Partial<T>) => Promise<T>;
    findById: (id: string) => { exec: () => Promise<T | null> } | Promise<T | null>;
    find: (filter: object) => unknown;
    findOneAndUpdate: (...args: unknown[]) => unknown;
    countDocuments: (filter: object) => Promise<number>;
  }) {}

  async create(data: Partial<T>): Promise<T> {
    return this.model.create(data);
  }

  async findById(id: string): Promise<T | null> {
    const result = this.model.findById(id);
    if (result && typeof result === "object" && "exec" in result) {
      return (result as { exec: () => Promise<T | null> }).exec();
    }
    return result as Promise<T | null>;
  }
}
