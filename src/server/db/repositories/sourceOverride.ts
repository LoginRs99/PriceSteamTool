import { prepareStmt } from '../core.js';
import type { SourceCode } from '../../../shared/types.js';

export interface GameSourceOverride {
  gameId: string;
  sourceCode: SourceCode;
  externalId?: string;
  isDisabled: boolean;
  note?: string;
  updatedAt: string;
}

function mapRow(r: any): GameSourceOverride {
  return {
    gameId: r.game_id,
    sourceCode: r.source_code as SourceCode,
    externalId: r.external_id ?? undefined,
    isDisabled: Boolean(r.is_disabled),
    note: r.note ?? undefined,
    updatedAt: r.updated_at,
  };
}

export const sourceOverrideRepo = {
  get(gameId: string, sourceCode: SourceCode): GameSourceOverride | null {
    const row = prepareStmt(`
      SELECT * FROM game_source_overrides WHERE game_id = ? AND source_code = ?
    `).get(gameId, sourceCode) as any;
    return row ? mapRow(row) : null;
  },

  listForGame(gameId: string): GameSourceOverride[] {
    const rows = prepareStmt(`
      SELECT * FROM game_source_overrides WHERE game_id = ? ORDER BY source_code ASC
    `).all(gameId) as any[];
    return rows.map(mapRow);
  },

  upsert(data: {
    gameId: string;
    sourceCode: SourceCode;
    externalId?: string | null;
    isDisabled?: boolean;
    note?: string | null;
  }): GameSourceOverride {
    const now = new Date().toISOString();
    prepareStmt(`
      INSERT INTO game_source_overrides (game_id, source_code, external_id, is_disabled, note, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(game_id, source_code) DO UPDATE SET
        external_id = COALESCE(excluded.external_id, game_source_overrides.external_id),
        is_disabled = excluded.is_disabled,
        note = COALESCE(excluded.note, game_source_overrides.note),
        updated_at = excluded.updated_at
    `).run(
      data.gameId,
      data.sourceCode,
      data.externalId !== undefined ? data.externalId : null,
      data.isDisabled ? 1 : 0,
      data.note !== undefined ? data.note : null,
      now
    );
    return this.get(data.gameId, data.sourceCode)!;
  },

  clear(gameId: string, sourceCode: SourceCode): boolean {
    const res = prepareStmt(`
      DELETE FROM game_source_overrides WHERE game_id = ? AND source_code = ?
    `).run(gameId, sourceCode);
    return res.changes > 0;
  },
};
