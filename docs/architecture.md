# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: React route components fetch data through `src/api/client.ts`, keep loading/error/empty/success state locally, and render accessible headings and status/alert text.
- Logic tier decision: Express routes delegate to explicit functions in `octofitService.ts`; services validate input, perform Mongoose operations, and return deliberate 4xx errors through the shared Express error handler.
- Data tier decision: Mongoose schemas own required-field and reference validation. Stable demo records are created or updated by the seed script without clearing unrelated application data.
- Activity tracking approach: Validate valid user/team ObjectIds and positive minutes, verify both references exist, and create an activity with submitted values plus equal-to-minutes points and the current timestamp.
- Team management approach: Require a name and mascot, default members to an empty array, validate submitted member IDs, and verify that every member exists before creating the team.
- Leaderboard approach: Aggregate activity points by team, populate team names, sort by descending points with a stable name tie-breaker, and assign 1-based ranks.
- Workout suggestions approach: Resolve the requested email to a seeded user, inspect recent activity types and the user's fitness goal, select a matching workout focus, and include an explanatory reason. Unknown users return `404`.

## Test plan

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Initial failure: required Mongoose fields and team member defaults were missing.
  - Final result: 5 tests pass, including idempotent seed and model contracts.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Initial failure: activity/team handlers and leaderboard/suggestion behavior were not implemented.
  - Final result: 4 tests pass for mutations, validation, rankings, and workout matching.
- Frontend command: `npm test --prefix octofit-tracker/frontend -- --run`
  - Initial failure: route components had only placeholder cards and did not fetch or expose loading, empty, success, or error states.
  - Final result: 15 tests pass.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Final result: TypeScript validation passes.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Final result: TypeScript validation and Vite production build pass.
