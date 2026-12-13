const admin = require('firebase-admin');
const path = require('path');
const serviceAccount = require(path.join(__dirname, '../firebase-service-account.json'));

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

const db = admin.firestore();
db.settings({ preferRest: true });

async function findBadMenuItems() {
  console.log("Searching for malformed menu items...\n");
  
  try {
    const snapshot = await db.collection('menuItems').get();
    
    const badItems = [];
    
    snapshot.forEach(doc => {
      const data = doc.data();
      
      const missingImage = !data.imageUrl || data.imageUrl.trim() === '' || data.imageUrl.includes('via.placeholder.com');
      const missingName = !data.name || data.name.trim() === '';
      const zeroPrice = data.price === "₹0" || data.price === "0" || data.price === 0;
      const unavailableUnnamed = data.inStock === false && missingName;
      
      if (missingImage || missingName || zeroPrice || unavailableUnnamed) {
        badItems.push({
          id: doc.id,
          restaurantId: data.restaurantId || 'UNKNOWN',
          name: data.name,
          imageUrl: data.imageUrl,
          price: data.price,
          inStock: data.inStock,
          createdAt: data.createdAt ? (data.createdAt.toDate ? data.createdAt.toDate() : data.createdAt) : 'UNKNOWN'
        });
      }
    });
    
    if (badItems.length === 0) {
      console.log("No malformed menu items found.");
      process.exit(0);
    }
    
    const byRestaurant = {};
    badItems.forEach(item => {
      if (!byRestaurant[item.restaurantId]) {
        byRestaurant[item.restaurantId] = [];
      }
      byRestaurant[item.restaurantId].push(item);
    });
    
    console.log(`Found ${badItems.length} bad items.\n`);
    
    for (const [restId, items] of Object.entries(byRestaurant)) {
      console.log(`--- Restaurant: ${restId} (${items.length} items) ---`);
      items.forEach(item => {
        console.log(`- ID: ${item.id}`);
        console.log(`  Name: ${item.name || '<MISSING>'}`);
        console.log(`  Price: ${item.price}`);
        console.log(`  Image: ${item.imageUrl || '<MISSING>'}`);
        console.log(`  InStock: ${item.inStock}`);
        console.log(`  Created: ${item.createdAt}\n`);
      });
    }
    
    process.exit(0);
  } catch (error) {
    console.error("Error finding bad menu items:", error);
    process.exit(1);
  }
}

findBadMenuItems();
