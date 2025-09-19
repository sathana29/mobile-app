// mobile-tracker/app/index.js
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Button,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../constants/firebase"; // Firebase config
import { useRouter } from "expo-router";

export default function LoginScreen() {
  const [empId, setEmpId] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async () => {
    if (!empId.trim() || !code.trim()) {
      Alert.alert("Missing fields", "Please enter Employee ID and Code.");
      return;
    }

    setLoading(true);

    try {
      // Query Firestore by empid field
      const employeesCol = collection(db, "employees");
      const q = query(employeesCol, where("empid", "==", empId.trim()));
      const querySnap = await getDocs(q);

      if (querySnap.empty) {
        Alert.alert("Not found", "Employee ID not found.");
        setLoading(false);
        return;
      }

      const employeeDoc = querySnap.docs[0]; // first match
      const data = employeeDoc.data();

      if (String(data.loginCode) !== String(code).trim()) {
        Alert.alert("Invalid code", "The code you entered is incorrect.");
        setLoading(false);
        return;
      }

      // Store empId locally
      await AsyncStorage.setItem("EMP_ID", empId.trim());
      await AsyncStorage.setItem("EMP_DOC_ID", employeeDoc.id);

      // Navigate to dashboard
      router.replace("/dashboard");
    } catch (err) {
      console.error("Login error", err);
      Alert.alert("Error", "Something went wrong. Check console.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.container}
    >
      <Text style={styles.title}>Employee Login</Text>

      <TextInput
        value={empId}
        onChangeText={setEmpId}
        placeholder="Employee ID"
        style={styles.input}
        autoCapitalize="none"
      />

      <TextInput
        value={code}
        onChangeText={setCode}
        placeholder="Login Code"
        style={styles.input}
        keyboardType="numeric"
      />

      <View style={styles.button}>
        {loading ? (
          <ActivityIndicator size="large" color="#007bff" />
        ) : (
          <Button title="Login" onPress={handleLogin} />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, justifyContent: "center" },
  title: {
    fontSize: 24,
    fontWeight: "600",
    marginBottom: 20,
    textAlign: "center",
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: "#ddd",
    padding: 12,
    borderRadius: 8,
    marginBottom: 15,
  },
  button: { marginTop: 10 },
});
