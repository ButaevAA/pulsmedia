import * as migration_20261207_131004_initial from './20261207_131004_initial';

export const migrations = [
  {
    up: migration_20261207_131004_initial.up,
    down: migration_20261207_131004_initial.down,
    name: '20261207_131004_initial'
  },
];
