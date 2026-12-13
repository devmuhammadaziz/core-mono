import type { UserDocument } from "../../models/User";

export type PublicUserDTO = {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  phoneVerified: boolean;
  avatarUrl?: string;
  city?: string;
  language: string;
  userType?: string;
  onboardingCompleted: boolean;
  role: string;
  googleLinked: boolean;
  telegramLinked: boolean;
  telegramId?: number;
  createdAt: string;
};

export function toPublicUserDTO(user: UserDocument): PublicUserDTO {
  return {
    id: String(user._id),
    name: user.name,
    ...(user.email ? { email: user.email } : {}),
    ...(user.phone ? { phone: user.phone } : {}),
    phoneVerified: Boolean(user.phoneVerified),
    ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
    ...(user.city ? { city: user.city } : {}),
    language: user.language ?? "ru",
    ...(user.userType ? { userType: user.userType } : {}),
    onboardingCompleted: Boolean(user.onboardingCompleted),
    role: user.role ?? "user",
    googleLinked: Boolean(user.googleId),
    telegramLinked: typeof user.telegramId === "number",
    ...(typeof user.telegramId === "number" ? { telegramId: user.telegramId } : {}),
    createdAt: (user.createdAt ?? new Date()).toISOString(),
  };
}
