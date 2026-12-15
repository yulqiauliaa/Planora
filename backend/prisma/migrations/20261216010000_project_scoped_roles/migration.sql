CREATE TYPE "ProjectRole" AS ENUM ('PROJECT_MANAGER', 'TEAM_MEMBER');

ALTER TABLE "ProjectMember"
ADD COLUMN "role" "ProjectRole" NOT NULL DEFAULT 'TEAM_MEMBER';

INSERT INTO "ProjectMember" ("projectId", "userId", "joinedAt")
SELECT project."id", project."createdById", project."createdAt"
FROM "Project" AS project
WHERE project."deletedAt" IS NULL
  AND NOT EXISTS (
    SELECT 1
    FROM "ProjectMember" AS membership
    WHERE membership."projectId" = project."id"
  )
ON CONFLICT ("projectId", "userId") DO NOTHING;

UPDATE "ProjectMember" AS membership
SET "role" = 'PROJECT_MANAGER'
FROM "Project" AS project, "User" AS account
WHERE membership."projectId" = project."id"
  AND membership."userId" = account."id"
  AND (
    project."createdById" = membership."userId"
    OR account."role" = 'PROJECT_MANAGER'
  );

WITH first_member AS (
  SELECT membership."projectId", membership."userId",
    ROW_NUMBER() OVER (
      PARTITION BY membership."projectId"
      ORDER BY membership."joinedAt", membership."userId"
    ) AS position
  FROM "ProjectMember" AS membership
  JOIN "Project" AS project ON project."id" = membership."projectId"
  WHERE project."deletedAt" IS NULL
    AND NOT EXISTS (
      SELECT 1
      FROM "ProjectMember" AS manager
      WHERE manager."projectId" = membership."projectId"
        AND manager."role" = 'PROJECT_MANAGER'
    )
)
UPDATE "ProjectMember" AS membership
SET "role" = 'PROJECT_MANAGER'
FROM first_member
WHERE first_member.position = 1
  AND membership."projectId" = first_member."projectId"
  AND membership."userId" = first_member."userId";

CREATE INDEX "ProjectMember_projectId_role_idx" ON "ProjectMember"("projectId", "role");

ALTER TABLE "User" DROP COLUMN "role";
DROP TYPE "UserRole";
