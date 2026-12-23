-- The ingredient reference is shared by every household; recipes belong to one.
CREATE TABLE ingredients (
  id serial PRIMARY KEY,
  name text NOT NULL,
  -- Name without case, accents or repeated spaces: what makes two names the same ingredient.
  name_key text NOT NULL UNIQUE,
  aisle text NOT NULL,
  has_photo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE recipes (
  id serial PRIMARY KEY,
  household_id integer NOT NULL REFERENCES households (id),
  name text NOT NULL,
  type text NOT NULL,
  quick boolean NOT NULL DEFAULT false,
  freezable boolean NOT NULL DEFAULT false,
  servings integer NOT NULL CHECK (servings > 0),
  instructions text NOT NULL DEFAULT '',
  protein text,
  starch text,
  visibility text NOT NULL DEFAULT 'private',
  has_photo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX recipes_household_id_idx ON recipes (household_id);

CREATE TABLE recipe_lines (
  id serial PRIMARY KEY,
  recipe_id integer NOT NULL REFERENCES recipes (id) ON DELETE CASCADE,
  position integer NOT NULL,
  ingredient_id integer NOT NULL REFERENCES ingredients (id),
  quantity numeric NOT NULL CHECK (quantity > 0),
  unit text NOT NULL
);

CREATE INDEX recipe_lines_recipe_id_idx ON recipe_lines (recipe_id);
CREATE INDEX recipe_lines_ingredient_id_idx ON recipe_lines (ingredient_id);
