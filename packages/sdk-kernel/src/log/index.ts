export { forgetAdvice, onAdvice, readAdvice } from './advice';
export {
  renderLogEvent,
  renderLogLine,
  logLevelOf,
  isLogged,
  defaultLogLevel,
  consoleLogger,
  consoleLoggerOf,
  configureServerLog,
  serverLog,
  SLOW_RUN_MS
} from './serverLog';
export { LOG_TAIL_SIZE, keepLogLine, logQueryOf, readLogTail } from './tail';

export type { Advice } from './advice';
export type { LogLine, LogQuery } from './tail';
