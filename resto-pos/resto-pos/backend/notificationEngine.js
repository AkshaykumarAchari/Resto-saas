// ===========================================================================
// 🔔 NOTIFICATION ENGINE — single source of truth for the admin dashboard bell
// Mirrors the style of inventoryEngine.js / rewardsEngine.js already in the
// project: plain functions that take `db` (Firestore) and, where needed,
// `io` (Socket.io server) as arguments.
// ===========================================================================

const COLLECTION = "notifications";
const { fail, requireCapability, identifier } = require('./security');

// Shared record construction permits atomic order/notification commits.
function notificationRecord(restaurantId, payload, createdAt = new Date().toISOString()) {
  return {
    restaurantId,
    type: payload.type || "system",
    title: payload.title || "Notification",
    message: payload.message || "",
    link: payload.link || null,     // maps to AdminApp's `activeView` string
    meta: payload.meta || {},
    read: false,
    createdAt,
  };

}

/**
 * Create a notification doc + push it live over the restaurant's socket room.
 * Call this from wherever a "thing worth notifying the admin about" happens:
 * new order, waiter call, cash payment request, helper request, low stock, etc.
 *
 * @param {FirebaseFirestore.Firestore} db
 * @param {import("socket.io").Server} io
 * @param {string} restaurantId
 * @param {{type:string, title:string, message:string, link?:string, meta?:object}} payload
 */
async function createNotification(db, io, restaurantId, payload) {
  const restId = String(restaurantId ?? "").trim();
  if (!restId) return null;

  const doc = notificationRecord(restId, payload);

  const docRef = await db.collection(COLLECTION).add(doc);
  const withId = { id: docRef.id, ...doc };

  // Push live to every connected admin/staff client in this restaurant's room
  if (io) {
    io.to(`restaurant:${restId}`).emit("new_notification", withId);
  }

  return withId;
}

/**
 * Fetch the most recent notifications for a restaurant, newest first.
 * Sorting is done in-memory (same trick used elsewhere in server.js) to
 * avoid needing a Firestore composite index.
 */
async function getNotifications(db, restaurantId, limit = 30) {
  const restId = String(restaurantId ?? "").trim();
  if (!restId) return [];

  const query = db.collection(COLLECTION).where("restaurantId", "==", restId);
  const notifications = [];
  let cursor;
  while (notifications.length < 200) {
    const size = 200 - notifications.length;
    const snapshot = await (cursor ? query.startAfter(cursor) : query).limit(size).get();
    for (const doc of snapshot.docs) {
      const { deletedAt, readBy, readAt, ...notice } = doc.data();
      if (!deletedAt) notifications.push({ ...notice, id: doc.id });
    }
    if (snapshot.size < size) break;
    cursor = snapshot.docs[snapshot.size - 1];
  }

  notifications.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return notifications.slice(0, limit);
}

async function getUnreadCount(db, restaurantId) {
  const restId = String(restaurantId ?? "").trim();
  if (!restId) return 0;

  const snapshot = await db
    .collection(COLLECTION)
    .where("restaurantId", "==", restId)
    .where("read", "==", false)
    .get();

  return snapshot.size;
}

async function updateNotifications(db, security, actor, operation, params) {
  await db.runTransaction(async tx => {
    const current = await security.revalidate(tx, actor);
    if (current.kind !== 'staff' || current.userId !== actor.userId || current.membershipId !== actor.membershipId ||
        current.restaurantId !== actor.restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
    requireCapability(current, 'notification.manage');
    const collection = db.collection(COLLECTION), timestamp = new Date().toISOString();
    let docs;
    if (operation === 'read-all') {
      if (params.restId !== current.restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
      docs = (await tx.get(collection.where('restaurantId', '==', current.restaurantId).where('read', '==', false))).docs;
    } else {
      const doc = await tx.get(collection.doc(identifier(params.id)));
      if (doc.data()?.restaurantId !== current.restaurantId) fail(403, 'FORBIDDEN', 'Access denied');
      docs = [doc];
    }
    for (const doc of docs) {
      const notice = doc.data();
      if (notice.deletedAt) continue;
      if (operation === 'delete') {
        tx.update(doc.ref, { read: true, deletedAt: timestamp, deletedBy: current.userId });
      } else if (!notice.read) {
        tx.update(doc.ref, { read: true, readAt: timestamp, readBy: current.userId });
      }
    }
  });
}

module.exports = {
  notificationRecord,
  createNotification,
  getNotifications,
  getUnreadCount,
  updateNotifications,
};
