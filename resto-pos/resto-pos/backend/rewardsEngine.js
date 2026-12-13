'use strict';
// ===========================================================================
// 🏦 REWARDS ENGINE — Loyalty Points & Promo Business Logic
// ===========================================================================
// Pure business-logic module. Zero Express / Socket.io dependencies.
//
// All DB-touching functions receive `db` as their first argument so:
//   (a) this module is independently testable with a mock db, and
//   (b) the pattern matches the existing inventoryEngine.js convention:
//         inventoryEngine.deductInventoryForOrder(db, formatted)
//
// CALL-ORDER CONTRACT (enforced by every call site in server.js):
//   settleTableLoyaltyEarning(db, ...)  MUST be called before
//   consumeTableRedemptions(db, ...)
//   because settleTableLoyaltyEarning reads the active redemption discount
//   to subtract it from the earn basis. Once consumeTableRedemptions runs,
//   those "Redeemed" docs are marked consumed and the discount reads as 0.
//
// FROZEN BEHAVIORS preserved from server.js (do not alter):
//   - getActiveTableDiscount filters on consumed === falsy (not absent)
//   - consumeTableRedemptions delegates to getActiveTableDiscount for IDs
//   - settleTableLoyaltyEarning writes pointsEarnedBasis as an audit field
//   - buildFifoQueue excludes expired batches silently (no deletion)
//   - isPromoExpiredServer uses scheduledDate as the expiry field
// ===========================================================================

/**
 * Calculate LP earned for a spend amount using tiered earn rules.
 * Matches HIGHEST applicable tier first (same tiered logic as before, now server-side).
 * Returns { points, rule } where rule is the first-matched tier snapshot.
 */
function calculatePointsEarned(spendAmount, earnRules) {
  if (!earnRules || !Array.isArray(earnRules) || earnRules.length === 0 || spendAmount <= 0) {
    return { points: 0, rule: null };
  }
  const sorted = [...earnRules].sort((a, b) => b.spend - a.spend);
  let totalPoints = 0;
  let remaining = spendAmount;
  let matchedRule = null;

  for (const rule of sorted) {
    if (remaining >= rule.spend) {
      const batches = Math.floor(remaining / rule.spend);
      totalPoints += batches * rule.points;
      remaining = remaining % rule.spend;
      if (!matchedRule) {
        matchedRule = {
          spend: rule.spend,
          points: rule.points,
          validityDays: rule.validity || 30
        };
      }
    }
  }
  return { points: totalPoints, rule: matchedRule };
}

/**
 * Calculate rupee discount for a given LP amount using tiered redeem rules.
 */
function calculateDiscountForPoints(pointsToRedeem, redeemRules) {
  if (!redeemRules || !Array.isArray(redeemRules) || redeemRules.length === 0 || pointsToRedeem <= 0) {
    return 0;
  }
  const sorted = [...redeemRules].sort((a, b) => b.points - a.points);
  let remaining = pointsToRedeem;
  let totalDiscount = 0;

  for (const rule of sorted) {
    if (remaining >= rule.points) {
      const batches = Math.floor(remaining / rule.points);
      totalDiscount += batches * rule.discount;
      remaining = remaining % rule.points;
    }
  }
  return totalDiscount;
}

/**
 * 🏦 TABLE DISCOUNT HELPER — single source of truth for any active
 * (unconsumed) LP redemption discount on a table. Read by BOTH the
 * customer menu and the staff dashboard so they never disagree.
 */
async function getActiveTableDiscount(db, restId, tableNumber) {
  const snapshot = await db.collection('orders')
    .where('restaurantId', '==', restId)
    .where('tableNumber', '==', String(tableNumber))
    .where('status', '==', 'Redeemed')
    .get();

  let discount = 0;
  let points = 0;
  const redemptionIds = [];
  // 🆕 NEW: per-redemption detail so the UI can show WHAT made up the discount
  // (promo vs LP). Purely additive — does not change discount/points/redemptionIds.
  const breakdown = [];

  snapshot.forEach(doc => {
    const d = doc.data();
    if (d.consumed) return; // already used in a completed payment
    const lineDiscount = Number(d.discountApplied) || 0;
    const linePoints = Number(d.pointsRedeemed) || 0;
    discount += lineDiscount;
    points += linePoints;
    redemptionIds.push(doc.id);

    if (d.promoCode) {
      breakdown.push({ type: 'promo', label: `Promo ${d.promoCode}`, discount: lineDiscount, points: 0 });
    } else if (linePoints > 0) {
      breakdown.push({ type: 'lp', label: `${linePoints} LP Redeemed`, discount: lineDiscount, points: linePoints });
    }
  });

  return { discount, points, redemptionIds, breakdown };
}

/**
 * 🏦 Marks a table's pending redemption(s) as consumed once payment
 * actually goes through, so the discount can't be reused on the table's
 * NEXT bill.
 */
