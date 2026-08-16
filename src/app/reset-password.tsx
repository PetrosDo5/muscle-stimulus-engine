import { router } from "expo-router";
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
  passwordRules,
} from "@/features/auth/validation";
import { useAuth } from "@/services/auth/auth-provider";

export default function ResetPasswordScreen() {
  const { passwordRecovery, session, updatePassword } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const rules = useMemo(() => passwordRules(password), [password]);
  const matches = password === confirmation;
  const canSubmit =
    passwordRecovery &&
    Boolean(session) &&
    isStrongPassword(password) &&
    matches &&
    !busy;

  async function savePassword() {
    if (!canSubmit) return;
    setBusy(true);
    setMessage("");
    try {
      await updatePassword(password);
      router.replace("/");
    } catch (error: unknown) {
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
        <AppText variant="display">Choose a new password.</AppText>
        <AppText color={colors.muted}>
          This secure link can only be used for a password recovery session.
        </AppText>
      </View>

      {!passwordRecovery || !session ? (
        <Card style={styles.card}>
          <AppText variant="heading">
            This reset link is no longer active
          </AppText>
          <AppText color={colors.muted}>
            It may have expired or already been used. Return to login and ask
            for a fresh link.
          </AppText>
          <Button
            label={session ? "Return to app" : "Back to login"}
            onPress={() => router.replace(session ? "/" : "/auth")}
          />
        </Card>
      ) : (
        <Card style={styles.card}>
          <View style={styles.field}>
            <AppText variant="caption">NEW PASSWORD</AppText>
            <View style={styles.passwordShell}>
              <TextInput
                autoCapitalize="none"
                autoComplete="new-password"
                onChangeText={setPassword}
                placeholder="Create a strong password"
                placeholderTextColor={colors.muted}
                secureTextEntry={!showPassword}
                style={styles.input}
                testID="reset-password"
                value={password}
              />
              <ShowButton
                show={showPassword}
                toggle={() => setShowPassword((value) => !value)}
              />
            </View>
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
          </View>

          <View style={styles.field}>
            <AppText variant="caption">CONFIRM NEW PASSWORD</AppText>
            <View style={styles.passwordShell}>
              <TextInput
                autoCapitalize="none"
                autoComplete="new-password"
                onChangeText={setConfirmation}
                onSubmitEditing={() => void savePassword()}
                placeholder="Repeat your new password"
                placeholderTextColor={colors.muted}
                returnKeyType="done"
                secureTextEntry={!showPassword}
                style={styles.input}
                testID="reset-password-confirmation"
                value={confirmation}
              />
              <ShowButton
                show={showPassword}
                toggle={() => setShowPassword((value) => !value)}
              />
            </View>
            {confirmation.length > 0 && !matches ? (
              <AppText variant="caption" color={colors.red}>
                Passwords do not match.
              </AppText>
            ) : null}
          </View>

          <Button
            disabled={!canSubmit}
            label={busy ? "Saving password…" : "Save new password"}
            onPress={() => void savePassword()}
            testID="reset-password-submit"
          />

          {message ? (
            <AppText variant="caption" color={colors.red}>
              {message}
            </AppText>
          ) : null}
        </Card>
      )}
    </Screen>
  );
}

function ShowButton({ show, toggle }: { show: boolean; toggle: () => void }) {
  return (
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
  );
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
  card: { marginTop: 30, gap: 18 },
  field: { gap: 7 },
  passwordShell: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  input: {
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
});
