import * as migration_20261207_131004_initial from './20261207_131004_initial';
import * as migration_20261207_150841_cms_core from './20261207_150841_cms_core';
import * as migration_20261207_150933_cms_optional_localized from './20261207_150933_cms_optional_localized';
import * as migration_20261209_133301_article_related from './20261209_133301_article_related';
import * as migration_20261210_092436_article_date_only from './20261210_092436_article_date_only';
import * as migration_20261210_092701_article_live_locales from './20261210_092701_article_live_locales';
import * as migration_20261210_093700_home_fields from './20261210_093700_home_fields';
import * as migration_20261210_102107_topic_dossier from './20261210_102107_topic_dossier';
import * as migration_20261210_142909_data_datasets from './20261210_142909_data_datasets';
import * as migration_20261210_142941_digest_digests from './20261210_142941_digest_digests';
import * as migration_20261210_143014_org_pages_profile from './20261210_143014_org_pages_profile';
import * as migration_20261210_192516_feeds_site_settings from './20261210_192516_feeds_site_settings';
import * as migration_20261210_193031_cms_workflow from './20261210_193031_cms_workflow';
import * as migration_20261210_193122_seo_title_templates from './20261210_193122_seo_title_templates';
import * as migration_20261212_095742_sources_facts from './20261212_095742_sources_facts';
import * as migration_20261212_100403_seo_geo_gate from './20261212_100403_seo_geo_gate';
import * as migration_20261212_122823_merge_snapshot from './20261212_122823_merge_snapshot';
import * as migration_20261212_125700_kb_entities from './20261212_125700_kb_entities';
import * as migration_20261212_125710_kb_pages from './20261212_125710_kb_pages';
import * as migration_20261212_125740_kb_products from './20261212_125740_kb_products';
import * as migration_20261212_125801_kb_regs from './20261212_125801_kb_regs';
import * as migration_20261212_173059_merge_snapshot from './20261212_173059_merge_snapshot';
import * as migration_20261212_180653_kb_datasets_v2 from './20261212_180653_kb_datasets_v2';
import * as migration_20261212_230157_geo_analytics_daily from './20261212_230157_geo_analytics_daily';
import * as migration_20261212_231724_geo_benchmark from './20261212_231724_geo_benchmark';
import * as migration_20261213_171037_article_stats from './20261213_171037_article_stats';
import * as migration_20261216_160040_home_mode from './20261216_160040_home_mode';
import * as migration_20261217_125444_editorial_api from './20261217_125444_editorial_api';
import * as migration_20261218_130848_media_medium_size from './20261218_130848_media_medium_size';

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
    name: '20261207_150933_cms_optional_localized',
  },
  {
    up: migration_20261209_133301_article_related.up,
    down: migration_20261209_133301_article_related.down,
    name: '20261209_133301_article_related',
  },
  {
    up: migration_20261210_092436_article_date_only.up,
    down: migration_20261210_092436_article_date_only.down,
    name: '20261210_092436_article_date_only',
  },
  {
    up: migration_20261210_092701_article_live_locales.up,
    down: migration_20261210_092701_article_live_locales.down,
    name: '20261210_092701_article_live_locales',
  },
  {
    up: migration_20261210_093700_home_fields.up,
    down: migration_20261210_093700_home_fields.down,
    name: '20261210_093700_home_fields',
  },
  {
    up: migration_20261210_102107_topic_dossier.up,
    down: migration_20261210_102107_topic_dossier.down,
    name: '20261210_102107_topic_dossier',
  },
  {
    up: migration_20261210_142909_data_datasets.up,
    down: migration_20261210_142909_data_datasets.down,
    name: '20261210_142909_data_datasets',
  },
  {
    up: migration_20261210_142941_digest_digests.up,
    down: migration_20261210_142941_digest_digests.down,
    name: '20261210_142941_digest_digests',
  },
  {
    up: migration_20261210_143014_org_pages_profile.up,
    down: migration_20261210_143014_org_pages_profile.down,
    name: '20261210_143014_org_pages_profile',
  },
  {
    up: migration_20261210_192516_feeds_site_settings.up,
    down: migration_20261210_192516_feeds_site_settings.down,
    name: '20261210_192516_feeds_site_settings',
  },
  {
    up: migration_20261210_193031_cms_workflow.up,
    down: migration_20261210_193031_cms_workflow.down,
    name: '20261210_193031_cms_workflow',
  },
  {
    up: migration_20261210_193122_seo_title_templates.up,
    down: migration_20261210_193122_seo_title_templates.down,
    name: '20261210_193122_seo_title_templates',
  },
  {
    up: migration_20261212_095742_sources_facts.up,
    down: migration_20261212_095742_sources_facts.down,
    name: '20261212_095742_sources_facts',
  },
  {
    up: migration_20261212_100403_seo_geo_gate.up,
    down: migration_20261212_100403_seo_geo_gate.down,
    name: '20261212_100403_seo_geo_gate',
  },
  {
    up: migration_20261212_122823_merge_snapshot.up,
    down: migration_20261212_122823_merge_snapshot.down,
    name: '20261212_122823_merge_snapshot',
  },
  {
    up: migration_20261212_125700_kb_entities.up,
    down: migration_20261212_125700_kb_entities.down,
    name: '20261212_125700_kb_entities',
  },
  {
    up: migration_20261212_125710_kb_pages.up,
    down: migration_20261212_125710_kb_pages.down,
    name: '20261212_125710_kb_pages',
  },
  {
    up: migration_20261212_125740_kb_products.up,
    down: migration_20261212_125740_kb_products.down,
    name: '20261212_125740_kb_products',
  },
  {
    up: migration_20261212_125801_kb_regs.up,
    down: migration_20261212_125801_kb_regs.down,
    name: '20261212_125801_kb_regs',
  },
  {
    up: migration_20261212_173059_merge_snapshot.up,
    down: migration_20261212_173059_merge_snapshot.down,
    name: '20261212_173059_merge_snapshot',
  },
  {
    up: migration_20261212_180653_kb_datasets_v2.up,
    down: migration_20261212_180653_kb_datasets_v2.down,
    name: '20261212_180653_kb_datasets_v2',
  },
  {
    up: migration_20261212_230157_geo_analytics_daily.up,
    down: migration_20261212_230157_geo_analytics_daily.down,
    name: '20261212_230157_geo_analytics_daily',
  },
  {
    up: migration_20261212_231724_geo_benchmark.up,
    down: migration_20261212_231724_geo_benchmark.down,
    name: '20261212_231724_geo_benchmark',
  },
  {
    up: migration_20261213_171037_article_stats.up,
    down: migration_20261213_171037_article_stats.down,
    name: '20261213_171037_article_stats',
  },
  {
    up: migration_20261216_160040_home_mode.up,
    down: migration_20261216_160040_home_mode.down,
    name: '20261216_160040_home_mode',
  },
  {
    up: migration_20261217_125444_editorial_api.up,
    down: migration_20261217_125444_editorial_api.down,
    name: '20261217_125444_editorial_api',
  },
  {
    up: migration_20261218_130848_media_medium_size.up,
    down: migration_20261218_130848_media_medium_size.down,
    name: '20261218_130848_media_medium_size'
  },
];
