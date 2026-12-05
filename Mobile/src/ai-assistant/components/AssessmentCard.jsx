import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import {
  AlertTriangle, BadgeCheck, ChevronDown, FlaskConical, GraduationCap, Leaf, MessageCircleQuestion, Phone, Pill, ShoppingCart, Stethoscope,
} from "lucide-react-native";
import { AppText, PressableScale } from "@/components/ui";
import { fonts, palette, radius } from "@/theme";
import { TRIAGE } from "../triage";

const LIKELIHOOD = { high: "Zyada sambhavna", medium: "Kuch sambhavna", low: "Kam sambhavna" };

// One part of the answer that opens and closes, so a long answer stays easy to scan.
const Section = ({ icon: Icon, title, count, tint = palette.indigo[600], bg = palette.indigo[50], open: initiallyOpen = false, children }) => {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={styles.section}>
      <PressableScale haptic="selection" scaleTo={0.98} onPress={() => setOpen((value) => !value)} style={styles.sectionHead} accessibilityLabel={title} accessibilityState={{ expanded: open }}>
        <View style={[styles.sectionIcon, { backgroundColor: bg }]}><Icon size={16} color={tint} /></View>
        <AppText variant="label" style={styles.flex}>{title}</AppText>
        {count > 0 ? <View style={styles.count}><AppText variant="caption" color={palette.slate[600]}>{count}</AppText></View> : null}
        <ChevronDown size={18} color={palette.slate[400]} style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }} />
      </PressableScale>
      {open ? <View style={styles.sectionBody}>{children}</View> : null}
    </View>
  );
};

const Bullets = ({ items, color = palette.indigo[400] }) => (
  <View style={styles.gap8}>
    {items.map((item) => (
      <View key={item} style={styles.bullet}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <AppText variant="small" color={palette.slate[700]} style={styles.flex}>{item}</AppText>
      </View>
    ))}
  </View>
);

const CallButton = ({ number, label, primary, color = palette.red[700] }) => (
  <PressableScale onPress={() => Linking.openURL(`tel:${number}`)} style={[styles.call, primary ? styles.callPrimary : { borderColor: color }]} accessibilityLabel={label}>
    <Phone size={15} color={primary ? palette.white : color} />
    <AppText style={[styles.callText, { color: primary ? palette.white : color }]}>{label}</AppText>
  </PressableScale>
);

