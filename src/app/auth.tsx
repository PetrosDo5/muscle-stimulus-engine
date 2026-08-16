import { useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Screen } from "@/components/screen";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import {
  friendlyAuthError,
  isStrongPassword,
  isValidEmail,
  passwordRules,
  USERNAME_PATTERN,
} from "@/features/auth/validation";
import { useAuth } from "@/services/auth/auth-provider";

type AuthMode = "signIn" | "signUp" | "forgot";

export default function AuthScreen() {
  const { configured, sendPasswordReset, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<AuthMode>("signIn");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);

  const normalizedUsername = username.trim().toLowerCase();
  const validEmail = isValidEmail(email);
  const validUsername = USERNAME_PATTERN.test(normalizedUsername);
  const rules = useMemo(() => passwordRules(password), [password]);
  const validNewPassword = isStrongPassword(password);
  const passwordsMatch = password === passwordConfirmation;
  const canSubmit =
    configured &&
    validEmail &&
    !busy &&
    (mode === "forgot" ||
      (mode === "signIn"
        ? password.length > 0
        : validUsername && validNewPassword && passwordsMatch));

  function selectMode(nextMode: AuthMode) {
    setMode(nextMode);
    setMessage("");
    setIsError(false);
    setPassword("");
    setPasswordConfirmation("");
    setShowPassword(false);
  }

  async function authenticate() {
    if (!canSubmit) return;
    setBusy(true);
    setMessage("");
    setIsError(false);

    try {
      if (mode === "forgot") {
        await sendPasswordReset(email);
        setMessage(
          "If an account exists for this email, a secure password-reset link is on its way.",
        );
        return;
      }

      if (mode === "signIn") {
        await signIn(email, password);
        return;
      }

      const result = await signUp({
        username: normalizedUsername,
        email,
        password,
      });
      if (result === "confirm-email") {
        setMessage(
          "Account created. Open the confirmation link we sent to your email, then sign in.",
        );
        setMode("signIn");
        setPassword("");
        setPasswordConfirmation("");
      }
    } catch (error: unknown) {
      setIsError(true);
      setMessage(friendlyAuthError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <View style={styles.hero}>
        <View style={styles.mark}>
          <AppText variant="heading" color={colors.accentInk}>
            M
          </AppText>
        </View>
        <AppText variant="display">Your training. Your account.</AppText>
        <AppText color={colors.muted}>
          Sign in to keep workouts, progress, and settings private and synced
          across your devices.
        </AppText>
      </View>

      {!configured ? (
        <Card style={styles.setupCard}>
          <AppText variant="caption" color={colors.amber}>
            DATABASE CONNECTION REQUIRED
          </AppText>
          <AppText variant="heading">Supabase is ready to connect</AppText>
          <AppText color={colors.muted}>
            Create a Supabase project, apply the migrations, then add its URL
            and publishable key to the project’s .env file.
          </AppText>
          <AppText variant="caption">
            Authentication stays locked until a real database is connected.
          </AppText>
        </Card>
      ) : (
        <Card style={styles.authCard}>
          <View style={styles.modeSwitcher}>
            <ModeButton
              active={mode === "signIn" || mode === "forgot"}
              label="Log in"
              onPress={() => selectMode("signIn")}
            />
            <ModeButton
              active={mode === "signUp"}
              label="Register"
              onPress={() => selectMode("signUp")}
            />
          </View>

          {mode === "forgot" ? (
            <View style={styles.intro}>
              <AppText variant="heading">Reset your password</AppText>
              <AppText color={colors.muted}>
                Enter your account email. We’ll send a one-time secure link so
                you can choose a new password.
              </AppText>
            </View>
          ) : null}

          {mode === "signUp" ? (
            <View style={styles.field}>
              <AppText variant="caption">USERNAME</AppText>
              <TextInput
                autoCapitalize="none"
                autoComplete="username-new"
                onChangeText={setUsername}
                placeholder="petros_fit"
                placeholderTextColor={colors.muted}
                style={styles.input}
                testID="auth-username"
                value={username}
              />
              {username.length > 0 && !validUsername ? (
                <AppText variant="caption" color={colors.red}>
                  Use 3–24 lowercase letters, numbers, or underscores.
                </AppText>
              ) : null}
            </View>
          ) : null}

          <View style={styles.field}>
            <AppText variant="caption">EMAIL</AppText>
            <TextInput
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              onChangeText={setEmail}
              onSubmitEditing={() => {
                if (mode === "forgot") void authenticate();
              }}
              placeholder="you@example.com"
              placeholderTextColor={colors.muted}
              returnKeyType={mode === "forgot" ? "send" : "next"}
              style={styles.input}
              testID="auth-email"
              value={email}
            />
            {email.length > 3 && !validEmail ? (
              <AppText variant="caption" color={colors.red}>
                Enter a valid email address.
              </AppText>
            ) : null}
          </View>

          {mode !== "forgot" ? (
            <View style={styles.field}>
              <AppText variant="caption">PASSWORD</AppText>
              <PasswordInput
                autoComplete={
                  mode === "signIn" ? "current-password" : "new-password"
                }
                onChangeText={setPassword}
                onSubmit={() => {
                  if (mode === "signIn") void authenticate();
                }}
                placeholder={
                  mode === "signIn"
                    ? "Your password"
                    : "Create a strong password"
                }
                show={showPassword}
                testID="auth-password"
                toggle={() => setShowPassword((value) => !value)}
                value={password}
              />
              {mode === "signUp" ? (
                <View style={styles.rules}>
                  {rules.map((rule) => (
                    <AppText
                      key={rule.key}
                      variant="caption"
                      color={rule.passed ? colors.accent : colors.muted}
                    >
                      {rule.passed ? "✓" : "○"} {rule.label}
                    </AppText>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          {mode === "signUp" ? (
            <View style={styles.field}>
              <AppText variant="caption">CONFIRM PASSWORD</AppText>
              <PasswordInput
                autoComplete="new-password"
                onChangeText={setPasswordConfirmation}
                onSubmit={() => void authenticate()}
                placeholder="Repeat your password"
                show={showPassword}
                testID="auth-password-confirmation"
                toggle={() => setShowPassword((value) => !value)}
                value={passwordConfirmation}
              />
              {passwordConfirmation.length > 0 && !passwordsMatch ? (
                <AppText variant="caption" color={colors.red}>
                  Passwords do not match.
                </AppText>
              ) : null}
            </View>
          ) : null}

          {mode === "signIn" ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => selectMode("forgot")}
              style={styles.forgotLink}
              testID="forgot-password-link"
            >
              <AppText variant="label" color={colors.accent}>
                Forgot password?
              </AppText>
            </Pressable>
          ) : null}

          <Button
            disabled={!canSubmit}
            label={submitLabel(mode, busy)}
            onPress={() => void authenticate()}
            testID="auth-submit"
          />

          {mode === "forgot" ? (
            <Button
              label="Back to login"
              onPress={() => selectMode("signIn")}
              variant="ghost"
            />
          ) : null}

          {message ? (
            <AppText
              variant="caption"
              color={isError ? colors.red : colors.accent}
              testID="auth-message"
            >
              {message}
            </AppText>
          ) : null}
        </Card>
      )}

      <Card style={styles.security}>
        <AppText variant="caption" color={colors.accent}>
          PRIVATE BY DEFAULT
        </AppText>
        <AppText>
          Every account is isolated with database row-level security. Passwords
          are handled by Supabase Auth and are never stored by this app.
        </AppText>
      </Card>
    </Screen>
  );
}

function ModeButton({
  active,
  label,
  onPress,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.modeButton, active ? styles.modeButtonActive : null]}
    >
      <AppText variant="label" color={active ? colors.accentInk : colors.muted}>
        {label}
      </AppText>
    </Pressable>
  );
}

function PasswordInput({
  autoComplete,
  onChangeText,
  onSubmit,
  placeholder,
  show,
  testID,
  toggle,
  value,
}: {
  autoComplete: "current-password" | "new-password";
  onChangeText: (value: string) => void;
  onSubmit: () => void;
  placeholder: string;
  show: boolean;
  testID: string;
  toggle: () => void;
  value: string;
}) {
  return (
    <View style={styles.passwordShell}>
      <TextInput
        autoCapitalize="none"
        autoComplete={autoComplete}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        returnKeyType="done"
        secureTextEntry={!show}
        style={styles.passwordInput}
        testID={testID}
        value={value}
      />
      <Pressable
        accessibilityLabel={show ? "Hide password" : "Show password"}
        accessibilityRole="button"
        hitSlop={10}
        onPress={toggle}
        style={styles.showButton}
      >
        <AppText variant="caption" color={colors.accent}>
          {show ? "HIDE" : "SHOW"}
        </AppText>
      </Pressable>
    </View>
  );
}

function submitLabel(mode: AuthMode, busy: boolean): string {
  if (busy) {
    if (mode === "signIn") return "Logging in…";
    if (mode === "signUp") return "Creating account…";
    return "Sending link…";
  }
  if (mode === "signIn") return "Log in";
  if (mode === "signUp") return "Create account";
  return "Send reset link";
}

const styles = StyleSheet.create({
  hero: { paddingTop: 26, gap: 14, maxWidth: 620 },
  mark: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
    marginBottom: 12,
  },
  authCard: { marginTop: 30, gap: 16 },
  setupCard: {
    marginTop: 30,
    gap: 10,
    backgroundColor: "#211B13",
    borderColor: "#4D3C22",
  },
  modeSwitcher: {
    flexDirection: "row",
    gap: 6,
    padding: 4,
    borderRadius: 14,
    backgroundColor: colors.background,
  },
  modeButton: {
    flex: 1,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 11,
  },
  modeButtonActive: { backgroundColor: colors.accent },
  intro: { gap: 6 },
  field: { gap: 7 },
  input: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    color: colors.ink,
    paddingHorizontal: 15,
    fontSize: 16,
  },
  passwordShell: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  passwordInput: {
    flex: 1,
    minWidth: 0,
    height: 48,
    color: colors.ink,
    paddingLeft: 15,
    paddingRight: 8,
    fontSize: 16,
  },
  showButton: {
    minHeight: 48,
    minWidth: 62,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  rules: { gap: 3 },
  forgotLink: { alignSelf: "flex-end", paddingVertical: 2 },
  security: {
    gap: 8,
    marginTop: 16,
    backgroundColor: "#10291C",
    borderColor: "#245338",
  },
});
