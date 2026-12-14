function migrateLegacyWorkEntryDates(database) {
  database.run(`
    UPDATE work_entries
    SET date = strftime('%Y-%m-%d', date / 1000, 'unixepoch')
    WHERE typeof(date) IN ('integer', 'real')
      AND strftime('%Y-%m-%d', date / 1000, 'unixepoch') IS NOT NULL
  `);
}

module.exports = { migrateLegacyWorkEntryDates };
