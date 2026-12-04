import { parseWilayahSql } from '../prisma/seed/wilayah';

describe('parseWilayahSql', () => {
  const sql = [
    'INSERT INTO wilayah (kode, nama) VALUES',
    "('11','Aceh'),",
    "('11.01','Kabupaten Aceh Selatan'),",
    "('11.01.01','Bakongan'),",
    "('11.01.01.2001','Keude Bakongan'),",
    "('11.02','Kota O''Brien');",
  ].join('\n');

  it('derives level and parent code from the dot-separated segments', () => {
    expect(parseWilayahSql(sql)).toEqual([
      { code: '11', name: 'Aceh', level: 1, parentCode: null },
      { code: '11.01', name: 'Kabupaten Aceh Selatan', level: 2, parentCode: '11' },
      { code: '11.01.01', name: 'Bakongan', level: 3, parentCode: '11.01' },
      { code: '11.01.01.2001', name: 'Keude Bakongan', level: 4, parentCode: '11.01.01' },
      { code: '11.02', name: "Kota O'Brien", level: 2, parentCode: '11' },
    ]);
  });
});
