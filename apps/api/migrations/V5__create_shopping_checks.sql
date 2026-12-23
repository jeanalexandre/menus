-- Checks of a week's shopping list. The list itself is computed from the menu; only the checks are
-- stored, by ingredient, so they survive a change of menu. `kind` is `stock` ("J'ai déjà") or
-- `taken` ("Au magasin"). `checked_at` is the moment of the gesture on the device: the latest wins.
CREATE TABLE shopping_checks (
  id serial PRIMARY KEY,
  household_id integer NOT NULL REFERENCES households (id),
  week_start date NOT NULL,
  ingredient_id integer NOT NULL REFERENCES ingredients (id),
  kind text NOT NULL CHECK (kind IN ('stock', 'taken')),
  checked boolean NOT NULL,
  checked_at timestamptz NOT NULL,
  UNIQUE (household_id, week_start, ingredient_id, kind)
);

CREATE INDEX shopping_checks_ingredient_id_idx ON shopping_checks (ingredient_id);
