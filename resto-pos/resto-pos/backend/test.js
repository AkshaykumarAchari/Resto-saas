const admin = require("firebase-admin");
const key = require("./firebase-service-account.json");

console.log("🔍 Checking Key Details...");
console.log(`➡️ Project ID: ${key.project_id}`);
console.log(`➡️ Client Email: ${key.client_email}`);

admin.initializeApp({
  credential: admin.credential.cert(key),
  projectId: key.project_id
});

const db = admin.firestore();
db.settings({ preferRest: true });

async function runTest() {
  console.log("\n🚀 Attempting to break into the vault...");
  try {
    const docRef = db.collection("test-probe").doc("ping");
    await docRef.set({ 
      message: "Hello from the test script!",
      timestamp: new Date().toISOString()
    });
    console.log("✅ SUCCESS! The vault is open and writable.");
    console.log("If you see this, your key is perfect. The issue is in the main server.");
  } catch (error) {
    console.error("\n❌ MISSION FAILED - PERMISSION DENIED:");
    console.error(error.message);
  }
}

runTest();