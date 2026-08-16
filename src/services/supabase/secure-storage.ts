import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { SupportedStorage } from "@supabase/supabase-js";

const CHUNK_SIZE = 1800;

function getWebStorage(): Storage | undefined {
  if (Platform.OS !== "web" || typeof window === "undefined") return undefined;
  return window.localStorage;
}

function isWebServer(): boolean {
  return Platform.OS === "web" && typeof window === "undefined";
}

function chunkKey(key: string, index: number): string {
  return `${key}.chunk.${index}`;
}

export const secureAuthStorage: SupportedStorage = {
  async getItem(key) {
    if (isWebServer()) return null;

    const webStorage = getWebStorage();
    if (webStorage) return webStorage.getItem(key);

    const chunkCountValue = await SecureStore.getItemAsync(`${key}.chunks`);
    if (!chunkCountValue) return SecureStore.getItemAsync(key);

    const chunkCount = Number(chunkCountValue);
    const chunks = await Promise.all(
      Array.from({ length: chunkCount }, (_, index) =>
        SecureStore.getItemAsync(chunkKey(key, index)),
      ),
    );
    return chunks.every((chunk) => chunk !== null) ? chunks.join("") : null;
  },
  async setItem(key, value) {
    if (isWebServer()) return;

    const webStorage = getWebStorage();
    if (webStorage) {
      webStorage.setItem(key, value);
      return;
    }

    await secureAuthStorage.removeItem(key);
    const chunks = Array.from(
      { length: Math.ceil(value.length / CHUNK_SIZE) },
      (_, index) => value.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE),
    );
    await Promise.all(
      chunks.map((chunk, index) =>
        SecureStore.setItemAsync(chunkKey(key, index), chunk),
      ),
    );
    await SecureStore.setItemAsync(`${key}.chunks`, `${chunks.length}`);
  },
  async removeItem(key) {
    if (isWebServer()) return;

    const webStorage = getWebStorage();
    if (webStorage) {
      webStorage.removeItem(key);
      return;
    }

    const chunkCountValue = await SecureStore.getItemAsync(`${key}.chunks`);
    const chunkCount = Number(chunkCountValue ?? 0);
    await Promise.all([
      SecureStore.deleteItemAsync(key),
      SecureStore.deleteItemAsync(`${key}.chunks`),
      ...Array.from({ length: chunkCount }, (_, index) =>
        SecureStore.deleteItemAsync(chunkKey(key, index)),
      ),
    ]);
  },
};
