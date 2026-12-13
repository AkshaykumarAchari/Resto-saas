// inventoryEngine.js
const admin = require("firebase-admin");

// ─── 1. UNIVERSAL UNIT CONVERSION MATRIX ──────────────────────────────────
// Prevents math errors if a chef types "100g" but inventory is in "kg"
function parseIngredientWeight(weightStr) {
  if (!weightStr) return null;
  const match = String(weightStr).toLowerCase().match(/([\d.]+)\s*([a-z]+)/);
  if (!match) return null;
  return { value: parseFloat(match[1]), unit: match[2].trim() };
}

function normalizeToInventoryUnit(recipeValue, recipeUnit, invUnit) {
  const rU = recipeUnit.toLowerCase();
  const iU = invUnit.toLowerCase();

  if (rU === iU) return recipeValue; // Same unit
  
  // Weight Conversions
  if ((rU === 'g' || rU === 'gm') && (iU === 'kg' || iU === 'kgs')) return recipeValue / 1000;
  if ((rU === 'kg' || rU === 'kgs') && (iU === 'g' || iU === 'gm')) return recipeValue * 1000;
  
  // Volume Conversions
  if (rU === 'ml' && (iU === 'l' || iU === 'liters')) return recipeValue / 1000;
  if ((rU === 'l' || rU === 'liters') && iU === 'ml') return recipeValue * 1000;

  // If unknown conversion, return 0 to prevent data corruption
  console.warn(`[Inventory Engine] Missing conversion matrix for ${rU} to ${iU}`);
  return 0; 
}

// ─── 2. ATOMIC ORDER DEDUCTION (Concurrency Safe) ─────────────────────────
async function deductInventoryForOrder(db, orderData) {
  try {
    const restId = orderData.restaurantId;
    if (!orderData.items || orderData.items.length === 0) return;

    const batch = db.batch();
    const inventoryRef = db.collection('inventory');
    const logsRef = db.collection('inventoryLogs');
    const menuRef = db.collection('menuItems');

    // We process deductions using a map to group identical ingredients across multiple dishes in one order
    const deductionsMap = {}; 

    for (const orderItem of orderData.items) {
      // 1. Fetch the original menu item to get its exact recipe/ingredients
      const menuSnap = await menuRef.where('restaurantId', '==', restId).where('name', '==', orderItem.name).limit(1).get();
      if (menuSnap.empty) continue;

      const menuItemData = menuSnap.docs[0].data();
      if (!menuItemData.ingredients || !Array.isArray(menuItemData.ingredients)) continue;

      const orderQty = Number(orderItem.quantity) || 1;

      // 2. Loop through recipe and multiply by order quantity
      for (const ingredient of menuItemData.ingredients) {
        const parsed = parseIngredientWeight(ingredient.weight);
        if (!parsed) continue;

        const totalRecipeValueRequired = parsed.value * orderQty;
        const ingNameRaw = String(ingredient.name).trim().toLowerCase();

        if (!deductionsMap[ingNameRaw]) {
          deductionsMap[ingNameRaw] = { recipeValue: 0, recipeUnit: parsed.unit, rawName: ingredient.name };
        }
        deductionsMap[ingNameRaw].recipeValue += totalRecipeValueRequired;
      }
    }

    // 3. Find matching inventory items and Queue Atomic Batched Writes
    for (const [ingNameRaw, data] of Object.entries(deductionsMap)) {
      const invSnap = await inventoryRef.where('restaurantId', '==', restId).get();
      
      // Look for the ingredient in inventory (case insensitive)
      let targetInvDoc = null;
      invSnap.forEach(doc => {
        if (String(doc.data().name).trim().toLowerCase() === ingNameRaw) targetInvDoc = doc;
      });

      if (targetInvDoc) {
        const invData = targetInvDoc.data();
        const deductAmount = normalizeToInventoryUnit(data.recipeValue, data.recipeUnit, invData.unit);
        
        if (deductAmount > 0) {
          // 🚀 ATOMIC DECREMENT: Prevents race conditions!
          batch.update(targetInvDoc.ref, {
            currentStock: admin.firestore.FieldValue.increment(-deductAmount)
          });

          // Queue the Auditing Log
          const newLogRef = logsRef.doc();
          batch.set(newLogRef, {
            restaurantId: restId,
            itemId: targetInvDoc.id,
            itemName: invData.name,
            unit: invData.unit,
            type: "USAGE", // 🚀 Outward flag
            quantity: deductAmount,
            unitCost: invData.unitCost || 0,
            duration: 0,
            date: new Date().toISOString(),
            orderId: orderData._id || orderData.orderNumber || "POS_ORDER"
          });
        }
      }
    }

    // 4. Commit all mathematical changes to Firestore simultaneously
    await batch.commit();
    console.log(`[Inventory Engine] Successfully deducted inventory for Order ${orderData.orderNumber || orderData._id}`);

  } catch (error) {
    console.error("[Inventory Engine] Failed to deduct inventory:", error);
  }
}

// ─── 3. HIGH-PERFORMANCE GRAPH AGGREGATOR ─────────────────────────────────
async function getTopUsedAnalytics(db, restId, period) {
  const now = new Date();
  let startBound = new Date(now);

  if (period === 'Today') {
    startBound.setHours(0, 0, 0, 0);
  } else if (period === 'Week') {
    startBound.setDate(now.getDate() - now.getDay());
    startBound.setHours(0, 0, 0, 0);
  } else {
    startBound = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  // Fetch only USAGE logs for this timeframe
  const logsSnap = await db.collection("inventoryLogs")
    .where("restaurantId", "==", restId)
    .where("type", "==", "USAGE")
    .get();

  const usageMap = {};
  const timelineData = [];

  logsSnap.forEach(doc => {
    const data = doc.data();
    const logDate = new Date(data.date);
    if (logDate >= startBound) {
      const name = data.itemName;
      if (!usageMap[name]) usageMap[name] = { total: 0, unit: data.unit };
      usageMap[name].total += Number(data.quantity) || 0;
      
      timelineData.push({ name, qty: Number(data.quantity) || 0, date: logDate, unit: data.unit });
    }
  });

  // Sort to find the Top 5 Most Depleted Ingredients
  const top5 = Object.entries(usageMap)
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 5)
    .map(entry => entry[0]); // Just an array of the top 5 names

  // Format the response securely for the Frontend UI SVG Builder
  return {
    topIngredients: top5,
    timelineData: timelineData.filter(d => top5.includes(d.name)) // Strip out everything except top 5
  };
}

module.exports = { deductInventoryForOrder, getTopUsedAnalytics };