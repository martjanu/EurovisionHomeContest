import { router } from "expo-router";
import {
  ChevronRight,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Switch, View } from "react-native";

import { confirm } from "@/components/confirm";
import {
  AppText,
  Button,
  Chip,
  Row,
  Screen,
  SectionTitle,
  TextField,
} from "@/components/ui";
import {
  deleteAccount,
  resetDemo,
  setDemoAdmin,
  setLanguage,
  setName,
  signOut,
  useAppState,
} from "@/data/store";
import { useLanguage } from "@/hooks/use-language";
import { colors, spacing } from "@/theme";

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { me, backend } = useAppState();
  const language = useLanguage();
  const [name, setNameDraft] = useState(me?.name ?? "");

  if (!me) return null;

  function commitName() {
    const trimmed = name.trim();
    if (trimmed) setName(trimmed);
    else setNameDraft(me?.name ?? "");
  }

  return (
    <Screen>
      <SectionTitle>{t("profile.name")}</SectionTitle>
      <TextField
        value={name}
        onChangeText={setNameDraft}
        onBlur={commitName}
        onSubmitEditing={commitName}
        placeholder={t("profile.name")}
        maxLength={24}
        returnKeyType="done"
      />

      <SectionTitle>{t("profile.language")}</SectionTitle>
      <View style={styles.chips}>
        <Chip
          label="Lietuvių"
          selected={language === "lt"}
          onPress={() => setLanguage("lt")}
        />
        <Chip
          label="English"
          selected={language === "en"}
          onPress={() => setLanguage("en")}
        />
      </View>

      {me.isAdmin ? (
        <>
          <View style={styles.spacer} />
          <Row
            onPress={() => router.push("/admin")}
            borderColor={colors.primary}
            leading={<ShieldCheck size={20} color={colors.primary} />}
            trailing={<ChevronRight size={20} color={colors.textMuted} />}
          >
            <AppText>{t("admin.title")}</AppText>
          </Row>
        </>
      ) : null}

      <View style={styles.spacer} />
      {backend === "demo" ? (
        <>
          <Row
            trailing={
              <Switch
                value={me.isAdmin}
                onValueChange={setDemoAdmin}
                accessibilityLabel={t("profile.demoAdmin")}
                trackColor={{ true: colors.primary, false: colors.line }}
                thumbColor={colors.text}
              />
            }
          >
            <AppText>{t("profile.demoAdmin")}</AppText>
          </Row>
          <Button
            label={t("profile.resetDemo")}
            icon={RotateCcw}
            variant="outline"
            onPress={resetDemo}
          />
        </>
      ) : null}
      <Button
        label={t("profile.signOut")}
        icon={LogOut}
        variant="outline"
        onPress={signOut}
      />
      <Button
        label={t("profile.deleteAccount")}
        icon={Trash2}
        variant="danger"
        onPress={() =>
          confirm(
            t("profile.deleteConfirm"),
            t("profile.deleteAccount"),
            t("common.cancel"),
            deleteAccount,
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", gap: spacing.sm },
  spacer: { height: spacing.md },
});
