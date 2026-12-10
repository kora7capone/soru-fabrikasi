import { db } from "./db";

export interface IStorage {
  // Add any storage methods here if needed in the future
}

export class DatabaseStorage implements IStorage {
  // Implementation
}

export const storage = new DatabaseStorage();
