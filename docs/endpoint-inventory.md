# Verified read-only endpoint inventory

Verified against Bynder's official API reference on 2026-11-27. Every Bynder request made by this application uses `GET`.

| Dataset | Path | Scope | Parameters | Pagination | Cursor | Response fields used | Retention / status | Enrichment |
|---|---|---|---|---|---|---|---|---|
| Asset views | `/v7/analytics/api/v2/asset/views` | `analytics.api:read` | `limit`, `cursor`, `fromDateTime`, `toDateTime` | `Next-Cursor`, `Next-Url` | Integer | `eventId`, `eventType`, `userId`, `dateTime`, `assetId` | ~12 months; current V2 | Asset, user |
| Asset downloads | `/v7/analytics/api/v2/asset/downloads` | `analytics.api:read` | Same as above | Same | Integer | Above plus `mediaItemIds`, `downloadReasons` | ~12 months; current V2 | Asset, user |
| Asset creations | `/v7/analytics/api/v2/asset/creations` | `analytics.api:read` | Same | Same | Integer | Standard asset event fields | ~12 months; current V2 | Asset, user |
| Asset removals | `/v7/analytics/api/v2/asset/removes` | `analytics.api:read` | Same | Same | Integer | Standard asset event fields | ~12 months; current V2 | Asset, user |
| Asset archives | `/v7/analytics/api/v2/asset/archives` | `analytics.api:read` | Same | Same | Integer | Standard asset event fields | ~12 months; current V2 | Asset, user |
| Asset deletions | `/v7/analytics/api/v2/asset/deletions` | `analytics.api:read` | Same | Same | Integer | Standard asset fields plus `fileIds` | ~12 months; current V2 | User; deleted asset ID preserved |
| Search executions | `/v7/analytics/api/v1/search/executions` | `analytics.api:read` | `limit`, `cursor`, `fromDateTime`, `toDateTime` | `Next-Cursor`, `Next-Url` | String | `eventId`, `eventType`, `dateTime`, `userId`, `terms`, `filters`, `operator`, `sortOrder`, `results.assets` | ~12 months; replaces deprecated keyword feeds | User |
| User logins | `/v7/analytics/api/v2/user/logins` | `analytics.api:read` | Standard analytics parameters | Header cursor | Integer | `eventId`, `eventType`, `userId`, `dateTime` | ~12 months; current V2 | User |
| User creations | `/v7/analytics/api/v2/user/creations` | `analytics.api:read` | Standard analytics parameters | Header cursor | Integer | Standard fields plus `createdUserId`, `eventCount`, `source` | ~12 months; current V2 | User |
| Collection views | `/v7/analytics/api/v2/collection/views` | `analytics.api:read` | Standard analytics parameters | Header cursor | Integer | Standard fields plus `collectionId`, `isOwner`, `viewOrigin`, `userAgent`, `isBynderSupport` | ~12 months; current V2 | Collection, user |
| Asset reports | `/v7/analytics/api/v1/report/asset` | `analytics.api:read` | `limit`, `cursor`, created/modified ranges | Header cursor | String | Asset identity, status, dates, type, metadata | Current DAM records; reporting API | None |
| Historical CSV | `/v7/analytics/api/v1/historical/{year}.csv` | `analytics.api:read` plus account enablement | `year` | None | None | CSV rows as documented | Beyond 12 months; not enabled by default | IDs remain preserved |
| Assets | `/api/v4/media/` | `asset:read` | `ids`, `limit`, `cursor` | `X-Bynder-NextCursor` | String (`*` starts) | Read-only asset records | Current records | Asset names and metadata |
| Users | `/api/v4/users/` | `admin.user:read` | `includeInActive`, `limit`, `page` | `X-Pagination-*` | Page number | Read-only user records | Current records | User names/status |
| Collections | `/api/v4/collections` | `collection:read` | `ids`, `limit`, `page` | Page | Page number | Read-only collection records | Current records | Collection names |
| Metaproperties | `/api/v4/metaproperties` | `meta.assetbank:read` | `options=0`, `ids` | None | None | Read-only metaproperty definitions | Legacy read endpoint | Metadata labels |
| Current user | `/api/v4/currentUser/` | `current.user:read` | None | None | None | Current user identity/profile ID | Current | Connection validation |
| Account | `/api/v4/account` | Authenticated permanent token | None | None | None | Tenant name, timezone, languages | Current | Tenant information |

## Deprecated endpoints intentionally excluded

- `/v7/analytics/api/v1/asset/view` is superseded by Asset Views V2.
- `/v7/analytics/api/v1/search/keyword` and its CSV variant are superseded by Search Executions.
- V1 asset event feeds are not synchronized when a documented V2 equivalent exists.

The application probes every current endpoint independently. `401`, `403`, and `404` responses create capability records and do not turn unavailable data into a numeric zero.
