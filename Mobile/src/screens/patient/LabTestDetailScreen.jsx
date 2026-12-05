import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { BadgeCheck, Clock, Droplet, FlaskConical, Home, MapPin, Star, Utensils } from "lucide-react-native";
import { AppText, Badge, Button, Card, EmptyState, ErrorState, LoadingState, ScreenHeader, SectionTitle } from "@/components/ui";
import { coordsQuery, useLocation } from "@/context/LocationContext";
import { useAuth } from "@/context/useAuth";
import { useApi } from "@/hooks/useApi";
import { fonts, gradients, palette } from "@/theme";
import { distanceLabel, rupees, titleCase } from "@/utils/format";

const LabTestDetailScreen = () => {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const { location } = useLocation();
  const { data, error, loading, reload } = useApi(`/lab-tests/${id}?${coordsQuery(location)}`, { auth: false });
  const test = data?.test;

  if (loading) return <View style={styles.flex}><ScreenHeader title="Lab test" gradient={gradients.violet} /><LoadingState rows={3} /></View>;
  if (error || !test) return <View style={styles.flex}><ScreenHeader title="Lab test" gradient={gradients.violet} /><ErrorState message={error} onRetry={reload} /></View>;

  const book = (option) => {
    if (!user) {
      Alert.alert("Sign in to book", "Sign in or create a free account to book a lab test.", [
        { text: "Not now", style: "cancel" },
        { text: "Sign in", onPress: () => router.push("/login") },
      ]);
      return;
    }
    router.push(`/patient/lab-book?testId=${test._id}&labId=${option.lab._id}`);
  };

  return (
    <View style={styles.flex}>
      <ScreenHeader title={test.name} subtitle={titleCase(test.category)} gradient={gradients.violet} />
      <ScrollView contentContainerStyle={styles.content}>
        <Card index={0}>
          <View style={styles.badges}>
            {test.isPackage ? <Badge label="Health package" tone="info" /> : null}
            {test.fastingRequired ? <Badge label={`Fasting ${test.fastingHours ? `${test.fastingHours} h` : "needed"}`} tone="warning" icon={Utensils} /> : <Badge label="No fasting" tone="success" />}
          </View>
          {test.description ? <AppText variant="body" color={palette.slate[700]}>{test.description}</AppText> : null}
          <View style={styles.row}><Droplet size={15} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[600]}>Sample: {titleCase(test.sampleType)}</AppText></View>
          {test.reportTimeHours ? <View style={styles.row}><Clock size={15} color={palette.slate[400]} /><AppText variant="small" color={palette.slate[600]}>Report in about {test.reportTimeHours} hours</AppText></View> : null}
          {test.preparation ? <AppText variant="small" color={palette.amber[900]}>Preparation: {test.preparation}</AppText> : null}
        </Card>

        {test.includes?.length ? (
          <Card index={1}>
            <SectionTitle>Includes {test.includes.length} tests</SectionTitle>
            {test.includes.map((item) => (
              <View key={String(item._id)} style={styles.row}><FlaskConical size={14} color={palette.violet[600]} /><AppText variant="small">{item.name}</AppText></View>
            ))}
          </Card>
        ) : null}

        <SectionTitle>Choose a lab</SectionTitle>
        {data.available === false || !data.labs?.length ? (
          <EmptyState icon={FlaskConical} title="No lab offers this test nearby" message={location ? "Try another test or location." : "Set your location to see labs near you."} gradient={gradients.violet} />
        ) : data.labs.map((option, index) => (
          <Card key={String(option.offeringId)} index={index + 2}>
            <View style={styles.between}>
              <View style={styles.flex}>
                <View style={styles.row}>
                  <AppText variant="bodyStrong" numberOfLines={1} style={styles.shrink}>{option.lab.labName}</AppText>
                  {option.lab.isNabl ? <BadgeCheck size={16} color={palette.emerald[600]} /> : null}
                </View>
                <AppText variant="caption" color={palette.slate[500]} numberOfLines={1}>{[option.lab.labAddress, option.lab.city].filter(Boolean).join(", ")}</AppText>
              </View>
              <View style={styles.priceBox}>
                <AppText style={styles.price}>{rupees(option.price)}</AppText>
                {option.mrp ? <AppText style={styles.mrp}>{rupees(option.mrp)}</AppText> : null}
              </View>
            </View>
            <View style={styles.badges}>
              {option.lab.isNabl ? <Badge label="NABL" tone="success" /> : null}
              {option.lab.reviews ? <Badge label={`${Number(option.lab.rating).toFixed(1)} ★ (${option.lab.reviews})`} tone="warning" icon={Star} /> : null}
              {option.homeCollection ? <Badge label="Home collection" tone="info" icon={Home} /> : <Badge label="Lab visit only" tone="neutral" />}
              {option.distance != null ? <Badge label={distanceLabel(option.distance)} tone="neutral" icon={MapPin} /> : null}
              {option.reportTimeHours ? <Badge label={`${option.reportTimeHours}h report`} tone="neutral" icon={Clock} /> : null}
            </View>
            <Button title="Book at this lab" size="sm" gradient={gradients.violet} onPress={() => book(option)} />
          </Card>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  between: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  priceBox: { alignItems: "flex-end" },
  price: { fontFamily: fonts.extrabold, fontSize: 18, color: palette.slate[900] },
  mrp: { fontFamily: fonts.medium, fontSize: 12, color: palette.slate[400], textDecorationLine: "line-through" },
});

export default LabTestDetailScreen;
