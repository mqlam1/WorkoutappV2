import React, { useState } from "react";
import { Text, StyleSheet, ScrollView, TextInput } from "react-native";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useAuth } from "@/hooks/useAuth";
import { syncAll } from "@/lib/sync";
import { colors, radius, spacing, typography } from "@/theme";

export default function SettingsScreen() {
  const { user, loading, signIn, signUp, signOut, isSupabaseConfigured } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleAuth = async (mode: "signIn" | "signUp") => {
    setAuthError(null);
    if (!email || !password) {
      setAuthError("Enter an email and password.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signIn") await signIn(email, password);
      else await signUp(email, password);
    } catch (err: any) {
      setAuthError(err?.message ?? "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const handleSync = async () => {
    setBusy(true);
    const result = await syncAll();
    setSyncMessage(result.message);
    setBusy(false);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {!isSupabaseConfigured && (
        <Card>
          <Text style={typography.heading}>Cloud sync not set up</Text>
          <Text style={styles.body}>
            Your workouts are saved on this device only right now. To sync between your phone and PC, create a free
            Supabase project and add its URL + anon key to a .env file — see supabase/README.md in the project for
            step-by-step instructions.
          </Text>
        </Card>
      )}

      {isSupabaseConfigured && !loading && (
        <Card style={{ gap: spacing.sm }}>
          {user ? (
            <>
              <Text style={typography.heading}>Signed in</Text>
              <Text style={styles.body}>{user.email}</Text>
              <Button title={busy ? "Syncing..." : "Sync now"} onPress={handleSync} disabled={busy} />
              {syncMessage ? <Text style={styles.body}>{syncMessage}</Text> : null}
              <Button title="Sign out" variant="danger" onPress={signOut} />
            </>
          ) : (
            <>
              <Text style={typography.heading}>Sign in to sync</Text>
              <TextInput
                style={styles.input}
                placeholder="Email"
                placeholderTextColor={colors.placeholder}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor={colors.placeholder}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
              <Button title="Sign in" onPress={() => handleAuth("signIn")} disabled={busy} />
              <Button title="Create account" variant="secondary" onPress={() => handleAuth("signUp")} disabled={busy} />
              {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
            </>
          )}
        </Card>
      )}

      <Card>
        <Text style={typography.heading}>About</Text>
        <Text style={styles.body}>
          Lockdown Fit — follow a guided program, log your own workouts, or train with the Burpee Pacer and Shadow
          Boxing timer. Works on iPhone and in a web browser.
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  body: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  errorText: { color: colors.warning, fontSize: 13 },
  input: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    color: colors.text,
  },
});
