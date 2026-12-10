import { openDatabase } from '../db/database'

export type DayEntry = {
  date: string
  photo_path: string | null
  note_text: string | null
  latitude: number | null
  longitude: number | null
  location_name: string | null
  location_source: 'exif' | 'device' | 'place' | null
  created_at: string
  updated_at: string
  day_color: string | null
}

export type DayEntryInput = Omit<DayEntry, 'created_at' | 'updated_at'>

export type DayPhotoInput = Omit<DayEntryInput, 'note_text'>

export async function upsertDay(input: DayEntryInput): Promise<void> {
  const db = await openDatabase()
  const now = new Date().toISOString()
  await db.runAsync(
    `INSERT INTO day_entries (date, photo_path, note_text, latitude, longitude, location_name, location_source, day_color, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET
       photo_path      = excluded.photo_path,
       note_text       = excluded.note_text,
       latitude        = excluded.latitude,
       longitude       = excluded.longitude,
       location_name   = excluded.location_name,
       location_source = excluded.location_source,
       day_color       = excluded.day_color,
       updated_at      = excluded.updated_at`,
    [
      input.date,
      input.photo_path,
      input.note_text,
      input.latitude,
      input.longitude,
      input.location_name,
      input.location_source,
      input.day_color,
      now,
      now,
    ],
  )
}

export async function upsertDayPhoto(input: DayPhotoInput): Promise<void> {
  const db = await openDatabase()
  const now = new Date().toISOString()
  await db.runAsync(
    `INSERT INTO day_entries (date, photo_path, note_text, latitude, longitude, location_name, location_source, day_color, created_at, updated_at)
     VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET
       photo_path      = excluded.photo_path,
       latitude        = excluded.latitude,
       longitude       = excluded.longitude,
       location_name   = excluded.location_name,
       location_source = excluded.location_source,
       day_color       = excluded.day_color,
       updated_at      = excluded.updated_at`,
    [
      input.date,
      input.photo_path,
      input.latitude,
      input.longitude,
      input.location_name,
      input.location_source,
      input.day_color,
      now,
      now,
    ],
  )
}

export async function getDay(date: string): Promise<DayEntry | null> {
  const db = await openDatabase()
  return db.getFirstAsync<DayEntry>('SELECT * FROM day_entries WHERE date = ?', [date])
}

export async function getAllDays(): Promise<DayEntry[]> {
  const db = await openDatabase()
  return db.getAllAsync<DayEntry>('SELECT * FROM day_entries ORDER BY date DESC')
}

export type PhotoDayMissingColour = { date: string; photo_path: string }

// Newest first so the months on screen fill in before the older ones when backfilling.
export async function getPhotoDaysMissingColour(): Promise<PhotoDayMissingColour[]> {
  const db = await openDatabase()
  return db.getAllAsync<PhotoDayMissingColour>(
    `SELECT date, photo_path FROM day_entries
     WHERE photo_path IS NOT NULL AND day_color IS NULL
     ORDER BY date DESC`,
  )
}

// Matches on photo_path as well as date so a colour extracted from one photo is never written
// onto a day whose photo was deleted or replaced while the extraction was running.
export async function updateDayColour(
  date: string,
  photoPath: string,
  dayColour: string,
): Promise<void> {
  const db = await openDatabase()
  await db.runAsync(
    'UPDATE day_entries SET day_color = ?, updated_at = ? WHERE date = ? AND photo_path = ?',
    [dayColour, new Date().toISOString(), date, photoPath],
  )
}

export async function deleteDay(date: string): Promise<void> {
  const db = await openDatabase()
  await db.runAsync('DELETE FROM day_entries WHERE date = ?', [date])
}

export async function updateNoteText(date: string, noteText: string | null): Promise<void> {
  const db = await openDatabase()
  await db.runAsync('UPDATE day_entries SET note_text = ?, updated_at = ? WHERE date = ?', [
    noteText,
    new Date().toISOString(),
    date,
  ])
}

export async function clearPhoto(date: string): Promise<void> {
  const db = await openDatabase()
  await db.runAsync(
    `UPDATE day_entries SET
       photo_path      = NULL,
       latitude        = NULL,
       longitude       = NULL,
       location_name   = NULL,
       location_source = NULL,
       day_color       = NULL,
       updated_at      = ?
     WHERE date = ?`,
    [new Date().toISOString(), date],
  )
}
