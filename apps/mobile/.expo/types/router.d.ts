/* eslint-disable */
import * as Router from 'expo-router';

export * from 'expo-router';

declare module 'expo-router' {
  export namespace ExpoRouter {
    export interface __routes<T extends string = string> extends Record<string, unknown> {
      StaticRoutes: `/` | `/(auth)` | `/(auth)/login` | `/(main)` | `/(main)/` | `/(main)/orders` | `/(main)/reports` | `/(main)/settings` | `/(main)/voids` | `/..\..\superadmin-web\.next\types\app\layout` | `/..\..\superadmin-web\.next\types\app\page` | `/..\..\web-dashboard\.next\types\app\(dashboard)\menu\page` | `/..\..\web-dashboard\.next\types\app\(dashboard)\orders\page` | `/..\..\web-dashboard\.next\types\app\(dashboard)\recipes\page` | `/..\..\web-dashboard\.next\types\app\(dashboard)\reports\page` | `/..\..\web-dashboard\.next\types\app\(dashboard)\users\page` | `/..\..\web-dashboard\.next\types\app\api\auth\logout\route` | `/..\..\web-dashboard\.next\types\app\login\page` | `/..\..\web-dashboard\src\app\(dashboard)\inventory\movements\page` | `/_sitemap` | `/login` | `/orders` | `/reports` | `/settings` | `/voids`;
      DynamicRoutes: never;
      DynamicRouteTemplate: never;
    }
  }
}
