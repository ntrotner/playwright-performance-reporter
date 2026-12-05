import {
  JsonChunkPresenter,
} from './json-chunk/index.js';
import {
  JsonAggregatePresenter,
} from './json-aggregate/index.js';
import {
  ChartPresenter,
} from './chart/index.js';
import {
  TimelineDataPresenter,
} from './timeline-data/index.js';
import {
  ComparisonPresenter,
} from './comparison/index.js';
import {
  StatisticsPresenter,
} from './statistics/index.js';
import {
  MarkdownSummaryPresenter,
} from './markdown-summary/index.js';
import {
  WaterfallPresenter,
} from './waterfall/index.js';

export const nativePresenters = {
  jsonChunkPresenter: JsonChunkPresenter,
  jsonAggregatePresenter: JsonAggregatePresenter,
  chartPresenter: ChartPresenter,
  timelineDataPresenter: TimelineDataPresenter,
  comparisonPresenter: ComparisonPresenter,
  statisticsPresenter: StatisticsPresenter,
  markdownSummaryPresenter: MarkdownSummaryPresenter,
  waterfallPresenter: WaterfallPresenter,
} as const;

export type * from './comparison/comparison.interfaces.js';
export type * from './statistics/statistics.interfaces.js';
export type * from './markdown-summary/markdown-summary.interfaces.js';
export type * from './waterfall/waterfall.interfaces.js';
export type * from './json-aggregate/json-aggregate.interfaces.js';
export {
  classifyMetric,
  ignoredMetrics,
} from './comparison/comparison.consts.js';
