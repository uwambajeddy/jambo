// Compile-time test (M2a acceptance: "a mistyped route fails the type check").
// `npm run typecheck` fails if a valid route stops type-checking, or if a mistyped one starts to.
import type { Href } from 'expo-router';

export const validRoutes: Href[] = ['/', '/bible', '/search', '/saved', '/read/GEN/1'];

// @ts-expect-error: "/reed" is not a route
export const mistyped: Href = '/reed/GEN/1';

// @ts-expect-error: "/settings" does not exist yet
export const missing: Href = '/settings';
