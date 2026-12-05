/**
 * Supported hooks to run measurements on
 */
export const hooks = ['onTest', 'onTestStep'] as const;

export const hookOrder = ['onStart', 'onSampling', 'onStop'] as const;
