import {
  friendlyAuthError,
  isStrongPassword,
  isValidEmail,
  normalizeEmail,
  passwordRules,
} from "./validation";

describe("authentication validation", () => {
  test("normalizes and validates email addresses", () => {
    expect(normalizeEmail("  Petros@Example.COM ")).toBe("petros@example.com");
    expect(isValidEmail("petros@example.com")).toBe(true);
    expect(isValidEmail("petros@localhost")).toBe(false);
  });

  test("requires length, a letter, and a number for new passwords", () => {
    expect(isStrongPassword("abcdefgh")).toBe(false);
    expect(isStrongPassword("12345678")).toBe(false);
    expect(isStrongPassword("abc12345")).toBe(true);
    expect(passwordRules("abc12345").every((rule) => rule.passed)).toBe(true);
  });

  test("turns common provider errors into useful messages", () => {
    expect(friendlyAuthError(new Error("Invalid login credentials"))).toBe(
      "The email or password is incorrect.",
    );
    expect(friendlyAuthError(new Error("Email not confirmed"))).toMatch(
      /Confirm your email/,
    );
    expect(
      friendlyAuthError(
        new Error("duplicate key value violates unique username constraint"),
      ),
    ).toBe("This username is already taken. Choose another one.");
  });
});
