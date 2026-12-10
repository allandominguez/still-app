// Current schema (after all migrations):
//
// day_entries
//   date             TEXT  PK NOT NULL
//   photo_path       TEXT
//   note_text        TEXT
//   latitude         REAL
//   longitude        REAL
//   location_name    TEXT
//   location_source  TEXT    -- 'exif' | 'device' | 'place'
//   created_at       TEXT  NOT NULL
//   updated_at       TEXT  NOT NULL
//   day_color        TEXT    -- hex string e.g. '#A3C4F5'; photo's dominant colour; null if not extracted
//
// settings
//   key              TEXT  PK NOT NULL
//   value            TEXT

import { migration as v1 } from './migrations/001_initial_schema'
import { migration as v2 } from './migrations/002_add_color_columns'
import { migration as v3 } from './migrations/003_day_color'

export const migrations: string[] = [v1, v2, v3]
