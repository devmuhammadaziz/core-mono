export type UserRole = "user" | "admin";

export type PostStatus = "PENDING_PAYMENT" | "ACTIVE" | "REJECTED";

export type PostSource = "web" | "telegram";

export interface User {
  id: string;
  email?: string;
  phone?: string;
  name: string;
  role: UserRole;
  telegramId?: string;
  createdAt: string;
}

export interface CreateUserInput {
  email?: string;
  phone?: string;
  name: string;
  password: string;
  role?: UserRole;
  telegramId?: string;
}

export interface Post {
  id: string;
  title: string;
  description: string;
  price: number;
  district: string;
  rooms: number;
  contactPhone: string;
  status: PostStatus;
  source: PostSource;
  authorId: string;
  createdAt: string;
}

export interface CreatePostInput {
  title: string;
  description: string;
  price: number;
  district: string;
  rooms: number;
  contactPhone: string;
  source?: PostSource;
  authorId: string;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  database: "connected" | "disconnected";
  timestamp: string;
  uptime: number;
}
