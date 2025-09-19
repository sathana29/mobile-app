// mobile-tracker/app/dashboard.js
import React, { useEffect, useState, useRef } from "react";
import { View, Text, Button, Alert, StyleSheet, ActivityIndicator, ScrollView } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { collection, query, where, onSnapshot, doc, getDocs, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../constants/firebase";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import MapView, { Marker } from "react-native-maps";

export default function Dashboard() {
  const [, setEmpId] = useState(null);
  const [canonicalEmpId, setCanonicalEmpId] = useState(null);
  const [empDetails, setEmpDetails] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [projects, setProjects] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);

  const unsubAssignments = useRef(null);
  const unsubLocation = useRef(null);
  const router = useRouter();

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const storedId = await AsyncStorage.getItem("EMP_ID");
        if (!storedId) {
          router.replace("/");
          return;
        }
        setEmpId(storedId);

        // -------------------------
        // Fetch employee details
        // -------------------------
        const empQ = query(collection(db, "employees"), where("empid", "==", storedId));
        const empSnap = await getDocs(empQ);
        if (empSnap.empty) {
          Alert.alert("Not found", "Employee record not found in Firestore.");
          router.replace("/");
          return;
        }
        const empDoc = empSnap.docs[0];
        setEmpDetails(empDoc.data());
        setCanonicalEmpId(empDoc.data().empid);

        // -------------------------
        // Fetch all projects
        // -------------------------
        const projectSnap = await getDocs(collection(db, "projects"));
        if (mounted) setProjects(projectSnap.docs.map(d => ({ id: d.id, ...d.data() })));

        // -------------------------
        // Fetch all employees
        // -------------------------
        const employeeSnap = await getDocs(collection(db, "employees"));
        if (mounted) setEmployees(employeeSnap.docs.map(d => ({ id: d.id, ...d.data() })));

        // -------------------------
        // Listen to assignments for this employee
        // -------------------------
        const assignQ = query(collection(db, "assignments"), where("employeeId", "==", empDoc.data().empid));
        unsubAssignments.current = onSnapshot(assignQ, (snap) => {
          const rows = snap.docs.map(d => {
            const data = d.data();
            const project = projects.find(p => p.id === data.projectId) || { projectName: "(deleted)" };
            const employee = employees.find(e => e.id === data.employeeId) || { empname: "(deleted)" };
            return {
              id: d.id,
              projectName: project.projectName,
              employeeName: employee.empname,
              role: data.role,
              assignedAt: data.createdAt
            };
          });
          if (mounted) setAssignments(rows);
          setLoading(false);
        });

        // -------------------------
        // Listen to live location
        // -------------------------
        unsubLocation.current = onSnapshot(doc(db, "locations", empDoc.data().empid), (snap) => {
          if (snap.exists()) setCurrentLocation(snap.data());
          else setCurrentLocation(null);
        });

      } catch (e) {
        console.error("init error", e);
        Alert.alert("Error", "Failed to load dashboard");
        router.replace("/");
      }
    })();

    return () => {
      mounted = false;
      if (unsubAssignments.current) unsubAssignments.current();
      if (unsubLocation.current) unsubLocation.current();
    };
  }, [router, projects, employees]);

  // -------------------------
  // Live location tracking
  // -------------------------
  useEffect(() => {
    let subscription = null;
    if (isLive && canonicalEmpId) {
      (async () => {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Permission Denied", "Location permission is required.");
          setIsLive(false);
          return;
        }

        subscription = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 2 },
          async (loc) => {
            const { latitude, longitude } = loc.coords;
            setCurrentLocation({ lat: latitude, lng: longitude });

            try {
              await setDoc(
                doc(db, "locations", canonicalEmpId),
                { lat: latitude, lng: longitude, active: true, timestamp: serverTimestamp() },
                { merge: true }
              );
            } catch (e) {
              console.error("Failed to update location", e);
            }
          }
        );
      })();
    }

    return () => {
      if (subscription) subscription.remove();
    };
  }, [isLive, canonicalEmpId]);

  const handleLogout = async () => {
    await AsyncStorage.removeItem("EMP_ID");
    router.replace("/");
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" /></View>;

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerText}>{empDetails?.empname ?? "(Unknown)"} — {canonicalEmpId}</Text>
        <Button title="Logout" onPress={handleLogout} />
      </View>

      {/* Employee Info */}
      <View style={styles.card}>
        <Text style={{ fontWeight: "700" }}>{empDetails?.empname}</Text>
        <Text>ID: {empDetails?.empid}</Text>
        <Text>Phone: {empDetails?.emphone}</Text>
        <Text>Address: {empDetails?.empaddress}</Text>
      </View>

      {/* Live Map */}
      {currentLocation && (
        <View style={styles.mapContainer}>
          <MapView
            style={styles.map}
            region={{
              latitude: currentLocation.lat,
              longitude: currentLocation.lng,
              latitudeDelta: 0.005,
              longitudeDelta: 0.005,
            }}
          >
            <Marker
              coordinate={{
                latitude: currentLocation.lat,
                longitude: currentLocation.lng,
              }}
              title="Your Location"
            />
          </MapView>
        </View>
      )}

      {/* Live Toggle */}
      <View style={styles.liveRow}>
        <Button title={isLive ? "Stop Live" : "Start Live"} onPress={() => setIsLive(!isLive)} />
        <Text style={{ marginLeft: 12 }}>{isLive ? "Live ON" : "Live OFF"}</Text>
      </View>

      {/* Assigned Projects Card */}
      <Text style={styles.sectionTitle}>Assigned Projects</Text>
      {assignments.length === 0 ? (
        <Text></Text>
      ) : (
        assignments.map((item) => (
          <View style={styles.card} key={item.id}>
            <Text style={styles.projectName}>Project: {item.projectName}</Text>
            <Text>Employee: {item.employeeName}</Text>
            <Text>Role: {item.role}</Text>
            <Text>
              Assigned At: {item.assignedAt?.toDate ? item.assignedAt.toDate().toLocaleString() : "n/a"}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#f8f9fa" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  headerText: { fontSize: 18, fontWeight: "600" },
  liveRow: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: "600", marginVertical: 8 },
  card: { padding: 12, borderWidth: 1, borderColor: "#eee", borderRadius: 8, marginBottom: 8, backgroundColor: "#fff" },
  projectName: { fontWeight: "700", fontSize: 16 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  mapContainer: { height: 250, marginBottom: 12, borderRadius: 8, overflow: "hidden" },
  map: { flex: 1 },
});
