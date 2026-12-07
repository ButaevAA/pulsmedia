import * as migration_20261207_131004_initial from './20261207_131004_initial';
import * as migration_20261207_150841_cms_core from './20261207_150841_cms_core';
import * as migration_20261207_150933_cms_optional_localized from './20261207_150933_cms_optional_localized';

export const migrations = [
  {
    up: migration_20261207_131004_initial.up,
    down: migration_20261207_131004_initial.down,
    name: '20261207_131004_initial',
  },
  {
    up: migration_20261207_150841_cms_core.up,
    down: migration_20261207_150841_cms_core.down,
    name: '20261207_150841_cms_core',
  },
  {
    up: migration_20261207_150933_cms_optional_localized.up,
    down: migration_20261207_150933_cms_optional_localized.down,
    name: '20261207_150933_cms_optional_localized'
  },
];
