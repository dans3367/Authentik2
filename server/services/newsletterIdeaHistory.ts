import { and, desc, eq, isNull, lt, sql } from "drizzle-orm";
import { newsletterIdeaBatches as batches } from "@shared/schema";
import type { IdeaHistoryView, IdeaKind, NewsletterIdea } from "@shared/newsletterIdeas";
import { db } from "../db";

type Owner = { tenantId: string; userId: string; shopId: string | null };
type Scope = Owner & { kind: IdeaKind };

function ownedBy({ tenantId, userId, shopId }: Owner) {
  // An all-shops generation has its own history, separate from each shop.
  return and(eq(batches.tenantId, tenantId), eq(batches.userId, userId),
    shopId ? eq(batches.shopId, shopId) : isNull(batches.shopId));
}

export async function recentIdeaTitles(scope: Scope) {
  const rows = await db.select({ titles: sql<string[]>`jsonb_path_query_array(${batches.ideas}, '$[*].title')` }).from(batches)
    .where(and(ownedBy(scope), eq(batches.kind, scope.kind))).orderBy(desc(batches.id)).limit(10);
  return rows.flatMap(row => row.titles);
}

const fields = { id: batches.id, createdAt: batches.createdAt, ideas: batches.ideas };

export async function saveIdeaBatch(scope: Scope, ideas: NewsletterIdea[]) {
  const [saved] = await db.insert(batches).values({ ...scope, ideas }).returning(fields);
  return saved;
}

// The five positions in a saved batch never change. Patch just one flag so
// concurrent updates to different suggestions cannot overwrite one another.
export async function setIdeaFavorite(owner: Owner, batchId: number, index: number, favorite: boolean) {
  const [updated] = await db.update(batches).set({
    ideas: sql`jsonb_set(${batches.ideas}, ARRAY[${index}::text, 'favorite'], to_jsonb(${favorite}::boolean))`,
  }).where(and(ownedBy(owner), eq(batches.id, batchId))).returning({ id: batches.id });
  return !!updated;
}

export async function listIdeaBatches(scope: Owner & { kind: IdeaHistoryView }, before?: number) {
  const filter = scope.kind === "favorites"
    ? sql`${batches.ideas} @> '[{"favorite":true}]'::jsonb`
    : eq(batches.kind, scope.kind);
  const pageSize = 20;
  const rows = await db.select(fields).from(batches)
    .where(and(ownedBy(scope), filter, before ? lt(batches.id, before) : undefined))
    .orderBy(desc(batches.id)).limit(pageSize + 1);
  return { batches: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}
