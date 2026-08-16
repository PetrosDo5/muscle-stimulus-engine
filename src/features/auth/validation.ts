export const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;

export type PasswordRule = {
  key: "length" | "letter" | "number";
  label: string;
  passed: boolean;
};

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(value));
}

export function passwordRules(password: string): PasswordRule[] {
  return [
    {
      key: "length",
      label: "At least 8 characters",
      passed: password.length >= 8,
    },
    {
      key: "letter",
      label: "At least one letter",
      passed: /[a-z]/i.test(password),
    },
    {
      key: "number",
      label: "At least one number",
      passed: /\d/.test(password),
    },
  ];
}

export function isStrongPassword(password: string): boolean {
  return passwordRules(password).every((rule) => rule.passed);
}

export function friendlyAuthError(error: unknown): string {
  const fallback = "Authentication could not be completed. Please try again.";
  if (!(error instanceof Error)) return fallback;
  const message = error.message.toLowerCase();
  if (message.includes("invalid login credentials")) {
    return "The email or password is incorrect.";
  }
  if (message.includes("email not confirmed")) {
    return "Confirm your email first, then try logging in again.";
  }
  if (message.includes("user already registered")) {
    return "An account already exists for this email. Log in or reset the password.";
  }
  if (message.includes("username") || message.includes("duplicate key")) {
    return "This username is already taken. Choose another one.";
  }
  if (message.includes("rate limit") || message.includes("too many")) {
    return "Too many attempts. Wait a little and try again.";
  }
  if (message.includes("password")) return error.message;
  return fallback;
}