// The verdict at the top of an answer: how urgent it is and what it most likely is.
const ResultSummary = ({ triage, conditions }) => {
  const [main, ...others] = conditions;
  const Icon = triage?.icon;
  return (
    <View style={styles.summary}>
      {triage ? (
        <View style={[styles.summaryBar, { backgroundColor: triage.bar }]}>
          <Icon size={20} color={triage.text} />
          <View style={styles.flex}>
            <AppText style={[styles.summaryTitle, { color: triage.text }]}>{triage.label}</AppText>
            <AppText variant="caption" color={triage.text}>{triage.hint}</AppText>
          </View>
        </View>
      ) : null}
      {main ? (
        <View style={styles.summaryBody}>
          <AppText variant="eyebrow" color={palette.slate[400]}>Sabse zyada milta hai</AppText>
          <View style={styles.mainRow}>
            <AppText variant="h3">{main.name}</AppText>
            {LIKELIHOOD[main.likelihood] ? <View style={styles.likely}><AppText variant="caption" color={palette.indigo[700]}>{LIKELIHOOD[main.likelihood]}</AppText></View> : null}
          </View>
          {main.why ? <AppText variant="small" color={palette.slate[500]}>{main.why}</AppText> : null}
          {others.length ? (
            <AppText variant="small" color={palette.slate[600]} style={styles.mt6}>
              <AppText variant="small" color={palette.slate[400]}>Ye bhi ho sakta hai: </AppText>{others.map((c) => c.name).join(", ")}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

// Everything the assistant worked out for one answer (same parts as the website's AssessmentCard).
const AssessmentCard = ({ assessment, showQuestions = true }) => {
  const router = useRouter();
  if (!assessment) return null;
  const triage = TRIAGE[assessment.triage];
  const {
    possibleConditions = [], tests = [], medicines = [], homeRemedies = [], warningSigns = [], doctors = [], learnedFrom = [],
    followUpQuestions = [], emergencyReasons = [], medicineInfo = [], interactionWarnings = [],
  } = assessment;
  const emergency = assessment.triage === "emergency";
  const final = assessment.stage === "assessment";

  return (
    <View style={styles.wrap}>
      {(final || emergency) && (triage || possibleConditions.length > 0) ? (
        <ResultSummary triage={triage} conditions={emergency ? [] : possibleConditions} />
      ) : null}

      {emergency ? (
        <View style={styles.calls}>
          <CallButton number="112" label="Call 112" primary />
          <CallButton number="108" label="Ambulance 108" />
          {emergencyReasons.includes("Thoughts of self-harm") ? <CallButton number="14416" label="Tele-MANAS 14416" color={palette.indigo[700]} /> : null}
        </View>
      ) : null}

      {interactionWarnings.length ? (
        <View style={styles.alert} accessibilityRole="alert">
          <View style={styles.row6}>
            <AlertTriangle size={16} color={palette.rose[600]} />
            <AppText variant="label" color={palette.red[800]}>Dawaon ka takraav — dhyan dein</AppText>
          </View>
          <Bullets items={interactionWarnings} color={palette.rose[500]} />
        </View>
      ) : null}

      {medicineInfo.length ? (
        <Section icon={Pill} title="Dawa ki jaankari" count={medicineInfo.length} open>
          <View style={styles.gap8}>
            {medicineInfo.map((m) => (
              <View key={m.name} style={styles.item}>
                <AppText variant="label">{m.name} <AppText variant="small" color={palette.slate[500]}>· {m.composition}</AppText></AppText>
                {m.uses ? <AppText variant="small"><AppText variant="small" color={palette.slate[500]}>Kis kaam aati hai: </AppText>{m.uses}</AppText> : null}
                {m.sideEffects?.length ? <AppText variant="small"><AppText variant="small" color={palette.slate[500]}>Aam side effects: </AppText>{m.sideEffects.join(", ")}</AppText> : null}
                {m.seriousInteractions?.length ? <AppText variant="small" color={palette.red[800]}>Doctor ke bina saath na lein: {m.seriousInteractions.join(", ")}</AppText> : null}
                {m.cheapest?.length ? <AppText variant="caption" color={palette.emerald[700]} style={styles.mt4}>Isi salt ke saste brand: {m.cheapest.map((b) => `${b.name} ₹${b.price}`).join(" · ")}</AppText> : null}
              </View>
            ))}
          </View>
        </Section>
      ) : null}

      {showQuestions && followUpQuestions.length ? (
        <View style={styles.questions}>
          <View style={styles.row6}>
            <MessageCircleQuestion size={16} color={palette.indigo[600]} />
            <AppText variant="label">Ye bataiye</AppText>
          </View>
          {followUpQuestions.map((q, index) => (
            <AppText key={q} variant="small" color={palette.slate[700]}>
              <AppText variant="label" color={palette.indigo[600]}>{index + 1}. </AppText>{q}
            </AppText>
          ))}
        </View>
      ) : null}

      {homeRemedies.length ? (
        <Section icon={Leaf} title={emergency ? "Madad aane tak kya karein" : "Ghar par kya karein"} count={homeRemedies.length} tint={palette.emerald[700]} bg={palette.emerald[50]} open>
          <Bullets items={homeRemedies} color={palette.emerald[500]} />
        </Section>
      ) : null}

      {medicines.length ? (
        <Section icon={Pill} title="Dawaiyan" count={medicines.length} open>
          <View style={styles.gap8}>
            {medicines.map((m) => (
              <View key={m.name} style={styles.item}>
                <View style={styles.mainRow}>
                  <AppText variant="label">{m.name}</AppText>
                  {m.requiresPrescription ? <View style={styles.rx}><AppText variant="caption" color={palette.red[800]}>Doctor ki parchi zaroori</AppText></View> : null}
                </View>
                {m.dose ? <AppText variant="small"><AppText variant="small" color={palette.slate[500]}>Dose: </AppText>{m.dose}</AppText> : null}
                {m.howToTake ? <AppText variant="small"><AppText variant="small" color={palette.slate[500]}>Kaise lein: </AppText>{m.howToTake}</AppText> : null}
                {m.duration ? <AppText variant="small"><AppText variant="small" color={palette.slate[500]}>Kitne din: </AppText>{m.duration}</AppText> : null}
                {m.caution ? <View style={styles.caution}><AppText variant="caption" color={palette.amber[900]}>⚠️ {m.caution}</AppText></View> : null}
                {m.alternatives?.length ? <AppText variant="caption" color={palette.emerald[700]} style={styles.mt4}>Isi salt ke brand: {m.alternatives.map((b) => `${b.name} ₹${b.price}`).join(" · ")}</AppText> : null}
                {m.products?.length ? (
                  <View style={styles.chips}>
                    {m.products.map((p) => (
                      <PressableScale key={p.id} onPress={() => router.push(`/patient/medicine/${p.id}`)} style={styles.product} accessibilityLabel={`Buy ${p.name}`}>
                        <ShoppingCart size={13} color={palette.indigo[700]} />
                        <AppText variant="caption" color={palette.indigo[700]}>{p.name} · ₹{p.price}</AppText>
                      </PressableScale>
                    ))}
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        </Section>
      ) : null}

      {tests.length ? (
        <Section icon={FlaskConical} title="Kaunsi jaanch (test) karwayein" count={tests.length} tint={palette.blue[700]} bg={palette.blue[50]}>
          <View style={styles.gap8}>
            {tests.map((t) => (
              <View key={t.name}>
                <AppText variant="label">{t.name}</AppText>
                {t.why ? <AppText variant="caption" color={palette.slate[500]}>{t.why}</AppText> : null}
              </View>
            ))}
          </View>
          <PressableScale onPress={() => router.push("/patient/lab-tests")} style={styles.mt10} accessibilityLabel="Book a lab test at home">
            <AppText variant="label" color={palette.blue[700]}>Ghar baithe test book karein →</AppText>
          </PressableScale>
        </Section>
      ) : null}

      {warningSigns.length ? (
        <Section icon={AlertTriangle} title={emergency ? "Emergency numbers" : "Turant hospital jaayein agar"} count={warningSigns.length} tint={palette.red[700]} bg={palette.red[50]} open={emergency}>
          <Bullets items={warningSigns} color={palette.red[500]} />
        </Section>
      ) : null}

      {doctors.length ? (
        <Section icon={Stethoscope} title={`${assessment.specialist || "Doctor"} se online baat karein`} count={doctors.length} open>
          <View style={styles.gap8}>
            {doctors.map((d) => (
              <PressableScale key={d.id} onPress={() => router.push(`/patient/doctor/${d.id}`)} style={styles.doctor} accessibilityLabel={`Consult ${d.name}`}>
                <View style={styles.doctorInitial}><AppText variant="label" color={palette.indigo[700]}>{d.name.replace(/^Dr\.?\s*/i, "").charAt(0)}</AppText></View>
                <View style={styles.flex}>
                  <AppText variant="label" numberOfLines={1}>{d.name}</AppText>
                  <AppText variant="caption" color={palette.slate[500]}>{d.specialization} · ₹{d.fee}</AppText>
                </View>
              </PressableScale>
            ))}
          </View>
        </Section>
      ) : null}

      {learnedFrom.length ? (
        <View style={styles.learned}>
          <GraduationCap size={15} color={palette.violet[600]} />
          <AppText variant="caption" color="#4c1d95" style={styles.flex}>
            Health Saathi doctors ke anubhav se: {learnedFrom.map((l) => `${l.condition} (${l.cases} cases, ${l.doctors} doctors)`).join(", ")}
          </AppText>
        </View>
      ) : null}

      {final ? (
        <View style={styles.row6}>
          <BadgeCheck size={13} color={palette.slate[400]} />
          <AppText variant="caption" color={palette.slate[400]} style={styles.flex}>Ye AI ki salah hai, diagnosis nahi. Doctor ki salah sabse pehle.</AppText>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { marginTop: 12, gap: 10 },
  gap8: { gap: 8 },
  mt4: { marginTop: 4 },
  mt6: { marginTop: 6 },
  mt10: { marginTop: 10 },
  row6: { flexDirection: "row", alignItems: "center", gap: 6 },
  section: { borderRadius: radius.lg, borderWidth: 1, borderColor: palette.slate[200], backgroundColor: palette.white, overflow: "hidden" },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  sectionIcon: { width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  count: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full, backgroundColor: palette.slate[100] },
  sectionBody: { borderTopWidth: 1, borderTopColor: palette.slate[100], paddingHorizontal: 12, paddingVertical: 10 },
  bullet: { flexDirection: "row", gap: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  summary: { borderRadius: radius.lg, borderWidth: 1, borderColor: palette.slate[200], backgroundColor: palette.white, overflow: "hidden" },
  summaryBar: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  summaryTitle: { fontFamily: fonts.bold, fontSize: 14 },
  summaryBody: { paddingHorizontal: 12, paddingVertical: 10, gap: 2 },
  mainRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  likely: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full, backgroundColor: palette.indigo[50] },
  calls: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  call: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.full, borderWidth: 1, backgroundColor: palette.white },
  callPrimary: { backgroundColor: palette.red[600], borderColor: palette.red[600] },
  callText: { fontFamily: fonts.bold, fontSize: 13 },
  alert: { padding: 12, borderRadius: radius.lg, backgroundColor: palette.rose[50], borderWidth: 1, borderColor: palette.red[200], gap: 6 },
  item: { padding: 10, borderRadius: radius.md, backgroundColor: palette.slate[50], gap: 2 },
  questions: { padding: 12, borderRadius: radius.lg, backgroundColor: palette.indigo[50], borderWidth: 1, borderColor: palette.indigo[100], gap: 6 },
  rx: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full, backgroundColor: palette.red[50] },
  caution: { marginTop: 6, paddingHorizontal: 8, paddingVertical: 5, borderRadius: radius.sm, backgroundColor: palette.amber[50] },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
  product: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full, borderWidth: 1, borderColor: palette.indigo[200], backgroundColor: palette.white },
  doctor: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: palette.slate[200] },
  doctorInitial: { width: 36, height: 36, borderRadius: 18, backgroundColor: palette.indigo[100], alignItems: "center", justifyContent: "center" },
  learned: { flexDirection: "row", alignItems: "flex-start", gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: radius.md, backgroundColor: palette.violet[50] },
});

export default AssessmentCard;
