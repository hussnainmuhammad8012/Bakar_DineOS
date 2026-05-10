/* eslint-disable */
import * as Router from 'expo-router';

export * from 'expo-router';

declare module 'expo-router' {
  export namespace ExpoRouter {
    export interface __routes<T extends string = string> extends Record<string, unknown> {
      StaticRoutes: `/` | `/(auth)` | `/(auth)/login` | `/(main)` | `/(main)/` | `/(main)/orders` | `/(main)/reports` | `/(main)/settings` | `/(main)/voids` | `/_sitemap` | `/login` | `/orders` | `/reports` | `/settings` | `/voids`;
      DynamicRoutes: never;
      DynamicRouteTemplate: never;
    }
  }
}
