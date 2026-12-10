export const migration = `
  ALTER TABLE day_entries RENAME COLUMN accent_color TO day_color;
  ALTER TABLE day_entries DROP COLUMN share_color;
`
