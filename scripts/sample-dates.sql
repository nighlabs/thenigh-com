-- Backdates the sample posts in the LOCAL dev database (generated with the seed).
-- npx wrangler d1 execute thenigh-com --local --file scripts/sample-dates.sql
UPDATE ec_posts SET published_at = '2026-11-18T15:00:00.000Z' WHERE slug = 'sample-post-one';
UPDATE ec_posts SET published_at = '2026-10-30T15:00:00.000Z' WHERE slug = 'sample-post-two';
UPDATE ec_posts SET published_at = '2026-10-12T15:00:00.000Z' WHERE slug = 'sample-post-three';
UPDATE ec_posts SET published_at = '2026-09-20T15:00:00.000Z' WHERE slug = 'a-post-with-its-own-cover-photo';
UPDATE ec_posts SET published_at = '2026-08-04T15:00:00.000Z' WHERE slug = 'sample-post-five';
UPDATE ec_posts SET published_at = '2025-12-02T15:00:00.000Z' WHERE slug = 'sample-post-six';
UPDATE ec_posts SET published_at = '2025-07-19T15:00:00.000Z' WHERE slug = 'sample-post-seven';
UPDATE ec_posts SET published_at = '2025-03-08T15:00:00.000Z' WHERE slug = 'sample-post-eight';
UPDATE ec_posts SET published_at = '2024-10-27T15:00:00.000Z' WHERE slug = 'sample-post-nine';
