import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import base from "../src/data/catalog.json";
import { withArchivedCampusMenus } from "../src/lib/campus-catalog";
import { withCatalogNutrition } from "../src/lib/catalog-nutrition";
import { menuNutrition } from "../src/lib/menu-nutrition";
import {
  initialChoices,
  initialSize,
  toggleChoice,
} from "../src/lib/menu-options";
import { nutritionFields } from "../src/lib/nutrition-values";
import type { Catalog, Food, Offering } from "../src/lib/types";

const readMigration = (name: string) =>
  readFile(`supabase/migrations/${name}.sql`, "utf8");

test("saved nutrition matches previews for every sized dish and representative customizations", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth,public to anon,authenticated,service_role;
      create schema cron; create function cron.schedule(text,text,text) returns int language sql as $$ select 1 $$;
      create schema benson_private;
      create type benson_private.http_response as (status int,content text);
      create function benson_private.http_get(text) returns benson_private.http_response language sql as $$ select 404,''::text $$;
    `);
    for (const name of (await readdir("supabase/migrations"))
      .filter((name) => name <= "20261119060000_buckys_bites.sql")
      .sort())
      await db.exec(await readFile(`supabase/migrations/${name}`, "utf8"));
    const helper = await readMigration("20261119070000_benson_menu_sync");
    await db.exec(
      helper.slice(
        helper.indexOf("create function benson_private.amount"),
        helper.indexOf("create function benson_private.sync_menu"),
      ),
    );
    for (const name of [
      "20261119100000_benson_standalone_menu",
      "20261119120000_benson_catalog_expansion",
      "20261119120100_benson_catalog_rules",
      "20261119120200_benson_configured_food_logs",
      "20261119120300_benson_menu_option_nutrition",
      "20261119120400_benson_nutrition_estimates",
      "20261126110000_menu_nutrition_scaling",
    ])
      await db.exec(await readMigration(name));

    const source = withArchivedCampusMenus(base as Catalog);
    const catalog = withCatalogNutrition(source);
    async function insert(table: string, records: object[]) {
      const { rows } = await db.query<{ column_name: string }>(
        "select column_name from information_schema.columns where table_schema='public' and table_name=$1",
        [table],
      );
      const keys = new Set(records.flatMap((record) => Object.keys(record)));
      const columns = rows
        .map((row) => row.column_name)
        .filter((name) => keys.has(name))
        .join(",");
      await db.query(
        `insert into public.${table}(${columns}) select ${columns} from jsonb_populate_recordset(null::public.${table},$1)`,
        [JSON.stringify(records)],
      );
    }
    await insert("food_items", [
      ...new Map(
        source.foods.map((food) => [
          food.food_item_id,
          {
            id: food.food_item_id,
            name: food.name,
            source_item_id: food.food_item_id,
          },
        ]),
      ).values(),
    ]);
    await insert(
      "food_versions",
      source.foods.map((food) => ({
        ...food,
        source_recipe_ids: food.source_recipe_ids ?? [],
        incomplete_nutrients: food.incomplete_nutrients ?? [],
      })),
    );
    await db.exec(`insert into benson_private.food_nutrition_estimates(source_namespace,source_item_id,base_hash,estimate)
      select 'scudining.cafebonappetit.com',v.food_item_id::text,v.content_hash,e.estimated_nutrition
      from public.food_versions v join public.food_versions e on e.food_item_id=v.food_item_id
        and starts_with(e.content_hash,'catalog-estimate:'||v.content_hash||':')
      where e.estimated_nutrition is not null on conflict do nothing;
      delete from public.menu_components;`);
    await insert("menu_components", source.components);
    const user = "00000000-0000-4000-8000-000000000001";
    await db.query("insert into auth.users(id) values($1)", [user]);
    const cafe = (
      await db.query<{ id: string }>(
        "insert into cafes(source_key,name,source_url) values('nutrition-test','Nutrition Test','https://example.test') returning id",
      )
    ).rows[0].id;
    const service = (
      await db.query<{ id: string }>(
        "insert into menu_services(cafe_id,source_key,name,service_date,status) values($1,'test','Lunch',current_date,'published') returning id",
        [cafe],
      )
    ).rows[0].id;
    const seen = new Set<string>();
    const offers: Offering[] = [];
    for (const offer of source.offerings.filter((entry) => entry.is_listed)) {
      const key = JSON.stringify([
        offer.food_version_id,
        offer.serving_options,
        offer.modifier_groups,
      ]);
      if (seen.has(key)) continue;
      seen.add(key);
      if (!offer.serving_options?.length && !offer.modifier_groups?.length)
        continue;
      const id = (
        await db.query<{ id: string }>(
          `insert into menu_offerings(cafe_id,menu_service_id,food_version_id,source_occurrence_key,serving_options,modifier_groups)
        values($1,$2,$3,$4,$5,$6) returning id`,
          [
            cafe,
            service,
            offer.food_version_id,
            `${offers.length}:${offer.source_occurrence_key}`,
            JSON.stringify(offer.serving_options ?? []),
            JSON.stringify(offer.modifier_groups ?? []),
          ],
        )
      ).rows[0].id;
      offers.push({ ...offer, id });
    }
    await db.exec(
      `set role authenticated; select set_config('request.jwt.claim.sub','${user}',false)`,
    );
    let checked = 0;
    async function compare(
      offering: Offering,
      size: string | undefined,
      choices: string[],
    ) {
      const food = catalog.foods.find(
        (food) => food.id === offering.food_version_id,
      )!;
      const preview = menuNutrition(
        food,
        offering,
        catalog.components,
        size,
        choices,
      );
      const logged = (
        await db.query<{ id: string }>(
          "select bites_log_configured_food($1,2,'Lunch',now(),$2,$3) id",
          [offering.id, size ?? null, choices],
        )
      ).rows[0];
      const { rows } = await db.query<{
        food: Food;
        selection: { size?: string };
        servings: string;
      }>(
        `
        select to_jsonb(v) food,l.menu_selection selection,l.servings
        from food_logs l join food_versions v on v.id=l.food_version_id where l.id=$1`,
        [logged.id],
      );
      const saved = rows[0].food;
      for (const [field] of nutritionFields) {
        assert.ok(
          saved[field] === preview[field] ||
            (saved[field] != null &&
              preview[field] != null &&
              Math.abs(saved[field]! - preview[field]!) < 0.00001),
          `${food.name} / ${size} / ${field}: saved ${saved[field]}, preview ${preview[field]}`,
        );
      }
      assert.deepEqual(
        new Set(saved.incomplete_nutrients),
        new Set(preview.incomplete_nutrients),
      );
      assert.equal(saved.nutrition_source, preview.nutrition_source);
      assert.equal(rows[0].selection.size, size);
      assert.equal(Number(rows[0].servings), 2);
      checked++;
      return saved;
    }
    for (const offering of offers) {
      for (const size of offering.serving_options ?? [])
        await compare(offering, size.label, initialChoices(offering));
    }
    for (const name of [
      "Iced Latte",
      "Poke Bowl",
      "Signature Smash Burger",
      "Cheese Burger Combo",
      "BYO Pasta - Full Portion",
      "Fountain Drink 16oz",
    ]) {
      const offer = offers.find(
        (entry) =>
          catalog.foods.find((food) => food.id === entry.food_version_id)
            ?.name === name,
      )!;
      await compare(offer, initialSize(offer), initialChoices(offer));
      for (const group of offer.modifier_groups ?? [])
        for (const option of group.options)
          await compare(
            offer,
            initialSize(offer),
            toggleChoice(initialChoices(offer), group, option),
          );
    }
    assert.ok(checked > 200);

    // The plain logging API uses the same bounded-value fallback.
    const espresso = source.foods.find((food) => food.name === "Espresso")!;
    const logged = (
      await db.query<{ id: string }>(
        "select bites_log_food($1,1,'Snack',now()) id",
        [espresso.id],
      )
    ).rows[0];
    const { rows } = await db.query<{ carbs: number; panel: string }>(
      "select carbohydrate_g::float8 carbs,published_nutrition#>>'{carbohydrateContent,value}' panel from food_logs l join food_versions v on v.id=l.food_version_id where l.id=$1",
      [logged.id],
    );
    assert.deepEqual(rows, [{ carbs: 0.5, panel: "< 1" }]);
    await assert.rejects(
      db.query(
        "select bites_log_configured_food($1,1,'Lunch',now(),'unknown','{}')",
        [offers[0].id],
      ),
      /query returned no rows/,
    );
    await assert.rejects(
      db.query("select bites_log_food($1,0,'Lunch',now())", [espresso.id]),
      /valid portion/,
    );
    await db.exec("reset role; set role anon");
    await assert.rejects(
      db.query("select bites_log_food($1,1,'Lunch',now())", [espresso.id]),
      /permission denied/,
    );
  } finally {
    await db.close();
  }
});
