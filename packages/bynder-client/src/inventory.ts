export interface EndpointDefinition {
  key: string;
  name: string;
  path: string;
  requiredScope: string;
  category: "asset" | "search" | "user" | "collection" | "reporting" | "historical" | "connection";
  generation: "modern" | "legacy" | "deprecated";
  pagination: "numeric-cursor" | "string-cursor" | "page" | "none";
  limit?: number;
  historicalData: boolean;
  sync: boolean;
  retention: string;
}

export const ANALYTICS_ENDPOINTS: readonly EndpointDefinition[] = [
  ["assetViews", "Asset views", "/v7/analytics/api/v2/asset/views", "analytics.api:read", "asset", "modern", "numeric-cursor"],
  ["assetDownloads", "Asset downloads", "/v7/analytics/api/v2/asset/downloads", "analytics.api:read", "asset", "modern", "numeric-cursor"],
  ["assetCreations", "Asset creations", "/v7/analytics/api/v2/asset/creations", "analytics.api:read", "asset", "modern", "numeric-cursor"],
  ["assetRemoves", "Asset removals", "/v7/analytics/api/v2/asset/removes", "analytics.api:read", "asset", "modern", "numeric-cursor"],
  ["assetArchives", "Asset archives", "/v7/analytics/api/v2/asset/archives", "analytics.api:read", "asset", "modern", "numeric-cursor"],
  ["assetDeletions", "Asset deletions", "/v7/analytics/api/v2/asset/deletions", "analytics.api:read", "asset", "modern", "numeric-cursor"],
  ["searchExecutions", "Search executions", "/v7/analytics/api/v1/search/executions", "analytics.api:read", "search", "modern", "string-cursor"],
  ["userLogins", "User logins", "/v7/analytics/api/v2/user/logins", "analytics.api:read", "user", "modern", "numeric-cursor"],
  ["userCreations", "User creations", "/v7/analytics/api/v2/user/creations", "analytics.api:read", "user", "modern", "numeric-cursor"],
  ["collectionViews", "Collection views", "/v7/analytics/api/v2/collection/views", "analytics.api:read", "collection", "modern", "numeric-cursor"]
].map(([key, name, path, requiredScope, category, generation, pagination]) => ({
  key,
  name,
  path,
  requiredScope,
  category,
  generation,
  pagination,
  limit: 10000,
  historicalData: false,
  sync: true,
  retention: "Approximately 12 months"
})) as EndpointDefinition[];

export const SUPPORT_ENDPOINTS: readonly EndpointDefinition[] = [
  {
    key: "assetReports",
    name: "Asset reports",
    path: "/v7/analytics/api/v1/report/asset",
    requiredScope: "analytics.api:read",
    category: "reporting",
    generation: "legacy",
    pagination: "string-cursor",
    limit: 10000,
    historicalData: true,
    sync: false,
    retention: "Current DAM asset records"
  },
  {
    key: "historicalCsv",
    name: "Historical analytics CSV",
    path: "/v7/analytics/api/v1/historical/{year}.csv",
    requiredScope: "analytics.api:read plus Bynder enablement",
    category: "historical",
    generation: "legacy",
    pagination: "none",
    historicalData: true,
    sync: false,
    retention: "Beyond standard analytics retention; separately enabled"
  },
  {
    key: "currentUser",
    name: "Current user",
    path: "/api/v4/currentUser/",
    requiredScope: "current.user:read",
    category: "connection",
    generation: "modern",
    pagination: "none",
    historicalData: false,
    sync: false,
    retention: "Current record"
  },
  {
    key: "account",
    name: "Account information",
    path: "/api/v4/account",
    requiredScope: "authenticated permanent token",
    category: "connection",
    generation: "modern",
    pagination: "none",
    historicalData: false,
    sync: false,
    retention: "Current record"
  },
  {
    key: "users",
    name: "Users",
    path: "/api/v4/users/",
    requiredScope: "admin.user:read",
    category: "user",
    generation: "legacy",
    pagination: "page",
    limit: 100,
    historicalData: false,
    sync: false,
    retention: "Current records"
  },
  {
    key: "collections",
    name: "Collections",
    path: "/api/v4/collections",
    requiredScope: "collection:read",
    category: "collection",
    generation: "legacy",
    pagination: "page",
    limit: 1000,
    historicalData: false,
    sync: false,
    retention: "Current records"
  },
  {
    key: "assets",
    name: "Assets",
    path: "/api/v4/media/",
    requiredScope: "asset:read",
    category: "asset",
    generation: "legacy",
    pagination: "string-cursor",
    limit: 1000,
    historicalData: false,
    sync: false,
    retention: "Current records"
  },
  {
    key: "metaproperties",
    name: "Metaproperties",
    path: "/api/v4/metaproperties",
    requiredScope: "meta.assetbank:read",
    category: "reporting",
    generation: "legacy",
    pagination: "none",
    historicalData: false,
    sync: false,
    retention: "Current records"
  }
];

export const ENDPOINT_INVENTORY = [...ANALYTICS_ENDPOINTS, ...SUPPORT_ENDPOINTS] as const;
