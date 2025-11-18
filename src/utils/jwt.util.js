/**
 * jwt.util.js - minimal shim for mqtt.service and other helpers.
 * Exports onAuthorizePublish(user, callback) style used by MQTT auth.
 * If your monolith had more functions, add them here as needed.
 */
export function onAuthorizePublish(client, packet, callback) {
  // Very simple allow-all stub for development.
  // In production replace with JWT verification using jsonwebtoken and your secret.
  try {
    // attach a dummy user object if needed
    client.user = { id: client.id || null };
    return callback(null, true);
  } catch (err) {
    return callback(err, false);
  }
}
export default { onAuthorizePublish };
