import { randomUUID } from "node:crypto";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { findMigrationsFolder } from "../src/db/client";
import { sqlState } from "../src/db/errors";
import { activities, contentVisibility } from "../src/db/schema";
import { globalActivity } from "../src/modules/history/service";
import { openTestDatabase } from "./database";

it("upgrades six legacy hides in place, retaining original timestamps and ledger provenance", async () => {
  const testDb = await openTestDatabase({}, false);
  const { db } = testDb.handle;
  try {
    const migrations = readMigrationFiles({ migrationsFolder: findMigrationsFolder() });
    for (const migration of migrations.slice(0, 10)) {
      for (const statement of migration.sql) await db.execute(sql.raw(statement));
    }
    const person = randomUUID(),
      idea = randomUUID(),
      claim = randomUUID(),
      source = randomUUID();
    const since = "2025-07-01T08:34:56.123Z";
    await db.execute(sql`insert into people(id,handle,display_name) values(${person},'legacy','Legacy')`);
    await db.execute(
      sql`insert into ideas(id,proposed_by,slug,title,summary,hidden_at) values(${idea},${person},'legacy','Before','Summary',${since})`,
    );
    await db.execute(
      sql`insert into claims(id,statement,created_by,hidden_at) values(${claim},'Recorded before upgrade',${person},${since})`,
    );
    await db.execute(
      sql`insert into sources(id,kind,title,registered_by) values(${source},'dataset','Original title',${person})`,
    );
    await db.execute(
      sql`insert into evidence(claim_id,source_id,stance,summary,contributed_by,hidden_at) values(${claim},${source},'mixed','Evidence',${person},${since})`,
    );
    await db.execute(
      sql`insert into comments(idea_id,kind,body,author_id,hidden_at) values(${idea},'comment','Comment',${person},${since})`,
    );
    await db.execute(
      sql`insert into arguments(idea_id,stance,title,body,author_id,hidden_at) values(${idea},'qualifies','Argument','Body',${person},${since})`,
    );
    await db.execute(
      sql`insert into initiatives(idea_id,kind,status,title,description,created_by,hidden_at) values(${idea},'pilot','planned','Pilot','Description',${person},${since})`,
    );
    const [original] = await db
      .insert(activities)
      .values({
        actorId: person,
        action: "moderation.hidden",
        subjectKind: "claim",
        subjectId: claim,
        payload: { reason: "Original private prose" },
      })
      .returning();
    await db.insert(activities).values({
      actorId: person,
      action: "source.registered",
      subjectKind: "source",
      subjectId: source,
      payload: { title: "Stale legacy title", unexpected: "Unexpected text" },
    });
    for (const migration of migrations.slice(10)) {
      for (const statement of migration.sql) await db.execute(sql.raw(statement));
    }
    const projection = await db.select().from(contentVisibility);
    expect(projection.map((r) => r.subjectKind).sort()).toEqual([
      "argument",
      "claim",
      "comment",
      "evidence",
      "idea",
      "initiative",
    ]);
    for (const row of projection)
      expect(row).toMatchObject({ since: new Date(since), decisionId: null, field: "", state: "hidden" });
    await expect(
      db.insert(contentVisibility).values({ subjectKind: "source", subjectId: source, state: "hidden" }),
    ).rejects.toSatisfy((e) => sqlState(e) === "23514");
    await expect(
      db
        .insert(contentVisibility)
        .values({ subjectKind: "source", subjectId: source, state: "hidden", decisionId: randomUUID() }),
    ).rejects.toSatisfy((e) => sqlState(e) === "23503");
    expect(await db.select().from(activities)).toContainEqual(original);
    const { items } = await globalActivity({ db, actor: null, weights: () => 1 }, 10);
    expect(items.map((r) => r.payload)).toEqual([{}, {}]);
    expect(items.find((r) => r.id === original!.id)?.subject).toMatchObject({ hidden: true, label: null });
    expect(items.find((r) => r.subject.id === source)?.subject.label).toBe("Original title");
    expect(JSON.stringify(items)).not.toMatch(/Original private prose|Stale legacy title|Unexpected text/);
  } finally {
    await testDb.dispose();
  }
});
