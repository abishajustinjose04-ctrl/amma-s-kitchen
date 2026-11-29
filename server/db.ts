import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const uploadsDir = path.join(dataDir, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'ammas_kitchen.db');
const seedDbPath = path.resolve(process.cwd(), 'data', 'seed.sqlite');
if (process.env.DATA_DIR && !fs.existsSync(dbPath) && fs.existsSync(seedDbPath)) {
  fs.copyFileSync(seedDbPath, dbPath);
}

export const db = new Database(dbPath);

db.pragma('busy_timeout = 15000');
try {
  // Litestream under Embarko DATA_DIR requires WAL mode and may already hold the DB open during rolling deploys.
  if (process.env.DATA_DIR) {
    const currentMode = db.pragma('journal_mode', { simple: true });
    if (String(currentMode).toLowerCase() !== 'wal') {
      db.pragma('journal_mode = WAL');
    }
  } else {
    db.pragma('journal_mode = DELETE');
  }
} catch (err) {
  console.warn('Could not switch SQLite journal_mode on startup:', err);
}
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');

function ensureColumn(table: string, colName: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === colName)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${colName} ${definition}`);
  }
}

export function initDatabase(): void {
  const hasCoreSchema = db
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'reports'")
    .get();
  if (!hasCoreSchema) {
    db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      tamil_title TEXT DEFAULT '',
      slug TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL,
      cuisine TEXT NOT NULL DEFAULT 'Tamil',
      meal_type TEXT NOT NULL DEFAULT 'Lunch',
      dietary_type TEXT NOT NULL DEFAULT 'Vegetarian',
      difficulty TEXT NOT NULL DEFAULT 'Medium',
      prep_time INTEGER NOT NULL DEFAULT 15,
      cook_time INTEGER NOT NULL DEFAULT 25,
      servings INTEGER NOT NULL DEFAULT 4,
      is_public INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      taught_by TEXT DEFAULT '',
      recipe_owner TEXT DEFAULT '',
      occasion TEXT DEFAULT '',
      family_memory TEXT DEFAULT '',
      special_note TEXT DEFAULT '',
      plating_notes TEXT DEFAULT '',
      tags_json TEXT NOT NULL DEFAULT '[]',
      likes_count INTEGER NOT NULL DEFAULT 0,
      views_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ingredients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      quantity TEXT NOT NULL DEFAULT '',
      unit TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Other',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS recipe_steps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL,
      step_number INTEGER NOT NULL,
      instruction TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 0,
      tip TEXT DEFAULT '',
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cookbooks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      cover_image TEXT NOT NULL DEFAULT '',
      is_public INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cookbook_recipes (
      cookbook_id INTEGER NOT NULL,
      recipe_id INTEGER NOT NULL,
      added_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (cookbook_id, recipe_id),
      FOREIGN KEY (cookbook_id) REFERENCES cookbooks(id) ON DELETE CASCADE,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS favourites (
      user_id INTEGER NOT NULL,
      recipe_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, recipe_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS saved_recipes (
      user_id INTEGER NOT NULL,
      recipe_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, recipe_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cooking_activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      recipe_id INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      cooked_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS likes (
      user_id INTEGER NOT NULL,
      recipe_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, recipe_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comment_replies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      comment_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (comment_id) REFERENCES comments(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (recipe_id, user_id),
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS family_stories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      story_text TEXT NOT NULL,
      family_member TEXT NOT NULL DEFAULT '',
      occasion TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      recipe_id INTEGER,
      is_public INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS shopping_lists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL DEFAULT 'Kitchen Shopping List',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS shopping_list_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      list_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      quantity TEXT NOT NULL DEFAULT '',
      unit TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Other',
      purchased INTEGER NOT NULL DEFAULT 0,
      recipe_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (list_id) REFERENCES shopping_lists(id) ON DELETE CASCADE,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS recipe_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipe_id INTEGER NOT NULL,
      user_id INTEGER,
      viewed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reporter_id INTEGER NOT NULL,
      target_type TEXT NOT NULL CHECK(target_type IN ('recipe', 'comment')),
      target_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_recipes_public ON recipes(is_public, created_at);
    CREATE INDEX IF NOT EXISTS idx_recipes_author ON recipes(author_id);
    CREATE INDEX IF NOT EXISTS idx_ingredients_recipe ON ingredients(recipe_id);
    CREATE INDEX IF NOT EXISTS idx_steps_recipe ON recipe_steps(recipe_id);
    CREATE INDEX IF NOT EXISTS idx_comments_recipe ON comments(recipe_id);
    CREATE INDEX IF NOT EXISTS idx_views_user ON recipe_views(user_id, viewed_at);
    CREATE INDEX IF NOT EXISTS idx_cooking_activity_user ON cooking_activity(user_id, cooked_at);
  `);
  }

  // Safe additive schema migrations (preserves all existing user data)
  ensureColumn('users', 'favorite_cuisines_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('users', 'dietary_preferences_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('users', 'preferred_language', "TEXT NOT NULL DEFAULT 'en'");

  ensureColumn('recipes', 'categories_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('recipes', 'is_featured', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('recipes', 'source_handwriting_image', "TEXT DEFAULT ''");

  seedSampleData();
}

function getOrCreateCurator(
  name: string,
  email: string,
  bio: string,
  location: string,
  avatarUrl: string,
  favoriteCuisines: string[]
): number {
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
  if (existing) return existing.id;

  const res = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, bio, location, avatar_url, favorite_cuisines_json, is_demo)
       VALUES (?, ?, '!demo-profile-locked', ?, ?, ?, ?, 1)`
    )
    .run(name, email, bio, location, avatarUrl, JSON.stringify(favoriteCuisines));
  return res.lastInsertRowid as number;
}

function seedSampleData(): void {
  const demoRecipes = (
    db.prepare('SELECT COUNT(*) as cnt FROM recipes WHERE is_demo = 1').get() as { cnt: number }
  ).cnt;
  const demoCookbooks = (
    db.prepare('SELECT COUNT(*) as cnt FROM cookbooks WHERE is_demo = 1').get() as { cnt: number }
  ).cnt;
  const demoStories = (
    db.prepare('SELECT COUNT(*) as cnt FROM family_stories WHERE is_demo = 1').get() as { cnt: number }
  ).cnt;
  const needsLegacyFix = db
    .prepare(
      `SELECT 1 FROM recipes
       WHERE (slug = 'thakkali-sadam-tomato-rice' AND image_url LIKE '%hero_ammas_feast%')
          OR (slug = 'vegetable-chow-chow-kootu' AND image_url LIKE '%recipe_idli_sambar%')
          OR categories_json = '[]'
       LIMIT 1`
    )
    .get();
  if (demoRecipes >= 26 && demoCookbooks >= 4 && demoStories >= 4 && !needsLegacyFix) {
    return;
  }

  const u1 = getOrCreateCurator(
    'Meenakshi Sundaram',
    'curator-meenakshi@sample.ammaskitchen.local',
    'Keeper of Madurai & Chettinad handwritten kitchen notebooks from three generations.',
    'Madurai, Tamil Nadu',
    '/src/assets/images/story_family_kitchen_1795270947475.jpg',
    ['South Indian', 'Traditional']
  );

  const u2 = getOrCreateCurator(
    'Selvi Natarajan',
    'curator-selvi@sample.ammaskitchen.local',
    'Sunday tiffin maker and coastal Tamil seafood cook sharing heirloom measurements.',
    'Chennai, Tamil Nadu',
    '/src/assets/images/recipe_dosa_chutney_1795270946989.jpg',
    ['South Indian', 'Beverages']
  );

  const u3 = getOrCreateCurator(
    'Karthik Balasubramanian',
    'curator-karthik@sample.ammaskitchen.local',
    'Documenting grandmother’s temple-town lunch recipes alongside quick modern weeknight meals.',
    'Coimbatore, Tamil Nadu',
    '/src/assets/images/recipe_lemon_rice_1795270947802.jpg',
    ['South Indian', 'Healthy food', 'Chinese']
  );

  const u4 = getOrCreateCurator(
    'Ananya Kapoor',
    'curator-ananya@sample.ammaskitchen.local',
    'Home baker and spice enthusiast blending North Indian family classics with Italian & Continental comfort plates.',
    'Bengaluru, Karnataka',
    '/src/assets/images/recipe_paneer_masala_1795621762168.jpg',
    ['North Indian', 'Italian', 'Continental']
  );

  const insertRecipe = db.prepare(`
    INSERT INTO recipes (
      author_id, title, tamil_title, slug, description, image_url,
      cuisine, meal_type, dietary_type, difficulty, prep_time, cook_time, servings,
      is_public, is_demo, is_featured, categories_json, taught_by, recipe_owner, occasion, family_memory,
      special_note, plating_notes, tags_json, likes_count, views_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertIngredient = db.prepare(`
    INSERT INTO ingredients (recipe_id, name, quantity, unit, category, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertStep = db.prepare(`
    INSERT INTO recipe_steps (recipe_id, step_number, instruction, duration_minutes, tip)
    VALUES (?, ?, ?, ?, ?)
  `);

  const sampleRecipes = [
    {
      authorId: u1,
      title: "Amma's Soft Idli & Drumstick Sambar",
      tamilTitle: 'அம்மாவின் மல்லிகைப்பூ இட்லி & முருங்கைக்காய் சாம்பார்',
      slug: 'ammas-soft-idli-drumstick-sambar',
      description:
        'Cloud-soft fermented rice and urad dal idlis paired with fragrant toor dal sambar simmered with drumstick, pearl onions, and freshly roasted sambar masala.',
      imageUrl: '/src/assets/images/recipe_idli_sambar_1795270945922.jpg',
      cuisine: 'South Indian',
      mealType: 'Breakfast',
      dietaryType: 'Vegetarian',
      difficulty: 'Medium',
      prepTime: 25,
      cookTime: 30,
      servings: 4,
      isFeatured: true,
      categories: ['South Indian', 'Breakfast', 'Traditional'],
      taughtBy: 'Amma (Lakshmi Ammal)',
      recipeOwner: 'Family Notebook · 1984',
      occasion: 'Sunday Morning Breakfast',
      familyMemory:
        'Every Sunday at 7 AM, the scent of roasted coriander seeds and simmering sambar woke the entire house before the pressure cooker even whistled.',
      specialNote: 'Use small shallots (chinna vengayam) instead of large onions for authentic sweetness in the sambar.',
      platingNotes: 'Serve four warm idlis on stoneware with a brass bowl of steaming sambar and fresh white coconut chutney.',
      tags: ['South Indian', 'Breakfast', 'Traditional', 'Heirloom'],
      likesCount: 84,
      viewsCount: 410,
      ingredients: [
        { name: 'Idli Rice (Parboiled)', quantity: '2', unit: 'cups', category: 'Grains' },
        { name: 'Whole Urad Dal', quantity: '1/2', unit: 'cup', category: 'Grains' },
        { name: 'Fenugreek Seeds', quantity: '1/2', unit: 'tsp', category: 'Spices' },
        { name: 'Toor Dal', quantity: '3/4', unit: 'cup', category: 'Grains' },
        { name: 'Drumstick (Murungakkai)', quantity: '2', unit: 'stalks', category: 'Vegetables' },
        { name: 'Pearl Onions (Shallots)', quantity: '12', unit: 'whole', category: 'Vegetables' },
        { name: 'Ripe Tomato', quantity: '2', unit: 'medium', category: 'Vegetables' },
        { name: 'Tamarind', quantity: '1', unit: 'small lemon size', category: 'Spices' },
        { name: 'Sambar Powder', quantity: '2', unit: 'tbsp', category: 'Spices' },
        { name: 'Fresh Curry Leaves', quantity: '2', unit: 'sprigs', category: 'Vegetables' },
        { name: 'Ghee or Sesame Oil', quantity: '2', unit: 'tsp', category: 'Dairy' },
      ],
      steps: [
        { instruction: 'Soak idli rice and urad dal with fenugreek seeds separately for 4 hours, grind to an airy batter, and ferment overnight.', durationMinutes: 15, tip: 'Use chilled water when grinding urad dal.' },
        { instruction: 'Pressure cook washed toor dal with turmeric until creamy and mash gently.', durationMinutes: 12, tip: 'Add 2 drops of ghee to keep the cooker clean.' },
        { instruction: 'Sauté pearl onions, tomatoes, and drumstick in sesame oil, then simmer with tamarind extract and sambar powder.', durationMinutes: 10, tip: 'Cook until raw tamarind aroma disappears.' },
        { instruction: 'Fold mashed dal into the vegetables and finish with tempered mustard seeds, hing, and curry leaves.', durationMinutes: 5, tip: 'Cover immediately after tempering.' },
        { instruction: 'Steam batter in greased idli plates for 10 minutes until springy and cloud-soft.', durationMinutes: 10, tip: 'Rest 2 minutes before unmoulding with a wet spoon.' },
      ],
    },
    {
      authorId: u2,
      title: 'Crispy Ghee Roast Masala Dosa',
      tamilTitle: 'நெய் ரோஸ்ட் மசாலா தோசை',
      slug: 'crispy-ghee-roast-masala-dosa',
      description:
        'Paper-thin fermented crepes crisped on cast iron with pure cow ghee, wrapped around turmeric-spiced potato masala and served with chutneys.',
      imageUrl: '/src/assets/images/recipe_dosa_chutney_1795270946989.jpg',
      cuisine: 'South Indian',
      mealType: 'Breakfast',
      dietaryType: 'Vegetarian',
      difficulty: 'Medium',
      prepTime: 20,
      cookTime: 20,
      servings: 4,
      isFeatured: true,
      categories: ['South Indian', 'Breakfast', 'Traditional'],
      taughtBy: 'Chithi (Aunt Kalyani)',
      recipeOwner: 'Chennai Tiffin Diary',
      occasion: 'Weekend Family Brunch',
      familyMemory: 'My aunt could tell when the cast-iron tawa was ready simply by listening to the hiss of a single sprinkle of water.',
      specialNote: 'Soak a tablespoon of chana dal with the dosa rice for golden crispiness.',
      platingNotes: 'Fold cleanly on a banana leaf with coconut and tomato chutney.',
      tags: ['Tiffin', 'Crispy', 'South Indian'],
      likesCount: 78,
      viewsCount: 365,
      ingredients: [
        { name: 'Fermented Dosa Batter', quantity: '4', unit: 'cups', category: 'Grains' },
        { name: 'Potatoes (Boiled & Mashed)', quantity: '4', unit: 'medium', category: 'Vegetables' },
        { name: 'Yellow Onion (Sliced)', quantity: '2', unit: 'medium', category: 'Vegetables' },
        { name: 'Green Chillies', quantity: '3', unit: 'whole', category: 'Vegetables' },
        { name: 'Pure Cow Ghee', quantity: '4', unit: 'tbsp', category: 'Dairy' },
        { name: 'Mustard Seeds', quantity: '1', unit: 'tsp', category: 'Spices' },
        { name: 'Turmeric Powder', quantity: '1/2', unit: 'tsp', category: 'Spices' },
        { name: 'Fresh Curry Leaves', quantity: '2', unit: 'sprigs', category: 'Vegetables' },
      ],
      steps: [
        { instruction: 'Temper mustard seeds, chana dal, green chillies, and curry leaves; sauté sliced onions until soft.', durationMinutes: 6, tip: 'Keep onions sweet rather than browned.' },
        { instruction: 'Fold in turmeric, salt, and roughly mashed boiled potatoes with fresh coriander.', durationMinutes: 5, tip: 'Splash 2 tbsp water so filling stays moist.' },
        { instruction: 'Pour a ladle of batter onto a hot cast-iron tawa and spiral thinly outward.', durationMinutes: 3, tip: 'Rub tawa with a halved oiled onion between dosas.' },
        { instruction: 'Drizzle warm ghee until golden brown, spoon potato masala down the center, and fold.', durationMinutes: 4, tip: 'Serve straight off the griddle.' },
      ],
    },
    {
      authorId: u1,
      title: 'Ghee Ven Pongal & Pepper Vadai',
      tamilTitle: 'நெய் வெண் பொங்கல் & மிளகு வடை',
      slug: 'ghee-ven-pongal-vada',
      description:
        'Silky comfort porridge of raw rice and roasted moong dal drenched in sizzling ghee, crushed black pepper, cumin, ginger, and golden cashews.',
      imageUrl: '/src/assets/images/recipe_ven_pongal_1795621761651.jpg',
      cuisine: 'South Indian',
      mealType: 'Breakfast',
      dietaryType: 'Vegetarian',
      difficulty: 'Traditional',
      prepTime: 10,
      cookTime: 25,
      servings: 4,
      isFeatured: true,
      categories: ['South Indian', 'Breakfast', 'Traditional'],
      taughtBy: 'Paati Janaki',
      recipeOwner: 'Margazhi Temple Mornings',
      occasion: 'Winter Mornings & Pongal',
      familyMemory: 'Served steaming in brass bowls on misty December mornings after temple visits.',
      specialNote: 'Coarsely crush black pepper and cumin in a mortar rather than using fine powder.',
      platingNotes: 'Make a small well in the pongal mound and pour the sizzling cashew-pepper ghee right on top.',
      tags: ['South Indian', 'Breakfast', 'Traditional'],
      likesCount: 61,
      viewsCount: 245,
      ingredients: [
        { name: 'Raw Rice (Pacharisi)', quantity: '1', unit: 'cup', category: 'Grains' },
        { name: 'Yellow Moong Dal', quantity: '1/2', unit: 'cup', category: 'Grains' },
        { name: 'Pure Cow Ghee', quantity: '4', unit: 'tbsp', category: 'Dairy' },
        { name: 'Whole Black Peppercorns', quantity: '1 1/2', unit: 'tsp', category: 'Spices' },
        { name: 'Cumin Seeds', quantity: '1 1/2', unit: 'tsp', category: 'Spices' },
        { name: 'Grated Fresh Ginger', quantity: '1', unit: 'tbsp', category: 'Vegetables' },
        { name: 'Whole Cashews', quantity: '15', unit: 'whole', category: 'Other' },
        { name: 'Fresh Curry Leaves', quantity: '2', unit: 'sprigs', category: 'Vegetables' },
      ],
      steps: [
        { instruction: 'Dry roast moong dal until aromatic, wash with raw rice, and pressure cook with 4.5 cups water until soft and creamy.', durationMinutes: 15, tip: 'Mash lightly with a ladle while piping hot.' },
        { instruction: 'Warm ghee in a tadka pan; fry cashews golden, then crackle crushed pepper, cumin, ginger, hing, and curry leaves.', durationMinutes: 5, tip: 'Keep flame low so cumin does not scorch.' },
        { instruction: 'Pour aromatic ghee tempering over the warm pongal and fold gently.', durationMinutes: 3, tip: 'Serve with brinjal gothsu and coconut chutney.' },
      ],
    },
    {
      authorId: u2,
      title: 'Lacy Appam & Coconut Vegetable Stew',
      tamilTitle: 'ஆப்பம் & தேங்காய் பால் ஸ்டூ',
      slug: 'kerala-appam-coconut-vegetable-stew',
      description:
        'Crisp-rimmed, soft-centered fermented rice hoppers paired with a mild, cardamom-scented coconut milk stew brimming with carrots, peas, and potatoes.',
      imageUrl: '/src/assets/images/recipe_appam_stew_1795621762276.jpg',
      cuisine: 'South Indian',
      mealType: 'Breakfast',
      dietaryType: 'Vegan',
      difficulty: 'Medium',
      prepTime: 20,
      cookTime: 25,
      servings: 4,
      isFeatured: false,
      categories: ['South Indian', 'Breakfast', 'Healthy food', 'Traditional'],
      taughtBy: 'Ammamma',
      recipeOwner: 'Coastal Kitchen Notes',
      occasion: 'Easter & Sunday Morning',
      familyMemory: 'Swirling the curved appachatti pan was an art my grandmother taught us on rainy Sunday mornings.',
      specialNote: 'Always finish the stew with thick first-press coconut milk off the boil.',
      platingNotes: 'Stack lacy appams beside a deep bowl of creamy white stew dotted with green curry leaves.',
      tags: ['Vegan', 'Healthy food', 'South Indian'],
      likesCount: 53,
      viewsCount: 210,
      ingredients: [
        { name: 'Fermented Appam Batter', quantity: '3', unit: 'cups', category: 'Grains' },
        { name: 'Thick Coconut Milk', quantity: '1', unit: 'cup', category: 'Fruits' },
        { name: 'Thin Coconut Milk', quantity: '1 1/2', unit: 'cups', category: 'Fruits' },
        { name: 'Carrot & Potato (Cubed)', quantity: '2', unit: 'cups', category: 'Vegetables' },
        { name: 'Green Peas', quantity: '1/2', unit: 'cup', category: 'Vegetables' },
        { name: 'Fresh Ginger (Julienne)', quantity: '1', unit: 'tbsp', category: 'Vegetables' },
        { name: 'Coconut Oil', quantity: '2', unit: 'tbsp', category: 'Other' },
        { name: 'Green Cardamom & Cinnamon', quantity: '3', unit: 'pods', category: 'Spices' },
      ],
      steps: [
        { instruction: 'Sauté ginger, sliced shallots, green chillies, and whole spices gently in fragrant coconut oil.', durationMinutes: 5, tip: 'Do not brown the shallots; keep the stew pearly white.' },
        { instruction: 'Simmer diced vegetables and green peas in thin coconut milk until tender.', durationMinutes: 12, tip: 'Cut vegetables uniformly.' },
        { instruction: 'Lower heat, pour thick first-press coconut milk and curry leaves, then remove from flame.', durationMinutes: 3, tip: 'Never boil after adding thick coconut milk.' },
        { instruction: 'Swirl appam batter in a heated curved pan, cover, and steam until edges are crisp and lace-like.', durationMinutes: 5, tip: 'Serve warm with stew.' },
      ],
    },
    {
      authorId: u1,
      title: 'Madurai Seeraga Samba Chicken Biryani',
      tamilTitle: 'மதுரை சீரக சம்பா சிக்கன் பிரியாணி',
      slug: 'madurai-seeraga-samba-chicken-biryani',
      description:
        'Aromatic short-grain seeraga samba rice slow-cooked in a brass handi with stone-ground mint-coriander masala, tender chicken, and shallots.',
      imageUrl: '/src/assets/images/recipe_chicken_biryani_1795270947409.jpg',
      cuisine: 'South Indian',
      mealType: 'Dinner',
      dietaryType: 'Non-vegetarian',
      difficulty: 'Traditional',
      prepTime: 35,
      cookTime: 40,
      servings: 6,
      isFeatured: true,
      categories: ['South Indian', 'Dinner', 'Traditional'],
      taughtBy: 'Grandmother (Paati Janaki)',
      recipeOwner: 'Madurai Wedding Feast Notes',
      occasion: 'Festivals & Family Gatherings',
      familyMemory: 'Paati never measured spices with spoons—she used a small brass tumbler and always added a pinch of toasted fennel.',
      specialNote: 'Use aged Seeraga Samba rice rather than long basmati for authentic Madurai fragrance.',
      platingNotes: 'Present in the brass pot with crisp fried shallots and chilled onion raita.',
      tags: ['Festive', 'Seeraga Samba', 'South Indian'],
      likesCount: 96,
      viewsCount: 480,
      ingredients: [
        { name: 'Seeraga Samba Rice', quantity: '3', unit: 'cups', category: 'Grains' },
        { name: 'Bone-in Chicken Pieces', quantity: '800', unit: 'g', category: 'Meat and seafood' },
        { name: 'Pearl Onions (Shallots)', quantity: '200', unit: 'g', category: 'Vegetables' },
        { name: 'Fresh Mint Leaves', quantity: '1', unit: 'cup', category: 'Vegetables' },
        { name: 'Fresh Coriander Leaves', quantity: '1', unit: 'cup', category: 'Vegetables' },
        { name: 'Thick Curd (Yogurt)', quantity: '1/2', unit: 'cup', category: 'Dairy' },
        { name: 'Pure Cow Ghee', quantity: '3', unit: 'tbsp', category: 'Dairy' },
        { name: 'Ginger Garlic Paste', quantity: '2', unit: 'tbsp', category: 'Vegetables' },
      ],
      steps: [
        { instruction: 'Soak seeraga samba rice for 20 minutes and drain well.', durationMinutes: 20, tip: 'Do not oversoak short grains.' },
        { instruction: 'Grind shallots, green chillies, mint, and coriander into a coarse aromatic paste.', durationMinutes: 5, tip: 'Use minimal water.' },
        { instruction: 'Bloom whole spices in ghee, sauté onions and green paste, then sear marinated chicken.', durationMinutes: 12, tip: 'Let oil separate gently along the sides.' },
        { instruction: 'Fold in rice with measured hot water, seal tightly, and cook on low dum for 15 minutes.', durationMinutes: 18, tip: 'Rest 10 minutes unopened before fluffing.' },
      ],
    },
    {
      authorId: u2,
      title: 'Karaikudi Meen Kuzhambu (Claypot Fish Curry)',
      tamilTitle: 'காரைக்குடி மண் சட்டி மீன் குழம்பு',
      slug: 'karaikudi-meen-kuzhambu',
      description:
        'Tangy, deeply spiced coastal Tamil fish curry slow-simmered in a seasoned earthen clay chatti with tamarind, roasted fenugreek, garlic, and shallots.',
      imageUrl: '/src/assets/images/recipe_fish_curry_1795270946976.jpg',
      cuisine: 'South Indian',
      mealType: 'Lunch',
      dietaryType: 'Non-vegetarian',
      difficulty: 'Traditional',
      prepTime: 25,
      cookTime: 30,
      servings: 4,
      isFeatured: true,
      categories: ['South Indian', 'Lunch', 'Traditional'],
      taughtBy: 'Amma & Periamma',
      recipeOwner: 'Coastal Kitchen Chronicle',
      occasion: 'Sunday Family Lunch',
      familyMemory: 'Amma always insisted that meen kuzhambu tastes twice as good the next morning after resting overnight in the clay pot.',
      specialNote: 'Gingelly oil and uncrushed garlic pods give the gravy its signature warmth.',
      platingNotes: 'Bring the claypot directly to the table beside steamed ponni rice.',
      tags: ['Claypot', 'Seafood', 'South Indian'],
      likesCount: 74,
      viewsCount: 332,
      ingredients: [
        { name: 'Seer Fish Steaks', quantity: '500', unit: 'g', category: 'Meat and seafood' },
        { name: 'Tamarind', quantity: '1', unit: 'large lemon size', category: 'Spices' },
        { name: 'Pearl Onions (Shallots)', quantity: '15', unit: 'whole', category: 'Vegetables' },
        { name: 'Garlic Cloves', quantity: '12', unit: 'whole', category: 'Vegetables' },
        { name: 'Ripe Tomatoes', quantity: '2', unit: 'medium', category: 'Vegetables' },
        { name: 'Sesame Oil (Nallennai)', quantity: '3', unit: 'tbsp', category: 'Other' },
        { name: 'Fenugreek Seeds', quantity: '1/2', unit: 'tsp', category: 'Spices' },
        { name: 'Red Chilli & Coriander Powder', quantity: '3', unit: 'tbsp', category: 'Spices' },
      ],
      steps: [
        { instruction: 'Extract smooth tamarind juice by soaking in warm water for 15 minutes.', durationMinutes: 15, tip: 'Strain twice.' },
        { instruction: 'Crackle mustard and fenugreek in sesame oil, then sauté whole garlic cloves, shallots, and curry leaves.', durationMinutes: 8, tip: 'Keep flame medium.' },
        { instruction: 'Cook tomatoes down, stir in spices and tamarind water, and simmer until thick.', durationMinutes: 12, tip: 'Wait until sesame oil rises.' },
        { instruction: 'Slide fish steaks gently into the pot and swirl rather than stirring with a spoon.', durationMinutes: 7, tip: 'Finish with a raw sesame oil drizzle.' },
      ],
    },
    {
      authorId: u3,
      title: 'Temple-Style Lemon Rice (Elumichai Sadam)',
      tamilTitle: 'கோவில் எலுமிச்சை சாதம்',
      slug: 'temple-style-lemon-rice',
      description:
        'Sun-bright cooked ponni rice tossed with fresh lemon juice, turmeric, crunchy roasted peanuts, chana dal, and crisp curry leaves.',
      imageUrl: '/src/assets/images/recipe_lemon_rice_1795270947802.jpg',
      cuisine: 'South Indian',
      mealType: 'Lunch',
      dietaryType: 'Vegan',
      difficulty: 'Easy',
      prepTime: 10,
      cookTime: 15,
      servings: 3,
      isFeatured: false,
      categories: ['South Indian', 'Lunch', 'Traditional'],
      taughtBy: 'Appa & Grandmother',
      recipeOwner: 'Train Journey Tiffin Box',
      occasion: 'Picnics & Travel',
      familyMemory: 'Packed warm in banana-leaf-lined steel tiffin carriers for every train journey from Coimbatore.',
      specialNote: 'Always turn off heat before adding fresh lemon juice so it stays bright.',
      platingNotes: 'Mound in a ceramic bowl topped with toasted peanuts and curry leaves.',
      tags: ['Quick', 'Vegan', 'Travel Tiffin'],
      likesCount: 49,
      viewsCount: 220,
      ingredients: [
        { name: 'Cooked Ponni Rice (Cooled)', quantity: '3', unit: 'cups', category: 'Grains' },
        { name: 'Fresh Lemon Juice', quantity: '3', unit: 'tbsp', category: 'Vegetables' },
        { name: 'Raw Peanuts', quantity: '1/4', unit: 'cup', category: 'Other' },
        { name: 'Chana Dal', quantity: '1', unit: 'tbsp', category: 'Grains' },
        { name: 'Turmeric Powder', quantity: '1/2', unit: 'tsp', category: 'Spices' },
        { name: 'Mustard Seeds', quantity: '1', unit: 'tsp', category: 'Spices' },
        { name: 'Sesame Oil', quantity: '2', unit: 'tbsp', category: 'Other' },
        { name: 'Fresh Curry Leaves', quantity: '2', unit: 'sprigs', category: 'Vegetables' },
      ],
      steps: [
        { instruction: 'Spread cooked rice on a wide plate with 1 tsp sesame oil so grains remain distinct.', durationMinutes: 5, tip: 'Let steam escape completely.' },
        { instruction: 'Toast peanuts and chana dal with mustard seeds, green chillies, and curry leaves; stir turmeric off heat.', durationMinutes: 5, tip: 'Keep peanuts crunchy.' },
        { instruction: 'Pour tempering and lemon juice over rice, add salt, and fold gently.', durationMinutes: 3, tip: 'Rest 15 minutes before packing.' },
      ],
    },
    {
      authorId: u3,
      title: 'Thakkali Sadam (Spiced One-Pot Tomato Rice)',
      tamilTitle: 'தக்காளி சாதம்',
      slug: 'thakkali-sadam-tomato-rice',
      description:
        'Comforting one-pot South Indian tomato rice simmered with sweet country tomatoes, shallots, ginger-garlic, fried cashews, and fragrant mint.',
      imageUrl: '/src/assets/images/recipe_tomato_rice_1795621918847.jpg',
      cuisine: 'South Indian',
      mealType: 'Lunch',
      dietaryType: 'Vegetarian',
      difficulty: 'Easy',
      prepTime: 15,
      cookTime: 20,
      servings: 4,
      isFeatured: false,
      categories: ['South Indian', 'Lunch'],
      taughtBy: 'Amma',
      recipeOwner: 'College Hostel Care Package',
      occasion: 'Busy Weeknight Comfort',
      familyMemory: 'The very first dish Amma taught me over a Sunday phone call when I moved into my first apartment.',
      specialNote: 'Use slightly tart country tomatoes (nattu thakkali) for bright acidity.',
      platingNotes: 'Serve warm with crisp fried cashews, papadum, and cucumber raita.',
      tags: ['One-Pot', 'Student Favourite', 'South Indian'],
      likesCount: 44,
      viewsCount: 190,
      ingredients: [
        { name: 'Seeraga Samba or Ponni Rice', quantity: '1 1/2', unit: 'cups', category: 'Grains' },
        { name: 'Ripe Country Tomatoes', quantity: '4', unit: 'medium', category: 'Vegetables' },
        { name: 'Onion (Thinly Sliced)', quantity: '2', unit: 'medium', category: 'Vegetables' },
        { name: 'Ginger Garlic Paste', quantity: '1', unit: 'tbsp', category: 'Vegetables' },
        { name: 'Fennel Seeds', quantity: '1', unit: 'tsp', category: 'Spices' },
        { name: 'Fresh Mint & Coriander', quantity: '1/2', unit: 'cup', category: 'Vegetables' },
        { name: 'Roasted Cashews', quantity: '12', unit: 'whole', category: 'Other' },
        { name: 'Ghee', quantity: '1', unit: 'tbsp', category: 'Dairy' },
      ],
      steps: [
        { instruction: 'Bloom cinnamon, clove, and fennel in ghee and sauté sliced onions until golden.', durationMinutes: 6, tip: 'Patiently caramelize onions.' },
        { instruction: 'Cook ginger-garlic and chopped tomatoes down into a glossy spiced base.', durationMinutes: 8, tip: 'Salt early to soften tomatoes.' },
        { instruction: 'Simmer soaked rice with herbs and water until fluffy; crown with fried cashews.', durationMinutes: 12, tip: 'Fluff with a fork after resting 5 minutes.' },
      ],
    },
    {
      authorId: u1,
      title: 'Vegetable Chow Chow Kootu',
      tamilTitle: 'சௌ சௌ பாசிப்பருப்பு கூட்டு',
      slug: 'vegetable-chow-chow-kootu',
      description:
        'Velvety moong dal stew simmered with tender chayote squash and finished with freshly ground coconut, cumin, and mild black pepper.',
      imageUrl: '/src/assets/images/recipe_chow_kootu_1795621919457.jpg',
      cuisine: 'South Indian',
      mealType: 'Lunch',
      dietaryType: 'Vegan',
      difficulty: 'Easy',
      prepTime: 15,
      cookTime: 20,
      servings: 4,
      isFeatured: false,
      categories: ['South Indian', 'Lunch', 'Healthy food', 'Traditional'],
      taughtBy: 'Paati',
      recipeOwner: 'Everyday Home Meals',
      occasion: 'Nourishing Home Lunch',
      familyMemory: 'Whenever anyone felt tired, Paati made mild chow chow kootu with hot rice and ghee.',
      specialNote: 'Grind fresh coconut with cumin at the end for sweet aroma.',
      platingNotes: 'Ladle into an earthen bowl beside steamed rice and crisp tadka.',
      tags: ['Healthy food', 'Vegan', 'South Indian'],
      likesCount: 38,
      viewsCount: 154,
      ingredients: [
        { name: 'Chow Chow (Chayote Squash)', quantity: '2', unit: 'medium', category: 'Vegetables' },
        { name: 'Yellow Moong Dal', quantity: '1/2', unit: 'cup', category: 'Grains' },
        { name: 'Fresh Grated Coconut', quantity: '1/2', unit: 'cup', category: 'Fruits' },
        { name: 'Cumin Seeds', quantity: '1', unit: 'tsp', category: 'Spices' },
        { name: 'Green Chilli', quantity: '2', unit: 'whole', category: 'Vegetables' },
        { name: 'Mustard & Urad Dal', quantity: '1', unit: 'tsp', category: 'Spices' },
        { name: 'Fresh Curry Leaves', quantity: '1', unit: 'sprig', category: 'Vegetables' },
      ],
      steps: [
        { instruction: 'Simmer cubed chow chow and rinsed moong dal with turmeric until tender.', durationMinutes: 12, tip: 'Keep squash cubes intact.' },
        { instruction: 'Grind fresh coconut, cumin, and green chilli smooth and fold into the stew.', durationMinutes: 4, tip: 'Simmer gently for 2 minutes.' },
        { instruction: 'Finish with a crisp tadka of mustard seeds, red chilli, and curry leaves.', durationMinutes: 3, tip: 'Pairs with tangy rasam rice.' },
      ],
    },
    {
      authorId: u1,
      title: 'Nei Paruppu Payasam (Festive Moong Dal Sweet)',
      tamilTitle: 'நெய் பாசிப்பருப்பு பாயசம்',
      slug: 'nei-paruppu-payasam',
      description:
        'Silky golden moong dal pudding sweetened with pure palm jaggery, enriched with thick coconut milk, crushed cardamom, and ghee-roasted cashews.',
      imageUrl: '/src/assets/images/recipe_payasam_sweet_1795270946883.jpg',
      cuisine: 'South Indian',
      mealType: 'Desserts',
      dietaryType: 'Vegetarian',
      difficulty: 'Easy',
      prepTime: 10,
      cookTime: 25,
      servings: 6,
      isFeatured: true,
      categories: ['South Indian', 'Desserts', 'Traditional'],
      taughtBy: 'Amma & Paati',
      recipeOwner: 'Pongal & Diwali Ledger',
      occasion: 'Pongal & Birthdays',
      familyMemory: 'Made in the brass uruli on every birthday morning before anyone left the house.',
      specialNote: 'Cool slightly before adding first-press coconut milk.',
      platingNotes: 'Serve warm in an antique brass bowl crowned with roasted cashews.',
      tags: ['Desserts', 'Festive', 'Traditional'],
      likesCount: 68,
      viewsCount: 280,
      ingredients: [
        { name: 'Yellow Moong Dal', quantity: '1', unit: 'cup', category: 'Grains' },
        { name: 'Grated Jaggery', quantity: '1 1/4', unit: 'cups', category: 'Spices' },
        { name: 'Thick Coconut Milk', quantity: '1', unit: 'cup', category: 'Fruits' },
        { name: 'Pure Cow Ghee', quantity: '3', unit: 'tbsp', category: 'Dairy' },
        { name: 'Whole Cashews', quantity: '15', unit: 'whole', category: 'Other' },
        { name: 'Green Cardamom Pods', quantity: '4', unit: 'pods', category: 'Spices' },
      ],
      steps: [
        { instruction: 'Dry roast moong dal until nutty, then simmer until creamy.', durationMinutes: 14, tip: 'Roasting unlocks caramel notes.' },
        { instruction: 'Melt and strain jaggery syrup into the cooked dal and simmer 6 minutes.', durationMinutes: 6, tip: 'Stir continuously.' },
        { instruction: 'Fold in thick coconut milk, crushed cardamom, and ghee-roasted cashews off high heat.', durationMinutes: 5, tip: 'Avoid boiling coconut milk.' },
      ],
    },
    {
      authorId: u2,
      title: 'Madras Brass Filter Kaapi',
      tamilTitle: 'மெட்ராஸ் டிகிரி ஃபில்டர் காபி',
      slug: 'madras-brass-filter-kaapi',
      description:
        'Velvety slow-dripped South Indian roast-and-chicory coffee decoction whisked with frothy farm milk and poured between brass davara and tumbler.',
      imageUrl: '/src/assets/images/recipe_filter_kaapi_1795621761157.jpg',
      cuisine: 'South Indian',
      mealType: 'Beverages',
      dietaryType: 'Vegetarian',
      difficulty: 'Traditional',
      prepTime: 15,
      cookTime: 5,
      servings: 2,
      isFeatured: true,
      categories: ['South Indian', 'Beverages', 'Traditional'],
      taughtBy: 'Thatha (Grandfather)',
      recipeOwner: 'Morning Veranda Ritual',
      occasion: 'Every Morning at 6 AM',
      familyMemory: 'The sound of frothy coffee arcing back and forth between brass davara and tumbler meant the morning newspaper had arrived.',
      specialNote: '80% Peaberry roast coffee with 20% chicory produces classic thick decoction.',
      platingNotes: 'Pour from height into a hot brass tumbler & davara until thick foam forms.',
      tags: ['Beverages', 'Traditional', 'Morning'],
      likesCount: 89,
      viewsCount: 390,
      ingredients: [
        { name: 'South Indian Filter Coffee Powder (80:20)', quantity: '3', unit: 'tbsp', category: 'Other' },
        { name: 'Boiling Water', quantity: '3/4', unit: 'cup', category: 'Other' },
        { name: 'Whole Milk (Freshly Boiled)', quantity: '1 1/2', unit: 'cups', category: 'Dairy' },
        { name: 'Cane Sugar or Jaggery', quantity: '2', unit: 'tsp', category: 'Spices' },
      ],
      steps: [
        { instruction: 'Pack coffee powder lightly into the upper chamber of a brass coffee filter and press gently with the plunger.', durationMinutes: 2, tip: 'Do not tamp too tightly or drip stalls.' },
        { instruction: 'Pour just-boiled water over the plunger, cover, and steep 15 minutes for rich first decoction.', durationMinutes: 15, tip: 'First decoction carries the finest aroma.' },
        { instruction: 'Pour 2 tbsp warm decoction into sugar and top with boiling frothy milk, tossing between davara and tumbler.', durationMinutes: 3, tip: 'Serve piping hot.' },
      ],
    },
    {
      authorId: u1,
      title: 'Crispy Medu Vada & Onion Samosas',
      tamilTitle: 'மொறுமொறு உளுந்து வடை & சமோசா',
      slug: 'crispy-medu-vada-onion-samosas',
      description:
        'Golden ring-shaped black-gram lentil fritters studded with crushed peppercorns and curry leaves, paired with flaky spiced onion samosas and mint chutney.',
      imageUrl: '/src/assets/images/recipe_crispy_snacks_1795621866596.jpg',
      cuisine: 'South Indian',
      mealType: 'Snacks',
      dietaryType: 'Vegan',
      difficulty: 'Medium',
      prepTime: 25,
      cookTime: 20,
      servings: 6,
      isFeatured: false,
      categories: ['South Indian', 'Snacks', 'Traditional'],
      taughtBy: 'Periamma',
      recipeOwner: 'Monsoon Evening Tiffin',
      occasion: 'Rainy Evenings & Tea Time',
      familyMemory: 'Whenever thunderclouds rolled over Madurai, the sound of crisp vadas frying always accompanied hot chai.',
      specialNote: 'Use ice-cold water in small splashes while grinding urad dal so the batter floats in water.',
      platingNotes: 'Arrange crisp vadas and samosas over banana leaf with green mint chutney and red chilli dip.',
      tags: ['Snacks', 'Crispy', 'Vegan'],
      likesCount: 62,
      viewsCount: 265,
      ingredients: [
        { name: 'Whole Urad Dal', quantity: '1', unit: 'cup', category: 'Grains' },
        { name: 'Pearl Onions (Finely Chopped)', quantity: '1/2', unit: 'cup', category: 'Vegetables' },
        { name: 'Crushed Black Peppercorns', quantity: '1', unit: 'tsp', category: 'Spices' },
        { name: 'Green Chillies & Ginger', quantity: '2', unit: 'tbsp', category: 'Vegetables' },
        { name: 'Fresh Curry Leaves', quantity: '2', unit: 'sprigs', category: 'Vegetables' },
        { name: 'Rice Flour (for crisp crust)', quantity: '1', unit: 'tbsp', category: 'Grains' },
      ],
      steps: [
        { instruction: 'Soak urad dal 2 hours, drain completely, and grind into a fluffy, butter-light batter.', durationMinutes: 15, tip: 'Test a tiny drop in water—it must float.' },
        { instruction: 'Fold in chopped shallots, ginger, green chillies, peppercorns, curry leaves, and salt.', durationMinutes: 5, tip: 'Add salt just before frying.' },
        { instruction: 'Shape rings with wet palms and fry in medium-hot oil until deep golden and crisp.', durationMinutes: 12, tip: 'Serve immediately with chutney.' },
      ],
    },
    {
      authorId: u4,
      title: 'Creamy Paneer Butter Masala & Garlic Naan',
      tamilTitle: 'பன்னீர் பட்டர் மசாலா & பூண்டு நான்',
      slug: 'creamy-paneer-butter-masala-naan',
      description:
        'Velvety spiced tomato-cashew makhani gravy simmering soft cottage cheese cubes with roasted kasuri methi, finished with butter and blistered garlic naan.',
      imageUrl: '/src/assets/images/recipe_paneer_masala_1795621762168.jpg',
      cuisine: 'North Indian',
      mealType: 'Dinner',
      dietaryType: 'Vegetarian',
      difficulty: 'Medium',
      prepTime: 20,
      cookTime: 25,
      servings: 4,
      isFeatured: true,
      categories: ['North Indian', 'Dinner'],
      taughtBy: 'Masi (Aunt Kavita)',
      recipeOwner: 'Delhi Weekend Feast',
      occasion: 'Family Dinner & Celebrations',
      familyMemory: 'The dish everyone requested after exams—rich enough for a restaurant feast yet clean and comforting from home.',
      specialNote: 'Crush dried fenugreek leaves (kasuri methi) between warmed palms right at the end.',
      platingNotes: 'Swirl fresh cream over the copper handi and serve alongside warm blistered garlic naan.',
      tags: ['North Indian', 'Dinner', 'Paneer'],
      likesCount: 91,
      viewsCount: 440,
      ingredients: [
        { name: 'Fresh Paneer Cubes', quantity: '300', unit: 'g', category: 'Dairy' },
        { name: 'Ripe Red Tomatoes', quantity: '5', unit: 'medium', category: 'Vegetables' },
        { name: 'Raw Cashews (Soaked)', quantity: '15', unit: 'whole', category: 'Other' },
        { name: 'Unsalted Butter', quantity: '3', unit: 'tbsp', category: 'Dairy' },
        { name: 'Kashmiri Red Chilli Powder', quantity: '1 1/2', unit: 'tsp', category: 'Spices' },
        { name: 'Garam Masala & Kasuri Methi', quantity: '1', unit: 'tbsp', category: 'Spices' },
        { name: 'Garlic Naan Breads', quantity: '4', unit: 'pieces', category: 'Grains' },
      ],
      steps: [
        { instruction: 'Simmer tomatoes, soaked cashews, ginger, garlic, and cardamom in butter until soft, then blend silky smooth and strain.', durationMinutes: 14, tip: 'Straining creates velvet restaurant texture.' },
        { instruction: 'Cook Kashmiri chilli and strained puree gently until butter shines along the edges.', durationMinutes: 8, tip: 'Stir frequently on medium-low.' },
        { instruction: 'Fold in soft paneer cubes, garam masala, cream swirl, and crushed kasuri methi.', durationMinutes: 5, tip: 'Soak paneer in warm water 5 mins first for softness.' },
      ],
    },
    {
      authorId: u4,
      title: 'Punjabi Dal Tadka & Amritsari Chole',
      tamilTitle: 'பஞ்சாபி தால் தட்கா & சோலே மசாலா',
      slug: 'punjabi-dal-tadka-chole-masala',
      description:
        'Smoky yellow lentils tempered with cumin, garlic, and dried red chillies alongside spiced chickpea masala and fragrant jeera rice.',
      imageUrl: '/src/assets/images/recipe_chole_tadka_1795621763407.jpg',
      cuisine: 'North Indian',
      mealType: 'Lunch',
      dietaryType: 'Vegan',
      difficulty: 'Easy',
      prepTime: 15,
      cookTime: 30,
      servings: 4,
      isFeatured: false,
      categories: ['North Indian', 'Lunch', 'Healthy food'],
      taughtBy: 'Nani',
      recipeOwner: 'Punjabi Dhaba Classics',
      occasion: 'Sunday Comfort Lunch',
      familyMemory: 'The dual tadka—first in the pot, second crackling at the table—always made everyone grab their bowls faster.',
      specialNote: 'Use a pinch of dried mango powder (amchoor) in chole for sharp tang.',
      platingNotes: 'Serve steaming in hammered bowls beside fluffy cumin-flecked basmati rice.',
      tags: ['North Indian', 'Protein-Rich', 'Vegan'],
      likesCount: 55,
      viewsCount: 230,
      ingredients: [
        { name: 'Toor & Masoor Dal Blend', quantity: '1', unit: 'cup', category: 'Grains' },
        { name: 'Boiled Chickpeas (Kabuli Chana)', quantity: '1 1/2', unit: 'cups', category: 'Grains' },
        { name: 'Onions & Tomatoes (Chopped)', quantity: '2', unit: 'cups', category: 'Vegetables' },
        { name: 'Garlic Cloves (Sliced)', quantity: '6', unit: 'cloves', category: 'Vegetables' },
        { name: 'Cumin Seeds & Dried Red Chillies', quantity: '1', unit: 'tbsp', category: 'Spices' },
        { name: 'Chole Masala & Amchoor', quantity: '2', unit: 'tsp', category: 'Spices' },
      ],
      steps: [
        { instruction: 'Pressure cook rinsed lentils with turmeric and salt until creamy; simmer chickpeas separately with onion-tomato masala.', durationMinutes: 20, tip: 'Mash a few chickpeas to thicken gravy naturally.' },
        { instruction: 'Sizzle cumin seeds, sliced garlic, hing, and whole red chillies in oil until fragrant.', durationMinutes: 4, tip: 'Add Kashmiri chilli off flame for bright red swirl.' },
        { instruction: 'Pour sizzling garlic tadka over the steaming lentils and serve with jeera rice.', durationMinutes: 2, tip: 'Garnish with fresh ginger juliennes.' },
      ],
    },
    {
      authorId: u4,
      title: 'Warm Saffron & Cardamom Gulab Jamun',
      tamilTitle: 'குங்குமப்பூ குலாப் ஜாமுன்',
      slug: 'saffron-cardamom-gulab-jamun',
      description:
        'Melt-in-the-mouth golden khoya milk-solid dumplings soaked in rosewater, saffron, and green cardamom sugar syrup.',
      imageUrl: '/src/assets/images/recipe_gulab_jamun_1795621762417.jpg',
      cuisine: 'North Indian',
      mealType: 'Desserts',
      dietaryType: 'Vegetarian',
      difficulty: 'Medium',
      prepTime: 20,
      cookTime: 25,
      servings: 8,
      isFeatured: true,
      categories: ['North Indian', 'Desserts', 'Traditional'],
      taughtBy: 'Badi Maa',
      recipeOwner: 'Diwali Sweet Box',
      occasion: 'Diwali, Weddings & Celebrations',
      familyMemory: 'Rolling tiny smooth dough spheres together around the dining table every Diwali eve.',
      specialNote: 'Fry slowly on very low heat while swirling oil gently so cores cook evenly.',
      platingNotes: 'Present warm in a brass bowl topped with slivered pistachios and saffron strands.',
      tags: ['Desserts', 'Festive', 'North Indian'],
      likesCount: 82,
      viewsCount: 350,
      ingredients: [
        { name: 'Fresh Khoya (Mawa)', quantity: '250', unit: 'g', category: 'Dairy' },
        { name: 'All-Purpose Flour (Maida)', quantity: '3', unit: 'tbsp', category: 'Grains' },
        { name: 'Sugar', quantity: '1 1/2', unit: 'cups', category: 'Spices' },
        { name: 'Green Cardamom & Saffron', quantity: '5', unit: 'pods', category: 'Spices' },
        { name: 'Rosewater', quantity: '1', unit: 'tsp', category: 'Other' },
        { name: 'Slivered Pistachios', quantity: '2', unit: 'tbsp', category: 'Other' },
      ],
      steps: [
        { instruction: 'Boil sugar and water with crushed cardamom and saffron for 7 minutes into a sticky syrup; stir in rosewater.', durationMinutes: 8, tip: 'Keep syrup warm, not boiling hot.' },
        { instruction: 'Knead khoya and flour lightly without overworking and roll crack-free smooth balls.', durationMinutes: 10, tip: 'Grease palms lightly with ghee.' },
        { instruction: 'Deep-fry gently on low flame until deep caramel brown, then soak in warm syrup for 2 hours.', durationMinutes: 15, tip: 'Never fry jamuns on high heat.' },
      ],
    },
    {
      authorId: u4,
      title: 'Spiced Clay-Cup Masala Chai',
      tamilTitle: 'மசாலா தேநீர்',
      slug: 'spiced-clay-cup-masala-chai',
      description:
        'Robust Assam black tea simmered with freshly crushed ginger, green cardamom pods, cinnamon bark, cloves, and sweet creamy milk.',
      imageUrl: '/src/assets/images/recipe_masala_chai_1795621918631.jpg',
      cuisine: 'North Indian',
      mealType: 'Beverages',
      dietaryType: 'Vegetarian',
      difficulty: 'Easy',
      prepTime: 5,
      cookTime: 10,
      servings: 2,
      isFeatured: false,
      categories: ['North Indian', 'Beverages', 'Traditional'],
      taughtBy: 'Papa',
      recipeOwner: 'Rainy Evening Tea Kettle',
      occasion: 'Afternoon Chai Time',
      familyMemory: 'Crushing fresh ginger and cardamom together in the stone mortar filled the whole kitchen before the tea boiled.',
      specialNote: 'Crush whole spices fresh every single time rather than using stale pre-ground powder.',
      platingNotes: 'Strain steaming chai into warm earthen kulhad cups alongside butter biscuits.',
      tags: ['Beverages', 'Chai', 'Quick'],
      likesCount: 65,
      viewsCount: 270,
      ingredients: [
        { name: 'Assam CTC Black Tea Leaves', quantity: '2', unit: 'tsp', category: 'Other' },
        { name: 'Fresh Ginger (Crushed)', quantity: '1', unit: 'inch', category: 'Vegetables' },
        { name: 'Green Cardamom Pods', quantity: '3', unit: 'pods', category: 'Spices' },
        { name: 'Cinnamon Stick & Black Pepper', quantity: '1', unit: 'small piece', category: 'Spices' },
        { name: 'Whole Milk', quantity: '1', unit: 'cup', category: 'Dairy' },
        { name: 'Raw Sugar or Jaggery', quantity: '2', unit: 'tsp', category: 'Spices' },
      ],
      steps: [
        { instruction: 'Simmer crushed ginger, cardamom, cinnamon, and water for 3 minutes until fragrant.', durationMinutes: 4, tip: 'Infuse spices in water before milk.' },
        { instruction: 'Add Assam tea leaves and boil 2 minutes until deep amber.', durationMinutes: 2, tip: 'Swirl saucepan for even steep.' },
        { instruction: 'Pour milk and sweetener; bring to two gentle rolling boils, then strain into warm cups.', durationMinutes: 4, tip: 'Serve with crisp biscuits.' },
      ],
    },
    {
      authorId: u3,
      title: 'Wok-Tossed Vegetable Hakka Noodles',
      tamilTitle: 'காய்கறி ஹக்கா நூடுல்ஸ்',
      slug: 'wok-tossed-vegetable-hakka-noodles',
      description:
        'Smoky street-style Indo-Chinese wok noodles tossed on high flame with crisp julienned bell peppers, cabbage, carrots, scallions, garlic, and light soy.',
      imageUrl: '/src/assets/images/recipe_hakka_noodles_1795621763666.jpg',
      cuisine: 'Chinese',
      mealType: 'Dinner',
      dietaryType: 'Vegan',
      difficulty: 'Easy',
      prepTime: 15,
      cookTime: 10,
      servings: 3,
      isFeatured: false,
      categories: ['Chinese', 'Dinner', 'Snacks'],
      taughtBy: 'Chef Vikram (Home Experiment)',
      recipeOwner: 'Friday Night Wok Notes',
      occasion: 'Quick Friday Dinner',
      familyMemory: 'Our favourite Friday night homemade street-style treat—everyone picked their own chilli sauce heat level.',
      specialNote: 'Rinse boiled noodles in cold water and coat with 1 tsp sesame oil so they never clump.',
      platingNotes: 'Pile high in a dark stoneware bowl garnished with diagonal spring onion greens and sesame.',
      tags: ['Chinese', 'Quick', 'Vegan'],
      likesCount: 57,
      viewsCount: 255,
      ingredients: [
        { name: 'Hakka Noodles', quantity: '200', unit: 'g', category: 'Grains' },
        { name: 'Cabbage, Carrot & Bell Peppers (Julienned)', quantity: '2', unit: 'cups', category: 'Vegetables' },
        { name: 'Garlic & Ginger (Minced)', quantity: '1', unit: 'tbsp', category: 'Vegetables' },
        { name: 'Spring Onions', quantity: '3', unit: 'stalks', category: 'Vegetables' },
        { name: 'Light Soy Sauce & Vinegar', quantity: '2', unit: 'tbsp', category: 'Other' },
        { name: 'White Pepper & Sesame Oil', quantity: '1', unit: 'tbsp', category: 'Spices' },
      ],
      steps: [
        { instruction: 'Boil noodles just al dente (85%), drain, rinse in cold water, and toss with 1 tsp oil.', durationMinutes: 7, tip: 'Slightly undercooked noodles finish cleanly in the wok.' },
        { instruction: 'Flash-sear minced garlic, scallion whites, and crisp vegetables on high flame for 2 minutes.', durationMinutes: 3, tip: 'Keep veggies crunchy.' },
        { instruction: 'Toss noodles with soy sauce, vinegar, white pepper, and green scallions for 2 minutes.', durationMinutes: 3, tip: 'Serve piping hot.' },
      ],
    },
    {
      authorId: u3,
      title: 'Burnt Garlic & Schezwan Vegetable Fried Rice',
      tamilTitle: 'பூண்டு காய்கறி ஃபிரைடு ரைஸ்',
      slug: 'burnt-garlic-schezwan-fried-rice',
      description:
        'Aromatic day-old long-grain rice wok-fried with golden crispy garlic flakes, diced beans, carrots, sweet corn, spring onions, and savoury soy.',
      imageUrl: '/src/assets/images/recipe_fried_rice_1795621763260.jpg',
      cuisine: 'Chinese',
      mealType: 'Dinner',
      dietaryType: 'Vegan',
      difficulty: 'Easy',
      prepTime: 15,
      cookTime: 10,
      servings: 3,
      isFeatured: false,
      categories: ['Chinese', 'Dinner', 'Lunch'],
      taughtBy: 'Brother Aravind',
      recipeOwner: '15-Minute Wok Dinners',
      occasion: 'Weeknight Express',
      familyMemory: 'Made whenever leftover steamed rice sat in the fridge—crispy golden garlic turned simple leftovers into a feast.',
      specialNote: 'Chilled day-old cooked rice fries cleanly into distinct smoky grains without turning sticky.',
      platingNotes: 'Serve hot in ceramic bowls crowned with extra crispy fried garlic and spring onions.',
      tags: ['Chinese', 'Quick', 'One-Wok'],
      likesCount: 52,
      viewsCount: 240,
      ingredients: [
        { name: 'Cooked Chilled Long-Grain Rice', quantity: '3', unit: 'cups', category: 'Grains' },
        { name: 'Garlic Cloves (Finely Chopped)', quantity: '8', unit: 'cloves', category: 'Vegetables' },
        { name: 'Diced Carrot, French Beans & Corn', quantity: '1 1/2', unit: 'cups', category: 'Vegetables' },
        { name: 'Spring Onions', quantity: '3', unit: 'stalks', category: 'Vegetables' },
        { name: 'Soy Sauce & Chilli Vinegar', quantity: '2', unit: 'tbsp', category: 'Other' },
        { name: 'Crushed Black Pepper', quantity: '1/2', unit: 'tsp', category: 'Spices' },
      ],
      steps: [
        { instruction: 'Fry half the chopped garlic in oil until crisp golden chips and set aside for garnish.', durationMinutes: 3, tip: 'Watch closely so garlic does not burn dark.' },
        { instruction: 'Stir-fry remaining garlic and finely diced vegetables on high heat for 3 minutes.', durationMinutes: 3, tip: 'High flame brings wok hei aroma.' },
        { instruction: 'Toss chilled rice with soy sauce, pepper, and spring onions; crown with crispy garlic.', durationMinutes: 4, tip: 'Serve immediately.' },
      ],
    },
    {
      authorId: u4,
      title: 'Homemade Margherita Thin-Crust Pizza',
      tamilTitle: 'மார்கெரிட்டா பீட்சா',
      slug: 'wood-fired-margherita-pizza',
      description:
        'Blistered, airy homemade pizza crust layered with crushed San Marzano-style tomato sauce, fresh mozzarella, olive oil, and sweet basil leaves.',
      imageUrl: '/src/assets/images/recipe_italian_pizza_1795621764230.jpg',
      cuisine: 'Italian',
      mealType: 'Dinner',
      dietaryType: 'Vegetarian',
      difficulty: 'Medium',
      prepTime: 30,
      cookTime: 15,
      servings: 4,
      isFeatured: true,
      categories: ['Italian', 'Dinner', 'Snacks'],
      taughtBy: 'Ananya',
      recipeOwner: 'Weekend Baking Journal',
      occasion: 'Saturday Movie Night',
      familyMemory: 'Kneading dough together and stretching uneven rustic pies on baking stone every Saturday evening.',
      specialNote: 'Preheat your oven and baking tray for 20 full minutes at max heat for crispy blistered crust.',
      platingNotes: 'Slide onto a rustic wooden board, scatter fresh basil, and drizzle olive oil before slicing.',
      tags: ['Italian', 'Baked', 'Weekend'],
      likesCount: 79,
      viewsCount: 345,
      ingredients: [
        { name: 'Pizza Dough (Fermented)', quantity: '400', unit: 'g', category: 'Grains' },
        { name: 'Crushed Ripe Tomatoes', quantity: '1', unit: 'cup', category: 'Vegetables' },
        { name: 'Fresh Mozzarella Slices', quantity: '180', unit: 'g', category: 'Dairy' },
        { name: 'Fresh Sweet Basil Leaves', quantity: '12', unit: 'leaves', category: 'Vegetables' },
        { name: 'Extra Virgin Olive Oil', quantity: '2', unit: 'tbsp', category: 'Other' },
        { name: 'Garlic & Dried Oregano', quantity: '1', unit: 'tsp', category: 'Spices' },
      ],
      steps: [
        { instruction: 'Preheat oven to 250°C (or hottest setting) with a baking stone or inverted heavy tray inside.', durationMinutes: 20, tip: 'Hot surface is key for crisp base.' },
        { instruction: 'Stretch dough thinly by hand and spread crushed tomatoes seasoned with salt, olive oil, and oregano.', durationMinutes: 5, tip: 'Use light sauce so crust stays crisp.' },
        { instruction: 'Top with mozzarella and bake 9–11 minutes until puffed and blistered; scatter fresh basil.', durationMinutes: 11, tip: 'Add basil after baking for vivid aroma.' },
      ],
    },
    {
      authorId: u4,
      title: 'Creamy Herb & Roasted Tomato Penne Pasta',
      tamilTitle: 'தக்காளி கிரீம் பென்னே பாஸ்தா',
      slug: 'creamy-sun-dried-tomato-penne-pasta',
      description:
        'Al dente penne coated in a glossy blush garlic-tomato sauce enriched with sweet basil, toasted garlic, cracked pepper, and parmesan shavings.',
      imageUrl: '/src/assets/images/recipe_italian_pasta_1795621764922.jpg',
      cuisine: 'Italian',
      mealType: 'Dinner',
      dietaryType: 'Vegetarian',
      difficulty: 'Easy',
      prepTime: 10,
      cookTime: 20,
      servings: 3,
      isFeatured: false,
      categories: ['Italian', 'Dinner', 'Lunch'],
      taughtBy: 'Friend Giulia & Ananya',
      recipeOwner: '25-Minute Weeknight Classics',
      occasion: 'Cosy Weeknight Supper',
      familyMemory: 'Learned from a college roommate and adapted with extra garlic and crushed red chilli flakes for Indian palates.',
      specialNote: 'Always save 1/2 cup starchy pasta cooking water to emulsify the sauce glossy.',
      platingNotes: 'Serve in shallow ceramic pasta bowls with shaved parmesan and fresh basil.',
      tags: ['Italian', 'Quick', 'Comfort'],
      likesCount: 64,
      viewsCount: 288,
      ingredients: [
        { name: 'Penne Pasta', quantity: '250', unit: 'g', category: 'Grains' },
        { name: 'Ripe Tomatoes (Pureed)', quantity: '3', unit: 'medium', category: 'Vegetables' },
        { name: 'Garlic Cloves (Minced)', quantity: '4', unit: 'cloves', category: 'Vegetables' },
        { name: 'Heavy Cream or Milk', quantity: '1/3', unit: 'cup', category: 'Dairy' },
        { name: 'Parmesan Cheese (Grated)', quantity: '1/3', unit: 'cup', category: 'Dairy' },
        { name: 'Fresh Basil & Olive Oil', quantity: '2', unit: 'tbsp', category: 'Vegetables' },
      ],
      steps: [
        { instruction: 'Boil penne in well-salted water until al dente; reserve 1/2 cup starchy pasta water.', durationMinutes: 10, tip: 'Do not rinse cooked pasta.' },
        { instruction: 'Sauté minced garlic and chilli flakes gently in olive oil; simmer tomato puree 8 minutes.', durationMinutes: 9, tip: 'Low heat keeps garlic sweet.' },
        { instruction: 'Swirl in cream, pasta water, penne, parmesan, and torn basil until silky.', durationMinutes: 3, tip: 'Serve immediately.' },
      ],
    },
    {
      authorId: u4,
      title: 'Toasted Herb & Avocado Club Sandwich',
      tamilTitle: 'அவகேடோ ஹெர்ப் கிளப் சாண்ட்விச்',
      slug: 'toasted-herb-avocado-club-sandwich',
      description:
        'Crisp golden sourdough layered with mashed seasoned avocado, roasted vegetables, pepper-crusted cheese, heirloom tomatoes, and microgreens.',
      imageUrl: '/src/assets/images/recipe_club_sandwich_1795621765747.jpg',
      cuisine: 'Continental',
      mealType: 'Snacks',
      dietaryType: 'Vegetarian',
      difficulty: 'Easy',
      prepTime: 10,
      cookTime: 8,
      servings: 2,
      isFeatured: false,
      categories: ['Continental', 'Breakfast', 'Snacks', 'Healthy food'],
      taughtBy: 'Ananya',
      recipeOwner: 'Work-From-Home Lunchbox',
      occasion: 'Quick Brunch or Tea Snack',
      familyMemory: 'A crisp 15-minute kitchen favourite between busy study and work afternoons.',
      specialNote: 'Brush outer sourdough faces lightly with butter and grill in a cast-iron skillet for crunch.',
      platingNotes: 'Slice diagonally on a wooden board with a small bowl of black pepper potato crisps.',
      tags: ['Continental', 'Breakfast', 'Quick'],
      likesCount: 41,
      viewsCount: 176,
      ingredients: [
        { name: 'Artisanal Sourdough Slices', quantity: '4', unit: 'slices', category: 'Grains' },
        { name: 'Ripe Avocado', quantity: '1', unit: 'whole', category: 'Fruits' },
        { name: 'Tomato & Cucumber Slices', quantity: '1', unit: 'cup', category: 'Vegetables' },
        { name: 'Cheddar or Mozzarella Slices', quantity: '2', unit: 'slices', category: 'Dairy' },
        { name: 'Lemon Juice & Black Pepper', quantity: '1', unit: 'tsp', category: 'Spices' },
      ],
      steps: [
        { instruction: 'Mash avocado with lemon juice, salt, black pepper, and chopped herbs.', durationMinutes: 4, tip: 'Keep slightly chunky.' },
        { instruction: 'Layer avocado, tomato, cucumber, greens, and cheese between buttered sourdough slices.', durationMinutes: 3, tip: 'Season tomato slices lightly.' },
        { instruction: 'Toast in a skillet on medium heat 3 minutes per side until crisp golden.', durationMinutes: 6, tip: 'Press gently with a spatula.' },
      ],
    },
    {
      authorId: u4,
      title: 'Classic Dark Chocolate Ganache Sponge Cake',
      tamilTitle: 'சாக்லேட் ஸ்பாஞ்ச் கேக்',
      slug: 'classic-dark-chocolate-ganache-cake',
      description:
        'Moist, tender dark cocoa sponge cake veiled in glossy dark chocolate ganache—baked at home without artificial mixes.',
      imageUrl: '/src/assets/images/recipe_chocolate_cake_1795621918626.jpg',
      cuisine: 'Continental',
      mealType: 'Desserts',
      dietaryType: 'Vegetarian',
      difficulty: 'Medium',
      prepTime: 20,
      cookTime: 35,
      servings: 8,
      isFeatured: false,
      categories: ['Continental', 'Desserts'],
      taughtBy: 'Ananya',
      recipeOwner: 'Home Bakery Binder',
      occasion: 'Birthdays & Anniversaries',
      familyMemory: 'Every birthday cake in our family is baked from scratch so everyone gets to lick the chocolate ganache spoon.',
      specialNote: 'A 1/4 cup of warm filter coffee in the cake batter deepens chocolate flavor without tasting like coffee.',
      platingNotes: 'Dust cocoa lightly over the cooled ganache on a vintage ceramic cake stand.',
      tags: ['Desserts', 'Cake', 'Continental'],
      likesCount: 73,
      viewsCount: 315,
      ingredients: [
        { name: 'All-Purpose Flour', quantity: '1 1/2', unit: 'cups', category: 'Grains' },
        { name: 'Dutch-Processed Cocoa Powder', quantity: '1/2', unit: 'cup', category: 'Other' },
        { name: 'Dark Chocolate (Chopped)', quantity: '150', unit: 'g', category: 'Other' },
        { name: 'Heavy Cream', quantity: '1/2', unit: 'cup', category: 'Dairy' },
        { name: 'Sugar', quantity: '1', unit: 'cup', category: 'Spices' },
        { name: 'Curd (Yogurt) & Neutral Oil', quantity: '1', unit: 'cup', category: 'Dairy' },
      ],
      steps: [
        { instruction: 'Whisk wet ingredients with sugar, sift in flour, cocoa, and baking soda, and fold gently.', durationMinutes: 10, tip: 'Avoid overmixing batter.' },
        { instruction: 'Bake at 175°C for 32 minutes until a toothpick emerges with moist crumbs; cool completely.', durationMinutes: 32, tip: 'Line base with parchment.' },
        { instruction: 'Pour hot cream over chopped dark chocolate, whisk glossy, and glaze the cooled cake.', durationMinutes: 8, tip: 'Dust cocoa lightly to finish.' },
      ],
    },
    {
      authorId: u4,
      title: 'Mango Lassi & Fresh Citrus Cooler',
      tamilTitle: 'மாம்பழ லஸ்ஸி & எலுமிச்சை பானம்',
      slug: 'mango-lassi-fresh-citrus-cooler',
      description:
        'Chilled summer smoothies & coolers: creamy Alphonso mango yogurt lassi scented with green cardamom alongside sparkling mint-citrus cooler.',
      imageUrl: '/src/assets/images/recipe_fresh_juice_1795621807551.jpg',
      cuisine: 'North Indian',
      mealType: 'Beverages',
      dietaryType: 'Vegetarian',
      difficulty: 'Easy',
      prepTime: 10,
      cookTime: 0,
      servings: 2,
      isFeatured: false,
      categories: ['North Indian', 'Beverages', 'Healthy food'],
      taughtBy: 'Amma',
      recipeOwner: 'May Afternoon Coolers',
      occasion: 'Hot Summer Afternoons',
      familyMemory: 'Chilled glasses waiting on the dining table whenever we came home dusty and exhausted from summer school holidays.',
      specialNote: 'Use ripe sweet Alphonso mangoes and chilled thick homemade curd for natural creaminess.',
      platingNotes: 'Pour into chilled tall glasses topped with mint leaves and a pinch of crushed pistachios.',
      tags: ['Beverages', 'Summer', 'Healthy food'],
      likesCount: 54,
      viewsCount: 215,
      ingredients: [
        { name: 'Ripe Alphonso Mango Pulp', quantity: '1 1/2', unit: 'cups', category: 'Fruits' },
        { name: 'Chilled Thick Curd (Yogurt)', quantity: '1', unit: 'cup', category: 'Dairy' },
        { name: 'Green Cardamom Pinch', quantity: '1/4', unit: 'tsp', category: 'Spices' },
        { name: 'Fresh Mint & Lime', quantity: '1', unit: 'handful', category: 'Vegetables' },
        { name: 'Honey or Cane Sugar', quantity: '1', unit: 'tbsp', category: 'Spices' },
      ],
      steps: [
        { instruction: 'Blend ripe mango pulp, chilled curd, cardamom, and honey with ice cubes until velvety.', durationMinutes: 3, tip: 'Taste mango sweetness before sweetening.' },
        { instruction: 'Pour into chilled glasses and garnish with crushed pistachio and fresh mint.', durationMinutes: 2, tip: 'Serve cold immediately.' },
      ],
    },
    {
      authorId: u3,
      title: 'Roasted Millet & Quinoa Harvest Bowl',
      tamilTitle: 'சிறுதானிய & காய்கறி சாலட் பவுல்',
      slug: 'roasted-millet-quinoa-harvest-bowl',
      description:
        'Nourishing everyday grain bowl combining fluffy quinoa and roasted veggies—sweet potato, chickpeas, avocado, greens, and lemon-tahini dressing.',
      imageUrl: '/src/assets/images/recipe_healthy_bowl_1795621807853.jpg',
      cuisine: 'Continental',
      mealType: 'Lunch',
      dietaryType: 'Vegan',
      difficulty: 'Easy',
      prepTime: 15,
      cookTime: 25,
      servings: 2,
      isFeatured: false,
      categories: ['Continental', 'Healthy food', 'Lunch'],
      taughtBy: 'Karthik',
      recipeOwner: 'Weekday Wellness Kitchen',
      occasion: 'Light Nourishing Lunch',
      familyMemory: 'Blends traditional Indian millet nourishment with crisp modern roasted salad textures.',
      specialNote: 'Roast chickpeas until crisp alongside sweet potatoes for satisfying crunch.',
      platingNotes: 'Arrange warm roasted veggies, greens, and avocado in distinct quadrants over warm grains.',
      tags: ['Healthy food', 'Vegan', 'Millet'],
      likesCount: 47,
      viewsCount: 195,
      ingredients: [
        { name: 'Quinoa or Little Millet', quantity: '3/4', unit: 'cup', category: 'Grains' },
        { name: 'Chickpeas & Sweet Potato Cubes', quantity: '1 1/2', unit: 'cups', category: 'Vegetables' },
        { name: 'Baby Spinach & Cherry Tomatoes', quantity: '2', unit: 'cups', category: 'Vegetables' },
        { name: 'Ripe Avocado', quantity: '1/2', unit: 'whole', category: 'Fruits' },
        { name: 'Lemon Juice & Olive Oil', quantity: '2', unit: 'tbsp', category: 'Other' },
      ],
      steps: [
        { instruction: 'Roast spiced chickpeas and diced sweet potato at 200°C for 22 minutes until caramelized.', durationMinutes: 22, tip: 'Spread in a single layer.' },
        { instruction: 'Simmer rinsed quinoa or millet until fluffy and drain excess moisture.', durationMinutes: 14, tip: 'Fluff with a fork.' },
        { instruction: 'Assemble over greens with cherry tomatoes, avocado, and bright lemon-herb dressing.', durationMinutes: 4, tip: 'Sprinkle toasted pumpkin seeds.' },
      ],
    },
    {
      authorId: u1,
      title: "Amma's Festive Banana Leaf Virundhu (Traditional Feast)",
      tamilTitle: 'அம்மாவின் தலைவாழை இலை விருந்து',
      slug: 'south-indian-festive-banana-leaf-sadya',
      description:
        'A celebratory multi-course Tamil banana leaf spread featuring steamed ponni rice, paruppu ghee, arachuvitta sambar, poriyal, appalam, and warm payasam.',
      imageUrl: '/src/assets/images/hero_ammas_feast_1795270946985.jpg',
      cuisine: 'South Indian',
      mealType: 'Lunch',
      dietaryType: 'Vegetarian',
      difficulty: 'Traditional',
      prepTime: 40,
      cookTime: 50,
      servings: 6,
      isFeatured: true,
      categories: ['South Indian', 'Lunch', 'Traditional'],
      taughtBy: 'Amma & Paati',
      recipeOwner: 'Family Festival Ledger',
      occasion: 'Pongal, Tamil New Year & Weddings',
      familyMemory: 'Laying down fresh green banana leaves side by side across the living room floor when the whole extended family gathered.',
      specialNote: 'Serve plain cooked toor dal and melted ghee first over hot rice before pouring sambar.',
      platingNotes: 'Point the narrow tip of the banana leaf to the left and place accompaniments along the upper arc.',
      tags: ['Traditional', 'Feast', 'South Indian'],
      likesCount: 108,
      viewsCount: 520,
      ingredients: [
        { name: 'Aged Ponni Rice', quantity: '3', unit: 'cups', category: 'Grains' },
        { name: 'Toor Dal', quantity: '1', unit: 'cup', category: 'Grains' },
        { name: 'Fresh Seasonal Vegetables (Beans, Carrot, Pumpkin)', quantity: '4', unit: 'cups', category: 'Vegetables' },
        { name: 'Pure Cow Ghee', quantity: '4', unit: 'tbsp', category: 'Dairy' },
        { name: 'Fresh Grated Coconut', quantity: '1', unit: 'cup', category: 'Fruits' },
        { name: 'Appalam & Mango Pickle', quantity: '6', unit: 'pieces', category: 'Other' },
      ],
      steps: [
        { instruction: 'Pressure cook ponni rice fluffy and toor dal soft with turmeric.', durationMinutes: 20, tip: 'Keep cooked rice warm in a casserole.' },
        { instruction: 'Prepare vegetable poriyal tempered with mustard seeds, urad dal, and freshly grated coconut.', durationMinutes: 15, tip: 'Do not overcook beans.' },
        { instruction: 'Simmer arachuvitta sambar and crisp-fry appalams; serve cleanly on washed banana leaves.', durationMinutes: 20, tip: 'Serve hot paruppu and ghee first.' },
      ],
    },
  ];

  const findRecipeBySlug = db.prepare('SELECT id, image_url FROM recipes WHERE slug = ?');
  const updateLegacyMetadata = db.prepare(
    `UPDATE recipes SET categories_json = ?, is_featured = ?, cuisine = ?, image_url = ? WHERE id = ?`
  );

  const slugToId = new Map<string, number>();

  for (const r of sampleRecipes) {
    const existing = findRecipeBySlug.get(r.slug) as { id: number; image_url: string } | undefined;
    if (existing) {
      slugToId.set(r.slug, existing.id);
      // Safely update categories/featured flag & fix earlier duplicate placeholder images while preserving any user edits on other fields
      const updatedImg =
        r.slug === 'thakkali-sadam-tomato-rice' && existing.image_url.includes('hero_ammas_feast')
          ? r.imageUrl
          : r.slug === 'vegetable-chow-chow-kootu' && existing.image_url.includes('recipe_idli_sambar')
          ? r.imageUrl
          : existing.image_url;
      updateLegacyMetadata.run(
        JSON.stringify(r.categories),
        r.isFeatured ? 1 : 0,
        r.cuisine,
        updatedImg,
        existing.id
      );
      continue;
    }

    const res = insertRecipe.run(
      r.authorId,
      r.title,
      r.tamilTitle,
      r.slug,
      r.description,
      r.imageUrl,
      r.cuisine,
      r.mealType,
      r.dietaryType,
      r.difficulty,
      r.prepTime,
      r.cookTime,
      r.servings,
      r.isFeatured ? 1 : 0,
      JSON.stringify(r.categories),
      r.taughtBy,
      r.recipeOwner,
      r.occasion,
      r.familyMemory,
      r.specialNote,
      r.platingNotes,
      JSON.stringify(r.tags),
      r.likesCount,
      r.viewsCount
    );
    const rid = res.lastInsertRowid as number;
    slugToId.set(r.slug, rid);

    r.ingredients.forEach((ing, idx) => {
      insertIngredient.run(rid, ing.name, ing.quantity, ing.unit, ing.category, idx);
    });
    r.steps.forEach((st, idx) => {
      insertStep.run(rid, idx + 1, st.instruction, st.durationMinutes, st.tip);
    });
  }

  // Idempotent Cookbook seeding
  const findCookbook = db.prepare('SELECT id FROM cookbooks WHERE title = ? AND is_demo = 1');
  const insertCookbook = db.prepare(`
    INSERT INTO cookbooks (user_id, title, description, cover_image, is_public, is_demo)
    VALUES (?, ?, ?, ?, 1, 1)
  `);
  const insertCookbookRecipe = db.prepare(`
    INSERT OR IGNORE INTO cookbook_recipes (cookbook_id, recipe_id) VALUES (?, ?)
  `);

  const cookbookDefs = [
    {
      userId: u1,
      title: 'A Taste of Home',
      description: 'Morning tiffins, fragrant sambar, and soothing everyday rice dishes preserved from Amma’s handwritten notebook.',
      cover: '/src/assets/images/recipe_idli_sambar_1795270945922.jpg',
      slugs: ['ammas-soft-idli-drumstick-sambar', 'crispy-ghee-roast-masala-dosa', 'temple-style-lemon-rice', 'vegetable-chow-chow-kootu'],
    },
    {
      userId: u2,
      title: 'Sunday Claypot Specials',
      description: 'Slow-simmered coastal curries and Madurai feast biryanis made for unhurried family afternoons.',
      cover: '/src/assets/images/recipe_fish_curry_1795270946976.jpg',
      slugs: ['madurai-seeraga-samba-chicken-biryani', 'karaikudi-meen-kuzhambu', 'thakkali-sadam-tomato-rice'],
    },
    {
      userId: u1,
      title: 'Festive Sweets & Morning Brews',
      description: 'Celebratory golden payasam, Diwali gulab jamun, brass filter kaapi, and masala chai.',
      cover: '/src/assets/images/recipe_payasam_sweet_1795270946883.jpg',
      slugs: ['nei-paruppu-payasam', 'saffron-cardamom-gulab-jamun', 'madras-brass-filter-kaapi', 'spiced-clay-cup-masala-chai'],
    },
    {
      userId: u4,
      title: 'Global Family Weeknight Table',
      description: 'Quick family favourites spanning North Indian curries, wok-tossed noodles, Italian pasta, and baked pizza.',
      cover: '/src/assets/images/recipe_italian_pizza_1795621764230.jpg',
      slugs: ['creamy-paneer-butter-masala-naan', 'wok-tossed-vegetable-hakka-noodles', 'wood-fired-margherita-pizza', 'creamy-sun-dried-tomato-penne-pasta'],
    },
  ];

  for (const def of cookbookDefs) {
    const existing = findCookbook.get(def.title) as { id: number } | undefined;
    const cbId =
      existing?.id ??
      (insertCookbook.run(def.userId, def.title, def.description, def.cover).lastInsertRowid as number);
    for (const s of def.slugs) {
      const rid = slugToId.get(s);
      if (rid) insertCookbookRecipe.run(cbId, rid);
    }
  }

  // Idempotent Family Stories seeding
  const findStory = db.prepare('SELECT id FROM family_stories WHERE title = ? AND is_demo = 1');
  const insertStory = db.prepare(`
    INSERT INTO family_stories (
      user_id, title, story_text, family_member, occasion, region, image_url, recipe_id, is_public, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
  `);

  const storyDefs = [
    {
      userId: u1,
      title: 'The Turmeric-Stained Notebook from 1984',
      storyText:
        'On the wooden shelf beside the brass spice dabba sits a cloth-bound notebook with turmeric fingerprints on every corner. Inside, my mother wrote measurements not in grams, but in small silver tumblers and the sound of mustard seeds popping in warm sesame oil. Saving these pages here means my children in another continent can still taste Sunday mornings in Madurai.',
      familyMember: 'Lakshmi Ammal (Mother)',
      occasion: 'Sunday Family Mornings',
      region: 'Madurai, Tamil Nadu',
      imageUrl: '/src/assets/images/story_family_kitchen_1795270947475.jpg',
      slug: 'ammas-soft-idli-drumstick-sambar',
    },
    {
      userId: u2,
      title: 'Why Clay Pots Still Rule Sunday Lunch',
      storyText:
        'My grandmother swore that tamarind and fish needed breathable terracotta, never stainless steel. Even today, the gentle simmer of a clay chatti continues long after the flame is turned off—blending shallots, whole garlic cloves, and roasted fenugreek into memories that linger around the dining table.',
      familyMember: 'Grandmother Sellamma',
      occasion: 'Coastal Sunday Feast',
      region: 'Karaikudi & Ramanathapuram',
      imageUrl: '/src/assets/images/recipe_fish_curry_1795270946976.jpg',
      slug: 'karaikudi-meen-kuzhambu',
    },
    {
      userId: u3,
      title: 'Brass Uruli Payasam on Every Birthday',
      storyText:
        'Before gifts or new clothes, every birthday in our home began with the aroma of roasting moong dal and ghee-fried cashews drifting from the kitchen. A spoonful of warm paruppu payasam was our quiet blessing for the year ahead.',
      familyMember: 'Paati & Amma',
      occasion: 'Birthdays & Pongal Harvest',
      region: 'Coimbatore, Tamil Nadu',
      imageUrl: '/src/assets/images/recipe_payasam_sweet_1795270946883.jpg',
      slug: 'nei-paruppu-payasam',
    },
    {
      userId: u2,
      title: 'Filter Kaapi & Morning Newspaper on the Veranda',
      storyText:
        'At 6:15 AM sharp, Thatha poured boiling frothy milk back and forth between the brass davara and tumbler until a thick crown of foam settled on top. Those quiet fifteen minutes before the household woke up taught us to slow down and savour simple rituals.',
      familyMember: 'Thatha (Grandfather)',
      occasion: 'Daily Morning Veranda',
      region: 'Mylapore, Chennai',
      imageUrl: '/src/assets/images/recipe_filter_kaapi_1795621761157.jpg',
      slug: 'madras-brass-filter-kaapi',
    },
  ];

  for (const st of storyDefs) {
    if (findStory.get(st.title)) continue;
    const rid = slugToId.get(st.slug) ?? null;
    insertStory.run(
      st.userId,
      st.title,
      st.storyText,
      st.familyMember,
      st.occasion,
      st.region,
      st.imageUrl,
      rid
    );
  }
}
