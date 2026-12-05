import type { PrismaClient } from '../../src/generated/prisma/client';

export type RegionRow = {
  code: string;
  name: string;
  level: number;
  parentCode: string | null;
};

export const EXPECTED_COUNTS: Record<number, number> = {
  1: 38,
  2: 514,
  3: 7285,
  4: 83762,
};

const ROW_PATTERN = /\('((?:[^']|'')*)','((?:[^']|'')*)'\)/g;
const BATCH_SIZE = 5000;

// Parses the INSERT rows of cahyadsn/wilayah db/wilayah.sql. Level is the number of dot-separated segments.
export function parseWilayahSql(sql: string): RegionRow[] {
  return [...sql.matchAll(ROW_PATTERN)].map(([, code, name]) => {
    const segments = code.split('.');
    return {
      code,
      name: name.replaceAll("''", "'"),
      level: segments.length,
      parentCode: segments.length > 1 ? segments.slice(0, -1).join('.') : null,
    };
  });
}

export async function seedRegions(prisma: PrismaClient, sql: string): Promise<void> {
  const rows = parseWilayahSql(sql);

  for (const [level, expected] of Object.entries(EXPECTED_COUNTS)) {
    const actual = rows.filter((row) => row.level === Number(level)).length;
    if (actual !== expected) {
      throw new Error(`Region source level ${level}: expected ${expected} rows, parsed ${actual}`);
    }
  }

  let parentIds = new Map<string, number>();
  for (const level of Object.keys(EXPECTED_COUNTS).map(Number)) {
    const levelRows = rows.filter((row) => row.level === level);
    const data = levelRows.map((row) => {
      const parentId = row.parentCode === null ? null : parentIds.get(row.parentCode);
      if (row.parentCode !== null && parentId === undefined) {
        throw new Error(`Missing parent ${row.parentCode} for region ${row.code}`);
      }
      return { code: row.code, name: row.name, level, parentId };
    });

    for (let i = 0; i < data.length; i += BATCH_SIZE) {
      await prisma.region.createMany({ data: data.slice(i, i + BATCH_SIZE), skipDuplicates: true });
    }

    const stored = await prisma.region.findMany({
      where: { level },
      select: { id: true, code: true },
    });
    parentIds = new Map(stored.map((region) => [region.code, region.id]));
  }

  for (const [level, expected] of Object.entries(EXPECTED_COUNTS)) {
    const count = await prisma.region.count({ where: { level: Number(level) } });
    if (count !== expected) {
      throw new Error(
        `Region level ${level} in database: expected ${expected} rows, found ${count}`,
      );
    }
  }
}
