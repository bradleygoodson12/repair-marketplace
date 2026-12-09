-- Data migration: fold the "Water Heater Repair" category into "Plumbing"
-- (a plumber already handles water heaters; there's no need for two
-- separate categories). Re-points every existing reference to the
-- Plumbing category first, then removes the now-unused category row.
-- Idempotent: once the category is gone, the IF guard makes this a no-op
-- on any later run (e.g. if `prisma migrate deploy` somehow re-applies it).
DO $$
DECLARE
  water_heater_id TEXT;
  plumbing_id TEXT;
BEGIN
  SELECT id INTO water_heater_id FROM "Category" WHERE slug = 'water-heater-repair';
  SELECT id INTO plumbing_id FROM "Category" WHERE slug = 'plumbing';

  IF water_heater_id IS NOT NULL AND plumbing_id IS NOT NULL THEN
    UPDATE "ServiceRequest" SET "categoryId" = plumbing_id WHERE "categoryId" = water_heater_id;

    UPDATE "RepairLineItem" SET "categoryId" = plumbing_id WHERE "categoryId" = water_heater_id;
    UPDATE "RepairLineItem" SET "suggestedCategoryId" = plumbing_id WHERE "suggestedCategoryId" = water_heater_id;

    UPDATE "PreferredContractor" SET "categoryId" = plumbing_id WHERE "categoryId" = water_heater_id;

    -- A pro who already covers Plumbing just drops the now-redundant Water
    -- Heater Repair row; one who only had Water Heater Repair gets it
    -- swapped to Plumbing so they don't silently lose coverage of the
    -- merged trade. @@id([proProfileId, categoryId]) means both rows can't
    -- coexist, hence the NOT EXISTS guard before the UPDATE.
    UPDATE "ProProfileCategory" pwh
    SET "categoryId" = plumbing_id
    WHERE pwh."categoryId" = water_heater_id
      AND NOT EXISTS (
        SELECT 1 FROM "ProProfileCategory" pp
        WHERE pp."proProfileId" = pwh."proProfileId" AND pp."categoryId" = plumbing_id
      );
    DELETE FROM "ProProfileCategory" WHERE "categoryId" = water_heater_id;

    -- Same duplicate-avoidance reasoning for the waitlist, keyed on
    -- (proProfileId, categoryId, city, state).
    UPDATE "CategoryWaitlistEntry" wwh
    SET "categoryId" = plumbing_id
    WHERE wwh."categoryId" = water_heater_id
      AND NOT EXISTS (
        SELECT 1 FROM "CategoryWaitlistEntry" wp
        WHERE wp."proProfileId" = wwh."proProfileId"
          AND wp."categoryId" = plumbing_id
          AND wp.city = wwh.city
          AND wp.state = wwh.state
      );
    DELETE FROM "CategoryWaitlistEntry" WHERE "categoryId" = water_heater_id;

    DELETE FROM "Category" WHERE id = water_heater_id;
  END IF;
END $$;
