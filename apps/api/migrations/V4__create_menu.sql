-- Household preferences for the menu proposal.
ALTER TABLE households
  ADD COLUMN min_quick integer NOT NULL DEFAULT 2 CHECK (min_quick BETWEEN 0 AND 7),
  ADD COLUMN min_freezable integer NOT NULL DEFAULT 2 CHECK (min_freezable BETWEEN 0 AND 7);

-- One row per slot of a week, created when the slot is first touched; a week without rows has
-- every slot active and empty. Each meal carries its own recipe and servings: the two meals of a
-- plat are independent once proposed. `part` (1 or 2) only tells which meals were proposed together.
CREATE TABLE menu_slots (
  id serial PRIMARY KEY,
  household_id integer NOT NULL REFERENCES households (id),
  week_start date NOT NULL,
  day smallint NOT NULL CHECK (day BETWEEN 0 AND 6),
  meal text NOT NULL CHECK (meal IN ('lunch', 'dinner')),
  active boolean NOT NULL DEFAULT true,
  -- Deleting a recipe empties the slots that held it.
  recipe_id integer REFERENCES recipes (id) ON DELETE SET NULL,
  servings integer CHECK (servings > 0),
  part smallint CHECK (part IN (1, 2)),
  UNIQUE (household_id, week_start, day, meal)
);

CREATE INDEX menu_slots_recipe_id_idx ON menu_slots (recipe_id);

-- "Hors menu": pastries, appetizers and other recipes planned for a week.
CREATE TABLE menu_extras (
  id serial PRIMARY KEY,
  household_id integer NOT NULL REFERENCES households (id),
  week_start date NOT NULL,
  recipe_id integer NOT NULL REFERENCES recipes (id) ON DELETE CASCADE,
  servings integer NOT NULL CHECK (servings > 0)
);

CREATE INDEX menu_extras_week_idx ON menu_extras (household_id, week_start);
CREATE INDEX menu_extras_recipe_id_idx ON menu_extras (recipe_id);