async function consumeTableRedemptions(db, restId, tableNumber) {
  const { redemptionIds } = await getActiveTableDiscount(db, restId, tableNumber);
  if (redemptionIds.length === 0) return;
  const batch = db.batch();
  redemptionIds.forEach(id => {
    batch.update(db.collection('orders').doc(id), { consumed: true });
  });
  await batch.commit();
}

/**
 * 🏦 LOYALTY LEDGER v2 — SETTLEMENT-TIME EARNING
 * Called once per table settlement, at the moment payment is confirmed —
 * BEFORE the redemption discount is marked consumed. Combines every order
 * being paid off in this settlement, subtracts the still-active redemption
 * discount, and earns LP on that pre-tax basis. The result is written onto
 * ONE "carrier" order (the last one in orderIds) so the existing FIFO/balance
 * logic — which just sums pointsEarned off order docs — keeps working as-is.
 */
async function settleTableLoyaltyEarning(db, restId, tableNumber, orderIds) {
  try {
    if (!Array.isArray(orderIds) || orderIds.length === 0) return;

    const orderDocs = await Promise.all(
      orderIds.map(id => db.collection('orders').doc(id).get())
    );

    let rawSubtotal = 0;
    let cleanPhone = "";
    orderDocs.forEach(doc => {
      if (!doc.exists) return;
      const d = doc.data();
      rawSubtotal += Number(d.totalAmount) || 0;
      if (!cleanPhone && d.customerPhone) cleanPhone = String(d.customerPhone).trim();
    });

    if (!cleanPhone || rawSubtotal <= 0) return; // no customer to credit, or nothing to earn on

    // Read the still-active redemption discount — caller MUST call this
    // before consumeTableRedemptions(), or this will always read 0.
    const { discount } = await getActiveTableDiscount(db, restId, tableNumber);
    const basis = Math.max(0, rawSubtotal - (Number(discount) || 0));
    if (basis <= 0) return;

    const loyDoc = await db.collection('marketing').doc(`${restId}_loyalty`).get();
    if (!loyDoc.exists) return;
    const earnRules = loyDoc.data().earnRules || [];

    const { points, rule } = calculatePointsEarned(basis, earnRules);
    if (points <= 0 || !rule) return;

    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + rule.validityDays);

    const carrierOrderId = orderIds[orderIds.length - 1];
    await db.collection('orders').doc(carrierOrderId).update({
      pointsEarned: points,
      pointsEarnedRuleSnapshot: rule,
      pointsExpireAt: expiryDate.toISOString(),
      pointsEarnedBasis: basis, // audit trail — what amount this was calculated on
    });

    console.log(`🏦 Settlement earn: Table ${tableNumber} (${cleanPhone}) earned ${points} LP on ₹${basis} basis → carrier order ${carrierOrderId}`);
  } catch (err) {
    // Non-blocking: payment confirmation MUST succeed even if earning calc fails
    console.error("SETTLEMENT LOYALTY EARN ERROR (non-blocking):", err.message);
  }
}

/**
 * Build a FIFO queue of non-expired point batches for a customer.
 * Returns array of { orderId, available, expireAtTimestamp } sorted by expiry ascending (soonest first).
 * This is the core of the ledger — used by both redeem-preview and order creation.
 */
async function buildFifoQueue(db, restId, phone) {
  const snapshot = await db.collection('orders')
    .where('restaurantId', '==', restId)
    .where('customerPhone', '==', phone)
    .get();

  const now = Date.now();
  const queue = [];

  snapshot.forEach(doc => {
    const d = doc.data();
    const earned = Number(d.pointsEarned) || 0;
    if (earned <= 0) return; // Skip redemption-only orders and pre-ledger orders

    const redeemedFromThis = Number(d.pointsRedeemedFromThis) || 0;
    const available = earned - redeemedFromThis;
    if (available <= 0) return; // Fully consumed

    const expireAt = d.pointsExpireAt ? new Date(d.pointsExpireAt).getTime() : Infinity;
    if (expireAt <= now) return; // Expired — simply excluded, no deletion needed

    queue.push({ orderId: doc.id, available, expireAt });
  });

  queue.sort((a, b) => a.expireAt - b.expireAt); // FIFO: soonest-to-expire first
  return queue;
}

/**
 * 🎟️ PROMO CODE HELPER — mirrors the client isExpired() check server-side.
 * promos use scheduledDate as an expiry datetime string.
 */
function isPromoExpiredServer(promo) {
  if (!promo || !promo.scheduledDate) return false;
  return new Date() > new Date(promo.scheduledDate);
}

module.exports = {
  calculatePointsEarned,
  calculateDiscountForPoints,
  getActiveTableDiscount,
  consumeTableRedemptions,
  settleTableLoyaltyEarning,
  buildFifoQueue,
  isPromoExpiredServer,
};
