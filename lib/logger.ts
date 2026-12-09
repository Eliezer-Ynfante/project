type LogLevel = 'info' | 'warn' | 'error'

interface LogContext {
  route?: string
  method?: string
  status?: number
  durationMs?: number
  userId?: string
  businessId?: string
  action?: string
  errorCode?: string
  detail?: string
}

function writeLog(level: LogLevel, message: string, context: LogContext = {}) {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    service: 'cloudbodega',
    message,
    ...context,
  }
  const line = JSON.stringify(payload)
  if (level === 'error') {
    console.error(line)
  } else if (level === 'warn') {
    console.warn(line)
  } else {
    console.info(line)
  }
}

export const logger = {
  info: (message: string, context?: LogContext) => writeLog('info', message, context),
  warn: (message: string, context?: LogContext) => writeLog('warn', message, context),
  error: (message: string, context?: LogContext) => writeLog('error', message, context),
}
