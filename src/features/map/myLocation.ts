/**
 * spec whatsapp-mylocation M1: the admin's own position for the Map's "My location" (blue dot). Foreground only, read once
 * per tap, never watched, stored or sent. The only other place that reads the location is the polling-day tracker.
 */
import * as Location from 'expo-location';

export type MyLocation = { ok: true; lat: number; lng: number } | { ok: false; reason: 'denied' | 'error' };

/** Already allowed? (then the in-app explanation is skipped). */
export async function myLocationAllowed(): Promise<boolean> {
  try { return (await Location.getForegroundPermissionsAsync()).status === 'granted'; } catch { return false; }
}

/** Asks the phone once (after the in-app explanation) and reads the position once. */
export async function readMyLocation(): Promise<MyLocation> {
  try {
    const p = await Location.requestForegroundPermissionsAsync();
    if (p.status !== 'granted') return { ok: false, reason: 'denied' };
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { ok: true, lat: pos.coords.latitude, lng: pos.coords.longitude };
  } catch {
    return { ok: false, reason: 'error' };
  }
}
